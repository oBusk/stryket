import { createSignal, flush } from "solid-js";

import type { Sign } from "../round/round";
import { savePick } from "./couponQuery";
import { type CouponState, type Pick, samePick, toggleSign } from "./proposal";

/** A pick made in this tab, shown until the coupon's state includes it or it was refused. */
type LocalPick = { pick: Pick } & (
    | { status: "saving" | "failed" | "refused" }
    /** `savedIn` is the first version of the coupon's state that includes the pick. */
    | { status: "saved"; savedIn: number }
);

// Kept outside the page, so that leaving the coupon and coming back neither loses a pick that
// is being saved nor hides that one failed. Only the browser puts anything here.
const [localPicks, setLocalPicks] = createSignal<Record<string, LocalPick>>({});
/** The picks that are being saved, by the same keys. */
const saving = new Set<string>();

/** Participants' ids are unique across coupons, so this is too. */
const keyFor = (participantId: string, match: number) => `${participantId}/${match}`;

export type Picks = ReturnType<typeof createPicks>;

/**
 * The picks of one participant, which change on screen at once and are then saved. The next
 * tap builds on what the screen shows, so quick taps all count.
 *
 * Each match has at most one save on its way. Taps made in the meantime go together in the
 * next one, so an older pick can never arrive last.
 */
export function createPicks(source: {
    couponId: () => string;
    participantId: () => string | undefined;
    state: () => CouponState;
}) {
    function shownPick(local: LocalPick | undefined, participantId: string, match: number): Pick {
        const state = source.state();
        const settled =
            local?.status === "refused" ||
            (local?.status === "saved" && state.version >= local.savedIn);
        if (local && !settled) return local.pick;
        return storedPick(state, participantId, match);
    }

    /** Shows the pick that `change` makes from the one on screen, and saves it. */
    function changePick(match: number, change: (shown: Pick) => Pick): void {
        const participantId = source.participantId();
        if (!participantId) return;
        const key = keyFor(participantId, match);
        setLocalPick(key, (local) => ({
            pick: change(shownPick(local, participantId, match)),
            status: "saving",
        }));
        void save(source.couponId(), participantId, match);
    }

    return {
        /** What the screen shows for the match. */
        pickOf(match: number): Pick {
            const participantId = source.participantId();
            if (!participantId) return [];
            return shownPick(localPicks()[keyFor(participantId, match)], participantId, match);
        },

        statusOf(match: number): LocalPick["status"] {
            const participantId = source.participantId();
            if (!participantId) return "saved";
            return localPicks()[keyFor(participantId, match)]?.status ?? "saved";
        },

        /** Adds the sign to the pick, or removes it if it was chosen. */
        toggle: (match: number, sign: Sign) =>
            changePick(match, (shown) => toggleSign(shown, sign)),

        /** Tries again to save a pick that failed. */
        retry: (match: number) => changePick(match, (shown) => shown),
    };
}

function storedPick({ participants }: CouponState, participantId: string, match: number): Pick {
    return participants.find(({ id }) => id === participantId)?.picks[match] ?? [];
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
        let state: CouponState;
        do {
            ({ pick } = localPicks()[key]);
            state = await savePick(couponId, participantId, match, pick);
        } while (!state.locked && localPicks()[key].pick !== pick);
        // A locked coupon can still have the pick, if an earlier answer never arrived.
        setLocalPick(key, (local) => {
            const latest = local?.pick ?? pick;
            return samePick(latest, storedPick(state, participantId, match))
                ? { pick: latest, status: "saved", savedIn: state.version }
                : { pick: latest, status: "refused" };
        });
    } catch {
        const { pick } = localPicks()[key];
        setLocalPick(key, () => ({ pick, status: "failed" }));
    } finally {
        saving.delete(key);
    }
}
