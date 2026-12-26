import { createUniqueId, For, Show } from "solid-js";

import type { Picks } from "../coupon/createPicks";
import type { Participant } from "../coupon/proposal";
import { type Match, type Sign, SIGNS } from "../round/round";

const oddsFormat = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

export function CouponMatches(props: {
    matches: Match[];
    picks: Picks;
    /** The participants other than you. */
    others: Participant[];
    locked: boolean;
    onTap: (match: number, sign: Sign) => void;
}) {
    return (
        <For each={props.matches}>
            {(match) => {
                const headingId = createUniqueId();
                return (
                    <article class="-mx-4 border-b border-line px-4 py-3">
                        <div class="flex items-baseline justify-between gap-2">
                            <h2 id={headingId} class="text-lg font-semibold">
                                {match.number}. {match.home} – {match.away}
                            </h2>
                            <Show when={props.picks.statusOf(match.number) === "saving"}>
                                {/* Most saves are done before this appears. */}
                                <span class="shrink-0 text-sm transition-opacity delay-1000 duration-0 starting:opacity-0">
                                    Sparar …
                                </span>
                            </Show>
                        </div>
                        <ul aria-labelledby={headingId} class="mt-2 grid grid-cols-3 gap-1.5">
                            <For each={SIGNS}>
                                {(sign) => (
                                    <li class="grid">
                                        <SignButton
                                            sign={sign}
                                            chosen={props.picks.pickOf(match.number).includes(sign)}
                                            odds={match.odds?.[sign]}
                                            svenskaFolket={match.svenskaFolket?.[sign]}
                                            disabled={props.locked}
                                            onTap={() => props.onTap(match.number, sign)}
                                        />
                                    </li>
                                )}
                            </For>
                        </ul>
                        <Show when={picksText(props.others, match.number)}>
                            {(text) => <p class="mt-2 text-sm wrap-anywhere">{text()}</p>}
                        </Show>
                        <Show when={props.picks.statusOf(match.number) === "failed"}>
                            <div
                                role="alert"
                                class="mt-2 flex items-center justify-between gap-2 font-semibold text-warning"
                            >
                                Inte sparat
                                <button
                                    type="button"
                                    onClick={() => props.picks.retry(match.number)}
                                    class="rounded-lg bg-button px-4 py-2"
                                >
                                    Försök igen
                                </button>
                            </div>
                        </Show>
                        <Show when={props.picks.statusOf(match.number) === "refused"}>
                            <p role="alert" class="mt-2 font-semibold text-warning">
                                Ändringen kom för sent och togs bort.
                            </p>
                        </Show>
                    </article>
                );
            }}
        </For>
    );
}

/** Says what each participant has picked for the match, like "Bo 1X · Cia 2". */
function picksText(participants: Participant[], match: number): string {
    return participants
        .filter(({ picks }) => picks[match])
        .map(({ name, picks }) => `${name} ${picks[match].join("")}`)
        .join(" · ");
}

/** One sign of a match, with what Svenska Spel has published about it. */
function SignButton(props: {
    sign: Sign;
    chosen: boolean;
    odds?: number;
    svenskaFolket?: number;
    disabled: boolean;
    onTap: () => void;
}) {
    return (
        <button
            type="button"
            disabled={props.disabled}
            aria-pressed={props.chosen ? "true" : "false"}
            onClick={() => props.onTap()}
            class={[
                "relative flex min-h-20 touch-manipulation flex-col justify-between overflow-hidden rounded-md border-2 px-2 py-1.5 text-left",
                props.chosen ? "border-brand bg-brand text-on-brand" : "border-line",
            ]}
        >
            <span class="flex w-full items-baseline justify-between">
                <span class="text-2xl font-bold">
                    {props.sign}
                    <Show when={props.chosen}>
                        <span aria-hidden="true" class="ml-1 text-lg">
                            ✓
                        </span>
                    </Show>
                </span>
                <Show when={props.odds}>
                    {(odds) => <span class="text-sm">{oddsFormat.format(odds())}</span>}
                </Show>
            </span>
            <Show when={props.svenskaFolket !== undefined}>
                <span class="text-sm">{props.svenskaFolket} % av folket</span>
                <span
                    data-testid="svenska-folket-bar"
                    class={[
                        "absolute bottom-0 left-0 h-1",
                        props.chosen ? "bg-on-brand" : "bg-brand",
                    ]}
                    style={{ width: `${props.svenskaFolket}%` }}
                />
            </Show>
        </button>
    );
}
