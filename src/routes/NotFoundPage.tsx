import { httpStatus } from "@solidjs/web";

export function NotFoundPage(props: { heading: string }) {
    httpStatus(404);

    return (
        <main>
            <h1 class="text-2xl font-bold">{props.heading}</h1>
            <p class="mt-4">
                <a href="/" class="font-semibold text-brand underline">
                    Till startsidan
                </a>
            </p>
        </main>
    );
}
