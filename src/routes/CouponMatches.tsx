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

    const hasOdds = () =>
        Object.values(props.odds).some(({ odds, svenskaFolket }) => odds ?? svenskaFolket);

    return (
        <>
            {/* Takes up its space before there are any, like the numbers it is about. */}
            <p class={["mt-3 text-sm", { invisible: !hasOdds() }]}>
                Under rutorna står oddsen och Svenska folkets andel.
            </p>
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
            <span class="relative isolate flex w-full grow items-center gap-1.5 overflow-hidden rounded-sm bg-box pt-1 pr-1 pb-2 pl-1.5 group-disabled:bg-box/50 forced-colors:border">
                <span class="relative grid h-9 w-8 shrink-0 place-items-center text-3xl/none font-bold">
                    {props.sign}
                    <Show when={props.chosen}>
                        <span
                            data-testid="pencil-stroke"
                            aria-hidden="true"
                            class="absolute -inset-1.5 pencil-stroke"
                        />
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
                    vote under it. On a phone, five people with short names need three lines. */}
                <span
                    aria-hidden="true"
                    class="pointer-events-none grid min-h-13.5 min-w-0 grow items-center *:col-start-1 *:row-start-1 sm:min-h-9"
                >
                    {/* Takes up the space that is needed if everyone picks this sign, so that the
                        matches stay in place when someone does. */}
                    <VoteNames votes={props.votes} class="invisible" />
                    <VoteNames votes={voters()} />
                </span>
                <Show when={props.svenskaFolket !== undefined}>
                    <span
                        data-testid="svenska-folket-bar"
                        class="absolute bottom-0 left-0 h-1 bg-print"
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

function VoteNames(props: { votes: Vote[]; class?: string }) {
    return (
        <span class={["flex flex-wrap gap-x-1.5 text-sm/4.5 font-semibold", props.class]}>
            <For each={props.votes}>
                {(vote) => (
                    <span class={["wrap-anywhere", vote.isYou ? "text-pencil" : "text-lead"]}>
                        {vote.shortName}
                    </span>
                )}
            </For>
        </span>
    );
}
