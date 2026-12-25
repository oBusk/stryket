import { Loading } from "solid-js";

import { browserOnly } from "./browserOnly";
import { CurrentRound } from "./CurrentRound";

const BrowserCurrentRound = browserOnly(CurrentRound);

export function StartPage() {
    return (
        <main>
            <h1 class="text-2xl font-bold">Stryket</h1>
            <section class="mt-4 rounded-lg bg-brand p-4 text-on-brand">
                <Loading fallback={<FetchingRound />}>
                    <BrowserCurrentRound fallback={<FetchingRound />} />
                </Loading>
            </section>
        </main>
    );
}

function FetchingRound() {
    return <p>Hämtar omgången …</p>;
}
