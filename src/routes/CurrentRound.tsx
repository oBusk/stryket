import { createMemo, Show } from "solid-js";

import { Deadline } from "../round/Deadline";
import { roundName } from "../round/round";
import { currentRoundQuery } from "../round/roundQuery";

export default function CurrentRound() {
    const round = createMemo(() => currentRoundQuery());

    return (
        <Show when={round()} fallback={<p>Nästa omgång har inte öppnat än.</p>}>
            {(open) => (
                <>
                    <h2 class="text-2xl font-bold">{roundName(open())}</h2>
                    <Deadline closesAt={open().closesAt} />
                </>
            )}
        </Show>
    );
}
