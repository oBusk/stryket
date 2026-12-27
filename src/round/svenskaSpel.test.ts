import { expect, test } from "vitest";

import response from "./fixtures/stryktipset-4985.json";
import betweenRounds from "./fixtures/stryktipset-between-rounds.json";
import { parseCurrentRound, parseOdds } from "./svenskaSpel";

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
    });
});

test("reads the round that closes first when several are open", () => {
    const [draw] = response.draws;
    const later = { ...draw, drawNumber: 4986, regCloseTime: "2027-01-02T15:59:00+01:00" };

    expect(parseCurrentRound("stryktipset", { draws: [later, draw] }, NOW)?.number).toBe(4985);
    expect(parseCurrentRound("stryktipset", { draws: [draw, later] }, NOW)?.number).toBe(4985);
});

test("has no current round in a real response from between rounds", () => {
    const night = new Date("2026-12-27T00:34:00+01:00");

    expect(parseCurrentRound("stryktipset", betweenRounds, night)).toBeNull();
});

test("has no current round when the only one is finalized", () => {
    const [draw] = response.draws;

    expect(
        parseCurrentRound("stryktipset", { draws: [{ ...draw, drawState: "Finalized" }] }, NOW),
    ).toBeNull();
});

test("leaves out a round whose deadline can't be read when another is open", () => {
    const [draw] = response.draws;
    const unreadable = { ...draw, drawNumber: 4986, regCloseTime: "" };

    expect(parseCurrentRound("stryktipset", { draws: [unreadable, draw] }, NOW)?.number).toBe(4985);
});

test("doesn't take rounds it can't read for no open round", () => {
    const [draw] = response.draws;
    const { drawState: _, ...stateless } = draw;
    const read = (...draws: object[]) =>
        parseCurrentRound("stryktipset", { draws: draws as (typeof draw)[] }, NOW);

    expect(() => read({ ...draw, regCloseTime: "" })).toThrow();
    expect(() => read(stateless)).toThrow();
});

test("leaves out a round from its deadline on, even if it is still marked as open", () => {
    const [draw] = response.draws;
    const next = { ...draw, drawNumber: 4986, regCloseTime: "2027-01-02T15:59:00+01:00" };
    const deadline = new Date("2026-12-26T15:59:00+01:00");

    expect(parseCurrentRound("stryktipset", { draws: [draw] }, deadline)).toBeNull();
    expect(parseCurrentRound("stryktipset", { draws: [draw, next] }, deadline)?.number).toBe(4986);
});

test("reads the odds and Svenska folket of each match in a round", () => {
    const [draw] = response.draws;

    const odds = parseOdds({ draw });

    expect(Object.keys(odds)).toHaveLength(13);
    expect(odds[1]).toEqual({
        odds: { "1": 4, X: 4.2, "2": 1.88 },
        svenskaFolket: { "1": 26, X: 26, "2": 48 },
    });
});

test("leaves out odds and Svenska folket that aren't published", () => {
    const [draw] = response.draws;
    const [event] = draw.drawEvents;
    const drawEvents = [
        { ...event, odds: null, svenskaFolket: null },
        // Like a round that closed a few weeks ago.
        { ...event, eventNumber: 2, odds: null },
    ];

    const odds = parseOdds({ draw: { ...draw, drawEvents } });

    expect(odds[1]).toEqual({});
    expect(odds[2]).toEqual({ svenskaFolket: { "1": 26, X: 26, "2": 48 } });
});
