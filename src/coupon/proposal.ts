import { type Sign, SIGNS } from "../round/round";

/** The signs chosen for one match, always in the order 1, X, 2. Empty means no pick. */
export type Pick = Sign[];

/** A person on a coupon. The id stays the same if they change their name. */
export interface Participant {
    id: string;
    name: string;
    /** Their proposal, by match number. A match they haven't picked is missing. */
    picks: Record<number, Pick>;
}

/** Everything on a coupon that its participants change, and whether they still can. */
export interface CouponState {
    /** Goes up with every change, so that of two states it's clear which is newer. */
    version: number;
    /** In the order they joined. */
    participants: Participant[];
    /**
     * Whether betting had closed by the server's clock, which is what counts. The answer to a
     * change is only locked if the change was refused.
     */
    locked: boolean;
}

/** Whether two picks have the same signs. */
export function samePick(a: Pick, b: Pick): boolean {
    return SIGNS.every((sign) => a.includes(sign) === b.includes(sign));
}

/** The pick with `sign` added, or removed if it was already there. */
export function toggleSign(pick: Pick, sign: Sign): Pick {
    return SIGNS.filter((s) => (s === sign) !== pick.includes(s));
}
