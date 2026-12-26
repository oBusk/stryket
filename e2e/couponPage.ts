import { expect, type Page } from "@playwright/test";

export const NEWCASTLE = "Newcastle – Manchester City";

/** Creates a coupon for the current round, the way a visitor does, and stays on it. */
export async function createCoupon(page: Page): Promise<void> {
    await page.goto("/");
    await page.getByRole("button", { name: "Skapa kupong" }).click();
    await page.waitForURL("/kupong/*");
}

/** The three signs of a match, in the order 1, X, 2. */
export function signsOf(page: Page, match: string) {
    return page
        .getByRole("article")
        .filter({ has: page.getByRole("heading", { name: match }) })
        .getByRole("listitem");
}

/** Joins the coupon with a new name, or as the participant who already has it. */
export async function join(page: Page, name: string): Promise<void> {
    await page.getByRole("button", { name: /^(Ange ditt namn|Byt)$/ }).click();
    await page.getByRole("textbox", { name: "Nytt namn" }).fill(name);
    await page.getByRole("button", { name: "Gå med" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
}

/** The button for one sign of a match. */
export function signButton(page: Page, match: string, sign: "1" | "X" | "2") {
    return signsOf(page, match).getByRole("button", { name: new RegExp(`^${sign}\\b`) });
}

/** Waits until exactly these signs are chosen for a match, such as "1X". */
export const expectSigns = (page: Page, match: string, signs: string) =>
    expect.poll(() => chosenSigns(page, match)).toBe(signs);

/** Waits until nothing is on its way to the server. */
export const expectSaved = (page: Page) => expect(page.getByText("Sparar …")).toHaveCount(0);

async function chosenSigns(page: Page, match: string): Promise<string> {
    const chosen = signsOf(page, match).getByRole("button", { pressed: true });
    return (await chosen.allInnerTexts()).map((text) => text.trim()[0]).join("");
}
