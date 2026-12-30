import { shortNames } from "./names";
import type { Participant, ShownProposal } from "./proposal";

/** What stands for a participant where there is little room for their name. */
export interface ChipLook {
    label: string;
    /** Which of the colours, from 0. They start over when they run out. */
    color: number;
}

/** A participant as the page shows them to you, with their proposal. */
export interface ShownParticipant extends ShownProposal {
    chip: ChipLook;
}

/**
 * The chips of everyone on a coupon, which are the same wherever they are shown, and for everyone
 * who sees them.
 *
 * The colours go by the order people joined, so when someone is removed, those who joined later
 * change colour.
 */
export function chipsOf(participants: Participant[]): ChipLook[] {
    // Including "Du", so that nobody is shortened to that. It would look like it means you.
    const [, ...labels] = shortNames(["Du", ...participants.map(({ name }) => name)]);
    return labels.map((label, place) => ({ label, color: place }));
}
