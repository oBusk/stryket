import type { Page } from "@playwright/test";

import {
    createCoupon,
    editParticipant,
    expectSaved,
    expectSigns,
    join,
    NEWCASTLE,
    participants,
    signButton,
} from "./couponPage";
import type { FakeSvenskaSpel } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

/** Creates a coupon for a round that closes at the given time. */
async function createClosingCoupon(page: Page, svenskaSpel: FakeSvenskaSpel, closesAt: string) {
    svenskaSpel.openRounds({ number: 4985, closesAt });
    await createCoupon(page);
    // The coupon has its own copy of the deadline, so the rest works without Svenska Spel.
    svenskaSpel.openRounds();
}

const expectLocked = (page: Page) =>
    expect(page.getByText("Kupongen är låst. Det går inte längre att ändra något.")).toBeVisible();

test("locks at the deadline without a reload, and can still be viewed", async ({
    page,
    svenskaSpel,
}) => {
    // Keeps the real clock, to prove that a coupon locks by itself.
    const closesAt = Date.now() + 8_000;
    await createClosingCoupon(page, svenskaSpel, new Date(closesAt).toISOString());
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    await expect(page.getByText(/^Stänger /)).toBeVisible();
    await expect(page.getByText("Kupongen är låst")).toHaveCount(0);

    await page.waitForTimeout(Math.max(0, closesAt - Date.now()));

    for (const visit of ["open", "later"]) {
        if (visit === "later") await page.reload();
        await expectLocked(page);
        await expect(page.getByText(/^Stängde /)).toBeVisible();
        await expect(page.getByRole("article")).toHaveCount(13);
        await expectSigns(page, NEWCASTLE, "1");
        await expect(signButton(page, NEWCASTLE, "X")).toBeDisabled();
    }
});

const LATE = "Ändringen kom för sent och togs bort.";

test("the server refuses a pick from a page whose clock is slow", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    await deadline.passOnServer();
    await expect(page.getByText("Kupongen är låst")).toHaveCount(0);

    await signButton(page, NEWCASTLE, "X").click();

    const newcastle = page.getByRole("article").filter({ hasText: NEWCASTLE });
    await expect(newcastle.getByRole("alert")).toHaveText(LATE);
    await expect(page.getByRole("alert")).toHaveCount(1);
    await expectSigns(page, NEWCASTLE, "1");
    await expectLocked(page);
    await expect(signButton(page, NEWCASTLE, "X")).toBeDisabled();

    await page.reload();
    await expectLocked(page);
    await expectSigns(page, NEWCASTLE, "1");
});

test("a pick that arrives after the deadline is removed", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await page.route("**/_server/**", async (route) => {
        await deadline.pass(page);
        await route.continue();
    });

    await signButton(page, NEWCASTLE, "1").click();
    await expectSigns(page, NEWCASTLE, "1");

    await expect(page.getByRole("alert")).toHaveText(LATE);
    await expectSigns(page, NEWCASTLE, "");
    await expectSaved(page);
});

test("trying again after the deadline removes a pick that wasn't saved", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await page.route("**/_server/**", (route) => route.abort());
    await signButton(page, NEWCASTLE, "1").click();
    await expect(page.getByRole("alert")).toContainText("Inte sparat");
    await page.unroute("**/_server/**");
    await deadline.pass(page);
    await expectLocked(page);

    await page.getByRole("button", { name: "Försök igen" }).click();

    await expect(page.getByRole("alert")).toHaveText(LATE);
    await expectSigns(page, NEWCASTLE, "");
});

test("trying again after the deadline keeps a pick that was saved without the page knowing", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await page.route("**/_server/**", async (route) => {
        await route.fetch();
        await route.abort();
    });
    await signButton(page, NEWCASTLE, "1").click();
    await expect(page.getByRole("alert")).toContainText("Inte sparat");
    await page.unroute("**/_server/**");
    await deadline.pass(page);
    await expectLocked(page);

    await page.getByRole("button", { name: "Försök igen" }).click();

    // Only once the server has answered does it show whether the pick counts as refused.
    await expectSaved(page);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectSigns(page, NEWCASTLE, "1");
});

const NO_NEW_NAMES = "Kupongen är låst, så det går inte att lägga till nya namn.";

