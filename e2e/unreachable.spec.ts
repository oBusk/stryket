import type { Page } from "@playwright/test";

import { createCoupon } from "./couponPage";
import { TROUBLES, WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

// Every question reaches the fake, so that it can go down after it has answered once.
test.use({ vars: { CACHE_SECONDS: 0 } });

/** Longer than the app waits for Svenska Spel. */
const GIVES_UP_WITHIN = { timeout: 15_000 };

const message = (page: Page) =>
    page.getByText("Vi når inte Svenska Spel just nu, så det går inte att skapa en kupong.");
const noRoundOpen = (page: Page) => page.getByText("Nästa omgång har inte öppnat än.");
const round = (page: Page) => page.getByRole("heading", { name: "Stryktipset v 52" });
const createButton = (page: Page) => page.getByRole("button", { name: "Skapa kupong" });
const retryButton = (page: Page) => page.getByRole("button", { name: "Försök igen" });

for (const trouble of TROUBLES) {
    test(`the start page says so and can try again: ${trouble}`, async ({ page, svenskaSpel }) => {
        svenskaSpel.openRounds(WEEK_52);
        svenskaSpel.goDown(trouble);

        await page.goto("/");

        await expect(message(page)).toBeVisible(GIVES_UP_WITHIN);
        await expect(noRoundOpen(page)).toBeHidden();
        await expect(createButton(page)).toBeHidden();

        svenskaSpel.comeBack();
        await retryButton(page).click();

        await expect(round(page)).toBeVisible();
        await expect(createButton(page)).toBeEnabled();
        await expect(message(page)).toBeHidden();
    });

    test(`creating stays on the start page and says so: ${trouble}`, async ({
        page,
        svenskaSpel,
    }) => {
        svenskaSpel.openRounds(WEEK_52);
        await page.goto("/");
        await expect(round(page)).toBeVisible();
        svenskaSpel.goDown(trouble);

        await createButton(page).click();

        await expect(message(page)).toBeVisible(GIVES_UP_WITHIN);
        await expect(noRoundOpen(page)).toBeHidden();
        await expect(createButton(page)).toBeHidden();
        await expect(page).toHaveURL("/");

        svenskaSpel.comeBack();
        await retryButton(page).click();
        await expect(round(page)).toBeVisible();
        // No coupon was created and opened behind the visitor's back.
        await expect(page.getByRole("heading", { name: "Dina kuponger" })).toBeHidden();

        await createButton(page).click();
        await page.waitForURL("/kupong/*");
    });
}

test("trying again in vain asks once more and says so again", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    svenskaSpel.goDown("error");
    await page.goto("/");
    await expect(message(page)).toBeVisible();
    const asked = svenskaSpel.requests;

    svenskaSpel.goDown("silence");
    await retryButton(page).click();

    // Something happens at once, and there is nothing to tap while waiting.
    await expect(page.getByText("Hämtar omgången …")).toBeVisible();
    await expect(retryButton(page)).toBeHidden();
    await expect(message(page)).toBeVisible(GIVES_UP_WITHIN);
    expect(svenskaSpel.requests).toBe(asked + 1);
});

test("earlier coupons are still listed", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);
    svenskaSpel.goDown("error");

    await page.goto("/");

    await expect(message(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Stryktipset v 52" })).toBeVisible();
});
