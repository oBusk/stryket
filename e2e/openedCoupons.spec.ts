import type { Page } from "@playwright/test";

import { createCoupon, idIn, join, loseCoupon } from "./couponPage";
import { type FakeSvenskaSpel, WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

// Every question reaches the fake, so that the start page shows at once that no round is open or
// that Svenska Spel has gone down.
test.use({ vars: { CACHE_SECONDS: 0 } });

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

const heading = (page: Page) => page.getByRole("heading", { name: "Dina kuponger" });
const coupons = (page: Page) => page.getByRole("main").getByRole("listitem");

/** Creates a coupon and joins it with each name in turn. Returns its address. */
async function couponWith(page: Page, ...names: string[]): Promise<string> {
    await createCoupon(page);
    for (const name of names) await join(page, name);
    await expect(page.getByRole("article")).toHaveCount(13);
    return page.url();
}

test("lists coupons opened on this device, the last opened first", async ({ page }) => {
    const shared = await couponWith(page, "Oscar", "Anna");
    await couponWith(page, "Bo");

    await page.goto("/");
    await expect(heading(page)).toBeVisible();
    await expect(page.getByText("Listan sparas bara på den här enheten.")).toBeVisible();
    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Bo", "Stryktipset v 52 Oscar, Anna"]);

    await coupons(page).nth(1).getByRole("link").click();
    await expect(page).toHaveURL(shared);
    await expect(page.getByText("Du är Anna")).toBeVisible();

    await page.goBack();
    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Oscar, Anna", "Stryktipset v 52 Bo"]);
});

test("lists a coupon that someone else created once it has been opened", async ({
    page,
    browser,
    baseURL,
}) => {
    const link = await couponWith(page, "Oscar");
    const friend = await browser.newPage({ baseURL });

    await friend.goto("/");
    await expect(friend.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(friend)).toBeHidden();

    await friend.goto(link);
    await expect(friend.getByRole("article")).toHaveCount(13);
    await friend.goto("/");
    await expect(coupons(friend)).toHaveText(["Stryktipset v 52 Oscar"]);
    await friend.close();
});

test("doesn't list a coupon that was left before anyone joined", async ({ page }) => {
    await couponWith(page);
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();

    await page.goto("/");

    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(page)).toBeHidden();
});

test("lists an empty coupon once someone else joins it while it is open", async ({
    page,
    browser,
    baseURL,
}) => {
    const link = await couponWith(page);
    const friend = await browser.newPage({ baseURL });
    await friend.goto(link);
    await join(friend, "Anna");
    await friend.close();
    await expect(page.getByText("Anna", { exact: true }).first()).toBeVisible();

    await page.goto("/");

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Anna"]);
});

test("keeps the order when someone else joins a listed coupon", async ({
    page,
    context,
    browser,
    baseURL,
}) => {
    const link = await couponWith(page, "Oscar");
    const otherTab = await context.newPage();
    await couponWith(otherTab, "Bo");

    const friend = await browser.newPage({ baseURL });
    await friend.goto(link);
    await join(friend, "Anna");
    await friend.close();
    await expect(page.getByText("Anna", { exact: true }).first()).toBeVisible();

    await otherTab.goto("/");

    await expect(coupons(otherTab)).toHaveText([
        "Stryktipset v 52 Bo",
        "Stryktipset v 52 Oscar, Anna",
    ]);
});

test("lists someone who joined since the coupon was listed", async ({ page }) => {
    await couponWith(page, "Oscar");
    await page.goto("/");
    await coupons(page).getByRole("link").click();
    await join(page, "Anna");

    await page.goBack();

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Oscar, Anna"]);
});

for (const [situation, change, message] of [
    ["no round is open", (fake) => fake.openRounds(), "Nästa omgång har inte öppnat än."],
    [
        "Svenska Spel answers with an error",
        (fake) => fake.goDown("error"),
        "Vi når inte Svenska Spel just nu, så det går inte att skapa en kupong.",
    ],
    ["Svenska Spel doesn't answer", (fake) => fake.goDown("silence"), "Hämtar omgången …"],
] satisfies [string, (fake: FakeSvenskaSpel) => void, string][]) {
    test(`lists coupons when ${situation}`, async ({ page, svenskaSpel }) => {
        await couponWith(page, "Oscar");
        change(svenskaSpel);

        await page.goto("/");

        await expect(coupons(page)).toHaveText(["Stryktipset v 52 Oscar"]);
        await expect(page.getByText(message)).toBeVisible();
    });
}

test("leaves out a coupon that can't be found", async ({ page }) => {
    const gone = await couponWith(page, "Oscar");
    await couponWith(page, "Anna");
    await loseCoupon(page, gone);

    await page.goto("/");

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Anna"]);
});

test("shows no empty list when its only coupon can't be found", async ({ page }) => {
    const gone = await couponWith(page, "Oscar");
    await loseCoupon(page, gone);

    await page.goto("/");

    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(page)).toBeHidden();
});

test("still links to a coupon that couldn't be fetched", async ({ page }) => {
    const unreachable = await couponWith(page, "Oscar");
    await couponWith(page, "Anna");
    await page.route(`**/_server/**${idIn(unreachable)}*`, (route) => route.abort());

    await page.goto("/");

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Anna", "Kupongen kunde inte hämtas"]);
    await page.unrouteAll();
    await coupons(page).nth(1).getByRole("link").click();
    await expect(page).toHaveURL(unreachable);
});

test("doesn't list a mistyped link", async ({ page }) => {
    await page.goto("/kupong/finns-inte");
    await expect(page.getByRole("heading", { name: "Kupongen finns inte" })).toBeVisible();

    await page.goto("/");

    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(page)).toBeHidden();
});
