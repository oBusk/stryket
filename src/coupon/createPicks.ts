import { createSignal, flush } from "solid-js";

import type { Sign } from "../round/round";
import { reconnect, savePick } from "./couponQuery";
import {
    type CouponState,
    type Participant,
    type Pick,
    type ShownProposal,
    toggleSign,
} from "./proposal";

/** A pick made in this tab, shown until the coupon's state includes it or it was refused. */
type LocalPick = { pick: Pick } & (
    | { status: "saving" | "failed" | "refused" }
    /** `savedIn` is a version of the coupon's state that includes the pick. */
    | { status: "saved"; savedIn: number }
);

// Kept outside the page, so that leaving the coupon and coming back neither loses a pick that
// is being saved nor hides that one failed. Only the browser puts anything here.
const [localPicks, setLocalPicks] = createSignal<Record<string, LocalPick>>({});
/** The picks that are being saved, by the same keys. */
const saving = new Set<string>();

/** Participants' ids are unique across coupons, so this is too. */
const keyFor = (participantId: string, match: number) => `${participantId}/${match}`;

/**
 * The proposals on a coupon with the picks made in this tab, which change on screen at once and
 * are then saved. The next tap builds on what the screen shows, so quick taps all count.
 *
 * Each match has at most one save on its way. Taps made in the meantime go together in the
 * next one, so an older pick can never arrive last.
 */
export function createPicks(source: { couponId: () => string; state: () => CouponState }) {
    function shownPick(
        local: LocalPick | undefined,
        participant: Participant,
        match: number,
    ): Pick {
        const { version } = source.state();
        const settled =
            local?.status === "refused" || (local?.status === "saved" && version >= local.savedIn);
        if (local && !settled) return local.pick;
        return participant.picks[match] ?? [];
    }

    /** Shows the pick that `change` makes from the one on screen, and saves it. */
    function changePick(
        participant: Participant,
        match: number,
        change: (shown: Pick) => Pick,
    ): void {
        const key = keyFor(participant.id, match);
        setLocalPick(key, (local) => ({
            pick: change(shownPick(local, participant, match)),
            status: "saving",
        }));
        void save(source.couponId(), participant.id, match);
    }

    return {
        /** What the screen shows of the participant's proposal. */
        proposalOf(participant: Participant, color: number): ShownProposal {
            const localPick = (match: number) => localPicks()[keyFor(participant.id, match)];
            return {
                id: participant.id,
                name: participant.name,
                color,
                pickOf: (match) => shownPick(localPick(match), participant, match),
                statusOf: (match) => localPick(match)?.status ?? "saved",
            };
        },

        /** Adds the sign to the pick, or removes it if it was chosen. */
        toggle: (participant: Participant, match: number, sign: Sign) =>
            changePick(participant, match, (shown) => toggleSign(shown, sign)),

        /** Tries again to save a pick that failed. */
        retry: (participant: Participant, match: number) =>
            changePick(participant, match, (shown) => shown),
    };
}

function setLocalPick(key: string, change: (local: LocalPick | undefined) => LocalPick): void {
    setLocalPicks((picks) => ({ ...picks, [key]: change(picks[key]) }));
    // Solid otherwise waits with the change, and `save` reads the pick right away.
    flush();
}

async function save(couponId: string, participantId: string, match: number): Promise<void> {
    const key = keyFor(participantId, match);
    if (saving.has(key)) return;
    saving.add(key);
    try {
        let pick: Pick;
        let savedIn: number | null;
        do {
            ({ pick } = localPicks()[key]);
            savedIn = await savePick(couponId, participantId, match, pick);
        } while (localPicks()[key].pick !== pick);
        if (savedIn !== null) {
            setLocalPick(key, () => ({ pick, status: "saved", savedIn }));
        } else {
            setLocalPick(key, () => ({ pick, status: "refused" }));
            // This page didn't know that the coupon is locked. A new connection tells it.
            reconnect(couponId);
        }
    } catch {
        const { pick } = localPicks()[key];
        setLocalPick(key, () => ({ pick, status: "failed" }));
    } finally {
        saving.delete(key);
    }
}
