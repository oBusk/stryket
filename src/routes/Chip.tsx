import type { ShownParticipant } from "../coupon/participants";

/** Light enough for dark text, and none of them red, like the pencil stroke behind them. */
const COLORS = ["bg-chip-0", "bg-chip-1", "bg-chip-2", "bg-chip-3", "bg-chip-4", "bg-chip-5"];

/**
 * Stands for a participant, the same way everywhere on the coupon. The corners are only as round
 * as one line needs, or they would cut off long initials that take several.
 */
export function Chip(props: {
    participant: ShownParticipant;
    /**
     * Whether the full name is next to it. The initials are then only drawn, and aren't part of
     * the text that is read out, searched and copied.
     */
    decorative?: boolean;
}) {
    return (
        <span
            aria-hidden={props.decorative ? "true" : undefined}
            data-initials={props.decorative ? props.participant.initials : undefined}
            class={[
                "justify-self-start rounded-xl px-1 text-center text-sm/5 font-semibold wrap-anywhere text-on-chip",
                COLORS[props.participant.place % COLORS.length],
                { "before:content-[attr(data-initials)]": props.decorative },
            ]}
        >
            {!props.decorative && props.participant.initials}
        </span>
    );
}
