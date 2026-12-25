import { clientOnly } from "@solidjs/web";
import { createMemo, Errored, Show } from "solid-js";

import { couponRoundQuery } from "../coupon/couponQuery";
import { Deadline } from "../round/Deadline";
import { roundName } from "../round/round";
import { ProblemPage } from "./ProblemPage";

// The server has read the matches too, but leaves rendering them to the browser: the free
// plan allows 10 ms of CPU per request. See docs/proof-findings.md.
const CouponMatches = clientOnly(() => import("./CouponMatches"));

export function CouponPage(props: { id: string }) {
    return (
        <Errored
            fallback={(_error, retry) => (
                <ProblemPage status={500} heading="Kupongen kunde inte hämtas">
                    <button
                        type="button"
                        onClick={retry}
                        class="mt-4 rounded-lg bg-brand px-4 py-3 font-semibold text-on-brand"
                    >
                        Försök igen
                    </button>
                </ProblemPage>
            )}
        >
            <Coupon id={props.id} />
        </Errored>
    );
}

function Coupon(props: { id: string }) {
    // The answer's status depends on whether the coupon exists, so nothing is sent before that.
    const round = createMemo(() => couponRoundQuery(props.id), { deferStream: true });

    return (
        <Show when={round()} fallback={<ProblemPage status={404} heading="Kupongen finns inte" />}>
            {(found) => (
                <main>
                    <header class="sticky top-0 z-10 -mx-4 -mt-4 bg-brand px-4 py-2 text-on-brand">
                        <h1 class="text-2xl font-bold">{roundName(found())}</h1>
                        <Deadline closesAt={found().closesAt} />
                    </header>
                    <CouponMatches
                        matches={found().matches}
                        fallback={<p class="mt-4">Hämtar matcherna …</p>}
                    />
                </main>
            )}
        </Show>
    );
}
