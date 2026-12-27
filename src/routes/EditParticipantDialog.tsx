import { createSignal, Match, onSettled, Switch } from "solid-js";

import { Dialog } from "./Dialog";
import { Problem } from "./Problem";

export type RenameResult = "renamed" | "taken" | "locked";
export type RemoveResult = "removed" | "locked";

/** Changes a participant's name, or removes them once that has been confirmed. */
export function EditParticipantDialog(props: {
    /** What the participant is called now. */
    name: string;
    /** Whether the coupon is locked, so that nothing can be changed. */
    locked: boolean;
    onRename: (name: string) => Promise<RenameResult>;
    onRemove: () => Promise<RemoveResult>;
    onClose: () => void;
}) {
    const [confirming, setConfirming] = createSignal(false);
    const [removing, setRemoving] = createSignal(false);
    /** The server's clock decides, and can be ahead of this device's. */
    const [refused, setRefused] = createSignal(false);
    let dialog!: HTMLDialogElement;

    async function remove(): Promise<RemoveResult> {
        setRemoving(true);
        try {
            return await props.onRemove();
        } finally {
            setRemoving(false);
        }
    }

    function done(result: RenameResult | RemoveResult) {
        if (result === "locked") setRefused(true);
        else close();
    }

    function close() {
        // A live update can have taken the dialog off the page before the answer came.
        if (dialog.isConnected) dialog.close();
    }

    return (
        <Dialog
            ref={(element) => (dialog = element)}
            heading={confirming() ? `Ta bort ${props.name}?` : `Ändra ${props.name}`}
            // Closing it would look like a way to stop the removal.
            busy={removing()}
            onClose={() => props.onClose()}
        >
            <Switch
                fallback={
                    <RenameForm
                        name={props.name}
                        onRename={props.onRename}
                        onRemove={() => setConfirming(true)}
                        onDone={done}
                        onCancel={close}
                    />
                }
            >
                <Match when={props.locked || refused()}>
                    <p role="status" class="mt-3">
                        Kupongen är låst, så det går inte att ändra deltagare.
                    </p>
                    <button
                        type="button"
                        onClick={close}
                        class="mt-3 w-full rounded-lg bg-button p-3 font-semibold"
                    >
                        Stäng
                    </button>
                </Match>
                <Match when={confirming()}>
                    <ConfirmRemoval
                        removing={removing()}
                        onRemove={remove}
                        onDone={done}
                        onCancel={close}
                    />
                </Match>
            </Switch>
        </Dialog>
    );
}

function RenameForm(props: {
    name: string;
    onRename: (name: string) => Promise<RenameResult>;
    onRemove: () => void;
    /** Called with every result but "taken", which leaves the name to be changed. */
    onDone: (result: RenameResult) => void;
    onCancel: () => void;
}) {
    const [saving, setSaving] = createSignal(false);
    const [problem, setProblem] = createSignal("");
    /** Null until something is typed. Until then the field follows the participant's name. */
    const [typed, setTyped] = createSignal<string | null>(null);

    async function rename(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("name") as string;
        // This page may not know of someone else's change, which saving would then undo.
        if (typed() === null) return props.onCancel();
        setSaving(true);
        setProblem("");
        try {
            const result = await props.onRename(name);
            if (result === "taken")
                setProblem("Någon annan på kupongen heter redan så. Välj ett annat namn.");
            else props.onDone(result);
        } catch {
            setProblem("Det gick inte att byta namn. Försök igen.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <form onSubmit={rename} class="mt-3">
            <label class="block">
                <span class="font-semibold">Namn</span>
                <input
                    name="name"
                    required
                    pattern=".*\S.*"
                    title="Skriv ett namn"
                    autocomplete="off"
                    value={typed() ?? props.name}
                    onInput={(event) => setTyped(event.currentTarget.value)}
                    class="mt-1 w-full rounded-lg border-2 border-line p-3"
                />
            </label>
            <Problem text={problem()} />
            <div class="mt-3 grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => props.onCancel()}
                    class="rounded-lg bg-button p-3 font-semibold"
                >
                    Avbryt
                </button>
                <button
                    type="submit"
                    disabled={saving()}
                    class="rounded-lg bg-brand p-3 font-semibold text-on-brand disabled:opacity-60"
                >
                    Spara
                </button>
            </div>
            <button
                type="button"
                disabled={saving()}
                onClick={() => props.onRemove()}
                class="mt-4 w-full rounded-lg p-3 font-semibold wrap-anywhere text-warning disabled:opacity-60"
            >
                Ta bort {props.name}
            </button>
        </form>
    );
}

function ConfirmRemoval(props: {
    /** Whether the removal is on its way, and can't be stopped. */
    removing: boolean;
    onRemove: () => Promise<RemoveResult>;
    onDone: (result: RemoveResult) => void;
    onCancel: () => void;
}) {
    const [problem, setProblem] = createSignal("");
    let cancel!: HTMLButtonElement;

    // The button that led here is gone, and the focus with it.
    onSettled(() => cancel.focus());

    async function remove() {
        setProblem("");
        try {
            props.onDone(await props.onRemove());
        } catch {
            setProblem("Det gick inte att ta bort. Försök igen.");
        }
    }

    return (
        <>
            <p class="mt-3">Förslaget försvinner för alla, och det går inte att ångra.</p>
            <Problem text={problem()} />
            <div class="mt-3 grid grid-cols-2 gap-2">
                <button
                    ref={(element) => (cancel = element)}
                    type="button"
                    disabled={props.removing}
                    onClick={() => props.onCancel()}
                    class="rounded-lg bg-button p-3 font-semibold disabled:opacity-60"
                >
                    Avbryt
                </button>
                <button
                    type="button"
                    disabled={props.removing}
                    onClick={remove}
                    class="rounded-lg bg-warning p-3 font-semibold text-page disabled:opacity-60"
                >
                    Ta bort
                </button>
            </div>
        </>
    );
}
