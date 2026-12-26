import { createEffect, createSignal } from "solid-js";

import type { RoundOdds } from "../round/round";
import { fetchCouponOdds } from "./couponQuery";

const ASK_EVERY_MS = 5 * 60_000;

/**
 * The odds and Svenska folket for a coupon's round, empty until they arrive. While the coupon
 * is open for changes and on screen, the page asks for new ones regularly. When it is or gets
 * locked it asks once more, since they no longer change.
 *
 * If they can't be fetched, those it already has stay until the next time.
 */
export function createOdds(source: {
    couponId: () => string;
    locked: () => boolean;
}): () => RoundOdds {
    const [odds, setOdds] = createSignal((): RoundOdds => {
        void source.couponId();
        return {};
    });

    createEffect(
        () => ({ couponId: source.couponId(), locked: source.locked() }),
        ({ couponId, locked }) => {
            let stopped = false;

            async function ask() {
                const latest = await fetchCouponOdds(couponId).catch(() => null);
                if (latest && !stopped) setOdds(latest);
            }
            const askIfVisible = () => {
                if (!document.hidden) void ask();
            };

            void ask();
            if (locked) return () => (stopped = true);

            const regularly = setInterval(askIfVisible, ASK_EVERY_MS);
            // Timers stand still while a phone sleeps.
            document.addEventListener("visibilitychange", askIfVisible);
            return () => {
                stopped = true;
                clearInterval(regularly);
                document.removeEventListener("visibilitychange", askIfVisible);
            };
        },
    );

    return odds;
}
