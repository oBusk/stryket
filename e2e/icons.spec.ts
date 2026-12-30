import { readFile } from "node:fs/promises";

import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

interface Manifest {
    icons: { src: string; type: string; sizes: string }[];
}

test("links to a favicon for every kind of browser", async ({ page }) => {
    await page.goto("/");

    const links = await page
        .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
        .evaluateAll((found) => found.map((link) => link.getAttribute("href")));

    expect(links).toEqual(["/favicon.ico", "/icon.svg", "/apple-touch-icon.png"]);
    expect(await sizeOf(page, "/favicon.ico")).toBe("32x32");
    expect(await sizeOf(page, "/apple-touch-icon.png")).toBe("180x180");
});

test("shows the logo on the start page", async ({ page }) => {
    await page.goto("/");

    // Decoding fails unless the answer is an image.
    await page.locator('img[src="/icon.svg"]').evaluate((logo) => logo.decode());
});

test("lists icons of the stated type and size in the manifest", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");

    const answer = await request.get(href!);
    expect(answer.headers()["content-type"]).toContain("application/manifest+json");
    const { icons } = (await answer.json()) as Manifest;

    expect(icons).toHaveLength(3);
    for (const icon of icons) {
        expect((await request.get(icon.src)).headers()["content-type"]).toBe(icon.type);
        expect(await sizeOf(page, icon.src)).toBe(icon.sizes);
    }
});

/** The light and dark value of a colour in the theme. */
function colorIn(css: string, name: string) {
    return new RegExp(`--color-${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(css)?.slice(1);
}

test("the logo and the browser's own bars have the theme's colours", async () => {
    const css = await readFile("src/App.css", "utf8");
    const logo = await readFile("public/icon.svg", "utf8");
    const document = await readFile("src/Document.tsx", "utf8");
    const inLogo = (part: string) =>
        [...logo.matchAll(new RegExp(`\\.${part} { fill: (#\\w+) }`, "g"))].map(
            ([, color]) => color,
        );

    expect(inLogo("tile")).toEqual(colorIn(css, "print"));
    expect(inLogo("box")).toEqual(colorIn(css, "on-print"));
    expect(inLogo("pencil")).toEqual(colorIn(css, "pencil"));
    const bars = [...document.matchAll(/name="theme-color" content="(#\w+)"/g)];
    expect(bars.map(([, color]) => color)).toEqual(colorIn(css, "sheet"));
});

test("the pencil stroke in the app is the logo's", async () => {
    const strokeIn = async (file: string) =>
        /transform="[^"]+" d="[^"]+"/.exec(await readFile(file, "utf8"))?.[0];

    expect(await strokeIn("src/pencil.svg")).toBeDefined();
    expect(await strokeIn("src/pencil.svg")).toBe(await strokeIn("public/icon.svg"));
});

/** The width and height of an image, as the browser decodes it when opened on its own. */
async function sizeOf(page: Page, src: string) {
    await page.goto(src);
    return page.locator("img").evaluate(async (image) => {
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
    });
}
