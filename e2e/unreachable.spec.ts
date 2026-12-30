import type { Page } from "@playwright/test";

import { TROUBLES, WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

// Every question reaches the fake, so that it can go down after it has answered once. The app
// soon gives up on an answer, so that the tests don't have to wait for it.
test.use({ vars: { CACHE_SECONDS: 0, ANSWER_WITHIN_SECONDS: 1 } });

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

        await expect(message(page)).toBeVisible();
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

        await expect(message(page)).toBeVisible();
        await expect(noRoundOpen(page)).toBeHidden();
        await expect(createButton(page)).toBeHidden();
        await expect(page).toHaveURL("/");

        svenskaSpel.comeBack();
        await retryButton(page).click();
        await expect(round(page)).toBeVisible();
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

    const { promise: seen, resolve: haveSeen } = Promise.withResolvers<void>();
    await page.route("**/_server/**", async (route) => {
        await seen;
        await route.continue();
    });
    await retryButton(page).click();

    // Something happens at once, and there is nothing to tap while waiting.
    await expect(page.getByText("Hämtar omgången …")).toBeVisible();
    await expect(retryButton(page)).toBeHidden();
    haveSeen();
    await expect(message(page)).toBeVisible();
    expect(svenskaSpel.requests).toBe(asked + 1);
});
