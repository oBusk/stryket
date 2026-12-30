import type { Page, WebSocket, WebSocketRoute } from "@playwright/test";

import {
    expectSaved,
    expectSigns,
    expectVotes,
    holdSaves,
    join,
    NEWCASTLE,
    onSave,
    participants,
    removeParticipant,
    renameParticipant,
    signButton,
} from "./couponPage";
import { expect } from "./fixtures";
import { openCoupon, test } from "./twoPeople";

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
    await expect(page.getByRole("article")).toHaveCount(13);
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");

    await signButton(friend, NEWCASTLE, "X").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1X");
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await page.mouse.up();

    await expect(page.getByText("Du är Bo", { exact: true })).toBeVisible();
});

test("says when the connection is lost, and catches up when it is back", async ({
    page,
    friend,
}) => {
    const connection = await controlConnection(page);
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await expect(notConnected(page)).toHaveCount(0);

    await connection.lose();
    await expect(notConnected(page)).toBeInViewport();
    await expect(notConnected(page)).toHaveCSS("opacity", "1");
    await signButton(friend, NEWCASTLE, "X").click();
    await expectSaved(friend);
    await expectVotes(page, NEWCASTLE, "Bo", "1");

    connection.restore();
    await expectVotes(page, NEWCASTLE, "Bo", "1X");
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");

    await connection.lose();
    await expect(notConnected(page)).toBeVisible();
    await signButton(friend, NEWCASTLE, "X").click();
    await expectSaved(friend);
    connection.restore();
    await returnToPage();
    await expectVotes(page, NEWCASTLE, "Bo", "1X");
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");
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

    await expectVotes(page, NEWCASTLE, "Bo", "1");
    expect(sockets).toHaveLength(2);
});

test("a live update doesn't undo a tap that isn't saved yet", async ({ page, friend }) => {
    const saves = await holdSaves(page);
    await signButton(page, NEWCASTLE, "1").click();
    await expect.poll(saves.sent).toBe(1);

    await signButton(friend, NEWCASTLE, "2").click();
    await expectVotes(page, NEWCASTLE, "Bo", "2");
    await expectSigns(page, NEWCASTLE, "1");
    await signButton(page, NEWCASTLE, "X").click();
    await expectSigns(page, NEWCASTLE, "1X");

    saves.release();
    await expectSaved(page);
    await expectSigns(page, NEWCASTLE, "1X");
    await expectVotes(friend, NEWCASTLE, "Åsa", "1X");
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
    let attempts = 0;
    await page.routeWebSocket("**/live", (route) => {
        attempts++;
        if (refusing) void route.close();
        else route.connectToServer();
    });
    await signButton(friend, NEWCASTLE, "1").click();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Kupongen kunde inte hämtas" })).toBeVisible();
    // Time for the page to connect again by itself, which would take the button away.
    await page.waitForTimeout(500);
    expect(attempts).toBe(1);

    refusing = false;
    await page.getByRole("button", { name: "Försök igen" }).click();

    await expectVotes(page, NEWCASTLE, "Bo", "1");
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
    await expectVotes(friend, NEWCASTLE, "Cia", "X");

    connection.restore();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await expect(page.getByText("Du är Cia", { exact: true })).toBeVisible();
    await expectSigns(page, NEWCASTLE, "X");
});

test("renames and removes while the connection is lost", async ({ page, friend }) => {
    const connection = await controlConnection(page);
    await connection.lose();

    await renameParticipant(page, "Åsa", "Åse");
    await expect(page.getByText("Du är Åse", { exact: true })).toBeVisible();
    await removeParticipant(page, "Bo");
    await expect(participants(page)).toHaveText([/^Åse \(du\)/]);
    await expect(participants(friend)).toHaveText([/^Åse/]);

    connection.restore();
    await expect(notConnected(page)).toHaveCount(0);
    await expect(participants(page)).toHaveText([/^Åse \(du\)/]);
});

test("a slow answer doesn't bring back someone who was removed since", async ({ page, friend }) => {
    const connection = await controlConnection(page);
    await connection.lose();
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    let answers = 0;
    await onSave(page, async (route) => {
        const isFirst = answers++ === 0;
        const response = await route.fetch();
        if (isFirst) await released;
        await route.fulfill({ response });
    });
    const dialog = await renameParticipant(page, "Bo", "Bosse");
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "Avbryt" }).click();
    await removeParticipant(page, "Bo");
    await expect(participants(page)).toHaveText([/^Åsa/]);

    const answered = page.waitForResponse("**/_server/**");
    release();
    await (await answered).finished();
    // Shown only once the page has handled the answer before it.
    await renameParticipant(page, "Åsa", "Åse");

    await expect(participants(page)).toHaveText([/^Åse/]);
});

test("switching name while the connection is lost keeps what the others did here", async ({
    page,
    friend,
}) => {
    await expect(participants(friend)).toHaveCount(2);
    const connection = await controlConnection(page);
    await connection.lose();
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    await join(page, "Cia");
    await expect(page.getByText("Du är Cia", { exact: true })).toBeVisible();
    await signButton(page, NEWCASTLE, "X").click();
    await expectSaved(page);

    await page.getByRole("button", { name: "Byt" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("listitem")).toHaveText(["Åsa", "Bo", "Cia"]);
    await dialog.getByRole("button", { name: "Bo" }).click();

    const everyone = [
        "Bo (du) 0 rader 0 kr 0 av 13 matcher",
        "Åsa 1 rad 1 kr 1 av 13 matcher",
        "Cia 1 rad 1 kr 1 av 13 matcher",
    ];
    await expect(participants(page)).toHaveText(everyone);
    await expectVotes(page, NEWCASTLE, "Cia", "X");
    connection.restore();
    await expect(notConnected(page)).toHaveCount(0);
    await expect(participants(page)).toHaveText(everyone);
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
    await expectVotes(page, NEWCASTLE, "Bo", "1");
});
