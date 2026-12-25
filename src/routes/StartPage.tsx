import { Loading } from "solid-js";

import { browserOnly } from "./browserOnly";
import { CurrentRound } from "./CurrentRound";

const BrowserCurrentRound = browserOnly(CurrentRound);

export function StartPage() {
    return (
        <main>
            <header class="flex items-center gap-2">
                <img src="/icon.svg" alt="" class="size-8" />
                <h1 class="text-2xl font-bold">Stryket</h1>
            </header>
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
