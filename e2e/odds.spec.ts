import type { Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    expectVotes,
    join,
    matchArticle,
    NEWCASTLE,
    signButton,
    signsOf,
} from "./couponPage";
import { type FakeRound, type FakeSvenskaSpel, WEEK_52 } from "./fakeSvenskaSpel";
import { type Deadline, expect, test } from "./fixtures";

// Every question reaches the fake, so that a new answer shows at once. The app soon gives up on
// an answer, so that the tests don't have to wait for it.
test.use({ vars: { CACHE_SECONDS: 0, ANSWER_WITHIN_SECONDS: 1 } });

const ASK_EVERY = "05:00";

const NEW_VALUES = {
    odds: ["3,50", "4,00", "2,10"],
    svenskaFolket: ["30", "25", "45"],
} satisfies Partial<FakeRound>;

const expectValues = (page: Page, ...values: [string, string][]) =>
    expect(signsOf(page, NEWCASTLE)).toHaveText(
        values.map(([odds, share]) => new RegExp(`${odds}\\s+${share} %\\s*av folket$`)),
        { useInnerText: true },
    );
const expectFirstValues = (page: Page) =>
    expectValues(page, ["4,00", "26"], ["4,20", "26"], ["1,88", "48"]);
const expectNewValues = (page: Page) =>
    expectValues(page, ["3,50", "30"], ["4,00", "25"], ["2,10", "45"]);
const expectNoValues = (page: Page) =>
    expect(signsOf(page, NEWCASTLE)).toHaveText(["1", "X", "2"], { useInnerText: true });

/** Counts how many times the page asks for odds from now on. */
function countQuestions(page: Page): () => number {
    let asked = 0;
    page.on("request", (request) => {
        if (request.url().includes("fetchCouponOdds")) asked++;
    });
    return () => asked;
}

const returnToPage = (page: Page) =>
    page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

test("new odds and Svenska folket appear without a reload", async ({ page, svenskaSpel }) => {
    await page.clock.install();
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expectFirstValues(page);

    // The next round has opened too, with the values from before.
    const next = { number: 4986, closesAt: "2100-01-02T15:59:00+01:00" };
    svenskaSpel.openRounds(next, { ...WEEK_52, ...NEW_VALUES });
    await page.clock.fastForward(ASK_EVERY);

    await expectNewValues(page);
});

test("new odds appear when someone returns to the page", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expectFirstValues(page);

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    await returnToPage(page);

    await expectNewValues(page);
});

// The narrowest phones, the most common width, and one where the text has room to spare.
for (const width of [320, 360, 412]) {
    test(`the matches stay in place when the odds arrive, ${width} px wide`, async ({
        page,
        svenskaSpel,
    }) => {
        await page.setViewportSize({ width, height: 740 });
        svenskaSpel.openRounds({ ...WEEK_52, odds: ["15,00", "10,50", "1,12"] });
        const { promise: released, resolve: release } = Promise.withResolvers<void>();
        await page.route("**/*fetchCouponOdds*", async (route) => {
            await released;
            await route.continue();
        });
        await createCoupon(page);
        await expect(page.getByRole("article")).toHaveCount(13);
        await expectNoValues(page);
        await join(page, "Åsa");
        // A chosen sign has the least room for its odds.
        for (const sign of ["1", "X", "2"] as const)
            await signButton(page, NEWCASTLE, sign).click();
        await expectSaved(page);
        const places = () =>
            page
                .getByRole("article")
                .evaluateAll((all) => all.map((match) => match.getBoundingClientRect().top));
        const before = await places();

        release();

        await expect(page.getByText("% av folket").filter({ visible: true })).toHaveCount(3 * 13);
        await expect(signButton(page, NEWCASTLE, "1")).toContainText("15,00");
        expect(await places()).toEqual(before);
    });
}

