import {
    createCoupon,
    expectYouAre,
    failSaves,
    holdSaves,
    join,
    SERVER_FUNCTIONS,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test.beforeEach(({ svenskaSpel }) => svenskaSpel.openRounds(WEEK_52));

test("joins with a new name, which the device remembers", async ({ page }) => {
    await createCoupon(page);
    await expect(page.getByRole("article")).toHaveCount(13);

    await join(page, "  Åsa ");
    await expectYouAre(page, "Åsa");

    await page.reload();
    await expectYouAre(page, "Åsa");
});

test("a taken name selects that participant, whatever its case", async ({
    page,
    visit,
    storeCoupon,
}) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");

    const phone = await visit(page.url());
    await join(phone, " åSA ");

    await expectYouAre(phone, "Åsa");
    await phone.getByRole("button", { name: "Byt" }).click();
    await expect(phone.getByRole("dialog").getByRole("listitem")).toHaveText(["Åsa"]);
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
    const stopFailing = await failSaves(page);
    await page.getByRole("textbox", { name: "Nytt namn" }).fill("Åsa");
    await page.getByRole("button", { name: "Gå med" }).click();

    await expect(page.getByRole("alert")).toHaveText("Det gick inte att gå med. Försök igen.");

    await stopFailing();
    await page.getByRole("button", { name: "Gå med" }).click();
    await expectYouAre(page, "Åsa");
});

test("joining slowly doesn't override a change of mind", async ({ page, storeCoupon }) => {
    const coupon = await storeCoupon({ Åsa: "" });
    await coupon.openAs(page, "Åsa");
    const saves = await holdSaves(page);

    await page.getByRole("button", { name: "Byt" }).click();
    await page.getByRole("textbox", { name: "Nytt namn" }).fill("Bo");
    await page.getByRole("button", { name: "Gå med" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Åsa" })).toBeDisabled();
    await page.getByRole("button", { name: "Avbryt" }).click();
    const joined = page.waitForResponse(SERVER_FUNCTIONS);
    saves.release();
    await (await joined).finished();

    await page.getByRole("button", { name: "Byt" }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Bo" })).toBeVisible();
    await expectYouAre(page, "Åsa");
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
    await expectYouAre(page, "Åsa");

    await page.reload();
    await expect(page.getByRole("button", { name: "Ange ditt namn" })).toBeVisible();
});

test("the keyboard doesn't cover the field for a name or its buttons", async ({
    page,
    request,
    svenskaSpel,
    storeCoupon,
}) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 412, height: 780 });
    const coupon = await storeCoupon({ Åsa: "", Bo: "", Cissi: "", David: "", Maja: "" });
    await coupon.openAs(page, "Åsa");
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
    await expectYouAre(page, "Maja");
});
