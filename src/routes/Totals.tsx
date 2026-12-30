import { createMemo, createUniqueId, For, Show } from "solid-js";

import { type ShownProposal, totalsOf } from "../coupon/proposal";
import type { Round } from "../round/round";
import { Chip } from "./Chip";

const numberFormat = new Intl.NumberFormat("sv-SE");

/**
 * What a proposal adds up to, like "48 rader 48 kr 11 av 13 matcher", and whether that includes
 * something the others can't see.
 */
export function TotalsText(props: {
    proposal: ShownProposal;
    round: Round;
    /**
     * Whether the warning is drawn on top of the end of the line if there is no room after it, so
     * that it never takes up a line of its own.
     */
    warnOnTop?: boolean;
}) {
    const totals = createMemo(() => {
        const { matches, rowPrice } = props.round;
        return totalsOf(
            matches.map(({ number }) => props.proposal.pickOf(number)),
            rowPrice,
        );
    });

    const unsaved = () =>
        props.round.matches.some(({ number }) => props.proposal.statusOf(number) === "failed");

    return (
        <p class="relative flex flex-wrap gap-x-4 text-sm">
            <span>
                <b>{numberFormat.format(totals().rows)}</b> {totals().rows === 1 ? "rad" : "rader"}
            </span>{" "}
            <span>
                <b>{numberFormat.format(totals().cost)}</b> kr
            </span>{" "}
            <span>
                <b>{totals().picked}</b> av {props.round.matches.length} matcher
            </span>
            <Show when={unsaved()}>
                {" "}
                <strong
                    class={[
                        "text-warning",
                        { "absolute right-0 bottom-0 bg-sheet pl-3": props.warnOnTop },
                    ]}
                >
                    Inte sparat
                </strong>
            </Show>
        </p>
    );
}

/** Everyone on the coupon, with what their proposals add up to. */
export function ParticipantList(props: {
    /** Missing until you have chosen a name. */
    yours?: ShownProposal;
    /** Yours first, and then the others' in the order they joined. */
    proposals: ShownProposal[];
    round: Round;
    /** Whether the coupon is locked, so that nobody can be changed. */
    locked: boolean;
    onEdit: (participantId: string) => void;
}) {
    const headingId = createUniqueId();

    return (
        <Show when={props.proposals.length > 0}>
            <section aria-labelledby={headingId} class="mt-10 pb-4">
                <h2 id={headingId} class="text-2xl/7 font-bold">
                    Deltagare
                </h2>
                <ul class="mt-3 chip-rows gap-x-2 gap-y-4">
                    <For each={props.proposals} keyed={({ participant }) => participant.id}>
                        {(proposal) => (
                            <li class="col-span-full grid grid-cols-subgrid items-center">
                                <Chip decorative participant={proposal().participant} />
                                <div>
                                    <p class="font-semibold wrap-anywhere text-lead">
                                        {proposal().participant.name}
                                        {proposal().participant.id ===
                                            props.yours?.participant.id && " (du)"}
                                    </p>{" "}
                                    <TotalsText proposal={proposal()} round={props.round} />
                                </div>
                                <Show when={!props.locked}>
                                    <button
                                        type="button"
                                        aria-label={`Ändra ${proposal().participant.name}`}
                                        onClick={() => props.onEdit(proposal().participant.id)}
                                        class="button-plain p-2.5"
                                    >
                                        <svg
                                            aria-hidden="true"
                                            viewBox="0 0 24 24"
                                            class="size-5 fill-none stroke-current stroke-2"
                                        >
                                            <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />
                                        </svg>
                                    </button>
                                </Show>
                            </li>
                        )}
                    </For>
                </ul>
            </section>
        </Show>
    );
}
