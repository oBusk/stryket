import type { Page } from "@playwright/test";
import type { TestHarness } from "wrangler";

import { createCoupon, signsOf } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

/** The ids of every coupon that has been created. */
const createdCoupons = (app: TestHarness) => app.getWorker().listDurableObjectIds("Coupon");

// Every question reaches the fake. Cloudflare's cache follows the real clock, so it would still
// have a round whose deadline a test has moved past.
test.use({ vars: { CACHE_SECONDS: 0 } });

/** Says what the numbers under the boxes are. */
const explanation = (page: Page) => page.getByText(/^Under rutorna står/).filter({ visible: true });

test("one tap creates a coupon that anyone with the link can see", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);

    await page.goto("/");
    await page.getByRole("button", { name: "Skapa kupong" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Stryktipset v 52" })).toBeVisible();

    const friend = await browser.newPage({ baseURL });
    await friend.goto(page.url());
    await expect(friend.getByRole("heading", { level: 1, name: "Stryktipset v 52" })).toBeVisible();
    await expect(friend.getByText("Stänger lördag 26 december kl. 15.59")).toBeVisible();
    await expect(friend.getByRole("article")).toHaveCount(13);
    await expect(
        friend.getByRole("heading", { level: 2, name: "1. Newcastle – Manchester City" }),
    ).toBeVisible();
    await friend.close();
});

test("goes back to the start page from a new coupon", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);

    await page.goBack();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeEnabled();
});

test("a double tap creates one coupon", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    const created: string[] = [];
    page.on("request", (request) => {
        if (request.method() === "POST") created.push(request.url());
    });

    await page.goto("/");
    await page.getByRole("button", { name: "Skapa kupong" }).dblclick();

    await page.waitForURL("/kupong/*");
    await page.waitForLoadState("networkidle");
    expect(created).toHaveLength(1);
});

test("creates nothing once the round has closed, and says so", async ({
    page,
    server,
    svenskaSpel,
    deadline,
}) => {
    svenskaSpel.openRounds({ number: 4985, closesAt: deadline.closesAt });
    await page.goto("/");
    const button = page.getByRole("button", { name: "Skapa kupong" });
    await expect(button).toBeVisible();

    await deadline.pass(page);
    await button.click();

    await expect(page.getByText("Nästa omgång har inte öppnat än.")).toBeVisible();
    await expect(page).toHaveURL("/");
    expect(await createdCoupons(server.app)).toHaveLength(0);
});

test("shows the next round instead of creating a coupon for it unseen", async ({
    page,
    server,
    svenskaSpel,
    deadline,
}) => {
    svenskaSpel.openRounds({ number: 4984, closesAt: deadline.closesAt }, WEEK_52);
    await page.goto("/");
    await expect(page.locator("time")).toHaveAttribute("datetime", deadline.closesAt);

    await deadline.pass(page);
    await page.getByRole("button", { name: "Skapa kupong" }).click();

    await expect(page.locator("time")).toHaveAttribute("datetime", WEEK_52.closesAt);
    await expect(page).toHaveURL("/");
    expect(await createdCoupons(server.app)).toHaveLength(0);

    await page.getByRole("button", { name: "Skapa kupong" }).click();
    await expect(page).toHaveURL(/\/kupong\//);
    expect(await createdCoupons(server.app)).toHaveLength(1);
});

test("offers to try again when a new coupon can't be read", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.goto("/");
    await page.route("**/_server/data/couponRoundQuery*", (route) => route.abort());
    await page.getByRole("button", { name: "Skapa kupong" }).click();

    await expect(page.getByRole("heading", { name: "Kupongen kunde inte hämtas" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Till startsidan" })).toBeVisible();

    await page.unroute("**/_server/data/couponRoundQuery*");
    await page.getByRole("button", { name: "Försök igen" }).click();
    await expect(page.getByRole("article")).toHaveCount(13);
});

test("shows the matches with no script but the page's own", async ({
    page,
    request,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    const html = await (await request.get(page.url())).text();
    const [, ownScript] = /<script type="module" src="([^"]+)"/.exec(html)!;

    // Any further script is one more download that can fail on a poor connection.
    await page.route("**/*.js", (route) =>
        route.request().url().endsWith(ownScript) ? route.continue() : route.abort(),
    );
    await page.reload();

    await expect(page.getByRole("article")).toHaveCount(13);
});

test("shows odds and Svenska folket for each sign", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);

    await createCoupon(page);

    const signs = signsOf(page, "Newcastle – Manchester City");
    await expect(signs).toHaveText(
        [
            /^1\s*4,00\s*26 %\s*av folket$/,
            /^X\s*4,20\s*26 %\s*av folket$/,
            /^2\s*1,88\s*48 %\s*av folket$/,
        ],
        { useInnerText: true },
    );
    await expect(explanation(page)).toHaveText(
        "Under rutorna står oddsen och Svenska folkets andel.",
    );
    for (const [index, share] of [0.26, 0.26, 0.48].entries()) {
        const sign = await signs.nth(index).boundingBox();
        const bar = await signs.nth(index).getByTestId("svenska-folket-bar").boundingBox();
        expect(bar!.width / sign!.width).toBeCloseTo(share, 1);
    }
});

