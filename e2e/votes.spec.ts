import type { Locator, Page } from "@playwright/test";

import {
    createCoupon,
    expectSaved,
    expectSigns,
    expectVotes,
    holdSaves,
    HULL,
    join,
    matchArticle,
    NEWCASTLE,
    participantList,
    signButton,
} from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { expect } from "./fixtures";
import { openCoupon, test } from "./twoPeople";

const agreed = (page: Page, match: string) => matchArticle(page, match).getByText("Alla eniga");

/** What a button shows for someone who picked its sign, such as "Bo". */
const chip = (button: Locator, label: string) =>
    button.getByText(label, { exact: true }).filter({ visible: true });

test("each button shows who picked the sign, with you first", async ({
    page,
    friend,
    browser,
    baseURL,
}) => {
    const third = await openCoupon(browser, baseURL!, page.url());
    await join(third, "Bosse");
    await signButton(third, NEWCASTLE, "1").click();
    await signButton(friend, NEWCASTLE, "1").click();
    await signButton(friend, NEWCASTLE, "X").click();
    await signButton(page, NEWCASTLE, "1").click();

    const home = signButton(page, NEWCASTLE, "1");
    await expect(home).toHaveAccessibleName("1 Röster: Åsa, Bo, Bosse 4,00 26 % av folket");
    await expect(signButton(page, NEWCASTLE, "X")).toHaveAccessibleName(
        "X Röster: Bo 4,20 26 % av folket",
    );
    await expect(signButton(page, NEWCASTLE, "2")).toHaveAccessibleName("2 1,88 48 % av folket");

    for (const label of ["Ås", "Bo", "Bos"]) await expect(chip(home, label)).toBeVisible();
    await third.close();
});

test("a participant has the same colour on every match and in the list", async ({
    page,
    friend,
}) => {
    await join(friend, "Cissi");
    await signButton(friend, NEWCASTLE, "1").click();
    await signButton(friend, HULL, "2").click();
    await expectVotes(page, HULL, "Cissi", "2");
    const third = "rgb(214, 194, 255)";
    const inList = (label: string) => participantList(page).locator(`[data-initials="${label}"]`);

    await expect(chip(signButton(page, NEWCASTLE, "1"), "Ci")).toHaveCSS("background-color", third);
    await expect(chip(signButton(page, HULL, "2"), "Ci")).toHaveCSS("background-color", third);
    await expect(inList("Ci")).toHaveCSS("background-color", third);
    await expect(inList("Bo")).not.toHaveCSS("background-color", third);
});

test("you have the same chip as your friends see", async ({ page, friend }) => {
    await signButton(page, NEWCASTLE, "1").click();
    await expectVotes(friend, NEWCASTLE, "Åsa", "1");

    for (const viewer of [page, friend])
        await expect(chip(signButton(viewer, NEWCASTLE, "1"), "Ås")).toHaveCSS(
            "background-color",
            "rgb(255, 212, 71)",
        );
});

/** The initials in a list, which are only drawn, as the full names are next to them. */
const labelsIn = (list: Locator) =>
    list
        .locator("[data-initials]")
        .evaluateAll((chips) => chips.map((chip) => chip.getAttribute("data-initials")));

test("someone has the same initials everywhere, also when choosing a name", async ({
    page,
    friend,
}) => {
    // Starts like Åsa, so both need a third letter.
    await join(friend, "Åsne");
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Åsne", "1");

    await expect(chip(signButton(page, NEWCASTLE, "1"), "Åsn")).toBeVisible();
    expect(await labelsIn(participantList(page))).toEqual(["Åsa", "Bo", "Åsn"]);
    await page.getByRole("button", { name: "Byt" }).click();
    expect(await labelsIn(page.getByRole("dialog"))).toEqual(["Åsa", "Bo", "Åsn"]);
});

test("longer initials stay on one line", async ({ page, friend }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    for (const name of ["Anders", "Andreas"]) await join(friend, name);
    const list = participantList(page);
    await expect(list.getByRole("listitem")).toHaveCount(4);
    await page.getByRole("button", { name: "Byt" }).click();

    for (const place of [list, page.getByRole("dialog")]) {
        const heightOf = async (label: string) =>
            (await place.locator(`[data-initials="${label}"]`).boundingBox())!.height;
        const oneLine = await heightOf("Bo");
        expect(await heightOf("Ande")).toBe(oneLine);
        expect(await heightOf("Andr")).toBe(oneLine);
    }
});

