import { DurableObject } from "cloudflare:workers";

import type { Round } from "../round/round";
import type { CouponState } from "./proposal";

/** What joining gives: who you are, and the coupon with you on it. */
export interface Joined {
    participantId: string;
    state: CouponState;
}

/**
 * A group's shared page for one round, see docs/adr/0001-coupon-as-durable-object.md.
 * Every id leads to one of these, also an id that was never handed out. Only `create` may
 * store anything in an object that is still empty, or mistyped links would leave data behind.
 */
export class Coupon extends DurableObject {
    create(round: Round): void {
        this.ctx.storage.kv.put("round", round);
    }

    /** The coupon's own copy of its round, or null if the coupon was never created. */
    getRound(): Round | null {
        return this.ctx.storage.kv.get<Round>("round") ?? null;
    }

    getState(): CouponState {
        return this.ctx.storage.kv.get<CouponState>("state") ?? { version: 0, participants: [] };
    }

    /** Adds a participant, or finds the one who already has the name. */
    join(name: string): Joined {
        this.#existingRound();
        const trimmed = name.trim();
        if (!trimmed) throw new Error("A participant needs a name");

        const state = this.getState();
        const existing = state.participants.find((p) => sameName(p.name, trimmed));
        if (existing) return { participantId: existing.id, state };

        const participant = { id: crypto.randomUUID(), name: trimmed };
        state.participants.push(participant);
        return { participantId: participant.id, state: this.#save(state) };
    }

    /** Stores a changed state and returns it with its new version. */
    #save(state: CouponState): CouponState {
        const saved = { ...state, version: state.version + 1 };
        this.ctx.storage.kv.put("state", saved);
        return saved;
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
