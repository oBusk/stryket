import type { Page } from "@playwright/test";

import { createCoupon, loseCoupon } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

const SITE = "https://stryket.obusk.se";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

/** Search engines follow the strictest of several tags, so there must be only one. */
const robots = (page: Page) => page.locator('meta[name="robots"]');
const canonical = (page: Page) => page.locator('link[rel="canonical"]');

/** What the server answers, as search engines and chats read it without running any script. */
function tagsIn(html: string) {
    const contents = (pattern: RegExp) => [...html.matchAll(pattern)].map(([, value]) => value);
    return {
        robots: contents(/<meta name="robots" content="([^"]*)"/g),
        canonical: contents(/<link rel="canonical" href="([^"]*)"/g),
        description: contents(/<meta name="description" content="([^"]*)"/g),
        image: contents(/<meta property="og:image" content="([^"]*)"/g),
    };
}

test("search engines are told about the start page and the about page", async ({ request }) => {
    expect(await (await request.get("/robots.txt")).text()).toContain(
        `Sitemap: ${SITE}/sitemap.xml`,
    );
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const pages = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
    expect(pages).toEqual([`${SITE}/`, `${SITE}/om`]);

    for (const url of pages) {
        const answer = await request.get(new URL(url).pathname);
        expect(answer.status(), url).toBe(200);
        const tags = tagsIn(await answer.text());
        expect(tags.robots, url).toEqual(["index"]);
        expect(tags.canonical, url).toEqual([url]);
        expect(tags.description, url).toEqual([expect.stringMatching(/\S/)]);
    }
});

test("coupons and unknown pages are hidden from search engines", async ({ page, request }) => {
    await createCoupon(page);

    for (const url of [page.url(), "/kupong/finns-inte", "/finns-inte"]) {
        const tags = tagsIn(await (await request.get(url)).text());
        expect(tags.robots, url).toEqual(["noindex"]);
        expect(tags.canonical, url).toEqual([]);
    }
});

test("only the page on screen decides whether it is hidden", async ({ page }) => {
    await createCoupon(page);
    await expect(robots(page)).toHaveAttribute("content", "noindex");
    await expect(canonical(page)).toHaveCount(0);

    await page.goBack();
    await expect(robots(page)).toHaveAttribute("content", "index");
    await expect(canonical(page)).toHaveAttribute("href", `${SITE}/`);

    await page.getByRole("link", { name: "Läs mer" }).click();
    await expect(page.getByRole("heading", { name: "Om Stryket" })).toBeVisible();
    await expect(robots(page)).toHaveAttribute("content", "index");
    await expect(canonical(page)).toHaveAttribute("href", `${SITE}/om`);
});

test("a page that turns out not to exist is hidden, though the one before it wasn't", async ({
    page,
    storeCoupon,
}) => {
    const coupon = await storeCoupon({ Oscar: "" });
    await coupon.openAs(page, "Oscar");
    await page.goto("/");
    const link = page.getByRole("listitem").getByRole("link", { name: "Stryktipset v 52" });
    await expect(link).toBeVisible();
    await expect(robots(page)).toHaveAttribute("content", "index");
    await loseCoupon(page, coupon.path);

    await link.click();

    await expect(page.getByRole("heading", { name: "Kupongen finns inte" })).toBeVisible();
    await expect(robots(page)).toHaveAttribute("content", "noindex");
    await expect(canonical(page)).toHaveCount(0);
});

test("every page has an image for shared links", async ({ page, request }) => {
    await createCoupon(page);

    for (const url of ["/", "/om", page.url()]) {
        const { image } = tagsIn(await (await request.get(url)).text());
        expect(image, url).toEqual([`${SITE}/share.png`]);
    }
    const answer = await request.get("/share.png");
    expect(answer.headers()["content-type"]).toBe("image/png");
});
