import { createUniqueId, onSettled, type ParentProps } from "solid-js";

/** A dialog that is open for as long as it is on the page. */
export function Dialog(
    props: ParentProps<{
        ref: (element: HTMLDialogElement) => void;
        heading: string;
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
            onClose={() => props.onClose()}
            class="m-auto w-full max-w-90 rounded-lg bg-page p-4 text-ink backdrop:bg-black/50"
        >
            <h2 id={headingId} class="text-xl font-bold wrap-anywhere">
                {props.heading}
            </h2>
            {props.children}
        </dialog>
    );
}
