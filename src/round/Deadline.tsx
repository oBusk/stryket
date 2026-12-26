import { createClosed } from "./createClosed";

const deadlineFormat = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
});

/** Says when betting closes or closed, like "Stänger lördag 26 december kl. 15.59". */
export function Deadline(props: { closesAt: string }) {
    const closed = createClosed(() => props.closesAt);

    return (
        <p>
            {closed() ? "Stängde" : "Stänger"}{" "}
            <time datetime={props.closesAt}>{formatDeadline(props.closesAt)}</time>
        </p>
    );
}

function formatDeadline(closesAt: string): string {
    return deadlineFormat.format(new Date(closesAt)).replace(":", ".");
}
