import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test("shows the game, week and deadline of the current round in Swedish time", async ({
    page,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);

    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Stryktipset v 52" })).toBeVisible();
    await expect(page.getByText("Stänger lördag 26 december kl. 15.59")).toBeVisible();
});

test("says that the next round hasn't opened yet when none is open", async ({
    page,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds();

    await page.goto("/");

    await expect(page.getByText("Nästa omgång har inte öppnat än.")).toBeVisible();
});

test("asks Svenska Spel once for visitors who come close together", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    const other = await browser.newPage({ baseURL });

    for (const visitor of [page, other]) {
        await visitor.goto("/");
        await expect(visitor.getByRole("heading", { name: "Stryktipset v 52" })).toBeVisible();
    }

    expect(svenskaSpel.requests).toBe(1);
    await other.close();
});

test("shows the round that closes first when several are open", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds({ number: 4986, closesAt: "2027-01-02T15:59:00+01:00" }, WEEK_52);

    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Stryktipset v 52" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Stryktipset v 53" })).toBeHidden();
});

test("gets only the page frame from the server", async ({ request, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);

    const html = await (await request.get("/")).text();

    expect(html).toContain("Hämtar omgången");
    expect(svenskaSpel.requests).toBe(0);
});

test("is hidden from search engines", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});
