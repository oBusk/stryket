import { createSignal, createUniqueId, For, onSettled, Show } from "solid-js";

import type { Participant } from "../coupon/proposal";

/** Asks who you are: someone already on the coupon, or someone new. */
export function JoinDialog(props: {
    participants: Participant[];
    onChoose: (participantId: string) => void;
    /** Whether the coupon is locked, which leaves only the names already on it. */
    locked: boolean;
    /** Adds the name and returns the participant's id, or null if the coupon was locked. */
    onJoin: (name: string) => Promise<string | null>;
    onClose: () => void;
}) {
    const headingId = createUniqueId();
    const [joining, setJoining] = createSignal(false);
    const [failed, setFailed] = createSignal(false);
    const [refused, setRefused] = createSignal(false);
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
            if (!participantId) setRefused(true);
            else if (dialog.open) props.onChoose(participantId);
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
                    {/* By id, or a live update would replace a button that is being tapped. */}
                    <For each={props.participants} keyed={({ id }) => id}>
                        {(participant) => (
                            <li>
                                <button
                                    type="button"
                                    disabled={joining()}
                                    onClick={() => props.onChoose(participant().id)}
                                    class="flex w-full items-center justify-between gap-2 rounded-lg bg-button p-3 text-left font-semibold wrap-anywhere disabled:opacity-60"
                                >
                                    {participant().name}
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 24 24"
                                        class="size-5 shrink-0 fill-none stroke-current stroke-2"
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
                    <p class="mt-4 flex items-center gap-3 text-sm before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
                        eller
                    </p>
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
                            class="rounded-lg bg-button p-3 font-semibold"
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
            </Show>
        </dialog>
    );
}

function NoNewNames(props: { onClose: () => void }) {
    return (
        <>
            <p role="status" class="mt-4">
                Kupongen är låst, så det går inte att lägga till nya namn.
            </p>
            <button
                type="button"
                onClick={() => props.onClose()}
                class="mt-3 w-full rounded-lg bg-button p-3 font-semibold"
            >
                Avbryt
            </button>
        </>
    );
}
