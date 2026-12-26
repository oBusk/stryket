import type { Browser, Page, WebSocket, WebSocketRoute } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    holdSaves,
    join,
    matchArticle,
    signButton,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test as base } from "./fixtures";

const NEWCASTLE = "Newcastle – Manchester City";

/** `page` is Åsa's, and `friend` is Bo's page with the same coupon open. */
const test = base.extend<{ friend: Page }>({
    friend: async ({ page, browser, baseURL, svenskaSpel }, use) => {
        svenskaSpel.openRounds(WEEK_52);
        await createCoupon(page);
        await join(page, "Åsa");
        const friend = await openCoupon(browser, baseURL!, page.url());
        await join(friend, "Bo");
        await use(friend);
        await friend.close();
    },
});

async function openCoupon(browser: Browser, baseURL: string, url: string): Promise<Page> {
    const page = await browser.newPage({ baseURL });
    await page.goto(url);
    return page;
}

/** Waits until the page shows this about others' picks for the match, such as "Bo 1X". */
const expectOthers = (page: Page, match: string, picks: string) =>
    expect(matchArticle(page, match).getByText(picks, { exact: true })).toBeVisible();

const notConnected = (page: Page) => page.getByText("Ingen anslutning. Ansluter igen …");

/** Reloads the page with its live connection in the test's hands. */
async function controlConnection(page: Page) {
    let refusing = false;
    let connections: { route: WebSocketRoute; silent: boolean }[] = [];
    await page.routeWebSocket("**/live", (route) => {
        if (refusing) return void route.close();
        const connection = { route, silent: false };
        connections.push(connection);
        const server = route.connectToServer();
        route.onMessage((message) => {
            if (!connection.silent) server.send(message);
        });
        server.onMessage((message) => {
            if (!connection.silent) route.send(message);
        });
    });
    await page.reload();
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(13);
    return {
        /** Ends the connection, and refuses new ones until `restore`. */
        async lose() {
            refusing = true;
            await Promise.all(connections.map(({ route }) => route.close()));
            connections = [];
        },
        restore() {
            refusing = false;
        },
        /** Stops everything on the connection without closing it. New ones work. */
        silence() {
            for (const connection of connections) connection.silent = true;
        },
    };
}

test("a friend's pick appears without a reload, also when it changes", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectOthers(page, NEWCASTLE, "Bo 1");

    await signButton(friend, NEWCASTLE, "X").click();
    await expectOthers(page, NEWCASTLE, "Bo 1X");
});

test("a new participant appears among the names to choose from", async ({
    page,
    friend,
    browser,
    baseURL,
}) => {
    await page.getByRole("button", { name: "Byt" }).click();
    const names = page.getByRole("dialog").getByRole("listitem");
    await expect(names).toHaveText(["Åsa", "Bo"]);

    const third = await openCoupon(browser, baseURL!, friend.url());
    await join(third, "Cia");

    await expect(names).toHaveText(["Åsa", "Bo", "Cia"]);
    await third.close();
});