test("new odds don't get in the way of a tap", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await join(page, "Åsa");
    await expectFirstValues(page);
    await signButton(page, NEWCASTLE, "1").hover();
    await page.mouse.down();

    svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
    await returnToPage(page);
    await expectNewValues(page);
    await page.mouse.up();

    await expectSigns(page, NEWCASTLE, "1");
});

test("picking doesn't ask for odds", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await createCoupon(page);
    await expectFirstValues(page);
    const asked = countQuestions(page);

    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    await expect(matchArticle(page, NEWCASTLE).getByText("Ås", { exact: true })).not.toHaveCount(0);

    expect(asked()).toBe(0);
});

/** Creates a coupon and lets it close. Returns its round. */
async function createClosedCoupon(
    page: Page,
    svenskaSpel: FakeSvenskaSpel,
    deadline: Deadline,
): Promise<FakeRound> {
    const round = { number: 4985, closesAt: deadline.closesAt };
    svenskaSpel.openRounds(round);
    await createCoupon(page);
    await expectFirstValues(page);
    await deadline.pass(page);
    await expect(page.getByText("Kupongen är låst")).toBeVisible();
    return round;
}

async function expectNoMoreQuestions(page: Page): Promise<void> {
    const asked = countQuestions(page);
    await page.clock.fastForward(ASK_EVERY);
    await returnToPage(page);
    // Time for a question to be sent.
    await page.waitForTimeout(500);
    expect(asked()).toBe(0);
}

test("a locked coupon gets the final odds, and then stops asking", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    const round = await createClosedCoupon(page, svenskaSpel, deadline);

    // Svenska Spel's last numbers come a little after the deadline, so this answer isn't final.
    const early = page.waitForResponse("**/*fetchCouponOdds*");
    await returnToPage(page);
    await (await early).finished();
    svenskaSpel.openRounds({ ...round, ...NEW_VALUES });
    await page.clock.fastForward(ASK_EVERY);

    await expectNewValues(page);
    await expectNoMoreQuestions(page);

    await page.reload();
    await expectNewValues(page);
});

test("a locked coupon asks until it gets an answer", async ({ page, svenskaSpel, deadline }) => {
    const round = await createClosedCoupon(page, svenskaSpel, deadline);
    svenskaSpel.goDown("error");
    const failed = page.waitForResponse("**/*fetchCouponOdds*");
    await page.clock.fastForward(ASK_EVERY);
    await (await failed).finished();
    await expectFirstValues(page);

    svenskaSpel.openRounds({ ...round, ...NEW_VALUES });
    svenskaSpel.comeBack();
    await returnToPage(page);

    await expectNewValues(page);
    await expectNoMoreQuestions(page);
});

for (const trouble of ["error", "silence"] as const) {
    test(`a coupon opens and works when Svenska Spel gives ${trouble}`, async ({
        page,
        browser,
        baseURL,
        svenskaSpel,
    }) => {
        await page.clock.install();
        svenskaSpel.openRounds(WEEK_52);
        await createCoupon(page);
        await expectFirstValues(page);
        svenskaSpel.goDown(trouble);

        const friend = await browser.newPage({ baseURL });
        await friend.goto(page.url());
        await join(friend, "Bo");
        await signButton(friend, NEWCASTLE, "1").click();
        await expectSaved(friend);
        await expectVotes(page, NEWCASTLE, "Bo", "1");
        await friend.close();

        // Someone who has odds on screen keeps them, until there are new ones. Nothing is said
        // about it.
        const before = await page.locator("body").innerText();
        const answered = page.waitForEvent("requestfinished", (request) =>
            request.url().includes("fetchCouponOdds"),
        );
        await page.clock.fastForward(ASK_EVERY);
        await answered;
        await expectFirstValues(page);
        expect(await page.locator("body").innerText()).toBe(before);

        svenskaSpel.comeBack();
        svenskaSpel.openRounds({ ...WEEK_52, ...NEW_VALUES });
        await page.clock.fastForward(ASK_EVERY);
        await expectNewValues(page);
    });
}
