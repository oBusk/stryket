import { Portal } from "@solidjs/web";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";

import { couponStateQuery, joinCoupon, reconnect } from "../coupon/couponQuery";
import { createOdds } from "../coupon/createOdds";
import { createPicks } from "../coupon/createPicks";
import { rememberedParticipant, rememberOpened, rememberParticipant } from "../coupon/deviceMemory";
import type { Joined, Participant } from "../coupon/proposal";
import { createClosed } from "../round/createClosed";
import type { Round, Sign } from "../round/round";
import { CouponMatches } from "./CouponMatches";
import { JoinDialog } from "./JoinDialog";
import { ParticipantList, TotalsText } from "./Totals";

/** The coupon's matches, who is on it, and who you are. */
export function CouponContent(props: {
    couponId: string;
    round: Round;
    /** Where in the page's heading your totals go. The server renders the rest of it. */
    headingSlot: () => Element;
}) {
    const state = createMemo(() => couponStateQuery(props.couponId));
    const [myId, setMyId] = createSignal(() => rememberedParticipant(props.couponId));
    /** What joining from this page has answered, for this coupon only. */
    const [joined, setJoined] = createSignal((): Joined[] => {
        void props.couponId;
        return [];
    });
    /** In the order they joined. */
    const participants = createMemo((): Participant[] => {
        const { version, participants } = state();
        const byId = new Map(participants.map((participant) => [participant.id, participant]));
        // Joining works without a live connection, so the state may not include it yet.
        for (const answer of joined())
            if (version < answer.version) byId.set(answer.participant.id, answer.participant);
        return [...byId.values()];
    });
    const me = createMemo(() => participants().find(({ id }) => id === myId()));
    const [askingName, setAskingName] = createSignal(false);

    createEffect(() => props.couponId, rememberOpened);

    const closed = createClosed(() => props.round.closesAt);
    // The device's clock can be slow, but the server refuses changes all the same.
    const locked = () => closed() || state().locked;

    const odds = createOdds({
        couponId: () => props.couponId,
        closesAt: () => props.round.closesAt,
    });
    const picks = createPicks({
        couponId: () => props.couponId,
        state,
    });
    const yours = createMemo(() => {
        const participant = me();
        return participant && picks.proposalOf(participant);
    });
    const others = createMemo(() =>
        participants()
            .filter(({ id }) => id !== myId())
            .map(picks.proposalOf),
    );

    // While a phone was locked its connection may have died, or be waiting to be tried again.
    onSettled(() => {
        const reconnectIfVisible = () => {
            if (!document.hidden) reconnect(props.couponId);
        };
        document.addEventListener("visibilitychange", reconnectIfVisible);
        return () => document.removeEventListener("visibilitychange", reconnectIfVisible);
    });

    function tap(match: number, sign: Sign) {
        const participant = me();
        if (participant) picks.toggle(participant, match, sign);
        else setAskingName(true);
    }

    function retry(match: number) {
        const participant = me();
        if (participant) picks.retry(participant, match);
    }

    async function join(name: string): Promise<string | null> {
        const answer = await joinCoupon(props.couponId, name);
        if (!answer) {
            // This page didn't know that the coupon is locked. A new connection tells it.
            reconnect(props.couponId);
            return null;
        }
        setJoined((earlier) => [...earlier, answer]);
        return answer.participant.id;
    }

    function becomeParticipant(id: string) {
        rememberParticipant(props.couponId, id);
        setMyId(id);
        setAskingName(false);
    }

    return (
        <>
            <Show when={yours()}>
                {(proposal) => (
                    <Portal mount={props.headingSlot()}>
                        <TotalsText proposal={proposal()} round={props.round} />
                    </Portal>
                )}
            </Show>
            <Show when={locked()}>
                <p role="status" class="mt-3 font-semibold">
                    Kupongen är låst. Det går inte längre att ändra något.
                </p>
            </Show>
            <div class="mt-3 flex items-center justify-between gap-2">
                <Show
                    when={me()}
                    fallback={
                        <Show when={!locked() || participants().length > 0}>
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
                odds={odds()}
                yours={yours()}
                others={others()}
                locked={locked()}
                onTap={tap}
                onRetry={retry}
            />
            <ParticipantList yours={yours()} others={others()} round={props.round} />
            <div role="status" class="sticky bottom-0 z-10 -mx-4">
                <Show when={couponStateQuery.status(props.couponId) === "reconnecting"}>
                    {/* Most connections are back before this appears. */}
                    <p class="bg-warning px-4 py-2 font-semibold text-page transition-opacity delay-1000 duration-0 starting:opacity-0">
                        Ingen anslutning. Ansluter igen …
                    </p>
                </Show>
            </div>
            <Show when={askingName()}>
                <JoinDialog
                    participants={participants()}
                    locked={locked()}
                    onChoose={becomeParticipant}
                    onJoin={join}
                    onClose={() => setAskingName(false)}
                />
            </Show>
        </>
    );
}
