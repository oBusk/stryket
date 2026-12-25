import { createMemo, Show } from "solid-js";

import { GAME_NAMES } from "../round/round";
import { currentRoundQuery } from "../round/roundQuery";

const deadlineFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
});

/** Like "lördag 26 december kl. 15.59". */
function formatDeadline(closesAt: string): string {
    return deadlineFormat.format(new Date(closesAt)).replace(":", ".");
}

export default function CurrentRound() {
    const round = createMemo(() => currentRoundQuery());

    return (
        <Show when={round()} fallback={<p>Nästa omgång har inte öppnat än.</p>}>
            {(open) => (
                <>
                    <h2 class="text-2xl font-bold">
                        {GAME_NAMES[open().game]} v {open().week}
                    </h2>
                    <p>
                        Stänger{" "}
                        <time datetime={open().closesAt}>{formatDeadline(open().closesAt)}</time>
                    </p>
                </>
            )}
        </Show>
    );
}
