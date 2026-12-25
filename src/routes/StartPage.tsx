import { clientOnly } from "@solidjs/web";
import { Loading } from "solid-js";

// The free plan allows 10 ms of CPU per request, so the server renders only the frame.
// See docs/proof-findings.md.
const CurrentRound = clientOnly(() => import("./CurrentRound"));

export function StartPage() {
    return (
        <main>
            <h1 class="text-2xl font-bold">Stryket</h1>
            <section class="mt-4 rounded-lg bg-brand p-4 text-on-brand">
                <Loading fallback={<FetchingRound />}>
                    <CurrentRound fallback={<FetchingRound />} />
                </Loading>
            </section>
        </main>
    );
}

function FetchingRound() {
    return <p>Hämtar omgången …</p>;
}
