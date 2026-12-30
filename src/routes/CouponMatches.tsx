import { createUniqueId, For, Show } from "solid-js";

import type { ShownParticipant } from "../coupon/participants";
import { isAgreed, type ShownProposal } from "../coupon/proposal";
import { type Match, type MatchOdds, type RoundOdds, type Sign, SIGNS } from "../round/round";
import { BoxedSign } from "./BoxedSign";
import { Chip } from "./Chip";

const oddsFormat = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/**
 * The matches, which never move while they can be tapped, or a tap could land on another one than
 * was meant. What can appear later has its space reserved, or is drawn on top of something.
 *
 * There are two exceptions, where the room for chips would have to be larger for everyone: when
 * people with similar names join on a phone, and when a fifth person joins on one that is only
 * 320 px wide.
 */
export function CouponMatches(props: {
    matches: Match[];
    odds: RoundOdds;
    /** Missing until you have chosen a name. */
    yours?: ShownProposal;
    /** Yours first, and then the others' in the order they joined. */
    proposals: ShownProposal[];
    locked: boolean;
    onTap: (match: number, sign: Sign) => void;
    /** Tries again to save a pick that failed. */
    onRetry: (match: number) => void;
}) {
    return (
        <>
            <NumbersExplanation odds={props.odds} />
            <For each={props.matches}>
                {(match) => {
                    const headingId = createUniqueId();
                    return (
                        <article class="relative mt-6">
                            <div class="flex items-baseline justify-between gap-2">
                                <h2 id={headingId} class="text-lg/6 font-semibold">
                                    {match.number}. {match.home} – {match.away}
                                </h2>
                                {/* In the same place, so that saving never moves the buttons of a
                                    match that everyone agrees on. */}
                                <div class="grid shrink-0 text-sm *:col-start-1 *:row-start-1">
                                    {/* Always takes up its space, or it could wrap the heading. */}
                                    <span
                                        class={[
                                            "rounded-sm border-2 border-print px-1.5 font-semibold",
                                            {
                                                invisible: !isAgreed(
                                                    props.proposals.map(({ pickOf }) =>
                                                        pickOf(match.number),
                                                    ),
                                                ),
                                            },
                                        ]}
                                    >
                                        Alla eniga
                                    </span>
                                    <Show when={props.yours?.statusOf(match.number) === "saving"}>
                                        {/* Most saves are done before this appears. */}
                                        <span class="bg-sheet text-right transition-opacity delay-1000 duration-0 starting:opacity-0">
                                            Sparar …
                                        </span>
                                    </Show>
                                </div>
                            </div>
                            <ul aria-labelledby={headingId} class="mt-1.5 grid grid-cols-3 gap-2">
                                <For each={SIGNS}>
                                    {(sign) => (
                                        <li class="grid">
                                            <SignButton
                                                sign={sign}
                                                chosen={
                                                    props.yours
                                                        ?.pickOf(match.number)
                                                        .includes(sign) ?? false
                                                }
                                                odds={props.odds[match.number]?.odds?.[sign]}
                                                svenskaFolket={
                                                    props.odds[match.number]?.svenskaFolket?.[sign]
                                                }
                                                disabled={props.locked}
                                                everyone={props.proposals.map(
                                                    ({ participant }) => participant,
                                                )}
                                                voters={props.proposals
                                                    .filter(({ pickOf }) =>
                                                        pickOf(match.number).includes(sign),
                                                    )
                                                    .map(({ participant }) => participant)}
                                                onTap={() => props.onTap(match.number, sign)}
                                            />
                                        </li>
                                    )}
                                </For>
                            </ul>
                            <Show when={props.yours?.statusOf(match.number) === "failed"}>
                                {/* On top of the numbers, which matter less for now. */}
                                <div
                                    role="alert"
                                    class="absolute inset-x-0 top-full -mt-5.5 flex items-center justify-between gap-2 bg-sheet font-semibold text-warning"
                                >
                                    Inte sparat
                                    <button
                                        type="button"
                                        onClick={() => props.onRetry(match.number)}
                                        class="button-plain py-1"
                                    >
                                        Försök igen
                                    </button>
                                </div>
                            </Show>
                            <Show when={props.yours?.statusOf(match.number) === "refused"}>
                                {/* In the space before the next match, since it stays there. */}
                                <p
                                    role="alert"
                                    class="absolute inset-x-0 top-full text-sm/6 font-semibold text-warning"
                                >
                                    Ändringen kom för sent och togs bort.
                                </p>
                            </Show>
                        </article>
                    );
                }}
            </For>
        </>
    );
}

