import { Show } from "solid-js";

/** Says what went wrong in a form, if anything did. */
export function Problem(props: { text: string }) {
    return (
        <Show when={props.text}>
            <p role="alert" class="mt-2 font-semibold text-warning">
                {props.text}
            </p>
        </Show>
    );
}
