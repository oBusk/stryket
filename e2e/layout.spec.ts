import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectVotes,
    holdSaves,
    join,
    matchArticle,
    NEWCASTLE,
    onSave,
    removeParticipant,
    signButton,
} from "./couponPage";
import { expect } from "./fixtures";
import { test } from "./twoPeople";

/** Where every match is on the page, however far it is scrolled. */
const places = (page: Page) =>
    page.evaluate<number[]>(
        `[...document.querySelectorAll("article")].map((match) => match.getBoundingClientRect().y + scrollY)`,
    );

const agreed = (page: Page) => matchArticle(page, NEWCASTLE).getByText("Alla eniga");

// Whatever can appear after the matches do has to be added here. A narrow phone, where a heading
// and "Alla eniga" don't fit on one line, and a computer.
for (const width of [360, 1280]) {
    test(`the matches stay in place whatever happens, ${width} px wide`, async ({
        page,
        friend,
    }) => {
        await page.setViewportSize({ width, height: 640 });
        const { promise: oddsReleased, resolve: releaseOdds } = Promise.withResolvers<void>();
        await page.route("**/*fetchCouponOdds*", async (route) => {
            await oddsReleased;
            await route.continue();
        });
        await page.reload();
        await expect(page.getByRole("article")).toHaveCount(13);
        await expect(page.getByText("av 13 matcher").first()).toBeVisible();
        const before = await places(page);
        const expectInPlace = async (when: string) =>
            expect(await places(page), when).toEqual(before);
        const buttons = (match: number) => page.getByRole("article").nth(match).getByRole("button");

        releaseOdds();
        await expect(page.getByText(/^Under rutorna står/).filter({ visible: true })).toBeVisible();
        await expectInPlace("the odds have arrived");

        const saves = await holdSaves(page);
        await signButton(page, NEWCASTLE, "1").click();
        await expect(page.getByText("Sparar …")).toHaveCSS("opacity", "1");
        await expectInPlace("a pick is being saved");
        saves.release();
        await expectSaved(page);
        await page.unroute("**/_server/**");

        for (const name of ["Bo", "Cissi", "David", "Maja"]) {
            await join(friend, name);
            await expect(friend.getByText(`Du är ${name}`, { exact: true })).toBeVisible();
            await signButton(friend, NEWCASTLE, "1").click();
            await expectVotes(page, NEWCASTLE, name, "1");
            await expectInPlace(`${name} has joined and picked`);
        }
        await expect(agreed(page)).toBeVisible();
        await signButton(friend, NEWCASTLE, "X").click();
        await expect(agreed(page)).toBeHidden();
        await expectInPlace("not everyone agrees any more");
        await removeParticipant(friend, "Maja");
        await expectVotes(page, NEWCASTLE, "Maja", "");
        await expectInPlace("someone has been removed");

        const failAndRetry = async (match: number, totals: string) => {
            await onSave(page, (route) => route.abort());
            await buttons(match).first().click();
            await expect(page.getByRole("button", { name: "Försök igen" })).toBeVisible();
            await expect(page.locator("header")).toContainText(`${totals} matcher Inte sparat`);
            await expectInPlace(`a pick isn't saved, with ${totals}`);
            await page.unroute("**/_server/**");
            await page.getByRole("button", { name: "Försök igen" }).click();
            await expect(page.getByRole("alert")).toHaveCount(0);
            await expectInPlace(`the pick is saved after all, with ${totals}`);
        };
        await failAndRetry(1, "1 rad 1 kr 2 av 13");
        // Enough for the totals to take up the whole line on a phone.
        for (let match = 2; match < 12; match++)
            for (const sign of [0, 1]) await buttons(match).nth(sign).click();
        await expectSaved(page);
        await expectInPlace("there are many rows");
        await failAndRetry(12, "1 024 rader 1 024 kr 13 av 13");
    });
}

test("the matches stay in place under one whose pick came too late", async ({
    page,
    svenskaSpel,
}) => {
    await page.setViewportSize({ width: 360, height: 640 });
    // So that the page doesn't know that the coupon is locked.
    await page.clock.install({ time: Date.now() - 60 * 60_000 });
    const closesAt = Date.now() + 5_000;
    svenskaSpel.openRounds({ number: 4985, closesAt: new Date(closesAt).toISOString() });
    await createCoupon(page);
    await join(page, "Åsa");
    // The message that the coupon is locked moves them all, but then nothing can be tapped.
    const distances = async () => (await places(page)).map((place, index, all) => place - all[0]);
    const before = await distances();
    await page.waitForTimeout(Math.max(0, closesAt - Date.now()));

    await signButton(page, NEWCASTLE, "1").click();

    await expect(page.getByRole("alert")).toHaveText("Ändringen kom för sent och togs bort.");
    expect(await distances()).toEqual(before);
});
