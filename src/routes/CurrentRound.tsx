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
    return (
        <Errored
            fallback={<p>Vi når inte Svenska Spel just nu, så det går inte att skapa en kupong.</p>}
        >
            <Loading fallback={<FetchingRound />}>
                <OpenRound />
            </Loading>
        </Errored>
    );
}

export function FetchingRound() {
    return <p>Hämtar omgången …</p>;
}

function OpenRound() {
    const round = createMemo(() => currentRoundQuery());

    return (
        <Show when={round()} fallback={<p>Nästa omgång har inte öppnat än.</p>}>
            {(open) => (
                <>
                    <h2 class="text-2xl font-bold">{roundName(open())}</h2>
                    <Deadline closesAt={open().closesAt} />
                    <CreateCouponButton roundNumber={open().number} />
                </>
            )}
        </Show>
    );
}

function CreateCouponButton(props: { roundNumber: number }) {
    const navigate = useNavigate();
    // Stays true until the coupon is on screen, so that a double tap creates only one.
    const [creating, setCreating] = createSignal(false);

    async function create() {
        setCreating(true);
        let id: string | null = null;
        try {
            id = await createCoupon(props.roundNumber);
        } finally {
            if (!id) setCreating(false);
        }
        if (id) navigate(couponPath(id));
        // The round on screen is no longer the current one, so show the one that is.
        else revalidate(currentRoundQuery.key);
    }

    return (
        <button
            type="button"
            disabled={creating()}
            onClick={create}
            class="mt-4 w-full rounded-lg bg-on-brand p-3 font-semibold text-brand disabled:opacity-60"
        >
            Skapa kupong
        </button>
    );
}
