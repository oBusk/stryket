import { Portal } from "@solidjs/web";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";

import {
    couponStateQuery,
    joinCoupon,
    reconnect,
    removeParticipant,
    renameParticipant,
} from "../coupon/couponQuery";
import { createOdds } from "../coupon/createOdds";
import { createPicks } from "../coupon/createPicks";
import { rememberedParticipant, rememberOpened, rememberParticipant } from "../coupon/deviceMemory";
import { type ShownParticipant, showParticipants } from "../coupon/participants";
import type { Participant } from "../coupon/proposal";
import { createClosed } from "../round/createClosed";
import type { Round, Sign } from "../round/round";
import { CouponMatches } from "./CouponMatches";
import {
    EditParticipantDialog,
    type RemoveResult,
    type RenameResult,
} from "./EditParticipantDialog";
import { JoinDialog } from "./JoinDialog";
import { ParticipantList, TotalsText } from "./Totals";

/** What the server has answered to a change of who is on the coupon. */
interface ParticipantChange {
    participantId: string;
    /** The participant after the change, or null if they were removed. */
    participant: Participant | null;
    /** A version of the coupon's state that includes the change. */
    version: number;
}

/** The coupon's matches, who is on it, and who you are. */
export function CouponContent(props: {
    couponId: string;
    round: Round;
    /** Where in the page's heading your totals go. The server renders the rest of it. */
    headingSlot: () => Element;
}) {
    const state = createMemo(() => couponStateQuery(props.couponId));
    const [myId, setMyId] = createSignal(() => rememberedParticipant(props.couponId));
    /** Those made from this page, for this coupon only, in the order the coupon made them. */
    const [changes, setChanges] = createSignal((): ParticipantChange[] => {
        void props.couponId;
        return [];
    });
    /** In the order they joined. */
    const participants = createMemo((): ShownParticipant[] => {
        const { version, participants } = state();
        const byId = new Map(participants.map((participant) => [participant.id, participant]));
        // Changes work without a live connection, so the state may not include them yet.
        for (const change of changes()) {
            if (version >= change.version) continue;
            if (change.participant) byId.set(change.participantId, change.participant);
            else byId.delete(change.participantId);
        }
        return showParticipants([...byId.values()]);
    });
    const me = createMemo(() => participants().find(({ id }) => id === myId()));
    const [askingName, setAskingName] = createSignal(false);

    /** The id of the participant being changed. */
    const [editingId, setEditingId] = createSignal<string | null>(null);
    const editing = createMemo(() => participants().find(({ id }) => id === editingId()));

    const hasParticipants = createMemo(() => participants().length > 0);
    createEffect(
        () => (hasParticipants() ? props.couponId : null),
        (couponId) => {
            if (couponId !== null) rememberOpened(couponId);
        },
    );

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
    /** Yours first, and then the others' in the order they joined. */
    const proposals = createMemo(() => {
        const you = me();
        const others = participants().filter((participant) => participant !== you);
        return (you ? [you, ...others] : others).map(picks.proposalOf);
    });
    const yours = createMemo(() => proposals().find(({ participant }) => participant === me()));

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
            learnThatItIsLocked();
            return null;
        }
        addChange({ participantId: answer.participant.id, ...answer });
        return answer.participant.id;
    }

    async function rename(participantId: string, name: string): Promise<RenameResult> {
        const answer = await renameParticipant(props.couponId, participantId, name);
        if (!answer) {
            learnThatItIsLocked();
            return "locked";
        }
        if (answer === "taken") return "taken";
        addChange({ participantId, ...answer });
        return "renamed";
    }

    async function remove(participantId: string): Promise<RemoveResult> {
        const version = await removeParticipant(props.couponId, participantId);
        if (version === null) {
            learnThatItIsLocked();
            return "locked";
        }
        addChange({ participantId, participant: null, version });
        return "removed";
    }

    /** For when the server refused a change that this page thought was possible. */
    function learnThatItIsLocked() {
        // The state on a new connection says so.
        reconnect(props.couponId);
    }

    function addChange(change: ParticipantChange) {
        // The answers can come in another order than the changes were made.
        setChanges((earlier) => [...earlier, change].sort((a, b) => a.version - b.version));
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
                        <TotalsText proposal={proposal()} round={props.round} warnOnTop />
                    </Portal>
                )}
            </Show>
            <Show when={locked()}>
                <p role="status" class="mt-3 font-semibold">
                    Kupongen är låst. Det går inte längre att ändra något.
                </p>
            </Show>
            <Show when={myId() !== null && !me()}>
                <p role="status" class="mt-3 font-semibold">
                    Du är inte längre med på kupongen.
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
                                class="w-full button-main"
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
                                class="button-plain py-1.5"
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
                proposals={proposals()}
                locked={locked()}
                onTap={tap}
                onRetry={retry}
            />
            <ParticipantList
                yours={yours()}
                proposals={proposals()}
                round={props.round}
                locked={locked()}
                onEdit={setEditingId}
            />
            <div role="status" class="sticky bottom-0 z-10 -mx-4">
                <Show when={couponStateQuery.status(props.couponId) === "reconnecting"}>
                    {/* Most connections are back before this appears. */}
                    <p class="bg-warning px-4 py-2 font-semibold text-on-warning transition-opacity delay-1000 duration-0 starting:opacity-0">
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
            <Show when={editing()}>
                {(participant) => (
                    <EditParticipantDialog
                        name={participant().name}
                        locked={locked()}
                        onRename={(name) => rename(participant().id, name)}
                        onRemove={() => remove(participant().id)}
                        onClose={() => setEditingId(null)}
                    />
                )}
            </Show>
        </>
    );
}
