import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    failSaves,
    holdSaves,
    HULL,
    join,
    matchArticle,
    NEWCASTLE,
    signButton,
    signsOf,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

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

test("picks one, two and three signs, and removes them, for good", async ({
    page,
    storeCoupon,
}) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");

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

test("continues the same proposal on a second device", async ({ page, visit, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);

    const phone = await visit(page.url());
    await join(phone, "Åsa");
    await expectSigns(phone, NEWCASTLE, "1");
    await signButton(phone, NEWCASTLE, "X").click();
    await expectSaved(phone);

    await page.reload();
    await expectSigns(page, NEWCASTLE, "1X");
});

test("keeps participants' picks apart", async ({ page, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSigns(page, NEWCASTLE, "1");

    await join(page, "Bo");
    await expectSigns(page, NEWCASTLE, "");

    await page.getByRole("button", { name: "Byt" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Åsa" }).click();
    await expectSigns(page, NEWCASTLE, "1");
});

test("shows taps at once and counts them all when the server is slow", async ({
    page,
    storeCoupon,
}) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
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

test("says that a pick isn't saved, and saves it on another try", async ({ page, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    const stopFailing = await failSaves(page);

    await signButton(page, NEWCASTLE, "1").click();
    const newcastle = matchArticle(page, NEWCASTLE);
    await expect(newcastle.getByRole("alert")).toContainText("Inte sparat");
    await expectSigns(page, NEWCASTLE, "1");
    await expect(page.getByRole("alert")).toHaveCount(1);

    await stopFailing();
    await newcastle.getByRole("button", { name: "Försök igen" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectSaved(page);
    await page.reload();
    await expectSigns(page, NEWCASTLE, "1");
});

test("a new tap also saves what couldn't be saved before", async ({ page, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    const stopFailing = await failSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect(page.getByRole("alert")).toBeVisible();

    await stopFailing();
    await signButton(page, NEWCASTLE, "X").click();

    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectSaved(page);
    await page.reload();
    await expectSigns(page, NEWCASTLE, "1X");
});

test("shows a chosen sign by more than its colour", async ({ page, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    const signs = signsOf(page, NEWCASTLE);
    const strokes = signs.getByTestId("pencil-stroke");
    await expect(strokes).toHaveCount(0);

    await signButton(page, NEWCASTLE, "X").click();

    await expect(strokes).toHaveCount(1);
    const stroke = signs.nth(1).getByTestId("pencil-stroke");
    await expect(stroke).toBeVisible();
    // An element that paints nothing counts as visible too.
    await expect(stroke).toHaveCSS("background-color", "rgb(255, 92, 92)");
    await expect(stroke).toHaveCSS("clip-path", "inset(0px)");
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
    await failSaves(page);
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
