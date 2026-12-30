import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";

/** The HTML around every page. It runs on the server only. */
export default function Document(props: ParentProps) {
    return (
        <html lang="sv">
            <head>
                <meta charset="utf-8" />
                {/* The page gets smaller when the keyboard opens, so that it doesn't cover a dialog. */}
                <meta
                    name="viewport"
                    content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
                />
                <meta name="robots" content="noindex" />
                {/* --color-sheet, for the browser's own bars. */}
                <meta name="theme-color" content="#ccddf6" media="(prefers-color-scheme: light)" />
                <meta name="theme-color" content="#0f2550" media="(prefers-color-scheme: dark)" />
                <link rel="icon" href="/favicon.ico" sizes="32x32" />
                <link rel="icon" href="/icon.svg" type="image/svg+xml" />
                <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
                <link rel="manifest" href="/manifest.webmanifest" />
                <title>Stryket</title>
                <HydrationScript />
            </head>
            <body class="mx-auto max-w-140 bg-sheet p-4 text-print">{props.children}</body>
        </html>
    );
}
