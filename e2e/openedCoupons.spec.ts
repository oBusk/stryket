import type { Page } from "@playwright/test";

import { expectYouAre, idIn, join, loseCoupon } from "./couponPage";
import { type FakeSvenskaSpel, WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test as base } from "./fixtures";

const test = base.extend<{ openCouponWith: (page: Page, ...names: string[]) => Promise<string> }>({
    /** Opens a coupon that these people are on, as the last of them. Returns its address. */
    openCouponWith: ({ storeCoupon }, use) =>
        use(async (page, ...names) => {
            const coupon = await storeCoupon(Object.fromEntries(names.map((name) => [name, ""])));
            if (names.length > 0) await coupon.openAs(page, names.at(-1)!);
            else await page.goto(coupon.path);
            await expect(page.getByRole("article")).toHaveCount(13);
            return page.url();
        }),
});

// Every question reaches the fake, so that the start page shows at once that no round is open or
// that Svenska Spel has gone down.
test.use({ vars: { CACHE_SECONDS: 0 } });

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

const heading = (page: Page) => page.getByRole("heading", { name: "Dina kuponger" });
const coupons = (page: Page) => page.getByRole("main").getByRole("listitem");

test("lists coupons opened on this device, the last opened first", async ({
    page,
    openCouponWith,
}) => {
    const shared = await openCouponWith(page, "Oscar", "Anna");
    await openCouponWith(page, "Bo");

    await page.goto("/");
    await expect(heading(page)).toBeVisible();
    await expect(page.getByText("Listan sparas bara på den här enheten.")).toBeVisible();
    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Bo", "Stryktipset v 52 Oscar, Anna"]);

    await coupons(page).nth(1).getByRole("link").click();
    await expect(page).toHaveURL(shared);
    await expectYouAre(page, "Anna");

    await page.goBack();
    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Oscar, Anna", "Stryktipset v 52 Bo"]);
});

test("lists a coupon that someone else created once it has been opened", async ({
    page,
    visit,
    openCouponWith,
}) => {
    const link = await openCouponWith(page, "Oscar");
    const friend = await visit("/");
    await expect(friend.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(friend)).toBeHidden();

    await friend.goto(link);
    await expect(friend.getByRole("article")).toHaveCount(13);
    await friend.goto("/");
    await expect(coupons(friend)).toHaveText(["Stryktipset v 52 Oscar"]);
});

test("doesn't list a coupon that was left before anyone joined", async ({
    page,
    openCouponWith,
}) => {
    await openCouponWith(page);
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();

    await page.goto("/");

    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(page)).toBeHidden();
});

test("lists an empty coupon once someone else joins it while it is open", async ({
    page,
    visit,
    openCouponWith,
}) => {
    const link = await openCouponWith(page);
    const friend = await visit(link);
    await join(friend, "Anna");
    await expect(page.getByText("Anna", { exact: true }).first()).toBeVisible();

    await page.goto("/");

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Anna"]);
});

test("keeps the order when someone else joins a listed coupon", async ({
    page,
    context,
    visit,
    openCouponWith,
}) => {
    const link = await openCouponWith(page, "Oscar");
    const otherTab = await context.newPage();
    await openCouponWith(otherTab, "Bo");

    const friend = await visit(link);
    await join(friend, "Anna");
    await expect(page.getByText("Anna", { exact: true }).first()).toBeVisible();

    await otherTab.goto("/");

    await expect(coupons(otherTab)).toHaveText([
        "Stryktipset v 52 Bo",
        "Stryktipset v 52 Oscar, Anna",
    ]);
});

test("lists someone who joined since the coupon was listed", async ({ page, openCouponWith }) => {
    await openCouponWith(page, "Oscar");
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
    test(`lists coupons when ${situation}`, async ({ page, svenskaSpel, openCouponWith }) => {
        await openCouponWith(page, "Oscar");
        change(svenskaSpel);

        await page.goto("/");

        await expect(coupons(page)).toHaveText(["Stryktipset v 52 Oscar"]);
        await expect(page.getByText(message)).toBeVisible();
    });
}

test("leaves out a coupon that can't be found", async ({ page, openCouponWith }) => {
    const gone = await openCouponWith(page, "Oscar");
    await openCouponWith(page, "Anna");
    await loseCoupon(page, gone);

    await page.goto("/");

    await expect(coupons(page)).toHaveText(["Stryktipset v 52 Anna"]);
});

test("shows no empty list when its only coupon can't be found", async ({
    page,
    openCouponWith,
}) => {
    const gone = await openCouponWith(page, "Oscar");
    await loseCoupon(page, gone);

    await page.goto("/");

    await expect(page.getByRole("button", { name: "Skapa kupong" })).toBeVisible();
    await expect(heading(page)).toBeHidden();
});

test("still links to a coupon that couldn't be fetched", async ({ page, openCouponWith }) => {
    const unreachable = await openCouponWith(page, "Oscar");
    await openCouponWith(page, "Anna");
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
