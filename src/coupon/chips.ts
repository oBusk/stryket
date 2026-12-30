import { shortNames } from "./names";
import type { Participant, ShownProposal } from "./proposal";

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

/** What stands for you, instead of your name. */
export const YOUR_CHIP: ChipLook = { label: "Du", color: "yours" };

/**
 * The chips of everyone on a coupon, which are the same wherever they are shown. `myId` is null
 * until you have chosen a name.
 *
 * The colours go by the order people joined, so when someone is removed, those who joined later
 * change colour.
 */
export function chipsOf(participants: Participant[], myId: string | null): ChipLook[] {
    const others = participants.filter(({ id }) => id !== myId);
    // Including "Du", so that nobody else is shortened to that.
    const [, ...labels] = shortNames([YOUR_CHIP.label, ...others.map(({ name }) => name)]);
    return participants.map((participant, place) =>
        participant.id === myId
            ? YOUR_CHIP
            : { label: labels[others.indexOf(participant)], color: place },
    );
}