test("leaves out odds and Svenska folket that aren't published", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds({ ...WEEK_52, published: false });

    const answered = page.waitForResponse("**/*fetchCouponOdds*");
    await createCoupon(page);
    await (await answered).finished();

    const signs = signsOf(page, "Newcastle – Manchester City");
    await expect(signs).toHaveText(["1", "X", "2"], { useInnerText: true });
    await expect(page.getByTestId("svenska-folket-bar")).toHaveCount(0);
    await expect(explanation(page)).toHaveCount(0);
});

test("doesn't mention odds that are gone", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds({ ...WEEK_52, oddsGone: true });

    await createCoupon(page);

    await expect(signsOf(page, "Newcastle – Manchester City").first()).toContainText("26 %");
    await expect(explanation(page)).toHaveText("Under rutorna står Svenska folkets andel.");
});

test("keeps the heading visible while scrolling", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 375, height: 667 });
    await createCoupon(page);

    // Leaves the signs exactly where the heading is.
    await signsOf(page, "Tottenham – Bournemouth")
        .first()
        .evaluate((sign) => sign.scrollIntoView({ block: "start" }));

    await expect(page.getByRole("heading", { name: "Newcastle" })).not.toBeInViewport();
    for (const text of ["Stryktipset v 52", "Stänger lördag 26 december kl. 15.59"]) {
        await expect(page.getByText(text)).toBeInViewport();
        const { x, y, width, height } = (await page.getByText(text).boundingBox())!;
        const onTop = await page.evaluate(
            `document.elementFromPoint(${x + width / 2}, ${y + height / 2}).closest("header, article").tagName`,
        );
        expect(onTop).toBe("HEADER");
    }
});

test("fits a phone without sideways scrolling", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 375, height: 667 });
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);

    expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(375);
});

test("a coupon keeps its round after Svenska Spel has moved on to the next", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    const name = await page.getByRole("heading", { level: 1 }).innerText();

    const next = { number: 4986, closesAt: "2100-01-02T15:59:00+01:00", published: false };
    svenskaSpel.openRounds(next);
    const startPage = await browser.newPage({ baseURL });
    await startPage.goto("/");
    await expect(startPage.locator("time")).toHaveAttribute("datetime", next.closesAt);
    await startPage.close();

    await page.reload();
    await expect(page.locator("time")).toHaveAttribute("datetime", WEEK_52.closesAt);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(signsOf(page, "Newcastle – Manchester City").first()).toContainText("4,00");
});

test("gives every coupon a random link", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);

    await createCoupon(page);
    const first = page.url();
    await createCoupon(page);

    // A version 4 UUID has 122 random bits.
    const link = /\/kupong\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(first).toMatch(link);
    expect(page.url()).toMatch(link);
    expect(page.url()).not.toBe(first);
});

test("an unknown coupon answers 404 and links to the start page", async ({ page }) => {
    const response = await page.goto("/kupong/finns-inte");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Kupongen finns inte" })).toBeVisible();

    await page.getByRole("link", { name: "Till startsidan" }).click();
    await expect(page).toHaveURL("/");
});

test("gets the heading but not the matches from the server", async ({
    page,
    request,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);

    const response = await request.get(page.url());

    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toMatch(/<h1[^>]*>Stryktipset v 52<\/h1>/);
    expect(html).toContain("Hämtar matcherna");
    expect(html).not.toContain("<h2");
});
