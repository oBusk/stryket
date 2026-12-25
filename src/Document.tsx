import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";

/** The HTML around every page. It runs on the server only. */
export default function Document(props: ParentProps) {
    return (
        <html lang="sv">
            <head>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <meta name="robots" content="noindex" />
                <title>Stryket</title>
                <HydrationScript />
            </head>
            <body class="mx-auto max-w-140 bg-page p-4 text-ink">{props.children}</body>
        </html>
    );
}