test("the server refuses a new name from a page whose clock is slow", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await page.getByRole("button", { name: "Byt" }).click();
    await deadline.passOnServer();

    await page.getByRole("textbox", { name: "Nytt namn" }).fill("Bo");
    await page.getByRole("button", { name: "Gå med" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(NO_NEW_NAMES)).toBeVisible();
    await expect(dialog.getByRole("textbox")).toHaveCount(0);
    await expect(dialog.getByRole("listitem")).toHaveText(["Åsa"]);
    await dialog.getByRole("button", { name: "Avbryt" }).click();
    await expectLocked(page);
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: "Byt" }).click();
    await expect(dialog.getByRole("listitem")).toHaveText(["Åsa"]);
});

test("someone on another device can still find their picks after the deadline", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    const phone = await browser.newPage({ baseURL });
    await phone.clock.install();
    await deadline.pass(page, phone);

    await phone.goto(page.url());
    await expectLocked(phone);
    await phone.getByRole("button", { name: "Ange ditt namn" }).click();
    await expect(phone.getByText(NO_NEW_NAMES)).toBeVisible();
    await phone.getByRole("dialog").getByRole("button", { name: "Åsa" }).click();

    await expect(phone.getByText("Du är Åsa", { exact: true })).toBeVisible();
    await expectSigns(phone, NEWCASTLE, "1");
    await phone.close();
});

test("someone who joined on another device can be chosen on a page that was open all along", async ({
    page,
    browser,
    baseURL,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();
    const phone = await browser.newPage({ baseURL });
    await phone.goto(page.url());
    await join(phone, "Åsa");
    await signButton(phone, NEWCASTLE, "1").click();
    await expectSaved(phone);
    await phone.close();

    await deadline.pass(page);
    await expectLocked(page);

    await page.getByRole("button", { name: "Ange ditt namn" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Åsa" }).click();
    await expectSigns(page, NEWCASTLE, "1");
});

test("a locked coupon can still be shared, and found again on the start page", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await page.addInitScript(`
        window.shared = [];
        navigator.share = async (data) => { window.shared.push(data.url); };
    `);
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    const link = page.url();
    await join(page, "Åsa");
    await signButton(page, NEWCASTLE, "1").click();
    await expectSaved(page);
    await deadline.pass(page);
    await expectLocked(page);

    await page.getByRole("button", { name: "Dela" }).click();
    await expect.poll(() => page.evaluate("shared")).toEqual([link]);

    await page.goto("/");
    await page.getByRole("link", { name: /^Stryktipset v \d+ Åsa$/ }).click();
    await expect(page).toHaveURL(link);
    await expectLocked(page);
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
    await expectSigns(page, NEWCASTLE, "1");
});

test("asks for no name on a locked coupon that nobody joined", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();

    await deadline.pass(page);

    await expectLocked(page);
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toHaveCount(0);
});

const NO_EDITING = "Kupongen är låst, så det går inte att ändra deltagare.";

test("participants can't be changed after the deadline", async ({
    page,
    svenskaSpel,
    deadline,
}) => {
    await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
    await join(page, "Åsa");
    const dialog = await editParticipant(page, "Åsa");

    await deadline.pass(page);

    await expect(dialog.getByText(NO_EDITING)).toBeVisible();
    await expect(dialog.getByRole("textbox")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Stäng" }).click();
    await expect(dialog).toBeHidden();
    await expect(participants(page)).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Ändra Åsa" })).toHaveCount(0);
});

for (const change of ["rename", "removal"]) {
    test(`the server refuses a ${change} from a page whose clock is slow`, async ({
        page,
        svenskaSpel,
        deadline,
    }) => {
        await createClosingCoupon(page, svenskaSpel, deadline.closesAt);
        await join(page, "Åsa");
        const dialog = await editParticipant(page, "Åsa");
        await deadline.passOnServer();

        if (change === "rename") {
            await dialog.getByRole("textbox", { name: "Namn" }).fill("Bo");
            await dialog.getByRole("button", { name: "Spara" }).click();
        } else {
            await dialog.getByRole("button", { name: "Ta bort Åsa" }).click();
            await dialog.getByRole("button", { name: "Ta bort", exact: true }).click();
        }

        await expect(dialog.getByText(NO_EDITING)).toBeVisible();
        await dialog.getByRole("button", { name: "Stäng" }).click();
        await expectLocked(page);
        await page.reload();
        await expectLocked(page);
        await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
    });
}
