import { createUniqueId, onSettled, type ParentProps } from "solid-js";

/** A dialog that is open for as long as it is on the page. */
export function Dialog(
    props: ParentProps<{
        ref: (element: HTMLDialogElement) => void;
        heading: string;
        /** Whether it has to stay open for now, also when someone presses Esc. */
        busy?: boolean;
        onClose: () => void;
    }>,
) {
    const headingId = createUniqueId();
    let dialog!: HTMLDialogElement;

    onSettled(() => dialog.showModal());

    return (
        <dialog
            ref={(element) => {
                dialog = element;
                props.ref(element);
            }}
            aria-labelledby={headingId}
            // Browsers without `closedby` have to be stopped in `onCancel` instead.
            closedby={props.busy ? "none" : "closerequest"}
            onCancel={(event) => {
                if (props.busy) event.preventDefault();
            }}
            onClose={() => props.onClose()}
            class="m-auto w-full max-w-90 flex-col rounded-lg bg-sheet p-5 text-print backdrop:bg-backdrop open:flex"
        >
            <h2 id={headingId} class="text-2xl/7 font-bold wrap-anywhere">
                {props.heading}
            </h2>
            {props.children}
        </dialog>
    );
}
