import { useHead } from "@solidjs/web";

/** Names the browser's tab, and what a chat shows for a link to the page. */
export function PageHead(props: { title: string; description: string }) {
    useHead(() => [
        { tag: "title", props: { children: props.title } },
        { tag: "meta", props: { property: "og:title", content: props.title } },
        { tag: "meta", props: { property: "og:description", content: props.description } },
        { tag: "meta", props: { property: "og:site_name", content: "Stryket" } },
    ]);
    return null;
}
