import { createSignal, For, Show } from "solid-js";

import type { ShownParticipant } from "../coupon/participants";
import { Chip } from "./Chip";
import { Dialog } from "./Dialog";
import { Problem } from "./Problem";

/** Asks who you are: someone already on the coupon, or someone new. */
export function JoinDialog(props: {
    participants: ShownParticipant[];
    onChoose: (participantId: string) => void;
    /** Whether the coupon is locked, which leaves only the names already on it. */
    locked: boolean;
    /** Adds the name and returns the participant's id, or null if the coupon was locked. */
    onJoin: (name: string) => Promise<string | null>;
    onClose: () => void;
}) {
    const [joining, setJoining] = createSignal(false);
    const [failed, setFailed] = createSignal(false);
    const [refused, setRefused] = createSignal(false);
    let dialog!: HTMLDialogElement;

    async function join(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("name") as string;
        setJoining(true);
        setFailed(false);
        try {
            const participantId = await props.onJoin(name);
            // Closing the dialog in the meantime means having changed your mind.
            if (!participantId) setRefused(true);
            else if (dialog.open) props.onChoose(participantId);
        } catch {
            setFailed(true);
        } finally {
            setJoining(false);
        }
    }

    return (
        <Dialog
            ref={(element) => (dialog = element)}
            heading="Vem är du?"
            onClose={() => props.onClose()}
        >
            <Show when={props.participants.length > 0}>
                {/* Scrolls by itself when there is little room, as when the keyboard is open, so that
                    the form stays in view. The padding leaves room for the focus outline. */}
                <ul class="-mx-1.5 mt-1.5 -mb-1.5 chip-rows min-h-15 gap-2 overflow-y-auto p-1.5">
                    {/* By id, or a live update would replace a button that is being tapped. */}
                    <For each={props.participants} keyed={({ id }) => id}>
                        {(participant) => (
                            <li class="col-span-full grid grid-cols-subgrid">
                                <button
                                    type="button"
                                    disabled={joining()}
                                    onClick={() => props.onChoose(participant().id)}
                                    class="col-span-full grid cursor-pointer grid-cols-subgrid items-center rounded-sm bg-box px-4 py-3 text-left font-semibold wrap-anywhere text-lead disabled:cursor-default disabled:opacity-60"
                                >
                                    <Chip decorative participant={participant()} />
                                    {participant().name}
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 24 24"
                                        class="size-5 fill-none stroke-print stroke-2"
                                    >
                                        <path d="m9 5 7 7-7 7" />
                                    </svg>
                                </button>
                            </li>
                        )}
                    </For>
                </ul>
            </Show>
            <Show
                when={!props.locked && !refused()}
                fallback={<NoNewNames onClose={() => dialog.close()} />}
            >
                <Show when={props.participants.length > 0}>
                    <p class="mt-5">eller</p>
                </Show>
                <form onSubmit={join} class="mt-3">
                    <label class="block">
                        <span class="font-semibold">Nytt namn</span>
                        <input
                            name="name"
                            required
                            pattern=".*\S.*"
                            title="Skriv ditt namn"
                            autocomplete="off"
                            class="mt-1.5 text-field"
                        />
                    </label>
                    <Problem text={failed() ? "Det gick inte att gå med. Försök igen." : ""} />
                    <div class="mt-4 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => dialog.close()} class="button-plain">
                            Avbryt
                        </button>
                        <button type="submit" disabled={joining()} class="button-main">
                            Gå med
                        </button>
                    </div>
                </form>
            </Show>
        </Dialog>
    );
}

function NoNewNames(props: { onClose: () => void }) {
    return (
        <>
            <p role="status" class="mt-4">
                Kupongen är låst, så det går inte att lägga till nya namn.
            </p>
            <button type="button" onClick={() => props.onClose()} class="mt-4 w-full button-plain">
                Avbryt
            </button>
        </>
    );
}
