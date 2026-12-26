import { DurableObject } from "cloudflare:workers";

import { hasClosed, type Round, SIGNS } from "../round/round";
import type { CouponState, Pick } from "./proposal";

/** What is stored. Whether the coupon is locked follows from its round. */
type StoredState = Omit<CouponState, "locked">;

/** What joining gives: who you are, and the coupon as it is then. */
export interface Joined {
    /** Null if the name is new and the coupon is locked. */
    participantId: string | null;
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
        const { closesAt } = this.#existingRound();
        const stored = this.ctx.storage.kv.get<StoredState>("state");
        return { version: 0, participants: [], ...stored, locked: hasClosed(closesAt) };
    }

    /** Finds the participant who has the name, or adds one unless the coupon is locked. */
    join(name: string): Joined {
        const trimmed = name.trim();
        if (!trimmed) throw new Error("A participant needs a name");

        const state = this.getState();
        const existing = state.participants.find((p) => sameName(p.name, trimmed));
        if (existing) return { participantId: existing.id, state };
        if (state.locked) return { participantId: null, state };

        const participant = { id: crypto.randomUUID(), name: trimmed, picks: {} };
        state.participants.push(participant);
        return { participantId: participant.id, state: this.#save(state) };
    }

    /**
     * Replaces the participant's pick for a match, or removes it if `pick` is empty. Changes
     * nothing if the coupon is locked.
     */
    setPick(participantId: string, match: number, pick: Pick): CouponState {
        if (!this.#existingRound().matches.some(({ number }) => number === match))
            throw new Error("There is no such match in the round");
        const state = this.getState();
        if (state.locked) return state;
        const participant = state.participants.find(({ id }) => id === participantId);
        if (!participant) throw new Error("There is no such participant on the coupon");

        // Leaves out anything that isn't a sign, and puts the rest in order.
        const signs = SIGNS.filter((sign) => pick.includes(sign));
        if (signs.length > 0) participant.picks[match] = signs;
        else delete participant.picks[match];
        return this.#save(state);
    }

    /** Stores a change to a coupon that isn't locked. Returns it with its new version. */
    #save({ version, participants }: StoredState): CouponState {
        const saved: StoredState = { version: version + 1, participants };
        this.ctx.storage.kv.put("state", saved);
        return { ...saved, locked: false };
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
