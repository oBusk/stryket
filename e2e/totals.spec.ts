import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    HULL,
    holdSaves,
    join,
    NEWCASTLE,
    onSave,
    participants,
    signButton,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect } from "./fixtures";
import { openCoupon, test } from "./twoPeople";

const heading = (page: Page) => page.locator("header");

test("your totals change as soon as you tap", async ({ page, friend }) => {
    await expect(heading(page)).toContainText("0 rader 0 kr 0 av 13 matcher");
    const saves = await holdSaves(page);

    await signButton(page, NEWCASTLE, "1").click();
    await expect(heading(page)).toContainText("1 rad 1 kr 1 av 13 matcher");
    await signButton(page, NEWCASTLE, "X").click();
    await signButton(page, HULL, "1").click();
    await signButton(page, HULL, "X").click();
    await signButton(page, HULL, "2").click();

    await expect(heading(page)).toContainText("6 rader 6 kr 2 av 13 matcher");
    await expect(participants(page).first()).toContainText("6 rader 6 kr 2 av 13 matcher");
    await expect(participants(friend).last()).toContainText("0 rader");
    saves.release();
    await expect(participants(friend).last()).toContainText("6 rader 6 kr 2 av 13 matcher");
});

test("everyone is listed with their full name and totals, which change live", async ({
    page,
    friend,
}) => {
    await join(friend, "Bo Bengtsson");
    await expect(participants(page)).toHaveText([
        "Åsa (du) 0 rader 0 kr 0 av 13 matcher",
        "Bo 0 rader 0 kr 0 av 13 matcher",
        "Bo Bengtsson 0 rader 0 kr 0 av 13 matcher",
    ]);

    await signButton(friend, NEWCASTLE, "1").click();
    await signButton(friend, NEWCASTLE, "2").click();

    await expect(participants(page).last()).toHaveText("Bo Bengtsson 2 rader 2 kr 1 av 13 matcher");
    await expect(heading(page)).toContainText("0 rader 0 kr 0 av 13 matcher");
    await expect(participants(friend)).toHaveText([
        "Bo Bengtsson (du) 2 rader 2 kr 1 av 13 matcher",
        "Åsa 0 rader 0 kr 0 av 13 matcher",
        "Bo 0 rader 0 kr 0 av 13 matcher",
    ]);
});

test("the cost uses the round's row price", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds({ ...WEEK_52, rowPrice: "2,00" });
    await createCoupon(page);
    await join(page, "Åsa");

    await signButton(page, NEWCASTLE, "1").click();
    await signButton(page, NEWCASTLE, "X").click();

    await expect(heading(page)).toContainText("2 rader 4 kr 1 av 13 matcher");
    await expect(participants(page)).toHaveText("Åsa (du) 2 rader 4 kr 1 av 13 matcher");
});

test("the totals say when they include a pick that isn't saved", async ({ page, friend }) => {
    await onSave(page, (route) => route.abort());
    await signButton(page, NEWCASTLE, "1").click();

    await expect(heading(page)).toContainText("1 rad 1 kr 1 av 13 matcher Inte sparat");
    await expect(participants(page)).toHaveText([
        "Åsa (du) 1 rad 1 kr 1 av 13 matcher Inte sparat",
        "Bo 0 rader 0 kr 0 av 13 matcher",
    ]);
    await expect(participants(friend).last()).toHaveText("Åsa 0 rader 0 kr 0 av 13 matcher");

    await page.unroute("**/_server/**");
    await page.getByRole("button", { name: "Försök igen" }).click();

    await expect(participants(friend).last()).toHaveText("Åsa 1 rad 1 kr 1 av 13 matcher");
    await expect(participants(page).first()).toHaveText("Åsa (du) 1 rad 1 kr 1 av 13 matcher");
    await expect(heading(page)).not.toContainText("Inte sparat");
});

test("a pick that isn't saved doesn't move the matches", async ({ page, friend: _friend }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const buttons = (match: number) => page.getByRole("article").nth(match).getByRole("button");
    // Three digits, so that the totals take up most of the line.
    for (const match of [0, 1, 2, 3, 4, 5, 6])
        for (const sign of [0, 1]) await buttons(match).nth(sign).click();
    await expectSaved(page);
    const before = await heading(page).boundingBox();

    await onSave(page, (route) => route.abort());
    await buttons(7).first().click();

    await expect(heading(page)).toContainText("128 rader 128 kr 8 av 13 matcher Inte sparat");
    expect(await heading(page).boundingBox()).toEqual(before);
});

test("without a name there are no totals of your own", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);

    await expect(page.getByRole("article")).toHaveCount(13);
    await expect(page.getByText("av 13 matcher")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Deltagare" })).toBeHidden();
});

test("someone without a name sees everyone's totals", async ({
    page,
    friend,
    browser,
    baseURL,
}) => {
    await signButton(friend, NEWCASTLE, "1").click();
    const viewer = await openCoupon(browser, baseURL!, page.url());

    await expect(participants(viewer)).toHaveText([
        "Åsa 0 rader 0 kr 0 av 13 matcher",
        "Bo 1 rad 1 kr 1 av 13 matcher",
    ]);
    await viewer.close();
});

test("the largest totals fit a phone", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 375, height: 667 });
    await createCoupon(page);
    await join(page, "Maximilianalexanderkristoffersonmaximilianalexander");
    await expect(page.getByText("Du är Max")).toBeVisible();

    for (const sign of await page.getByRole("article").getByRole("button").all())
        await sign.click();

    const largest = "1 594 323 rader 1 594 323 kr 13 av 13 matcher";
    await expect(heading(page)).toContainText(largest);
    await expect(participants(page)).toContainText(largest);
    await expect(heading(page).getByText("av 13 matcher")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(375);
});
