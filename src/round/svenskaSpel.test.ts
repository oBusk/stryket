import { expect, test } from "vitest";

import response from "./fixtures/stryktipset-4985.json";
import { parseCurrentRound } from "./svenskaSpel";

test("reads the open round from a real response", () => {
    const round = parseCurrentRound("stryktipset", response);

    expect(round).toMatchObject({
        game: "stryktipset",
        number: 4985,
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
        league: "Premier League",
        startsAt: "2026-12-26T21:00:00+01:00",
        odds: { "1": 4, X: 4.2, "2": 1.88 },
        svenskaFolket: { "1": 26, X: 26, "2": 48 },
    });
});

test("has no current round when nothing is open", () => {
    const closed = response.draws.map((draw) => ({ ...draw, drawState: "Closed" }));

    expect(parseCurrentRound("stryktipset", { draws: closed })).toBeNull();
    expect(parseCurrentRound("stryktipset", { draws: [] })).toBeNull();
});

test("leaves out odds and Svenska folket until they are published", () => {
    const [draw] = response.draws;
    const [event] = draw.drawEvents;
    const unpublished = { ...event, odds: null, svenskaFolket: null };
    const round = parseCurrentRound("stryktipset", {
        draws: [{ ...draw, drawEvents: [unpublished] }],
    });

    expect(round?.matches[0].odds).toBeUndefined();
    expect(round?.matches[0].svenskaFolket).toBeUndefined();
});