test("long initials stay inside their chip", async ({ page, friend }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    // The first name is all of what the second one starts with, so neither can be shortened.
    for (const name of ["Karl Johan Svensson", "Karl Johan Svensson yngre"]) {
        await join(friend, name);
        await signButton(friend, NEWCASTLE, "1").click();
        await expectVotes(page, NEWCASTLE, name, "1");
    }

    const long = chip(signButton(page, NEWCASTLE, "1"), "Karl Johan Svensson");
    const outside = await long.evaluate((element) => {
        const text = element.ownerDocument.createRange();
        text.selectNodeContents(element);
        const ends = [...text.getClientRects()].flatMap(({ left, right, top, bottom }) =>
            [left + 1, right - 1].map((x) => ({ x, y: (top + bottom) / 2 })),
        );
        // Text is found wherever it stands, so leave only the chip's shape. What is outside a
        // rounded corner isn't part of it.
        const { width, height } = element.getBoundingClientRect();
        Object.assign(element.style, {
            width: `${width}px`,
            height: `${height}px`,
            pointerEvents: "auto",
        });
        element.textContent = "";
        return ends.filter(({ x, y }) => element.ownerDocument.elementFromPoint(x, y) !== element);
    });
    expect(outside).toEqual([]);
});

test("nobody else is shortened to Du", async ({ page, friend }) => {
    await join(friend, "Duncan");
    await signButton(friend, NEWCASTLE, "1").click();

    const home = signButton(page, NEWCASTLE, "1");
    await expect(chip(home, "Dun")).toBeVisible();
});

test("says when everyone who has picked a match agrees", async ({ page, friend }) => {
    await signButton(page, NEWCASTLE, "1").click();
    await expectVotes(friend, NEWCASTLE, "Åsa", "1");
    await expect(agreed(friend, NEWCASTLE)).toBeHidden();

    await signButton(friend, NEWCASTLE, "1").click();
    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    await expect(agreed(friend, NEWCASTLE)).toBeVisible();
    await expect(agreed(page, HULL)).toBeHidden();

    await signButton(friend, NEWCASTLE, "X").click();
    await expect(agreed(page, NEWCASTLE)).toBeHidden();
});

test("counts a tap that isn't saved yet", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    const saves = await holdSaves(page);

    await signButton(page, NEWCASTLE, "1").click();

    await expectVotes(page, NEWCASTLE, "Åsa", "1");
    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    await expect(agreed(friend, NEWCASTLE)).toBeHidden();
    saves.release();
    await expect(agreed(friend, NEWCASTLE)).toBeVisible();
});

test("a live update doesn't get in the way of a tap", async ({ page, friend }) => {
    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "1");
    await chip(signButton(page, NEWCASTLE, "1"), "Bo").hover();
    await page.mouse.down();

    await signButton(friend, NEWCASTLE, "1").click();
    await expectVotes(page, NEWCASTLE, "Bo", "");
    await page.mouse.up();

    await expectSigns(page, NEWCASTLE, "1");
});

test("five participants on the same sign fit a phone", async ({ page, svenskaSpel }) => {
    svenskaSpel.openRounds(WEEK_52);
    await page.setViewportSize({ width: 375, height: 667 });
    await createCoupon(page);
    const long = "Maximilianalexanderkristofferson";
    for (const name of [`${long}a`, `${long}b`, "Bosse", "Cissi", "Åsa"]) {
        await join(page, name);
        await expect(page.getByText(`Du är ${name}`, { exact: true })).toBeVisible();
        await signButton(page, NEWCASTLE, "1").click();
        await expectSaved(page);
    }

    await expect(agreed(page, NEWCASTLE)).toBeVisible();
    expect(await page.evaluate("document.documentElement.scrollWidth")).toBe(375);
    const button = signButton(page, NEWCASTLE, "1");
    const outer = (await button.boundingBox())!;
    for (const label of ["Ås", `${long}a`, `${long}b`, "Bo", "Ci"]) {
        const box = (await chip(button, label).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(outer.x);
        expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
        expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height);
    }
});

// A narrow phone, where a heading and "Alla eniga" don't fit on one line, and a computer.
for (const width of [360, 1280]) {
    test(`friends who join, pick and agree don't move the matches, ${width} px wide`, async ({
        page,
        friend,
    }) => {
        await page.setViewportSize({ width, height: 640 });
        await signButton(page, NEWCASTLE, "1").click();
        await expectSaved(page);
        const layout = () =>
            page
                .getByRole("article")
                .evaluateAll((matches) => matches.map((match) => match.getBoundingClientRect().y));
        const before = await layout();

        for (const name of ["Bo", "Cissi", "David", "Maja"]) {
            await join(friend, name);
            await expect(friend.getByText(`Du är ${name}`, { exact: true })).toBeVisible();
            await signButton(friend, NEWCASTLE, "1").click();
            await expectVotes(page, NEWCASTLE, name, "1");
            expect(await layout()).toEqual(before);
        }
        await expect(agreed(page, NEWCASTLE)).toBeVisible();

        await signButton(friend, NEWCASTLE, "X").click();
        await expect(agreed(page, NEWCASTLE)).toBeHidden();
        expect(await layout()).toEqual(before);
    });
}
