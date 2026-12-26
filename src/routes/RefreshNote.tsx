import { Show } from "solid-js";

import type { Freshness } from "../coupon/proposal";

const dayFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "long",
});
const timeFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    hour: "2-digit",
    minute: "2-digit",
});

/** Says how old the odds and Svenska folket are, when they couldn't be updated. */
export function RefreshNote(props: { freshness: Freshness }) {
    return (
        <div role="status">
            <Show when={props.freshness.outdated}>
                <p class="mt-3 text-sm">
                    Odds och Svenska folket kunde inte uppdateras.
                    {fetchedText(props.freshness)}
                </p>
            </Show>
        </div>
    );
}

/**
 * Like " Senast hämtade 14.32.", or with "25 december 14.32" if it wasn't today in Sweden. Takes
 * all of `freshness`, which is new after every attempt, so that the date appears after midnight.
 */
function fetchedText({ fetchedAt }: Freshness): string {
    if (fetchedAt === null) return "";
    const time = timeFormat.format(fetchedAt).replace(":", ".");
    const day = dayFormat.format(fetchedAt);
    const today = dayFormat.format(Date.now());
    return ` Senast hämtade ${day === today ? time : `${day} ${time}`}.`;
}
