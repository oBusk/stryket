import { createCoupon, join } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

test("joins with a new name, which the device remembers", async ({ page }) => {
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);

    await join(page, "  Åsa ");
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
});

test("is remembered on that coupon only", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");

    await createCoupon(page);

    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();
});

test("a second device can choose an existing name", async ({ page, browser, baseURL }) => {
    await createCoupon(page);
    await join(page, "Åsa");

    const phone = await browser.newPage({ baseURL });
    await phone.goto(page.url());
    await phone.getByRole("button", { name: "Ange ditt namn" }).click();
    await phone.getByRole("dialog").getByRole("button", { name: "Åsa" }).click();

    await expect(phone.getByRole("dialog")).toBeHidden();
    await expect(phone.getByText("Du är Åsa", { exact: true })).toBeVisible();
    await phone.close();
});

test("a taken name selects that participant, whatever its case", async ({
    page,
    browser,
    baseURL,
}) => {
    await createCoupon(page);
    await join(page, "Åsa");

    const phone = await browser.newPage({ baseURL });
    await phone.goto(page.url());
    await join(phone, " åSA ");

    await expect(phone.getByText("Du är Åsa", { exact: true })).toBeVisible();
    await phone.getByRole("button", { name: "Byt" }).click();
    await expect(phone.getByRole("dialog").getByRole("listitem")).toHaveText(["Åsa"]);
    await phone.close();
});

test("someone who chose the wrong name can change it", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");

    await join(page, "Bo");

    await expect(page.getByText("Du är Bo", { exact: true })).toBeVisible();
});

test("a name of only spaces isn't accepted", async ({ page }) => {
    await createCoupon(page);

    await page.getByRole("button", { name: "Ange ditt namn" }).click();
    await page.getByRole("textbox", { name: "Nytt namn" }).fill("   ");
    await page.getByRole("button", { name: "Gå med" }).click();

    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(0);
});

test("says so when joining fails, and keeps the name for another try", async ({ page }) => {
    await createCoupon(page);
    await page.getByRole("button", { name: "Ange ditt namn" }).click();
    await page.route("**/_server/**", (route) => route.abort());
    await page.getByRole("textbox", { name: "Nytt namn" }).fill("Åsa");
    await page.getByRole("button", { name: "Gå med" }).click();

    await expect(page.getByRole("alert")).toHaveText("Det gick inte att gå med. Försök igen.");

    await page.unroute("**/_server/**");
    await page.getByRole("button", { name: "Gå med" }).click();
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
});

test("joining slowly doesn't override a change of mind", async ({ page }) => {
    await createCoupon(page);
    await join(page, "Åsa");
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    await page.route("**/_server/**", async (route) => {
        await released;
        await route.continue();
    });

    await page.getByRole("button", { name: "Byt" }).click();
    await page.getByRole("textbox", { name: "Nytt namn" }).fill("Bo");
    await page.getByRole("button", { name: "Gå med" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Åsa" })).toBeDisabled();
    await page.getByRole("button", { name: "Avbryt" }).click();
    const joined = page.waitForResponse("**/_server/**");
    release();
    await (await joined).finished();

    await page.getByRole("button", { name: "Byt" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Bo" })).toBeVisible();
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
});

test("works for the visit when the browser blocks site data", async ({ page }) => {
    await page.addInitScript(`
        Object.defineProperty(window, "localStorage", {
            get() { throw new DOMException("Access is denied", "SecurityError"); },
        });
    `);
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);

    await join(page, "Åsa");
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();
});

test("can join when the device can't remember it", async ({ page }) => {
    await page.addInitScript(`
        Storage.prototype.setItem = () => {
            throw new DOMException("The quota has been exceeded", "QuotaExceededError");
        };
    `);
    await createCoupon(page);

    await join(page, "Åsa");
    await expect(page.getByText("Du är Åsa", { exact: true })).toBeVisible();
});

test("the keyboard doesn't cover the field for a name or its buttons", async ({
    page,
    request,
    svenskaSpel,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 412, height: 780 });
    await createCoupon(page);
    for (const name of ["Åsa", "Bo", "Cissi", "David", "Maja"]) await join(page, name);
    // Tells the browser to make the page smaller when the keyboard opens.
    expect(await (await request.get(page.url())).text()).toContain(
        "interactive-widget=resizes-content",
    );
    await page.getByRole("button", { name: "Byt" }).click();
    const dialog = page.getByRole("dialog");
    const field = dialog.getByRole("textbox", { name: "Nytt namn" });
    await field.click();

    // What is left of the page above the keyboard.
    await page.setViewportSize({ width: 412, height: 430 });

    const buttons = ["Avbryt", "Gå med"].map((name) => dialog.getByRole("button", { name }));
    for (const part of [field, ...buttons]) await expect(part).toBeInViewport({ ratio: 1 });
    // The names scroll, so that the last one can be reached too.
    await dialog.getByRole("button", { name: "Maja" }).click();
    await expect(page.getByText("Du är Maja", { exact: true })).toBeVisible();
});
