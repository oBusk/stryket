import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect, test } from "./fixtures";

test("an unknown page answers 404 and links to the start page", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);

    const response = await page.goto("/finns-inte");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Sidan finns inte" })).toBeVisible();

    await page.getByRole("link", { name: "Till startsidan" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "Stryktipset v 52" })).toBeVisible();
});
