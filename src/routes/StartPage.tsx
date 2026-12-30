import { For } from "solid-js";

import { SIGNS } from "../round/round";
import { ABOUT_PATH } from "./aboutPath";
import { BoxedSign } from "./BoxedSign";
import { browserOnly } from "./browserOnly";
import { CurrentRound, FetchingRound } from "./CurrentRound";
import { OpenedCoupons } from "./OpenedCoupons";
import { PageHead } from "./PageHead";
import { TextLink } from "./TextLink";

const BrowserCurrentRound = browserOnly(CurrentRound);
const BrowserOpenedCoupons = browserOnly(OpenedCoupons);

export function StartPage() {
    return (
        <main>
            <PageHead
                title="Stryket – jämför era förslag till Stryktipset"
                description="Skapa en kupong för veckans omgång, dela länken och jämför era förslag match för match. Gratis och utan konto."
                searchablePath="/"
            />
            <header class="flex items-center gap-2.5">
                <img src="/icon.svg" alt="" class="size-9" />
                <h1 class="text-2xl/7 font-bold">Stryket</h1>
            </header>
            <SampleMatch />
            <p class="mt-5">
                Tippa Stryktipset tillsammans. Skapa en kupong, dela länken och jämför era förslag
                match för match.
            </p>
            <section class="mt-6">
                <BrowserCurrentRound fallback={<FetchingRound />} />
            </section>
            <BrowserOpenedCoupons />
            <p class="mt-10">
                <TextLink href={ABOUT_PATH}>Om Stryket</TextLink>
            </p>
        </main>
    );
}

/** A match with a pick, large, to show what this is about. */
function SampleMatch() {
    return (
        <div aria-hidden="true" class="mt-5 grid grid-cols-3 gap-2">
            <For each={SIGNS}>
                {(sign) => (
                    <span class={["aspect-square", sign === "X" ? "sign-box-picked" : "sign-box"]}>
                        <BoxedSign large sign={sign} picked={sign === "X"} />
                    </span>
                )}
            </For>
        </div>
    );
}
