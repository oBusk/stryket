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

/** The width and height of an image, as the browser decodes it when opened on its own. */
async function sizeOf(page: Page, src: string) {
    await page.goto(src);
    return page.locator("img").evaluate(async (image) => {
        await image.decode();
        return `${image.naturalWidth}x${image.naturalHeight}`;
    });
}
