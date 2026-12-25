import { clientOnly } from "@solidjs/web";
import type { Component } from "solid-js";

/**
 * A component that the server leaves to the browser, showing `fallback` in its place. The free
 * plan allows 10 ms of CPU per request, so the server renders only the frame, see
 * docs/proof-findings.md.
 *
 * The component is part of the page's own script. Importing it separately would add a download
 * that can fail, and `clientOnly` then shows the fallback forever.
 */
export function browserOnly<T extends Component<any>>(component: T) {
    return clientOnly(async () => ({ default: component }));
}