const NUMBERS = ["odds", "svenskaFolket"] as const satisfies (keyof MatchOdds)[];
const NUMBER_NAMES = { odds: "oddsen", svenskaFolket: "Svenska folkets andel" };

/** Says what stands under the boxes, once instead of at every number. */
function NumbersExplanation(props: { odds: RoundOdds }) {
    /** Both are missing until they are published, and the odds again a few weeks after the round. */
    const published = () =>
        NUMBERS.filter((number) => Object.values(props.odds).some((match) => match[number]));
    const explain = (numbers: readonly (keyof MatchOdds)[]) =>
        `Under rutorna står ${numbers.map((number) => NUMBER_NAMES[number]).join(" och ")}.`;

    return (
        <p class="mt-3 grid text-sm *:col-start-1 *:row-start-1">
            {/* Takes up the space that is needed for both, so that the matches stay in place when
                they arrive. */}
            <span class="invisible">{explain(NUMBERS)}</span>
            <Show when={published().length > 0}>
                <span>{explain(published())}</span>
            </Show>
        </p>
    );
}

/** One sign of a match, with who picked it and what Svenska Spel has published about it. */
function SignButton(props: {
    sign: Sign;
    chosen: boolean;
    odds?: number;
    svenskaFolket?: number;
    disabled: boolean;
    /** Everyone on the coupon, also those who picked something else or nothing. */
    everyone: ShownParticipant[];
    /** Those who picked the sign, in the same order. */
    voters: ShownParticipant[];
    onTap: () => void;
}) {
    return (
        <button
            type="button"
            disabled={props.disabled}
            aria-pressed={props.chosen ? "true" : "false"}
            onClick={() => props.onTap()}
            class="group flex w-full cursor-pointer touch-manipulation flex-col text-left disabled:cursor-default"
        >
            <span
                class={[
                    "flex w-full grow items-center gap-1 pt-1 pr-1 pb-2 pl-1.5",
                    props.chosen ? "sign-box-picked" : "sign-box",
                ]}
            >
                {/* The rest of the box isn't passed as `children`, or a failed connection to the coupon
                    is retried when the odds arrive: https://github.com/solidjs/solid/issues/5566 */}
                <BoxedSign sign={props.sign} picked={props.chosen} />
                <Show when={props.voters.length > 0}>
                    <span class="sr-only">
                        {`Röster: ${props.voters.map(({ name }) => name).join(", ")}`}
                    </span>
                </Show>
                {/* Never what a finger is on, or a tap would be lost when a live update replaces
                    the vote under it. Always has room for three lines, which is what five people
                    can need, so that the matches stay in place when someone joins. */}
                <span
                    aria-hidden="true"
                    class="pointer-events-none grid min-h-16 min-w-0 grow items-center *:col-start-1 *:row-start-1"
                >
                    {/* Takes up the space that is needed if everyone picks this sign, so that the
                        matches stay in place when someone does. */}
                    <Chips participants={props.everyone} class="invisible" />
                    <Chips participants={props.voters} />
                </span>
                <Show when={props.svenskaFolket !== undefined}>
                    <span
                        data-testid="svenska-folket-bar"
                        class="absolute bottom-0 left-0 h-1 bg-current"
                        style={{ width: `${props.svenskaFolket}%` }}
                    />
                </Show>
            </span>
            {/* What Svenska Spel has published. It takes up its space before it's known, so that
                the matches stay in place when it arrives. */}
            <span class="flex h-6 w-full items-end px-1 text-sm tabular-nums">
                <Show when={props.odds}>{(odds) => <span>{oddsFormat.format(odds())}</span>}</Show>
                <Show when={props.svenskaFolket !== undefined}>
                    <span class="ml-auto">
                        {props.svenskaFolket} %<span class="sr-only"> av folket</span>
                    </span>
                </Show>
            </span>
        </button>
    );
}

function Chips(props: { participants: ShownParticipant[]; class?: string }) {
    return (
        <span class={["flex flex-wrap gap-0.5", props.class]}>
            <For each={props.participants}>
                {(participant) => <Chip participant={participant} />}
            </For>
        </span>
    );
}
