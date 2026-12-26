import { createSignal, onSettled } from "solid-js";

import { hasClosed } from "./round";

/**
 * Whether the deadline has passed by the device's clock, also when that happens with the page
 * open. False on the server and until the page has hydrated, so that both render the same.
 */
export function createClosed(closesAt: () => string): () => boolean {
    const [closed, setClosed] = createSignal(false);

    onSettled(() => {
        const check = () => setClosed(hasClosed(closesAt()));
        check();
        // Not one long timer: those stand still while a phone sleeps, and can't wait for weeks.
        const timer = setInterval(check, 1_000);
        return () => clearInterval(timer);
    });

    return closed;
}
