import { type HeadTag, useHead } from "@solidjs/web";

/** Where the app is published. Its copies, such as on workers.dev, point here as well. */
const SITE = "https://stryket.obusk.se";

/**
 * What the tab, chats and search engines get from every page, until its {@link PageHead} says
 * otherwise. Pages are hidden from search engines unless they ask not to be, so that a page with
 * people's names can't be found because someone forgot to hide it.
 *
 * Not in the Document: meta tags that are written there stay beside a page's own instead of
 * being replaced by them.
 */
export function DefaultHead() {
    useHead([
        { tag: "title", props: { children: "Stryket" } },
        { tag: "meta", props: { name: "robots", content: "noindex" } },
        { tag: "meta", props: { property: "og:site_name", content: "Stryket" } },
        { tag: "meta", props: { property: "og:image", content: `${SITE}/share.png` } },
        { tag: "meta", props: { name: "twitter:card", content: "summary_large_image" } },
    ]);
    return null;
}

/**
 * Names the browser's tab, and what a chat shows for a link to the page. With `searchablePath`,
 * the page's own path, search engines may show it too.
 */
export function PageHead(props: { title: string; description: string; searchablePath?: string }) {
    useHead(() => [
        { tag: "title", props: { children: props.title } },
        { tag: "meta", props: { name: "description", content: props.description } },
        { tag: "meta", props: { property: "og:title", content: props.title } },
        { tag: "meta", props: { property: "og:description", content: props.description } },
        ...(props.searchablePath ? searchableAt(props.searchablePath) : []),
    ]);
    return null;
}

/** Lets search engines show the page, and only at this address. */
const searchableAt = (path: string): HeadTag[] => [
    { tag: "meta", props: { name: "robots", content: "index" } },
    { tag: "link", props: { rel: "canonical", href: SITE + path } },
];
