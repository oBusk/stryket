import { browserOnly } from "./browserOnly";
import { CurrentRound, FetchingRound } from "./CurrentRound";
import { OpenedCoupons } from "./OpenedCoupons";

const BrowserCurrentRound = browserOnly(CurrentRound);
const BrowserOpenedCoupons = browserOnly(OpenedCoupons);

export function StartPage() {
    return (
        <main>
            <header class="flex items-center gap-2">
                <img src="/icon.svg" alt="" class="size-8" />
                <h1 class="text-2xl font-bold">Stryket</h1>
            </header>
            <section class="mt-4 rounded-lg bg-brand p-4 text-on-brand">
                <BrowserCurrentRound fallback={<FetchingRound />} />
            </section>
            <BrowserOpenedCoupons />
        </main>
    );
}
