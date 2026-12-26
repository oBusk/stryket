import type { Page } from "@playwright/test";

import { createCoupon, join } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

/** What the page says about sharing. The coupon also has a status for its connection. */
const shareStatus = (page: Page) => page.locator("header").getByRole("status");

test("the link preview names the game and week but no participants", async ({ page, request }) => {
    await createCoupon(page);
    await join(page, "Åsa");

    // Messenger reads the server's answer without running any script.
    const html = await (await request.get(page.url())).text();

    expect(html).toMatch(/<title[^>]*>Stryktipset v 52<\/title>/);
    expect(html).toMatch(/<meta property="og:title" content="Stryktipset v 52"/);
    expect(html).toMatch(/<meta property="og:description" content="[^"]+"/);
    expect(html).not.toContain("Åsa");
});

test("a coupon is hidden from search engines", async ({ page, request }) => {
    await createCoupon(page);

    const html = await (await request.get(page.url())).text();

    expect(html).toContain('<meta name="robots" content="noindex">');
});

test("the tab is named after the coupon only while it's open", async ({ page }) => {
    await createCoupon(page);
    await expect(page).toHaveTitle("Stryktipset v 52");

    await page.goBack();

    await expect(page).toHaveTitle("Stryket");
});

/** Replaces the browser's share menu. `outcome` is what the script does when it's opened. */
async function fakeShareMenu(page: Page, outcome: string): Promise<void> {
    await page.addInitScript(`
        window.shared = [];
        navigator.share = async (data) => { window.shared.push(data); ${outcome} };
    `);
}

/** Replaces the clipboard, which the browser otherwise shares between tests. */
async function fakeClipboard(page: Page, outcome = ""): Promise<void> {
    await page.addInitScript(`
        window.copied = [];
        navigator.clipboard.writeText = async (text) => { ${outcome} window.copied.push(text); };
    `);
}

test("shares the coupon through the phone's share menu", async ({ page }) => {
    await fakeShareMenu(page, "");
    await fakeClipboard(page);
    await createCoupon(page);
    const link = page.url();
    // Messenger adds this to links that are opened from it.
    await page.goto(`${link}?fbclid=abc`);

    await page.getByRole("button", { name: "Dela" }).click();

    await expect
        .poll(() => page.evaluate("shared"))
        .toEqual([{ title: "Stryktipset v 52", url: link }]);
    expect(await page.evaluate("copied")).toEqual([]);
});

test("closing the share menu does nothing", async ({ page }) => {
    await fakeShareMenu(page, `throw new DOMException("Share canceled", "AbortError");`);
    await fakeClipboard(page);
    await createCoupon(page);

    await page.getByRole("button", { name: "Dela" }).click();

    await expect.poll(() => page.evaluate("shared.length")).toBe(1);
    await expect(shareStatus(page)).toHaveText("");
    expect(await page.evaluate("copied")).toEqual([]);
});

test("copies the link and says so where there is no share menu", async ({ page }) => {
    await page.addInitScript("navigator.share = undefined;");
    await fakeClipboard(page);
    await createCoupon(page);

    await page.getByRole("button", { name: "Dela" }).click();

    await expect(shareStatus(page)).toHaveText("Länken är kopierad");
    expect(await page.evaluate("copied")).toEqual([page.url()]);
    // The message makes room again after a while.
    await expect(shareStatus(page)).toHaveText("", { timeout: 10_000 });
});

test("says so when the link can't be copied", async ({ page }) => {
    await page.addInitScript("navigator.share = undefined;");
    await fakeClipboard(page, `throw new DOMException("Denied", "NotAllowedError");`);
    await createCoupon(page);

    await page.getByRole("button", { name: "Dela" }).click();

    await expect(shareStatus(page)).toHaveText("Länken kunde inte kopieras");
});

test("a double tap on the share button only opens the share menu", async ({ page }) => {
    // Browsers refuse to share again until the first share menu is closed.
    await fakeShareMenu(
        page,
        `if (window.shared.length > 1) throw new DOMException("Already sharing", "InvalidStateError");
        await new Promise(() => {});`,
    );
    await fakeClipboard(page);
    await createCoupon(page);

    await page.getByRole("button", { name: "Dela" }).dblclick();

    await expect.poll(() => page.evaluate("shared.length")).toBe(2);
    expect(await page.evaluate("copied")).toEqual([]);
});

test("copying the link again shows the message for just as long", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript("navigator.share = undefined;");
    await fakeClipboard(page);
    await createCoupon(page);
    const share = page.getByRole("button", { name: "Dela" });

    await share.click();
    await expect(shareStatus(page)).toHaveText("Länken är kopierad");
    await page.clock.runFor(3_000);
    await share.click();
    await expect.poll(() => page.evaluate("copied.length")).toBe(2);
    await page.clock.runFor(3_000);

    await expect(shareStatus(page)).toHaveText("Länken är kopierad");
});
