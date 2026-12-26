import { createEffect, createMemo, createSignal, Show } from "solid-js";

import { couponStateQuery, joinCoupon } from "../coupon/couponQuery";
import { createPicks } from "../coupon/createPicks";
import { rememberedParticipant, rememberOpened, rememberParticipant } from "../coupon/deviceMemory";
import type { Match, Sign } from "../round/round";
import { CouponMatches } from "./CouponMatches";
import { JoinDialog } from "./JoinDialog";

/** The coupon's matches, and who you are on it. */
export function CouponContent(props: { couponId: string; matches: Match[] }) {
    const state = createMemo(() => couponStateQuery(props.couponId));
    const [myId, setMyId] = createSignal(() => rememberedParticipant(props.couponId));
    const me = createMemo(() => state().participants.find(({ id }) => id === myId()));
    const [askingName, setAskingName] = createSignal(false);

    createEffect(() => props.couponId, rememberOpened);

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
            <div class="mt-3 flex items-center justify-between gap-2">
                <Show
                    when={me()}
                    fallback={
                        <button
                            type="button"
                            onClick={() => setAskingName(true)}
                            class="w-full rounded-lg bg-brand p-3 font-semibold text-on-brand"
                        >
                            Ange ditt namn
                        </button>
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
            <CouponMatches matches={props.matches} picks={picks} onTap={tap} />
            <Show when={askingName()}>
                <JoinDialog
                    participants={state().participants}
                    onChoose={becomeParticipant}
                    onJoin={(name) => joinCoupon(props.couponId, name)}
                    onClose={() => setAskingName(false)}
                />
            </Show>
        </>
    );
}
