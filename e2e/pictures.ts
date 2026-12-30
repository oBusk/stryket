import type { Page } from "@playwright/test";

import {
    createCoupon,
    editParticipant,
    expectSaved,
    join,
    NEWCASTLE,
    numbersExplanation,
    onSave,
    signButton,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";
import { openCoupon } from "./twoPeople";

// The states that `pnpm screenshots` takes pictures of, see screenshots.ts. Two runs on the same
// code have to give identical pictures, so nothing in them may depend on when they are taken.

const SIZES = [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
];

/** What each person picks in every match, where "-" is nothing. */
const PROPOSALS = {
    Åsa: "1 1X 2 1 X 12 1 1 - 1X2 2 1 -",
    Bo: "1 1 X2 1 X 2 1 12 - 1 2 1X -",
    Cissi: "1 X 2 1X 1 2 1 1 - 1X 2 2 -",
    David: "1 1X2 2 1 X 1 1 X - 1 2 1 -",
    Maja: "1 1 2 X X2 12 1X 1 - - 2 1 -",
};

/** Takes pictures of the page as it is now, in every size, in light and dark. */
async function takePictures(page: Page, state: string, { fullPage = true } = {}): Promise<void> {
    for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme });
        for (const size of SIZES) {
            await page.setViewportSize(size);
            await page.screenshot({
                path: `${process.env.SCREENSHOTS_FOLDER}/${state}-${size.width}-${colorScheme}.png`,
                animations: "disabled",
                fullPage,
            });
        }
    }
}

/** A dialog is in the middle of the window, so the rest of a long page would say nothing. */
const takeDialogPictures = (page: Page, state: string) =>
    takePictures(page, state, { fullPage: false });

/** The odds are the last thing to arrive on a coupon. */
const expectOdds = (page: Page) => expect(numbersExplanation(page)).toBeVisible();

/** Creates a coupon where everyone has joined and picked, and stays on it as Åsa. */
async function fillInCoupon(page: Page): Promise<void> {
    await createCoupon(page);
    for (const [name, picks] of Object.entries(PROPOSALS)) {
        await join(page, name);
        await expect(page.getByText(`Du är ${name}`, { exact: true })).toBeVisible();
        for (const [index, pick] of picks.split(" ").entries()) {
            const signs = page.getByRole("article").nth(index).getByRole("button");
            for (const sign of pick.replace("-", "")) await signs.nth("1X2".indexOf(sign)).click();
        }
        await expectSaved(page);
        await expect(page.getByRole("alert")).toHaveCount(0);
    }
    await join(page, "Åsa");
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
    await expectOdds(page);
}

test("start page", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await takePictures(page, "start");
});

test("start page without a round", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Nästa omgång har inte öppnat än.")).toBeVisible();
    await takePictures(page, "start-no-round");
});

test("coupon", async ({ page, browser, baseURL, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await fillInCoupon(page);
    await takePictures(page, "coupon");

    const changeName = await editParticipant(page, "Bo");
    await expect(changeName).toBeVisible();
    await takeDialogPictures(page, "dialog-change-name");
    await changeName.getByRole("button", { name: "Avbryt" }).click();

    const visitor = await openCoupon(browser, baseURL!, page.url());
    await expectOdds(visitor);
    await takePictures(visitor, "coupon-no-name");
    await visitor.getByRole("button", { name: "Ange ditt namn" }).click();
    await expect(visitor.getByRole("dialog")).toBeVisible();
    await takeDialogPictures(visitor, "dialog-choose-name");
    await visitor.close();

    await onSave(page, (route) => route.abort());
    await signButton(page, NEWCASTLE, "2").click();
    await expect(page.getByRole("alert")).toContainText("Inte sparat");
    await takePictures(page, "coupon-unsaved");

    // Not with the `deadline` fixture, which is always a minute away: the page says when the
    // deadline was, so every run would look different.
    await page.clock.setFixedTime(Date.parse(WEEK_52.closesAt) + 60_000);
    await page.reload();
    await expect(page.getByText("Kupongen är låst.")).toBeVisible();
    await expectOdds(page);
    await takePictures(page, "coupon-locked");
});
