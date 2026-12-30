import type { ParentProps } from "solid-js";

/** A link within or as text, for what isn't an action. */
export function TextLink(props: ParentProps<{ href: string }>) {
    return (
        <a href={props.href} class="font-semibold underline">
            {props.children}
        </a>
    );
}
