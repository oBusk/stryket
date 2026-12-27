import type { ChipLook } from "../coupon/proposal";

/** Light enough for dark text, and none of them red, which is yours. */
const COLORS = ["bg-chip-0", "bg-chip-1", "bg-chip-2", "bg-chip-3", "bg-chip-4", "bg-chip-5"];

/** Stands for a participant, the same way everywhere on the coupon. */
export function Chip(props: {
    look: ChipLook;
    /**
     * Whether the full name is next to it. The label is then only drawn, and isn't part of the
     * text that is read out, searched and copied.
     */
    decorative?: boolean;
}) {
    return (
        <span
            aria-hidden={props.decorative ? "true" : undefined}
            data-label={props.decorative ? props.look.label : undefined}
            class={[
                "rounded-full px-1 text-center text-sm/5 font-semibold wrap-anywhere",
                props.look.color === "yours"
                    ? "bg-box text-you"
                    : `text-on-chip ${COLORS[props.look.color % COLORS.length]}`,
                { "before:content-[attr(data-label)]": props.decorative },
            ]}
        >
            {!props.decorative && props.look.label}
        </span>
    );
}
