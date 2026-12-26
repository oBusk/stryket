import { DurableObject, env } from "cloudflare:workers";

import { fetchLatestRound } from "../round/openRound";
import { hasClosed, type Round, roundName, SIGNS, withLatest } from "../round/round";
import { PING, PONG } from "./liveProtocol";
import { sameName } from "./names";
import type { CouponState, CouponSummary, Joined, Pick } from "./proposal";

const REFRESH_MS = env.REFRESH_SECONDS * 1_000;

/** Who is on the coupon, and the version of everything on it, stored under "state". */
type StoredState = Omit<CouponState, "round" | "freshness" | "locked">;

/** When the round was last fetched, in ms since 1970, stored under "refresh". */
interface Refresh {
    /** The last attempt, also if it failed. */
    triedAt: number;
    /** The last success, or null if it isn't known. */
    fetchedAt: number | null;
}

/**
 * A group's shared page for one round, see docs/adr/0001-coupon-as-durable-object.md.
 * Every id leads to one of these, also an id that was never handed out. Only `create` may
 * store anything in an object that is still empty, or mistyped links would leave data behind.
 */
export class Coupon extends DurableObject {
    constructor(ctx: DurableObjectState, env: Env) {
        super(ctx, env);
        // Answers without waking a coupon that has been unloaded.
        ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    }

    create(round: Round): void {
        const now = Date.now();
        this.ctx.storage.kv.put("round", round);
        this.#putRefresh({ triedAt: now, fetchedAt: now });
    }

    /** The coupon's own copy of its round, or null if the coupon was never created. */
    getRound(): Round | null {
        return this.ctx.storage.kv.get<Round>("round") ?? null;
    }

    /** What a list shows of the coupon, or null if the coupon was never created. */
    getSummary(): CouponSummary | null {
        const round = this.getRound();
        if (!round) return null;
        return {
            roundName: roundName(round),
            names: this.#getState().participants.map(({ name }) => name),
        };
    }

    /** Opens a live connection, which gets the whole state now and after every change. */
    override async fetch(request: Request): Promise<Response> {
        const round = this.getRound();
        if (!round) return new Response("There is no such coupon", { status: 404 });
        if (request.headers.get("Upgrade") !== "websocket")
            return new Response("Expected a WebSocket", { status: 426 });

        const { 0: client, 1: server } = new WebSocketPair();
        // Not `server.accept()`: that would keep the coupon in memory, which the free plan
        // limits, for as long as anyone has it open.
        this.ctx.acceptWebSocket(server);
        send(server, this.#current());
        await this.#scheduleRefresh();
        return new Response(null, { status: 101, webSocket: client });
    }

    /**
     * Refreshes the round, and does so again later for as long as someone has the coupon open
     * and it isn't locked. An alarm, since a timer would keep the coupon loaded in between.
     */
    override async alarm(): Promise<void> {
        const saved = this.#existingRound();
        if (this.#connected().length === 0 || hasClosed(saved.closesAt)) return;
        // Before fetching, so that someone who connects meanwhile doesn't start another one.
        await this.ctx.storage.setAlarm(Date.now() + REFRESH_MS);

        const latest = await fetchLatestRound(saved).catch((error: unknown) => {
            console.warn("Could not refresh the round", error);
            return null;
        });
        // Once locked, a coupon stays as it is.
        if (hasClosed(saved.closesAt)) return;
        const triedAt = Date.now();
        if (latest) this.ctx.storage.kv.put("round", withLatest(saved, latest));
        this.#putRefresh({ triedAt, fetchedAt: latest ? triedAt : this.#getRefresh().fetchedAt });
        this.#save(this.#getState());
    }

    /** Makes sure that a refresh is coming, at once if the last one was too long ago. */
    async #scheduleRefresh(): Promise<void> {
        if (hasClosed(this.#existingRound().closesAt)) return;
        if ((await this.ctx.storage.getAlarm()) !== null) return;
        const due = this.#getRefresh().triedAt + REFRESH_MS;
        await this.ctx.storage.setAlarm(Math.max(due, Date.now()));
    }

    /**
     * Finds the participant who has the name, or adds one. Returns null if the name is new and
     * the coupon is locked.
     */
    join(name: string): Joined | null {
        const { closesAt } = this.#existingRound();
        const trimmed = name.trim();
        if (!trimmed) throw new Error("A participant needs a name");

        const state = this.#getState();
        const existing = state.participants.find((p) => sameName(p.name, trimmed));
        if (existing) return { participant: existing, version: state.version };
        if (hasClosed(closesAt)) return null;

        const participant = { id: crypto.randomUUID(), name: trimmed, picks: {} };
        state.participants.push(participant);
        return { participant, version: this.#save(state) };
    }

    /**
     * Replaces the participant's pick for a match, or removes it if `pick` is empty. Returns
     * a version of the state that includes the pick, or null if the coupon is locked without it.
     */
    setPick(participantId: string, match: number, pick: Pick): number | null {
        const { matches, closesAt } = this.#existingRound();
        if (!matches.some(({ number }) => number === match))
            throw new Error("There is no such match in the round");
        const state = this.#getState();
        const participant = state.participants.find(({ id }) => id === participantId);
        if (!participant) throw new Error("There is no such participant on the coupon");

        // Leaves out anything that isn't a sign, and puts the rest in order.
        const signs = SIGNS.filter((sign) => pick.includes(sign));
        if (hasClosed(closesAt)) {
            // An earlier answer may have been lost, and then the pick is already here.
            const stored = participant.picks[match] ?? [];
            return stored.join() === signs.join() ? state.version : null;
        }
        if (signs.length > 0) participant.picks[match] = signs;
        else delete participant.picks[match];
        return this.#save(state);
    }

    #getState(): StoredState {
        return this.ctx.storage.kv.get<StoredState>("state") ?? { version: 0, participants: [] };
    }

    /** Stores a change, sends it to everyone connected, and returns its new version. */
    #save(state: StoredState): number {
        const version = state.version + 1;
        this.ctx.storage.kv.put<StoredState>("state", { ...state, version });
        const current = this.#current();
        for (const socket of this.#connected()) send(socket, current);
        return version;
    }

    /** What everyone with the coupon open should see now. */
    #current(): CouponState {
        const round = this.#existingRound();
        const { triedAt, fetchedAt } = this.#getRefresh();
        return {
            ...this.#getState(),
            round,
            freshness: { outdated: triedAt > (fetchedAt ?? 0), fetchedAt },
            locked: hasClosed(round.closesAt),
        };
    }

    /** Leaves out connections that are closing, since sending to one could throw. */
    #connected(): WebSocket[] {
        return this.ctx.getWebSockets().filter(({ readyState }) => readyState === WebSocket.OPEN);
    }

    /** Coupons from before rounds were refreshed have nothing stored, and are due at once. */
    #getRefresh(): Refresh {
        return this.ctx.storage.kv.get<Refresh>("refresh") ?? { triedAt: 0, fetchedAt: null };
    }

    #putRefresh(refresh: Refresh): void {
        this.ctx.storage.kv.put("refresh", refresh);
    }

    #existingRound(): Round {
        const round = this.getRound();
        if (!round) throw new Error("There is no such coupon");
        return round;
    }
}

function send(socket: WebSocket, state: CouponState): void {
    socket.send(JSON.stringify(state));
}
