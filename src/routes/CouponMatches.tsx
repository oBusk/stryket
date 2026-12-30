import { createMemo, createUniqueId, For, Show } from "solid-js";

import { type ChipLook, type ShownParticipant, YOUR_CHIP } from "../coupon/chips";
import { isAgreed, type Pick } from "../coupon/proposal";
import { type Match, type MatchOdds, type RoundOdds, type Sign, SIGNS } from "../round/round";
import { Chip } from "./Chip";

const oddsFormat = new Intl.NumberFormat("sv-SE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

/** What one person has picked for a match, and how they are shown on the buttons. */
interface Vote {
    /** What screen readers say. */
    name: string;
    chip: ChipLook;
    pick: Pick;
}

export function CouponMatches(props: {
    matches: Match[];
    odds: RoundOdds;
    /** Missing until you have chosen a name. */
    yours?: ShownParticipant;
    /** In the order they joined. */
    others: ShownParticipant[];
    locked: boolean;
    onTap: (match: number, sign: Sign) => void;
    /** Tries again to save a pick that failed. */
    onRetry: (match: number) => void;
}) {
    /** You first, and then the others in the order they joined. */
    function votesOn(match: number): Vote[] {
        return [
            { name: YOUR_CHIP.label, chip: YOUR_CHIP, pick: props.yours?.pickOf(match) ?? [] },
            ...props.others.map(({ name, chip, pickOf }) => ({ name, chip, pick: pickOf(match) })),
        ];
    }

    return (
        <>
            <NumbersExplanation odds={props.odds} />
            <For each={props.matches}>
                {(match) => {
                    const headingId = createUniqueId();
                    const votes = createMemo(() => votesOn(match.number));
                    return (
                        <article class="mt-6">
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
                                                    votes().map(({ pick }) => pick),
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
                                        class="button-plain py-1.5"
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
            class="group flex w-full cursor-pointer touch-manipulation flex-col text-left disabled:cursor-default"
        >
            {/* What people have picked. A locked box is no longer white, as nobody can mark it. */}
            <span
                class={[
                    "relative isolate flex w-full grow items-center gap-1 overflow-hidden rounded-sm pt-1 pr-1 pb-2 pl-1.5 transition-colors duration-100 forced-colors:border",
                    props.chosen ? "bg-print text-on-print" : "bg-box group-disabled:bg-box/50",
                ]}
            >
                <Show when={props.chosen}>
                    {/* Behind the sign and the names, so that it can be large and still leave them
                        readable. */}
                    <span
                        data-testid="pencil-stroke"
                        aria-hidden="true"
                        class="absolute top-0.5 bottom-1.5 left-5 -z-1 w-18 -translate-x-1/2 pencil-stroke"
                    />
                </Show>
                <span class="grid h-9 w-7 shrink-0 place-items-center text-3xl/none font-bold">
                    {props.sign}
                </span>
                <Show when={voters().length > 0}>
                    <span class="sr-only">
                        {`Röster: ${voters()
                            .map(({ name }) => name)
                            .join(", ")}`}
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
                    <VoteChips votes={props.votes} class="invisible" />
                    <VoteChips votes={voters()} />
                </span>
                <Show when={props.svenskaFolket !== undefined}>
                    <span
                        data-testid="svenska-folket-bar"
                        class={[
                            "absolute bottom-0 left-0 h-1",
                            props.chosen ? "bg-on-print" : "bg-print",
                        ]}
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

function VoteChips(props: { votes: Vote[]; class?: string }) {
    return (
        <span class={["flex flex-wrap gap-0.5", props.class]}>
            <For each={props.votes}>{(vote) => <Chip look={vote.chip} />}</For>
        </span>
    );
}
