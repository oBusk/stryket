import { createMemo, createUniqueId, For, Show } from "solid-js";

import { type ShownProposal, totalsOf } from "../coupon/proposal";
import type { Round } from "../round/round";

const numberFormat = new Intl.NumberFormat("sv-SE");

/**
 * What a proposal adds up to, like "48 rader · 48 kr · 11 av 13 matcher", and whether that
 * includes something the others can't see.
 */
export function TotalsText(props: { proposal: ShownProposal; round: Round }) {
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
        <p class="text-sm">
            {`${numberFormat.format(totals().rows)} ${totals().rows === 1 ? "rad" : "rader"} · ` +
                `${numberFormat.format(totals().cost)} kr · ` +
                `${totals().picked} av ${props.round.matches.length} matcher`}
            <Show when={unsaved()}>
                {" · "}
                <strong>Inte sparat</strong>
            </Show>
        </p>
    );
}

/** Everyone on the coupon, with what their proposals add up to. */
export function ParticipantList(props: {
    /** Missing until you have chosen a name. */
    yours?: ShownProposal;
    /** In the order they joined. */
    others: ShownProposal[];
    round: Round;
    /** Whether the coupon is locked, so that nobody can be changed. */
    locked: boolean;
    onEdit: (participantId: string) => void;
}) {
    const headingId = createUniqueId();
    /** You first, as on the buttons. */
    const everyone = () => (props.yours ? [props.yours, ...props.others] : props.others);

    return (
        <Show when={everyone().length > 0}>
            <section aria-labelledby={headingId} class="py-4">
                <h2 id={headingId} class="text-xl font-bold">
                    Deltagare
                </h2>
                <ul class="mt-2 grid gap-2">
                    <For each={everyone()} keyed={({ id }) => id}>
                        {(proposal) => (
                            <li class="flex items-center justify-between gap-2">
                                <div>
                                    <p class="font-semibold wrap-anywhere">
                                        {proposal().name}
                                        {proposal().id === props.yours?.id && " (du)"}
                                    </p>{" "}
                                    <TotalsText proposal={proposal()} round={props.round} />
                                </div>
                                <Show when={!props.locked}>
                                    <button
                                        type="button"
                                        aria-label={`Ändra ${proposal().name}`}
                                        onClick={() => props.onEdit(proposal().id)}
                                        class="shrink-0 rounded-lg bg-button p-3"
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
