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

/** How far a pick made in this tab has come. One made elsewhere is always saved. */
export type PickStatus = "saving" | "saved" | "failed" | "refused";

/** Someone's proposal as the page shows it, with picks made in this tab that aren't saved yet. */
export interface ShownProposal {
    /** The participant's id. */
    id: string;
    name: string;
    pickOf: (match: number) => Pick;
    statusOf: (match: number) => PickStatus;
}

/** What stands for a participant where there is little room for their name. */
export interface ChipLook {
    label: string;
    /** Yours, or which of the others' colours. Those start over when they run out. */
    color: "yours" | number;
}

/** A participant as the page shows them to you, with their proposal. */
export interface ShownParticipant extends ShownProposal {
    chip: ChipLook;
}

/** Everything on a coupon that its participants change, and whether they still can. */
export interface CouponState {
    /** Goes up with every change, so that of two states it's clear which is newer. */
    version: number;
    /** In the order they joined. */
    participants: Participant[];
    /** Whether betting had closed by the server's clock when this was sent. */
    locked: boolean;
}

/** A participant as stored, and a version of the coupon's state that includes them. */
export interface SavedParticipant {
    participant: Participant;
    version: number;
}

/** What tells a coupon from others in a list. */
export interface CouponSummary {
    roundName: string;
    /** The participants' names, in the order they joined. */
    names: string[];
}

/** The pick with `sign` added, or removed if it was already there. */
export function toggleSign(pick: Pick, sign: Sign): Pick {
    return SIGNS.filter((s) => (s === sign) !== pick.includes(s));
}

/** Leaves out the matches without a pick. */
function onlyPicked(picks: Pick[]): Pick[] {
    return picks.filter((pick) => pick.length > 0);
}

/**
 * Whether at least two people have picked a match, and all of them chose exactly the same
 * signs. Those who have not picked it are ignored.
 */
export function isAgreed(picks: Pick[]): boolean {
    const [first, ...rest] = onlyPicked(picks).map((pick) => pick.join(""));
    return rest.length > 0 && rest.every((pick) => pick === first);
}

/** What a proposal adds up to. */
export interface Totals {
    rows: number;
    /** In kronor. */
    cost: number;
    /** How many matches have a pick. */
    picked: number;
}

/** How many rows the picks combine into. Matches without a pick are left out. */
export function countRows(picks: Pick[]): number {
    const picked = onlyPicked(picks);
    if (picked.length === 0) return 0;
    return picked.reduce((rows, pick) => rows * pick.length, 1);
}

export function totalsOf(picks: Pick[], rowPrice: number): Totals {
    const rows = countRows(picks);
    return { rows, cost: rows * rowPrice, picked: onlyPicked(picks).length };
}
