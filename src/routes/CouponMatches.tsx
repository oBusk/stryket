import { createMemo, createUniqueId, For, Show } from "solid-js";

import { shortNames } from "../coupon/names";
import { isAgreed, type Pick, type ShownProposal } from "../coupon/proposal";
import { type Match, type RoundOdds, type Sign, SIGNS } from "../round/round";

const oddsFormat = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/** What you are called on the buttons, instead of your name. */
const YOU = "Du";

/** What one person has picked for a match, and what they are called on the buttons. */
interface Vote {
    name: string;
    shortName: string;
    isYou: boolean;
    pick: Pick;
}

export function CouponMatches(props: {
    matches: Match[];
    odds: RoundOdds;
    /** Missing until you have chosen a name. */
    yours?: ShownProposal;
    /** In the order they joined. */
    others: ShownProposal[];
    locked: boolean;
    onTap: (match: number, sign: Sign) => void;
    /** Tries again to save a pick that failed. */
    onRetry: (match: number) => void;
}) {
    /** You first, and then the others in the order they joined. */
    function votesOn(match: number): Vote[] {
        const everyone = [
            { name: YOU, isYou: true, pick: props.yours?.pickOf(match) ?? [] },
            ...props.others.map(({ name, pickOf }) => ({
                name,
                isYou: false,
                pick: pickOf(match),
            })),
        ];
        // Including "Du", so that nobody else is shortened to that.
        const short = shortNames(everyone.map(({ name }) => name));
        return everyone.map((person, index) => ({ ...person, shortName: short[index] }));
    }

    return (
        <For each={props.matches}>
            {(match) => {
                const headingId = createUniqueId();
                const votes = createMemo(() => votesOn(match.number));
                return (
                    <article class="-mx-4 border-b border-line px-4 py-3">
                        <div class="flex items-baseline justify-between gap-2">
                            <h2 id={headingId} class="text-lg font-semibold">
                                {match.number}. {match.home} – {match.away}
                            </h2>
                            {/* In the same place, so that saving never moves the buttons of a
                                match that everyone agrees on. */}
                            <div class="grid shrink-0 text-sm *:col-start-1 *:row-start-1">
                                {/* Always takes up its space, or it could wrap the heading. */}
                                <span
                                    class={[
                                        "rounded-full bg-highlight px-2 font-semibold text-on-highlight",
                                        { invisible: !isAgreed(votes().map(({ pick }) => pick)) },
                                    ]}
                                >
                                    Alla eniga
                                </span>
                                <Show when={props.yours?.statusOf(match.number) === "saving"}>
                                    {/* Most saves are done before this appears. */}
                                    <span class="bg-page text-right transition-opacity delay-1000 duration-0 starting:opacity-0">
                                        Sparar …
                                    </span>
                                </Show>
                            </div>
                        </div>
                        <ul aria-labelledby={headingId} class="mt-2 grid grid-cols-3 gap-1.5">
                            <For each={SIGNS}>
                                {(sign) => (
                                    <li class="grid">
                                        <SignButton
                                            sign={sign}
                                            chosen={
                                                props.yours?.pickOf(match.number).includes(sign) ??
                                                false
                                            }
                                            odds={props.odds[match.number]?.odds?.[sign]}
                                            svenskaFolket={
                                                props.odds[match.number]?.svenskaFolket?.[sign]
                                            }
                                            disabled={props.locked}
                                            votes={votes()}
                                            onTap={() => props.onTap(match.number, sign)}
                                        />
                                    </li>
                                )}
                            </For>
                        </ul>
                        <Show when={props.yours?.statusOf(match.number) === "failed"}>
                            <div
                                role="alert"
                                class="mt-2 flex items-center justify-between gap-2 font-semibold text-warning"
                            >
                                Inte sparat
                                <button
                                    type="button"
                                    onClick={() => props.onRetry(match.number)}
                                    class="rounded-lg bg-button px-4 py-2"
                                >
                                    Försök igen
                                </button>
                            </div>
                        </Show>
                        <Show when={props.yours?.statusOf(match.number) === "refused"}>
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

/** One sign of a match, with who picked it and what Svenska Spel has published about it. */
function SignButton(props: {
    sign: Sign;
    chosen: boolean;
    odds?: number;
    svenskaFolket?: number;
    disabled: boolean;
    /** Everyone's for the match, also those with other signs. */
    votes: Vote[];
    onTap: () => void;
}) {
    const voters = createMemo(() => props.votes.filter(({ pick }) => pick.includes(props.sign)));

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
            <Show when={voters().length > 0}>
                <span class="sr-only">
                    {`Röster: ${voters()
                        .map(({ name }) => name)
                        .join(", ")}`}
                </span>
            </Show>
            {/* Never what a finger is on, or a tap would be lost when a live update replaces the
                vote under it. Two lines are enough for five people with short names. */}
            <span
                aria-hidden="true"
                class="pointer-events-none my-1 grid min-h-10.5 *:col-start-1 *:row-start-1"
            >
                {/* Takes up the space that is needed if everyone picks this sign, so that the
                    matches stay in place when someone does. */}
                <VoteBadges votes={props.votes} class="invisible" />
                <VoteBadges votes={voters()} />
            </span>
            {/* Takes up its space before it's known, so that the matches stay in place when it
                arrives. On a narrow phone that is two lines. */}
            <span class={["text-sm", { invisible: props.svenskaFolket === undefined }]}>
                {props.svenskaFolket ?? 99} % av folket
            </span>
            <Show when={props.svenskaFolket !== undefined}>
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

function VoteBadges(props: { votes: Vote[]; class?: string }) {
    return (
        <span class={["flex flex-wrap content-start gap-0.5", props.class]}>
            <For each={props.votes}>
                {(vote) => (
                    <span
                        class={[
                            "rounded-xl px-1 text-sm font-semibold wrap-anywhere",
                            vote.isYou ? "bg-highlight text-on-highlight" : "bg-button text-ink",
                        ]}
                    >
                        {vote.shortName}
                    </span>
                )}
            </For>
        </span>
    );
}
