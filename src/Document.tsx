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
                <link rel="icon" href="/favicon.ico" sizes="32x32" />
                <link rel="icon" href="/icon.svg" type="image/svg+xml" />
                <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                <link rel="manifest" href="/manifest.webmanifest" />
                <title>Stryket</title>
                <HydrationScript />
            </head>
            <body class="mx-auto max-w-140 bg-page p-4 text-ink">{props.children}</body>
        </html>
    );
}
