import type { Page, Route } from "@playwright/test";

import { chosenSigns, createCoupon, join, signButton, signsOf } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

const NEWCASTLE = "Newcastle – Manchester City";
const HULL = "Hull – Liverpool";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

/** Decides what happens to everything the page sends to be saved. */
async function onSave(page: Page, handle: (route: Route) => unknown): Promise<void> {
    await page.route("**/_server/**", (route) =>
        route.request().method() === "POST" ? handle(route) : route.continue(),
    );
}

/** Holds everything the page sends, until `release` lets it and all that follows through. */
async function holdSaves(page: Page) {
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    let sent = 0;
    await onSave(page, async (route) => {
        sent++;
        await released;
        await route.continue();
    });
    return { release, sent: () => sent };
}

const expectSigns = (page: Page, match: string, signs: string) =>
    expect.poll(() => chosenSigns(page, match)).toBe(signs);

/** Waits until nothing is on its way to the server. */
const expectSaved = (page: Page) => expect(page.getByText("Sparar …")).toHaveCount(0);

async function leaveAndReturn(page: Page): Promise<void> {
    await page.goBack();
    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await page.goForward();
}

test("asks for a name when a sign is tapped without one", async ({ page }) => {
    await createCoupon(page);

    await signButton(page, NEWCASTLE, "1").click();

    await expect(page.getByRole("dialog", { name: "Vem är du?" })).toBeVisible();
    await page.getByRole("button", { name: "Avbryt" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expectSigns(page, NEWCASTLE, "");
});

test("picks one, two and three signs, and removes them, for good", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");

    for (const [sign, signs] of [
        ["2", "2"],
        ["1", "12"],
        ["X", "1X2"],
        ["1", "X2"],
    ] as const) {
        await signButton(page, NEWCASTLE, sign).click();
        await expectSigns(page, NEWCASTLE, signs);
    }
    await signButton(page, HULL, "1").click();
    await signButton(page, HULL, "1").click();
    await expectSaved(page);

    await page.reload();
    await expectSigns(page, NEWCASTLE, "X2");
    await expectSigns(page, HULL, "");
});

test("continues the same proposal on a second device", async ({ page, browser, baseURL }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);

    const phone = await browser.newPage({ baseURL });
    await phone.goto(page.url());
    await join(phone, "Åsa");
    await expectSigns(phone, NEWCASTLE, "1");
    await signButton(phone, NEWCASTLE, "X").click();
    await expectSaved(phone);
    await phone.close();

    await page.reload();
    await expectSigns(page, NEWCASTLE, "1X");
});

test("keeps participants' picks apart", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSigns(page, NEWCASTLE, "1");

    await join(page, "Bo");
    await expect(page.getByText("Du är Bo")).toBeVisible();
    await expectSigns(page, NEWCASTLE, "");

    await page.getByRole("button", { name: "Byt" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Åsa" }).click();
    await expectSigns(page, NEWCASTLE, "1");
});

test("shows taps at once and counts them all when the server is slow", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    const saves = await holdSaves(page);

    await signButton(page, NEWCASTLE, "1").click();
    await expectSigns(page, NEWCASTLE, "1");
    await expect.poll(saves.sent).toBe(1);
    await signButton(page, NEWCASTLE, "X").click();
    await signButton(page, NEWCASTLE, "2").click();
    await signButton(page, NEWCASTLE, "1").click();
    await signButton(page, HULL, "2").click();
    await expectSigns(page, NEWCASTLE, "X2");
    await expectSigns(page, HULL, "2");
    await expect(page.getByText("Sparar …").first()).toHaveCSS("opacity", "1");

    saves.release();
    await expectSaved(page);
    await expectSigns(page, NEWCASTLE, "X2");
    await page.reload();
    await expectSigns(page, NEWCASTLE, "X2");
    await expectSigns(page, HULL, "2");
});

test("says that a pick isn't saved, and saves it on another try", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await onSave(page, (route) => route.abort());

    await signButton(page, NEWCASTLE, "1").click();
    const newcastle = page.getByRole("article").filter({ hasText: NEWCASTLE });
    await expect(newcastle.getByRole("alert")).toContainText("Inte sparat");
    await expectSigns(page, NEWCASTLE, "1");
    await expect(page.getByRole("alert")).toHaveCount(1);

    await page.unroute("**/_server/**");
    await newcastle.getByRole("button", { name: "Försök igen" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectSaved(page);
    await page.reload();
    await expectSigns(page, NEWCASTLE, "1");
});

test("a new tap also saves what couldn't be saved before", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await onSave(page, (route) => route.abort());
    await signButton(page, NEWCASTLE, "1").click();
    await expect(page.getByRole("alert")).toBeVisible();

    await page.unroute("**/_server/**");
    await signButton(page, NEWCASTLE, "X").click();

    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectSaved(page);
    await page.reload();
    await expectSigns(page, NEWCASTLE, "1X");
});

test("still shows the picks after leaving the coupon and coming back", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);

    await leaveAndReturn(page);

    await expectSigns(page, NEWCASTLE, "1");
});

test("shows a chosen sign by more than its colour", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    const signs = signsOf(page, NEWCASTLE);
    await expect(signs.getByText("✓")).toHaveCount(0);

    await signButton(page, NEWCASTLE, "X").click();

    await expect(signs.nth(1).getByText("✓")).toBeVisible();
    await expect(signs.getByText("✓")).toHaveCount(1);
    await expect(page.getByRole("list", { name: `1. ${NEWCASTLE}` })).toBeVisible();
});

test("keeps an unsaved pick when leaving the coupon and coming back", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    const saves = await holdSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect.poll(saves.sent).toBe(1);

    await leaveAndReturn(page);
    await expectSigns(page, NEWCASTLE, "1");
    await signButton(page, NEWCASTLE, "X").click();
    await expectSigns(page, NEWCASTLE, "1X");

    saves.release();
    await expectSaved(page);
    await page.reload();
    await expectSigns(page, NEWCASTLE, "1X");
});

test("says that a pick isn't saved also after leaving the coupon", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    await onSave(page, (route) => route.abort());
    await signButton(page, NEWCASTLE, "1").click();
    await expect(page.getByRole("alert")).toBeVisible();

    await leaveAndReturn(page);

    await expect(page.getByRole("alert")).toContainText("Inte sparat");
    await expectSigns(page, NEWCASTLE, "1");
});

test("a pick that is saved long after leaving the coupon counts as saved", async ({ page }) => {
    await page.clock.install();
    await createCoupon(page);
    await join(page, "Åsa");
    const saves = await holdSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect.poll(saves.sent).toBe(1);
    await page.goBack();
    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();

    // The router forgets what nobody reads. It checks every five minutes.
    await page.clock.fastForward("06:00");
    const saved = page.waitForResponse((response) => response.request().method() === "POST");
    saves.release();
    await (await saved).finished();
    await page.goForward();

    await expectSigns(page, NEWCASTLE, "1");
    await expectSaved(page);
    await expect(page.getByRole("alert")).toHaveCount(0);
});
