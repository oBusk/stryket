import { expect, type Page, type Request, type Route } from "@playwright/test";

export const NEWCASTLE = "Newcastle – Manchester City";
export const HULL = "Hull – Liverpool";

/** Creates a coupon for the current round, the way a visitor does, and stays on it. */
export async function createCoupon(page: Page): Promise<void> {
    await page.goto("/");
    await page.getByRole("button", { name: "Skapa kupong" }).click();
    await page.waitForURL("/kupong/*");
}

/** Creates a coupon and joins it with a name. */
export async function createCouponAs(page: Page, name: string): Promise<void> {
    await createCoupon(page);
    await join(page, name);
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
    // Whatever the case, since the participant who has the name may write it in another way.
    const you = new RegExp(`^Du är ${RegExp.escape(name.trim())}$`, "i");
    await expect(page.getByText(you)).toBeVisible();
}

/** Waits until the page says that this is who you are. */
export const expectYouAre = (page: Page, name: string) =>
    expect(page.getByText(`Du är ${name}`, { exact: true })).toBeVisible();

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

/** Everything the page asks the server for or sends to it, apart from the live connection. */
export const SERVER_FUNCTIONS = "**/_server/**";
const isSave = (request: Request) => request.method() === "POST";

/**
 * Decides what happens to everything the page sends to be saved. Returns a function that makes
 * saving work as usual again.
 */
export async function onSave(page: Page, handle: (route: Route) => unknown) {
    const handler = (route: Route) => (isSave(route.request()) ? handle(route) : route.continue());
    await page.route(SERVER_FUNCTIONS, handler);
    return () => page.unroute(SERVER_FUNCTIONS, handler);
}

/** Makes saving fail, until the returned function is called. */
export const failSaves = (page: Page) => onSave(page, (route) => route.abort());

/**
 * Lets everything be saved, but makes it look to the page as if it failed. The returned function
 * makes answers arrive again.
 */
export const loseAnswers = (page: Page) =>
    onSave(page, async (route) => {
        await route.fetch();
        await route.abort();
    });

/** Holds the page's requests to `url`, until `release` lets them and all that follow through. */
export async function hold(page: Page, url: string, isHeld = (_request: Request) => true) {
    const { promise: released, resolve: release } = Promise.withResolvers<void>();
    let sent = 0;
    await page.route(url, async (route) => {
        if (isHeld(route.request())) {
            sent++;
            await released;
        }
        await route.continue();
    });
    return { release, sent: () => sent };
}

/** Holds everything the page sends to be saved. */
export const holdSaves = (page: Page) => hold(page, SERVER_FUNCTIONS, isSave);

/** Holds the odds and Svenska folket. */
export const holdOdds = (page: Page) => hold(page, "**/*fetchCouponOdds*");

/** What the browser does when someone comes back to the page from another tab or app. */
export const returnToPage = (page: Page) =>
    page.evaluate('document.dispatchEvent(new Event("visibilitychange"))');

/** Where every match is on the page, however far it is scrolled. */
export const matchPlaces = (page: Page) =>
    page.evaluate<number[]>(
        `[...document.querySelectorAll("article")].map((match) => match.getBoundingClientRect().y + scrollY)`,
    );

/** What a match says when everyone who has picked it agrees. */
export const agreed = (page: Page, match: string) =>
    matchArticle(page, match).getByText("Alla eniga");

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
