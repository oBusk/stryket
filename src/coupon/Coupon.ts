import { DurableObject } from "cloudflare:workers";

import { hasClosed, type Round, roundName, SIGNS } from "../round/round";
import { PING, PONG } from "./liveProtocol";
import { sameName } from "./names";
import type { CouponState, CouponSummary, Participant, Pick, SavedParticipant } from "./proposal";

/** What is stored. Whether the coupon is locked follows from its round. */
type StoredState = Omit<CouponState, "locked">;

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
        this.ctx.storage.kv.put("round", round);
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
    override fetch(request: Request): Response {
        const round = this.getRound();
        if (!round) return new Response("There is no such coupon", { status: 404 });
        if (request.headers.get("Upgrade") !== "websocket")
            return new Response("Expected a WebSocket", { status: 426 });

        const { 0: client, 1: server } = new WebSocketPair();
        // Not `server.accept()`: that would keep the coupon in memory, which the free plan
        // limits, for as long as anyone has it open.
        this.ctx.acceptWebSocket(server);
        send(server, { ...this.#getState(), locked: hasClosed(round.closesAt) });
        return new Response(null, { status: 101, webSocket: client });
    }

    /**
     * Finds the participant who has the name, or adds one. Returns null if the name is new and
     * the coupon is locked.
     */
    join(name: string): SavedParticipant | null {
        const { closesAt } = this.#existingRound();
        const trimmed = trimName(name);
        const state = this.#getState();
        const existing = state.participants.find((p) => sameName(p.name, trimmed));
        if (existing) return { participant: existing, version: state.version };
        if (hasClosed(closesAt)) return null;

        const participant = { id: crypto.randomUUID(), name: trimmed, picks: {} };
        state.participants.push(participant);
        return { participant, version: this.#save(state) };
    }

    /**
     * Gives the participant another name, unless someone else on the coupon has it. They keep
     * their id and picks. Returns null if the coupon is locked without the change.
     */
    rename(participantId: string, name: string): SavedParticipant | "taken" | null {
        const { closesAt } = this.#existingRound();
        const trimmed = trimName(name);
        const state = this.#getState();
        const participant = findParticipant(state, participantId);
        // Also when locked: an earlier answer may have been lost.
        if (participant.name === trimmed) return { participant, version: state.version };
        if (hasClosed(closesAt)) return null;
        if (state.participants.some((p) => p !== participant && sameName(p.name, trimmed)))
            return "taken";
        participant.name = trimmed;
        return { participant, version: this.#save(state) };
    }

    /**
     * Removes the participant with their picks. Returns a version of the state without them,
     * also if they were already gone, or null if the coupon is locked with them.
     */
    remove(participantId: string): number | null {
        const { closesAt } = this.#existingRound();
        const state = this.#getState();
        const participants = state.participants.filter(({ id }) => id !== participantId);
        if (participants.length === state.participants.length) return state.version;
        if (hasClosed(closesAt)) return null;
        return this.#save({ ...state, participants });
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
        const participant = findParticipant(state, participantId);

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

    /**
     * Stores a change to a coupon that isn't locked, sends it to everyone connected, and
     * returns its new version.
     */
    #save(state: StoredState): number {
        const saved = { ...state, version: state.version + 1 };
        this.ctx.storage.kv.put("state", saved);
        for (const socket of this.ctx.getWebSockets())
            // Sending to one that is closing could throw, and the change is already stored.
            if (socket.readyState === WebSocket.OPEN) send(socket, { ...saved, locked: false });
        return saved.version;
    }

    #existingRound(): Round {
        const round = this.getRound();
        if (!round) throw new Error("There is no such coupon");
        return round;
    }
}

function trimName(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("A participant needs a name");
    return trimmed;
}

function findParticipant(state: StoredState, id: string): Participant {
    const participant = state.participants.find((p) => p.id === id);
    if (!participant) throw new Error("There is no such participant on the coupon");
    return participant;
}

function send(socket: WebSocket, state: CouponState): void {
    socket.send(JSON.stringify(state));
}
