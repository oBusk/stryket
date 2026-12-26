import { expect, test } from "vitest";

import response from "./fixtures/stryktipset-4985.json";
import { parseCurrentRound, parseRound } from "./svenskaSpel";

/** The day before the saved round closes. */
const NOW = new Date("2026-12-25T12:00:00+01:00");

test("reads the open round from a real response", () => {
    const round = parseCurrentRound("stryktipset", response, NOW);

    expect(round).toMatchObject({
        game: "stryktipset",
        number: 4985,
        week: 52,
        closesAt: "2026-12-26T15:59:00+01:00",
        rowPrice: 1,
    });
    expect(round?.matches.map((m) => m.number)).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
    expect(round?.matches[0]).toEqual({
        number: 1,
        home: "Newcastle",
        away: "Manchester City",
        startsAt: "2026-12-26T21:00:00+01:00",
        odds: { "1": 4, X: 4.2, "2": 1.88 },
        svenskaFolket: { "1": 26, X: 26, "2": 48 },
    });
});

test("leaves out odds and Svenska folket until they are published", () => {
    const [draw] = response.draws;
    const [event] = draw.drawEvents;
    const unpublished = { ...event, odds: null, svenskaFolket: null };
    const round = parseCurrentRound(
        "stryktipset",
        { draws: [{ ...draw, drawEvents: [unpublished] }] },
        NOW,
    );

    expect(round?.matches[0]).toMatchObject({ home: "Newcastle", away: "Manchester City" });
    expect(round?.matches[0].odds).toBeUndefined();
    expect(round?.matches[0].svenskaFolket).toBeUndefined();
});

test("reads the round that closes first when several are open", () => {
    const [draw] = response.draws;
    const later = { ...draw, drawNumber: 4986, regCloseTime: "2027-01-02T15:59:00+01:00" };

    expect(parseCurrentRound("stryktipset", { draws: [later, draw] }, NOW)?.number).toBe(4985);
    expect(parseCurrentRound("stryktipset", { draws: [draw, later] }, NOW)?.number).toBe(4985);
});

test("has no current round when nothing is open", () => {
    const [draw] = response.draws;

    expect(parseCurrentRound("stryktipset", { draws: [] }, NOW)).toBeNull();
    expect(
        parseCurrentRound("stryktipset", { draws: [{ ...draw, drawState: "Finalized" }] }, NOW),
    ).toBeNull();
});

test("leaves out a round whose deadline can't be read", () => {
    const [draw] = response.draws;
    const unreadable = { ...draw, drawNumber: 4986, regCloseTime: "" };

    expect(parseCurrentRound("stryktipset", { draws: [unreadable, draw] }, NOW)?.number).toBe(4985);
    expect(parseCurrentRound("stryktipset", { draws: [unreadable] }, NOW)).toBeNull();
});

test("leaves out a round from its deadline on, even if it is still marked as open", () => {
    const [draw] = response.draws;
    const next = { ...draw, drawNumber: 4986, regCloseTime: "2027-01-02T15:59:00+01:00" };
    const deadline = new Date("2026-12-26T15:59:00+01:00");

    expect(parseCurrentRound("stryktipset", { draws: [draw] }, deadline)).toBeNull();
    expect(parseCurrentRound("stryktipset", { draws: [draw, next] }, deadline)?.number).toBe(4986);
});

test("finds a round by its number, whichever closes first", () => {
    const [draw] = response.draws;
    const earlier = { ...draw, drawNumber: 4984, regCloseTime: "2026-12-25T15:59:00+01:00" };

    const round = parseRound("stryktipset", { draws: [earlier, draw] }, 4985);

    expect(round?.number).toBe(4985);
    expect(round?.closesAt).toBe("2026-12-26T15:59:00+01:00");
    expect(round?.matches).toHaveLength(13);
});

test("finds a round that has closed, with the deadline it got", () => {
    const [draw] = response.draws;
    const closed = { ...draw, drawState: "Closed", regCloseTime: "2026-12-26T14:59:00+01:00" };

    expect(parseRound("stryktipset", { draws: [closed] }, 4985)?.closesAt).toBe(
        "2026-12-26T14:59:00+01:00",
    );
});

test("finds no other round when the one asked for is gone", () => {
    expect(parseRound("stryktipset", response, 4984)).toBeNull();
    expect(parseRound("stryktipset", { draws: [] }, 4985)).toBeNull();
});
