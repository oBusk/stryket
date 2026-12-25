import { For, Show } from "solid-js";

import { type Match, type Sign, SIGNS } from "../round/round";

const oddsFormat = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

export default function CouponMatches(props: { matches: Match[] }) {
    return (
        <For each={props.matches}>
            {(match) => (
                <article class="-mx-4 border-b border-line px-4 py-3">
                    <h2 class="text-lg font-semibold">
                        {match.number}. {match.home} – {match.away}
                    </h2>
                    <ul class="mt-2 grid grid-cols-3 gap-1.5">
                        <For each={SIGNS}>
                            {(sign) => (
                                <SignBox
                                    sign={sign}
                                    odds={match.odds?.[sign]}
                                    svenskaFolket={match.svenskaFolket?.[sign]}
                                />
                            )}
                        </For>
                    </ul>
                </article>
            )}
        </For>
    );
}

/** One sign of a match, with what Svenska Spel has published about it. */
function SignBox(props: { sign: Sign; odds?: number; svenskaFolket?: number }) {
    return (
        <li class="relative flex min-h-20 flex-col justify-between overflow-hidden rounded-md border-2 border-line px-2 py-1.5">
            <div class="flex items-baseline justify-between">
                <span class="text-2xl font-bold">{props.sign}</span>
                <Show when={props.odds}>
                    {(odds) => <span class="text-sm">{oddsFormat.format(odds())}</span>}
                </Show>
            </div>
            <Show when={props.svenskaFolket !== undefined}>
                <span class="text-sm">{props.svenskaFolket} % av folket</span>
                <span
                    data-testid="svenska-folket-bar"
                    class="absolute bottom-0 left-0 h-1 bg-brand"
                    style={{ width: `${props.svenskaFolket}%` }}
                />
            </Show>
        </li>
    );
}