test("a live update doesn't get in the way of choosing a name", async ({ page, friend }) => {
    await page.getByRole("button", { name: "Byt" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Bo" }).hover();
    await page.mouse.down();

    await signButton(friend, NEWCASTLE, "1").click();
    await expectOthers(page, NEWCASTLE, "Bo 1");
    await page.mouse.up();

    await expect(page.getByText("Du är Bo", { exact: true })).toBeVisible();
});

test("says when the connection is lost, and catches up when it is back", async ({
    page,
    friend,
}) => {
    const connection = await controlConnection(page);
    await signButton(friend, NEWCASTLE, "1").click();
    await expectOthers(page, NEWCASTLE, "Bo 1");
    await expect(notConnected(page)).toHaveCount(0);

    await connection.lose();
    await expect(notConnected(page)).toBeInViewport();
    await expect(notConnected(page)).toHaveCSS("opacity", "1");
    await signButton(friend, NEWCASTLE, "X").click();
    await expectSaved(friend);
    await expectOthers(page, NEWCASTLE, "Bo 1");

    connection.restore();
    await expectOthers(page, NEWCASTLE, "Bo 1X");
    await expect(notConnected(page)).toHaveCount(0);
});

test("replaces a connection that has gone silent", async ({ page, friend }) => {
    await page.clock.install();
    const connection = await controlConnection(page);

    connection.silence();
    await signButton(friend, NEWCASTLE, "1").click();
    await expectSaved(friend);
    await page.clock.fastForward(15_000);
    await page.clock.fastForward(5_000);
    await expectOthers(page, NEWCASTLE, "Bo 1");
});

test("catches up at once when someone returns to the page", async ({ page, friend }) => {
    await page.clock.install();
    const connection = await controlConnection(page);
    // With the time standing still, neither regular checks nor new attempts happen.
    await page.clock.pauseAt(Date.now() + 60_000);
    const returnToPage = () =>
        page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

    connection.silence();
    await signButton(friend, NEWCASTLE, "1").click();
    await expectSaved(friend);
    await returnToPage();
    await expectOthers(page, NEWCASTLE, "Bo 1");

    await connection.lose();
    await expect(notConnected(page)).toBeVisible();
    await signButton(friend, NEWCASTLE, "X").click();
    await expectSaved(friend);
    connection.restore();
    await returnToPage();
    await expectOthers(page, NEWCASTLE, "Bo 1X");
});

test("keeps a connection that answers", async ({ page, friend }) => {
    await page.clock.install();
    const sockets: WebSocket[] = [];
    page.on("websocket", (socket) => sockets.push(socket));
    await page.reload();
    await expect.poll(() => sockets.length).toBe(1);
    await expect(page.getByText("Du är Åsa")).toBeVisible();

    for (let check = 0; check < 3; check++) {
        const answered = sockets[0].waitForEvent("framereceived");
        await page.clock.fastForward(15_000);
        await answered;
    }
    await page.clock.fastForward(5_000);

    await signButton(friend, NEWCASTLE, "1").click();
    await expectOthers(page, NEWCASTLE, "Bo 1");
    expect(sockets).toHaveLength(1);
});

test("an idle coupon can be unloaded without losing its connections", async ({
    page,
    friend,
    server,
}) => {
    const sockets: WebSocket[] = [];
    for (const each of [page, friend]) {
        each.on("websocket", (socket) => sockets.push(socket));
        await each.reload();
        await expect(each.getByText("Du är")).toBeVisible();
    }

    await server.app.getWorker().evictDurableObject("Coupon", {
        name: page.url().split("/").at(-1)!,
        webSockets: "hibernate",
    });
    await signButton(friend, NEWCASTLE, "1").click();

    await expectOthers(page, NEWCASTLE, "Bo 1");
    expect(sockets).toHaveLength(2);
});

test("a live update doesn't undo a tap that isn't saved yet", async ({ page, friend }) => {
    const saves = await holdSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect.poll(saves.sent).toBe(1);

    await signButton(friend, NEWCASTLE, "2").click();
    await expectOthers(page, NEWCASTLE, "Bo 2");
    await expectSigns(page, NEWCASTLE, "1");
    await signButton(page, NEWCASTLE, "X").click();
    await expectSigns(page, NEWCASTLE, "1X");

    saves.release();
    await expectSaved(page);
    await expectSigns(page, NEWCASTLE, "1X");
    await expectOthers(friend, NEWCASTLE, "Åsa 1X");
});

test("the last change wins when two devices change the same pick", async ({ page, friend }) => {
    await join(friend, "Åsa");
    const saves = await holdSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect.poll(saves.sent).toBe(1);

    await signButton(friend, NEWCASTLE, "2").click();
    await expectSaved(friend);
    saves.release();
    await expectSigns(friend, NEWCASTLE, "1");
    await expectSigns(page, NEWCASTLE, "1");

    await signButton(friend, NEWCASTLE, "X").click();
    await expectSigns(friend, NEWCASTLE, "1X");
    await expectSigns(page, NEWCASTLE, "1X");
});

test("offers to try again when the first connection fails", async ({ page, friend }) => {
    let refusing = true;
    await page.routeWebSocket("**/live", (route) => {
        if (refusing) void route.close();
        else route.connectToServer();
    });
    await signButton(friend, NEWCASTLE, "1").click();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Kupongen kunde inte hämtas" })).toBeVisible();

    refusing = false;
    await page.getByRole("button", { name: "Försök igen" }).click();

    await expectOthers(page, NEWCASTLE, "Bo 1");
});

test("there is no live connection to an unknown coupon", async ({ server }) => {
    const response = await server.app.fetch("/kupong/finns-inte/live", {
        headers: { Upgrade: "websocket" },
    });

    expect(response.status).toBe(404);
});

test("joins and picks while the connection is lost", async ({ page, friend }) => {
    const connection = await controlConnection(page);
    await connection.lose();
    await signButton(friend, NEWCASTLE, "1").click();
    await expectSaved(friend);

    // Someone who is already on the coupon, with a pick this page hasn't heard of.
    await join(page, "Bo");
    await expect(page.getByText("Du är Bo", { exact: true })).toBeVisible();
    await expectSigns(page, NEWCASTLE, "1");

    await join(page, "Cia");
    await expect(page.getByText("Du är Cia", { exact: true })).toBeVisible();
    await signButton(page, NEWCASTLE, "X").click();
    await expectOthers(friend, NEWCASTLE, "Cia X");

    connection.restore();
    await expectOthers(page, NEWCASTLE, "Bo 1");
    await expect(page.getByText("Du är Cia", { exact: true })).toBeVisible();
    await expectSigns(page, NEWCASTLE, "X");
});

test("connects in browsers that only accept a full WebSocket address", async ({ page, friend }) => {
    // Safari before 17.3, Chrome before 125 and Firefox before 124.
    await page.addInitScript(`
        window.WebSocket = class extends WebSocket {
            constructor(url) {
                if (!/^wss?:/.test(url)) throw new DOMException("Invalid address", "SyntaxError");
                super(url);
            }
        };
    `);
    await page.reload();

    await signButton(friend, NEWCASTLE, "1").click();
    await expectOthers(page, NEWCASTLE, "Bo 1");
});
