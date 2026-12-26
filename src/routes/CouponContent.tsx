import { createMemo, createSignal, Show } from "solid-js";

import { couponStateQuery, joinCoupon } from "../coupon/couponQuery";
import { createPicks } from "../coupon/createPicks";
import { rememberedParticipant, rememberParticipant } from "../coupon/rememberedParticipant";
import { createClosed } from "../round/createClosed";
import type { Round, Sign } from "../round/round";
import { CouponMatches } from "./CouponMatches";
import { JoinDialog } from "./JoinDialog";

/** The coupon's matches, and who you are on it. */
export function CouponContent(props: { couponId: string; round: Round }) {
    const state = createMemo(() => couponStateQuery(props.couponId));
    const [myId, setMyId] = createSignal(() => rememberedParticipant(props.couponId));
    const me = createMemo(() => state().participants.find(({ id }) => id === myId()));
    const [askingName, setAskingName] = createSignal(false);

    const closed = createClosed(() => props.round.closesAt);
    // The device's clock can be slow, but the server refuses changes all the same.
    const locked = () => closed() || state().locked;

    const picks = createPicks({
        couponId: () => props.couponId,
        participantId: () => me()?.id,
        state,
    });

    function tap(match: number, sign: Sign) {
        if (me()) picks.toggle(match, sign);
        else setAskingName(true);
    }

    function becomeParticipant(id: string) {
        rememberParticipant(props.couponId, id);
        setMyId(id);
        setAskingName(false);
    }

    return (
        <>
            <Show when={locked()}>
                <p role="status" class="mt-3 font-semibold">
                    Kupongen är låst. Det går inte längre att ändra något.
                </p>
            </Show>
            <div class="mt-3 flex items-center justify-between gap-2">
                <Show
                    when={me()}
                    fallback={
                        <Show when={!locked() || state().participants.length > 0}>
                            <button
                                type="button"
                                onClick={() => setAskingName(true)}
                                class="w-full rounded-lg bg-brand p-3 font-semibold text-on-brand"
                            >
                                Ange ditt namn
                            </button>
                        </Show>
                    }
                >
                    {(participant) => (
                        <>
                            <p class="wrap-anywhere">Du är {participant().name}</p>
                            <button
                                type="button"
                                onClick={() => setAskingName(true)}
                                class="rounded-lg bg-button px-4 py-2 font-semibold"
                            >
                                Byt
                            </button>
                        </>
                    )}
                </Show>
            </div>
            <CouponMatches
                matches={props.round.matches}
                picks={picks}
                locked={locked()}
                onTap={tap}
            />
            <Show when={askingName()}>
                <JoinDialog
                    participants={state().participants}
                    locked={locked()}
                    onChoose={becomeParticipant}
                    onJoin={(name) => joinCoupon(props.couponId, name)}
                    onClose={() => setAskingName(false)}
                />
            </Show>
        </>
    );
}
