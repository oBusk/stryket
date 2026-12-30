import { revalidate, useNavigate } from "@solidjs/router";
import { createMemo, createSignal, Errored, Loading, Show } from "solid-js";

import { createCoupon } from "../coupon/couponQuery";
import { Deadline } from "../round/Deadline";
import { roundName } from "../round/round";
import { currentRoundQuery } from "../round/roundQuery";
import { couponPath } from "./couponPath";

/**
 * The round to create a coupon for. It waits and fails by itself: a boundary around it on the
 * page would make everything else that only the browser renders wait for Svenska Spel too.
 */
export function CurrentRound() {
    const [attempt, setAttempt] = createSignal(1);

    function tryAgain() {
        // Or the router would reuse the answer it has, also when that is an error.
        revalidate(currentRoundQuery.key);
        setAttempt((n) => n + 1);
    }

    return (
        // Starts over for each attempt. The boundary's own retry would leave the message on
        // screen until there is an answer, as if the tap did nothing.
        <Show when={attempt()} keyed>
            {(_attempt) => <RoundAttempt onRetry={tryAgain} />}
        </Show>
    );
}

function RoundAttempt(props: { onRetry: () => void }) {
    const [createFailed, setCreateFailed] = createSignal(false);

    return (
        <Show when={!createFailed()} fallback={<Unreachable onRetry={props.onRetry} />}>
            <Errored fallback={<Unreachable onRetry={props.onRetry} />}>
                <Loading fallback={<FetchingRound />}>
                    <OpenRound onCreateFailed={() => setCreateFailed(true)} />
                </Loading>
            </Errored>
        </Show>
    );
}

/** Says that Svenska Spel can't be reached, which is not the same as no round being open. */
function Unreachable(props: { onRetry: () => void }) {
    return (
        <>
            <p role="alert">
                Vi når inte Svenska Spel just nu, så det går inte att skapa en kupong.
            </p>
            <button type="button" onClick={() => props.onRetry()} class="mt-4 w-full button-main">
                Försök igen
            </button>
        </>
    );
}

export function FetchingRound() {
    return <p>Hämtar omgången …</p>;
}

function OpenRound(props: { onCreateFailed: () => void }) {
    const round = createMemo(() => currentRoundQuery());

    return (
        <Show when={round()} fallback={<p>Nästa omgång har inte öppnat än.</p>}>
            {(open) => (
                <>
                    <h2 class="text-3xl/9 font-bold">{roundName(open())}</h2>
                    <Deadline closesAt={open().closesAt} />
                    <p class="mt-3">
                        Alla med länken fyller i sitt eget förslag, och ni jämför match för match.
                    </p>
                    <CreateCouponButton
                        roundNumber={open().number}
                        onFailed={props.onCreateFailed}
                    />
                </>
            )}
        </Show>
    );
}

function CreateCouponButton(props: { roundNumber: number; onFailed: () => void }) {
    const navigate = useNavigate();
    // Stays true until the coupon is on screen, so that a double tap creates only one.
    const [creating, setCreating] = createSignal(false);

    async function create() {
        setCreating(true);
        let id: string | null;
        try {
            id = await createCoupon(props.roundNumber);
        } catch {
            props.onFailed();
            return;
        }
        if (id) {
            navigate(couponPath(id));
            return;
        }
        // The round on screen is no longer the current one, so show the one that is.
        setCreating(false);
        revalidate(currentRoundQuery.key);
    }

    return (
        <button
            type="button"
            disabled={creating()}
            onClick={create}
            class="mt-4 w-full button-main"
        >
            Skapa kupong
        </button>
    );
}
