import { createEffect, createSignal, Show } from "solid-js";

import { couponPath } from "./couponPath";

const MESSAGE_MS = 4_000;

/** Opens the device's share menu for a coupon, or copies its link where there is none. */
export function ShareButton(props: { couponId: string; title: string }) {
    const [message, setMessage] = createSignal("");

    createEffect(message, (shown) => {
        if (!shown) return;
        const timer = setTimeout(() => setMessage(""), MESSAGE_MS);
        return () => clearTimeout(timer);
    });

    async function share() {
        // So that the same message counts as new, and is shown and read out for as long again.
        setMessage("");
        // Not the page's own address, which may have additions from where it was opened.
        const url = new URL(couponPath(props.couponId), location.origin).href;
        if (await openShareMenu({ title: props.title, url })) return;
        try {
            await navigator.clipboard.writeText(url);
            setMessage("Länken är kopierad");
        } catch {
            setMessage("Länken kunde inte kopieras");
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={share}
                class="shrink-0 rounded-lg bg-on-brand px-4 py-2 font-semibold text-brand"
            >
                Dela
            </button>
            {/* Always there, since screen readers only announce changes in what they know of.
                Leaves room below for the message about a lost connection. */}
            <div role="status" class="pointer-events-none fixed inset-x-4 bottom-14 text-center">
                <Show when={message()}>
                    <span class="inline-block rounded-lg bg-ink px-4 py-3 font-semibold text-page">
                        {message()}
                    </span>
                </Show>
            </div>
        </>
    );
}

/** Whether a share menu was opened, also if it was closed without sharing or still is open. */
async function openShareMenu(data: ShareData): Promise<boolean> {
    // Missing in some browsers, though TypeScript's types say otherwise.
    if (!navigator.share) return false;
    try {
        await navigator.share(data);
        return true;
    } catch (error) {
        return (
            error instanceof DOMException &&
            // Closed without sharing, or already open from an earlier tap.
            (error.name === "AbortError" || error.name === "InvalidStateError")
        );
    }
}
