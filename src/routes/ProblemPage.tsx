import { httpStatus } from "@solidjs/web";
import { type ParentProps, untrack } from "solid-js";

/** Says why there is nothing to show, and answers with `status`. */
export function ProblemPage(props: ParentProps<{ status: 404 | 500; heading: string }>) {
    httpStatus(untrack(() => props.status));

    return (
        <main>
            <h1 class="text-3xl/9 font-bold">{props.heading}</h1>
            {props.children}
            <p class="mt-4">
                <a href="/" class="inline-block button-plain">
                    Till startsidan
                </a>
            </p>
        </main>
    );
}
