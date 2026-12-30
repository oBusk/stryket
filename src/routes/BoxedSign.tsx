import { Show } from "solid-js";

import type { Sign } from "../round/round";

/**
 * A sign on the coupon, for a `sign-box`. A picked one has the pencil stroke across it, behind
 * everything in the box, so that it can be large and still leave that readable.
 *
 * Takes no `children` until there is a Solid release after 2.0.6. They would share one effect, and
 * when the connection to the coupon has failed, Solid connects again if anything it reads changes:
 * https://github.com/oBusk/stryket/issues/41#issuecomment-8217467701
 */
export function BoxedSign(props: {
    sign: Sign;
    picked: boolean;
    /** Whether the sign takes up the whole box, as in the picture on the start page. */
    large?: boolean;
}) {
    return (
        <span
            class={[
                "relative grid shrink-0 place-items-center font-bold",
                props.large ? "size-full text-8xl/none" : "h-9 w-7 text-3xl/none",
            ]}
        >
            <Show when={props.picked}>
                <span
                    data-testid="pencil-stroke"
                    aria-hidden="true"
                    class={[
                        "absolute -z-1 pencil-stroke",
                        props.large ? "inset-0 delay-300 duration-500" : "-inset-x-5 -inset-y-4",
                    ]}
                />
            </Show>
            {props.sign}
        </span>
    );
}
