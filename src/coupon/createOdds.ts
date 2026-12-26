import { createEffect, createSignal } from "solid-js";

import type { RoundOdds } from "../round/round";
import { fetchCouponOdds } from "./couponQuery";

const ASK_EVERY_MS = 5 * 60_000;
/**
 * How long after the deadline an answer is sure to be final. Svenska Spel's last numbers come
 * about a minute after it, and the server may reuse an answer for another minute.
 */
const FINAL_AFTER_MS = 3 * 60_000;

/**
 * The odds and Svenska folket for a coupon's round, empty until they arrive. The page asks for
 * new ones regularly while it is on screen, until it has the final ones.
 *
 * If they can't be fetched, those it already has stay until the next time.
 */
export function createOdds(source: {
    couponId: () => string;
    closesAt: () => string;
}): () => RoundOdds {
    const [odds, setOdds] = createSignal((): RoundOdds => {
        void source.couponId();
        return {};
    });

    createEffect(
        () => ({ couponId: source.couponId(), closesAt: source.closesAt() }),
        ({ couponId, closesAt }) => {
            const finalFrom = Date.parse(closesAt) + FINAL_AFTER_MS;
            let stopped = false;

            async function ask() {
                const isFinal = Date.now() >= finalFrom;
                const latest = await fetchCouponOdds(couponId).catch(() => null);
                if (!latest || stopped) return;
                setOdds(latest);
                if (isFinal) stop();
            }
            const askIfVisible = () => {
                if (!document.hidden) void ask();
            };

            const regularly = setInterval(askIfVisible, ASK_EVERY_MS);
            // Timers stand still while a phone sleeps.
            document.addEventListener("visibilitychange", askIfVisible);
            function stop() {
                stopped = true;
                clearInterval(regularly);
                document.removeEventListener("visibilitychange", askIfVisible);
            }

            void ask();
            return stop;
        },
    );

    return odds;
}
