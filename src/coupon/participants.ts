import { initialsOf } from "./names";
import type { Participant } from "./proposal";

/** A participant with what stands for them on the page, which is the same for everyone. */
export interface ShownParticipant extends Participant {
    /** Stand for the name where there is little room. */
    initials: string;
    /**
     * Their place among those on the coupon, from 0, in the order they joined. It decides their
     * colour, so when someone is removed, those who joined later change colour.
     */
    place: number;
}

/** `participants` are everyone on the coupon, in the order they joined. */
export function showParticipants(participants: Participant[]): ShownParticipant[] {
    // Including "Du", so that nobody gets that. It would look like it means you.
    const [, ...initials] = initialsOf(["Du", ...participants.map(({ name }) => name)]);
    return participants.map((participant, place) => ({
        ...participant,
        initials: initials[place],
        place,
    }));
}
