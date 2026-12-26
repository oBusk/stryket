import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    expectVotes,
    holdSaves,
    join,
    matchArticle,
    NEWCASTLE,
    signButton,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect } from "./fixtures";
import { openCoupon, test } from "./twoPeople";

const HULL = "Hull – Liverpool";

const agreed = (page: Page, match: string) => matchArticle(page, match).getByText("Alla eniga");

test("each button shows who picked the sign, with you as Du", async ({
    page,
    friend,
    browser,
    baseURL,
}) => {
    const third = await openCoupon(browser, baseURL!, page.url());
    await join(third, "Bosse");
    await signButton(third, NEWCASTLE, "1").click();
    await signButton(friend, NEWCASTLE, "1").click();
    await signButton(friend, NEWCASTLE, "X").click();
    await signButton(page, NEWCASTLE, "1").click();

    const home = signButton(page, NEWCASTLE, "1");
    await expect(home).toHaveAccessibleName("1 4,00 Röster: Du, Bo, Bosse 26 % av folket");
    await expect(signButton(page, NEWCASTLE, "X")).toHaveAccessibleName(
        "X 4,20 Röster: Bo 26 % av folket",
    );
    await expect(signButton(page, NEWCASTLE, "2")).toHaveAccessibleName("2 1,88 48 % av folket");

    const you = home.getByText("Du", { exact: true });
    const bo = home.getByText("Bo", { exact: true });
    await expect(you).toBeVisible();
    await expect(bo).toBeVisible();
    await expect(home.getByText("Bos", { exact: true })).toBeVisible();
    const highlight = "rgb(255, 210, 31)";
    await expect(you).toHaveCSS("background-color", highlight);
    await expect(bo).not.toHaveCSS("background-color", highlight);
    await third.close();
});

test("nobody else is shortened to Du", async ({ page, friend }) => {
    await join(friend, "Duncan");
    await signButton(friend, NEWCASTLE, "1").click();

    const home = signButton(page, NEWCASTLE, "1");
    await expect(home.getByText("Dun", { exact: true })).toBeVisible();
});

test("says when everyone who has picked a match agrees", async ({ page, friend }) => {
    await signButton(page, NEWCASTLE, "1").click();
    await expectVotes(friend, NEWCASTLE, "Åsa", "1");
    await expect(agreed(friend, NEWCASTLE)).toHaveCount(0);

    await signButton(friend, NEWCASTLE, "1").click();
    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    await expect(agreed(friend, NEWCASTLE)).toBeVisible();
    await expect(agreed(page, HULL)).toHaveCount(0);

    await signButton(friend, NEWCASTLE, "X").click();
    await expect(agreed(page, NEWCASTLE)).toHaveCount(0);
});

test("counts a tap that isn't saved yet", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    const saves = await holdSaves(page);

    await signButton(page, NEWCASTLE, "1").click();

    await expectVotes(page, NEWCASTLE, "Du", "1");
    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    await expect(agreed(friend, NEWCASTLE)).toHaveCount(0);
    saves.release();
    await expect(agreed(friend, NEWCASTLE)).toBeVisible();
});

test("a live update doesn't get in the way of a tap", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await signButton(page, NEWCASTLE, "1").getByText("Bo", { exact: true }).last().hover();
    await page.mouse.down();

    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "");
    await page.mouse.up();

    await expectSigns(page, NEWCASTLE, "1");
});

test("five participants on the same sign fit a phone", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 375, height: 667 });
    await createCoupon(page);
    const long = "Maximilianalexanderkristofferson";
    for (const name of [`${long}a`, `${long}b`, "Bosse", "Cissi", "Åsa"]) {
        await join(page, name);
        await expect(page.getByText(`Du är ${name}`, { exact: true })).toBeVisible();
        await signButton(page, NEWCASTLE, "1").click();
        await expectSaved(page);
    }

    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(375);
    const button = signButton(page, NEWCASTLE, "1");
    const outer = (await button.boundingBox())!;
    for (const label of ["Du", `${long}a`, `${long}b`, "Bo", "Ci"]) {
        const badge = (await button.getByText(label, { exact: true }).boundingBox())!;
        expect(badge.x).toBeGreaterThanOrEqual(outer.x);
        expect(badge.x + badge.width).toBeLessThanOrEqual(outer.x + outer.width);
        expect(badge.y + badge.height).toBeLessThanOrEqual(outer.y + outer.height);
    }
});
