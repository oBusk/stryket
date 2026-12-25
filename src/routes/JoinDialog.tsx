import { createSignal, createUniqueId, For, onSettled, Show } from "solid-js";

import type { Participant } from "../coupon/proposal";

/** Asks who you are: someone already on the coupon, or someone new. */
export function JoinDialog(props: {
    participants: Participant[];
    onChoose: (participantId: string) => void;
    /** Adds the name and returns the participant's id, or fails if that wasn't possible. */
    onJoin: (name: string) => Promise<string>;
    onClose: () => void;
}) {
    const headingId = createUniqueId();
    const [joining, setJoining] = createSignal(false);
    const [failed, setFailed] = createSignal(false);
    let dialog!: HTMLDialogElement;

    onSettled(() => dialog.showModal());

    async function join(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("name") as string;
        setJoining(true);
        setFailed(false);
        try {
            const participantId = await props.onJoin(name);
            // Closing the dialog in the meantime means having changed your mind.
            if (dialog.open) props.onChoose(participantId);
        } catch {
            setFailed(true);
        } finally {
            setJoining(false);
        }
    }

    return (
        <dialog
            ref={(element) => (dialog = element)}
            aria-labelledby={headingId}
            onClose={() => props.onClose()}
            class="m-auto w-full max-w-90 rounded-lg bg-page p-4 text-ink backdrop:bg-black/50"
        >
            <h2 id={headingId} class="text-xl font-bold">
                Vem är du?
            </h2>
            <Show when={props.participants.length > 0}>
                <ul class="mt-3 grid gap-2">
                    <For each={props.participants}>
                        {(participant) => (
                            <li>
                                <button
                                    type="button"
                                    disabled={joining()}
                                    onClick={() => props.onChoose(participant.id)}
                                    class="w-full rounded-lg border-2 border-line p-3 text-left font-semibold wrap-anywhere disabled:opacity-60"
                                >
                                    {participant.name}
                                </button>
                            </li>
                        )}
                    </For>
                </ul>
            </Show>
            <form onSubmit={join} class="mt-4">
                <label class="block">
                    <span class="font-semibold">Nytt namn</span>
                    <input
                        name="name"
                        required
                        pattern=".*\S.*"
                        title="Skriv ditt namn"
                        autocomplete="off"
                        class="mt-1 w-full rounded-lg border-2 border-line p-3"
                    />
                </label>
                <Show when={failed()}>
                    <p role="alert" class="mt-2 font-semibold text-warning">
                        Det gick inte att gå med. Försök igen.
                    </p>
                </Show>
                <div class="mt-3 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => dialog.close()}
                        class="rounded-lg border-2 border-line p-3 font-semibold"
                    >
                        Avbryt
                    </button>
                    <button
                        type="submit"
                        disabled={joining()}
                        class="rounded-lg bg-brand p-3 font-semibold text-on-brand disabled:opacity-60"
                    >
                        Gå med
                    </button>
                </div>
            </form>
        </dialog>
    );
}
