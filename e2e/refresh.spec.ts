import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    expectVotes,
    join,
    NEWCASTLE,
    signButton,
    signsOf,
} from "./couponPage";
import { type FakeRound, WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

const REFRESH_SECONDS = 2;
const REFRESH_MS = REFRESH_SECONDS * 1_000;
test.use({ vars: { REFRESH_SECONDS, CACHE_SECONDS: 1 } });

const NEW_VALUES = {
    odds: ["3,50", "4,00", "2,10"],
    svenskaFolket: ["30", "25", "45"],
} satisfies Partial<FakeRound>;

const expectNewValues = (page: Page) =>
    expect(signsOf(page, NEWCASTLE)).toHaveText(
        [
            /^1.*3,50\s*30 % av folket$/s,
            /^X.*4,00\s*25 % av folket$/s,
            /^2.*2,10\s*45 % av folket$/s,
        ],
        { useInnerText: true },
    );

test("new odds, Svenska folket and deadline appear without a reload", async ({
    page,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expect(signsOf(page, NEWCASTLE).first()).toContainText("4,00");

    const closesAt = "2099-12-26T14:30:00+01:00";
    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES, closesAt });

    await expectNewValues(page);
    await expect(page.getByText("Stänger lördag 26 december kl. 14.30")).toBeVisible();
});

test("a coupon that was unloaded between refreshes still gets the next one", async ({
    page,
    svenskaSpel,
    server,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);

    await server.app.getWorker().evictDurableObject("Coupon", {
        name: page.url().split("/").at(-1)!,
        webSockets: "hibernate",
    });
    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });

    await expectNewValues(page);
});

test("a refresh doesn't get in the way of a tap", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").hover();
    await page.mouse.down();

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    await expectNewValues(page);
    await page.mouse.up();

    await expectSigns(page, NEWCASTLE, "1");
});

test("stops asking Svenska Spel when nobody has the coupon open", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expect.poll(() => svenskaSpel.requests).toBeGreaterThan(1);

    const url = page.url();
    await page.goto("about:blank");
    // Time for a refresh that had already begun.
    await page.waitForTimeout(1_000);
    const asked = svenskaSpel.requests;
    await page.waitForTimeout(3 * REFRESH_MS);
    expect(svenskaSpel.requests).toBe(asked);

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    await page.goto(url);
    await expectNewValues(page);
});

test("an earlier deadline locks the coupon, which then stops asking Svenska Spel", async ({
    page,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expect(page.getByText(/^Stänger /)).toBeVisible();

    svenskaSpel.openRounds({ ...WEEK_52, closesAt: "2026-12-20T15:59:00+01:00" });

    await expect(page.getByText("Kupongen är låst")).toBeVisible();
    await expect(page.getByText("Stängde söndag 20 december kl. 15.59")).toBeVisible();
    const asked = svenskaSpel.requests;
    await page.waitForTimeout(3 * REFRESH_MS);
    expect(svenskaSpel.requests).toBe(asked);
});

const outdatedNote = (page: Page) =>
    page.getByText("Odds och Svenska folket kunde inte uppdateras.");

test("never takes values from another round", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES, number: 4986 });

    await expect(outdatedNote(page)).toBeVisible();
    await expect(signsOf(page, NEWCASTLE).first()).toContainText("4,00");
    await expect(page.getByRole("heading", { level: 1, name: "Stryktipset v 52" })).toBeVisible();
});

const swedishTime = (time: number) =>
    new Date(time)
        .toLocaleTimeString("sv-SE", {
            timeZone: "Europe/Stockholm",
            hour: "2-digit",
            minute: "2-digit",
        })
        .replace(":", ".");

test("says how old the values are when they can't be updated, until they can", async ({
    page,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    const before = Date.now();
    await createCoupon(page);
    svenskaSpel.goDown("error");
    const after = Date.now() + REFRESH_MS;

    await expect(outdatedNote(page)).toBeVisible();
    const sentence = (time: number) =>
        `Odds och Svenska folket kunde inte uppdateras. Senast hämtade ${swedishTime(time)}.`;
    expect([sentence(before), sentence(after)]).toContain(await outdatedNote(page).innerText());
    await expect(signsOf(page, NEWCASTLE).first()).toContainText("4,00");

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    svenskaSpel.comeBack();
    await expect(outdatedNote(page)).toHaveCount(0);
    await expectNewValues(page);
});

test("includes the date when the values aren't from today", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    const fetched = new Date().toLocaleDateString("sv-SE", {
        timeZone: "Europe/Stockholm",
        day: "numeric",
        month: "long",
    });
    svenskaSpel.goDown("error");

    await expect(outdatedNote(page)).toHaveText(/ Senast hämtade \d\d\.\d\d\.$/);

    // The page stays open past midnight.
    await page.clock.setFixedTime(Date.now() + 24 * 60 * 60_000);

    await expect(outdatedNote(page)).toHaveText(
        new RegExp(` Senast hämtade ${fetched} \\d\\d\\.\\d\\d\\.$`),
    );
});

test("a coupon opens and works while Svenska Spel doesn't answer", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await join(page, "Åsa");
    const asked = svenskaSpel.requests;
    svenskaSpel.goDown("silence");
    // A refresh is now waiting for an answer, which takes longer than everything below.
    await expect.poll(() => svenskaSpel.requests).toBeGreaterThan(asked);

    const friend = await browser.newPage({ baseURL });
    await friend.goto(page.url());
    await expect(friend.getByRole("article")).toHaveCount(13, { timeout: 3_000 });
    await expect(signsOf(friend, NEWCASTLE).first()).toContainText("4,00");
    await join(friend, "Bo");
    await signButton(friend, NEWCASTLE, "1").click();
    await expectSaved(friend);
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await expect(outdatedNote(page)).toHaveCount(0);

    await expect(outdatedNote(page)).toBeVisible({ timeout: 15_000 });
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await friend.close();
});

test("leaves out values that were never fetched", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds({ ...WEEK_52, published: false });
    await createCoupon(page);
    svenskaSpel.goDown("error");

    await expect(outdatedNote(page)).toBeVisible();
    await expect(signsOf(page, NEWCASTLE)).toHaveText(["1", "X", "2"], { useInnerText: true });

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    svenskaSpel.comeBack();
    await expectNewValues(page);
});
