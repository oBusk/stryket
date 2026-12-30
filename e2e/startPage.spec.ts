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
    svenskaSpel.openRounds({ number: 4986, closesAt: "2100-01-02T15:59:00+01:00" }, WEEK_52);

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

test("says what the app is for in the server's answer, also when no round is open", async ({
    request,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds();

    const html = await (await request.get("/")).text();

    expect(html).toContain("Tippa Stryktipset tillsammans.");
});

test("stops showing a round at its deadline, though the answer was just cached", async ({
    page,
    svenskaSpel,
}) => {
    // Keeps the real clock, which is the one that Cloudflare's cache follows.
    const closesAt = new Date(Date.now() + 5_000).toISOString();
    svenskaSpel.openRounds({ number: 4985, closesAt });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Stryktipset v" })).toBeVisible();

    // The timeout is well below how long an answer is normally cached.
    await expect(async () => {
        await page.reload();
        await expect(page.getByText("Nästa omgång har inte öppnat än.")).toBeVisible({
            timeout: 1_000,
        });
    }).toPass({ timeout: 15_000 });
});
