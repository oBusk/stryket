import { type Sign, SIGNS } from "../round/round";

/** The signs chosen for one match, always in the order 1, X, 2. Empty means no pick. */
export type Pick = Sign[];

/** One participant's picks, by match number. */
export type Proposal = Record<number, Pick>;

export interface CouponState {
    /** By participant name. */
    proposals: Record<string, Proposal>;
}

/** The pick with `sign` added, or removed if it was already there. */
export function toggleSign(pick: Pick, sign: Sign): Pick {
    return SIGNS.filter((s) => (s === sign) !== pick.includes(s));
}
