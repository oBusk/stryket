import { expect, test } from "vitest";

import { type Match, type Round, withLatest } from "./round";

const NEWCASTLE: Match = {
    number: 1,
    home: "Newcastle",
    away: "Manchester City",
    startsAt: "2026-12-26T21:00:00+01:00",
    odds: { "1": 4, X: 4.2, "2": 1.88 },
    svenskaFolket: { "1": 26, X: 26, "2": 48 },
};

const SAVED: Round = {
    game: "stryktipset",
    number: 4985,
    week: 52,
    closesAt: "2026-12-26T15:59:00+01:00",
    rowPrice: 1,
    matches: [NEWCASTLE],
};

test("takes over new odds, Svenska folket and deadline, and nothing else", () => {
    const odds = { "1": 3.5, X: 4, "2": 2.1 };
    const svenskaFolket = { "1": 30, X: 25, "2": 45 };
    const closesAt = "2027-01-02T14:59:00+01:00";

    const round = withLatest(SAVED, {
        ...SAVED,
        week: 53,
        rowPrice: 2,
        closesAt,
        matches: [
            { ...NEWCASTLE, number: 2, odds: { "1": 9, X: 9, "2": 9 } },
            { ...NEWCASTLE, home: "Newcastle United", odds, svenskaFolket },
        ],
    });

    expect(round).toEqual({
        ...SAVED,
        closesAt,
        matches: [{ ...NEWCASTLE, odds, svenskaFolket }],
    });
});

test("keeps saved values that are missing from the latest", () => {
    const unpublished = { ...NEWCASTLE, odds: undefined, svenskaFolket: undefined };

    expect(withLatest(SAVED, { ...SAVED, matches: [unpublished] })).toEqual(SAVED);
    expect(withLatest(SAVED, { ...SAVED, matches: [] })).toEqual(SAVED);
});
