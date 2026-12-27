/** Light enough for dark text, and none of them red, which is yours. */
const COLORS = ["bg-chip-0", "bg-chip-1", "bg-chip-2", "bg-chip-3", "bg-chip-4", "bg-chip-5"];

/** A person's short name, in the colour they have everywhere on the coupon. */
export function Chip(props: {
    label: string;
    /** Counted in the order they joined. Missing for you, who are always the red one. */
    color?: number;
    /** Whether the full name is next to it, so that the label isn't read out as well. */
    decorative?: boolean;
}) {
    return (
        <span
            aria-hidden={props.decorative ? "true" : undefined}
            data-label={props.label}
            class={[
                "rounded-full px-1 text-center text-sm/5 font-semibold wrap-anywhere",
                props.color === undefined
                    ? "bg-box text-pencil"
                    : `text-on-chip ${COLORS[props.color % COLORS.length]}`,
                { "before:content-[attr(data-label)]": props.decorative },
            ]}
        >
            {!props.decorative && props.label}
        </span>
    );
}
