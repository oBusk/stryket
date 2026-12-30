import { For, Show } from "solid-js";

import { SIGNS } from "../round/round";
import { browserOnly } from "./browserOnly";
import { CurrentRound, FetchingRound } from "./CurrentRound";
import { OpenedCoupons } from "./OpenedCoupons";

const BrowserCurrentRound = browserOnly(CurrentRound);
const BrowserOpenedCoupons = browserOnly(OpenedCoupons);

export function StartPage() {
    return (
        <main>
            <header class="flex items-center gap-2.5">
                <img src="/icon.svg" alt="" class="size-9" />
                <h1 class="text-2xl/7 font-bold">Stryket</h1>
            </header>
            <MarkedSigns />
            <section class="mt-6">
                <BrowserCurrentRound fallback={<FetchingRound />} />
            </section>
            <BrowserOpenedCoupons />
        </main>
    );
}

/** A match on a coupon, large and with a pick, to show what this is about. */
function MarkedSigns() {
    return (
        <div aria-hidden="true" class="mt-5 grid grid-cols-3 gap-2">
            <For each={SIGNS}>
                {(sign) => (
                    <span
                        class={[
                            "relative isolate grid aspect-square place-items-center rounded-sm text-8xl/none font-bold",
                            sign === "X" ? "bg-print text-on-print" : "bg-box",
                        ]}
                    >
                        <Show when={sign === "X"}>
                            <span class="absolute inset-0 -z-1 pencil-stroke delay-300 duration-500" />
                        </Show>
                        {sign}
                    </span>
                )}
            </For>
        </div>
    );
}
