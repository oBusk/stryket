import { expect, type Page, type Route } from "@playwright/test";

export const NEWCASTLE = "Newcastle – Manchester City";
export const HULL = "Hull – Liverpool";

/** Creates a coupon for the current round, the way a visitor does, and stays on it. */
export async function createCoupon(page: Page): Promise<void> {
    await page.goto("/");
    await page.getByRole("button", { name: "Skapa kupong" }).click();
    await page.waitForURL("/kupong/*");
}

/** The part of a coupon's address that tells it from others. */
export const idIn = (url: string) => url.split("/").at(-1)!;

/** Makes the coupon impossible to find, by asking for one that was never created instead. */
export async function loseCoupon(page: Page, url: string): Promise<void> {
    const id = idIn(url);
    await page.route(`**/_server/**${id}*`, (route) =>
        route.continue({ url: route.request().url().replace(id, crypto.randomUUID()) }),
    );
}

/** Everything about one match. */
export function matchArticle(page: Page, match: string) {
    return page.getByRole("article").filter({ has: page.getByRole("heading", { name: match }) });
}

/** The three signs of a match, in the order 1, X, 2. */
export function signsOf(page: Page, match: string) {
    return matchArticle(page, match).getByRole("listitem");
}

/** Joins the coupon with a new name, or as the participant who already has it. */
export async function join(page: Page, name: string): Promise<void> {
    await page.getByRole("button", { name: /^(Ange ditt namn|Byt)$/ }).click();
    await page.getByRole("textbox", { name: "Nytt namn" }).fill(name);
    await page.getByRole("button", { name: "Gå med" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
}

/** The list of participants, with its heading. */
export const participantList = (page: Page) => page.getByRole("region", { name: "Deltagare" });

/** Everyone in the list of participants, with their totals. */
export const participants = (page: Page) => participantList(page).getByRole("listitem");

/** Opens the dialog for changing a participant, from the list of participants. */
export async function editParticipant(page: Page, name: string) {
    await page.getByRole("button", { name: `Ändra ${name}`, exact: true }).click();
    return page.getByRole("dialog");
}

export async function renameParticipant(page: Page, name: string, newName: string) {
    const dialog = await editParticipant(page, name);
    await dialog.getByRole("textbox", { name: "Namn" }).fill(newName);
    await dialog.getByRole("button", { name: "Spara" }).click();
    return dialog;
}

export async function removeParticipant(page: Page, name: string) {
    const dialog = await editParticipant(page, name);
    await dialog.getByRole("button", { name: `Ta bort ${name}` }).click();
    await dialog.getByRole("button", { name: "Ta bort", exact: true }).click();
    return dialog;
}

/** What says what the numbers under the boxes are. It appears when the odds have arrived. */
export const numbersExplanation = (page: Page) =>
    page.getByText(/^Under rutorna står/).filter({ visible: true });

/** The button for one sign of a match. */
export function signButton(page: Page, match: string, sign: "1" | "X" | "2") {
    return signsOf(page, match).getByRole("button", { name: new RegExp(`^${sign}\\b`) });
}

/** The signs that are chosen for a match, such as "1X". */
async function chosenSigns(page: Page, match: string): Promise<string> {
    const chosen = signsOf(page, match).getByRole("button", { pressed: true });
    return (await chosen.allInnerTexts()).map((text) => text.trim()[0]).join("");
}

/** Decides what happens to everything the page sends to be saved. */
export async function onSave(page: Page, handle: (route: Route) => unknown): Promise<void> {
    await page.route("**/_server/**", (route) =>
        route.request().method() === "POST" ? handle(route) : route.continue(),
    );
}

/** Holds everything the page sends, until `release` lets it and all that follows through. */
export async function holdSaves(page: Page) {
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    let sent = 0;
    await onSave(page, async (route) => {
        sent++;
        await released;
        await route.continue();
    });
    return { release, sent: () => sent };
}

/** Waits until exactly these signs, such as "1X", are chosen for a match. */
export const expectSigns = (page: Page, match: string, signs: string) =>
    expect.poll(() => chosenSigns(page, match)).toBe(signs);

/** Waits until nothing is on its way to the server. */
export const expectSaved = (page: Page) => expect(page.getByText("Sparar …")).toHaveCount(0);

/** Who picked each sign of a match, as a screen reader reads it out, in the order 1, X, 2. */
async function votes(page: Page, match: string): Promise<string[][]> {
    return Promise.all(
        (await signsOf(page, match).all()).map(async (sign) => {
            const [text = ""] = await sign.getByText(/^Röster: /).allTextContents();
            return text.replace("Röster: ", "").split(", ");
        }),
    );
}

/** Waits until a match shows exactly these signs, such as "1X", as picked by `name`. */
export const expectVotes = (page: Page, match: string, name: string, signs: string) =>
    expect
        .poll(async () => {
            const names = await votes(page, match);
            return ["1", "X", "2"].filter((_, index) => names[index]?.includes(name)).join("");
        })
        .toBe(signs);
