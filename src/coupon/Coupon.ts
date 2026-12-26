import { DurableObject } from "cloudflare:workers";

import { type Round, roundName, SIGNS } from "../round/round";
import { PING, PONG } from "./liveProtocol";
import type { CouponState, CouponSummary, Joined, Pick } from "./proposal";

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
        if (!this.getRound()) return new Response("There is no such coupon", { status: 404 });
        if (request.headers.get("Upgrade") !== "websocket")
            return new Response("Expected a WebSocket", { status: 426 });

        const { 0: client, 1: server } = new WebSocketPair();
        // Not `server.accept()`: that would keep the coupon in memory, which the free plan
        // limits, for as long as anyone has it open.
        this.ctx.acceptWebSocket(server);
        server.send(JSON.stringify(this.#getState()));
        return new Response(null, { status: 101, webSocket: client });
    }

    /** Adds a participant, or finds the one who already has the name. */
    join(name: string): Joined {
        this.#existingRound();
        const trimmed = name.trim();
        if (!trimmed) throw new Error("A participant needs a name");

        const state = this.#getState();
        const existing = state.participants.find((p) => sameName(p.name, trimmed));
        if (existing) return { participant: existing, version: state.version };

        const participant = { id: crypto.randomUUID(), name: trimmed, picks: {} };
        state.participants.push(participant);
        return { participant, version: this.#save(state) };
    }

    /**
     * Replaces the participant's pick for a match, or removes it if `pick` is empty. Returns
     * the version of the state that this gave.
     */
    setPick(participantId: string, match: number, pick: Pick): number {
        if (!this.#existingRound().matches.some(({ number }) => number === match))
            throw new Error("There is no such match in the round");
        const state = this.#getState();
        const participant = state.participants.find(({ id }) => id === participantId);
        if (!participant) throw new Error("There is no such participant on the coupon");

        // Leaves out anything that isn't a sign, and puts the rest in order.
        const signs = SIGNS.filter((sign) => pick.includes(sign));
        if (signs.length > 0) participant.picks[match] = signs;
        else delete participant.picks[match];
        return this.#save(state);
    }

    #getState(): CouponState {
        return this.ctx.storage.kv.get<CouponState>("state") ?? { version: 0, participants: [] };
    }

    /** Stores a changed state, sends it to everyone connected, and returns its new version. */
    #save(state: CouponState): number {
        const saved = { ...state, version: state.version + 1 };
        this.ctx.storage.kv.put("state", saved);
        const message = JSON.stringify(saved);
        for (const socket of this.ctx.getWebSockets())
            // Sending to one that is closing could throw, and the change is already stored.
            if (socket.readyState === WebSocket.OPEN) socket.send(message);
        return saved.version;
    }

    #existingRound(): Round {
        const round = this.getRound();
        if (!round) throw new Error("There is no such coupon");
        return round;
    }
}

function sameName(a: string, b: string): boolean {
    // Phones differ in whether they send Å as one character or as A and a ring.
    return a.normalize().toLowerCase() === b.normalize().toLowerCase();
}
