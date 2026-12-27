import {
    editParticipant,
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
import { test } from "./twoPeople";

test("anyone can rename a participant, who keeps their picks and is remembered", async ({
    page,
    friend,
}) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectSaved(friend);

    const dialog = await renameParticipant(page, "Bo", " Bosse ");

    await expect(dialog).toBeHidden();
    await expectVotes(page, NEWCASTLE, "Bosse", "1");
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
    await expectSigns(friend, NEWCASTLE, "1");

    await friend.reload();
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
    await expectSigns(friend, NEWCASTLE, "1");
});

test("a name that is taken is refused, whatever its case", async ({ page, friend }) => {
    const dialog = await renameParticipant(page, "Bo", " åSA ");

    await expect(dialog.getByRole("alert")).toHaveText(
        "Någon annan på kupongen heter redan så. Välj ett annat namn.",
    );
    await expect(friend.getByText("Du är Bo", { exact: true })).toBeVisible();

    await dialog.getByRole("textbox", { name: "Namn" }).fill("Bosse");
    await dialog.getByRole("button", { name: "Spara" }).click();
    await expect(dialog).toBeHidden();
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
});

test("the case of a name can be changed", async ({ page, friend }) => {
    await renameParticipant(page, "Bo", "BO");

    await expect(friend.getByText("Du är BO", { exact: true })).toBeVisible();
});

test("a live update doesn't replace the name being typed", async ({ page, friend }) => {
    const dialog = await editParticipant(page, "Bo");
    await dialog.getByRole("textbox", { name: "Namn" }).fill("Bosse");

    await renameParticipant(friend, "Bo", "Berit");
    await expect(dialog.getByRole("heading", { name: "Ändra Berit" })).toBeVisible();

    await expect(dialog.getByRole("textbox", { name: "Namn" })).toHaveValue("Bosse");
});

test("says so when renaming fails, and keeps the name for another try", async ({
    page,
    friend,
}) => {
    await onSave(page, (route) => route.abort());
    const dialog = await renameParticipant(page, "Bo", "Bosse");

    await expect(dialog.getByRole("alert")).toHaveText("Det gick inte att byta namn. Försök igen.");

    await page.unroute("**/_server/**");
    await dialog.getByRole("button", { name: "Spara" }).click();
    await expect(dialog).toBeHidden();
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
});

test("removing asks first, and names the person", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    const dialog = await editParticipant(page, "Bo");

    await dialog.getByRole("button", { name: "Ta bort Bo" }).click();
    await expect(dialog.getByRole("heading", { name: "Ta bort Bo?" })).toBeVisible();
    await dialog.getByRole("button", { name: "Avbryt" }).click();
    await expect(dialog).toBeHidden();
    await expect(participants(page)).toHaveCount(2);

    await removeParticipant(page, "Bo");
    await expect(dialog).toBeHidden();
    await expect(participants(page)).toHaveText([/^Åsa/]);
    await expectVotes(page, NEWCASTLE, "Bo", "");
});

test("someone who is removed is asked for their name again, also on a later visit", async ({
    page,
    friend,
}) => {
    await removeParticipant(page, "Bo");

    for (const visit of ["open", "later"]) {
        if (visit === "later") await friend.reload();
        await expect(friend.getByText("Du är inte längre med på kupongen.")).toBeVisible();
        await expect(friend.getByText("Du är Bo")).toHaveCount(0);
        await expect(participants(friend)).toHaveText([/^Åsa/]);
        await signButton(friend, NEWCASTLE, "1").click();
        await expect(friend.getByRole("dialog", { name: "Vem är du?" })).toBeVisible();
        await friend.getByRole("button", { name: "Avbryt" }).click();
    }

    await join(friend, "Bo");
    await expect(friend.getByText("Du är Bo", { exact: true })).toBeVisible();
    await expect(friend.getByText("Du är inte längre med på kupongen.")).toHaveCount(0);
    await signButton(friend, NEWCASTLE, "X").click();
    await expectVotes(page, NEWCASTLE, "Bo", "X");
});

test("says so when removing fails, and can try again", async ({ page, friend }) => {
    await onSave(page, (route) => route.abort());
    const dialog = await removeParticipant(page, "Bo");

    await expect(dialog.getByRole("alert")).toHaveText("Det gick inte att ta bort. Försök igen.");
    await expect(participants(friend)).toHaveCount(2);

    await page.unroute("**/_server/**");
    await dialog.getByRole("button", { name: "Ta bort", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(participants(friend)).toHaveText([/^Åsa/]);
});

test("the dialog closes when someone else removes the participant", async ({ page, friend }) => {
    const dialog = await editParticipant(page, "Bo");

    await removeParticipant(friend, "Bo");

    await expect(dialog).toBeHidden();
    await expect(participants(page)).toHaveText([/^Åsa/]);
});

test("a long name can be edited on a phone without scrolling sideways", async ({
    page,
    friend,
}) => {
    await page.setViewportSize({ width: 320, height: 667 });
    const name = "Maximilianalexanderkristoffersonmaximilianalexander";
    await renameParticipant(page, "Bo", name);
    await expect(friend.getByText(`Du är ${name}`)).toBeVisible();

    await expect(page.getByRole("button", { name: `Ändra ${name}` })).toBeVisible();
    expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(320);
    const dialog = await editParticipant(page, name);
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
    );
});

test("saving without having typed keeps the name someone else just gave", async ({
    page,
    friend,
}) => {
    const dialog = await editParticipant(page, "Bo");
    await renameParticipant(friend, "Bo", "Bosse");
    await expect(dialog.getByRole("heading", { name: "Ändra Bosse" })).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Namn" })).toHaveValue("Bosse");

    await dialog.getByRole("button", { name: "Spara" }).click();

    await expect(dialog).toBeHidden();
    await expect(participants(page)).toHaveText([/^Åsa/, /^Bosse /]);
    await expect(participants(friend)).toHaveText([/^Bosse /, /^Åsa/]);
});

test("the dialog can't be cancelled while a removal is on its way", async ({ page, friend }) => {
    const saves = await holdSaves(page);
    const dialog = await removeParticipant(page, "Bo");
    await expect.poll(saves.sent).toBe(1);

    await expect(dialog.getByRole("button", { name: "Avbryt" })).toBeDisabled();
    // Browsers can let a second press through, although the page stopped the first.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();

    saves.release();
    await expect(dialog).toBeHidden();
    await expect(participants(friend)).toHaveText([/^Åsa/]);
});

test("a name can be changed back after a rename that was saved without the page knowing", async ({
    page,
    friend,
}) => {
    await onSave(page, async (route) => {
        await route.fetch();
        await route.abort();
    });
    const dialog = await renameParticipant(page, "Bo", "Bosse");
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(friend.getByText("Du är Bosse", { exact: true })).toBeVisible();
    await page.unroute("**/_server/**");

    await dialog.getByRole("textbox", { name: "Namn" }).fill("Bo");
    await dialog.getByRole("button", { name: "Spara" }).click();

    await expect(dialog).toBeHidden();
    await expect(friend.getByText("Du är Bo", { exact: true })).toBeVisible();
});
