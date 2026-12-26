import { expect, test } from "vitest";

import { countRows, isAgreed, totalsOf } from "./proposal";

test("a match is agreed when everyone chose exactly the same signs", () => {
    expect(
        isAgreed([
            ["1", "X"],
            ["1", "X"],
        ]),
    ).toBe(true);
    expect(isAgreed([["1"], ["1", "X"]])).toBe(false);
    expect(isAgreed([["1"], ["1"], ["2"]])).toBe(false);
});

test("agreement takes at least two who have picked, and ignores those who haven't", () => {
    expect(isAgreed([])).toBe(false);
    expect(isAgreed([[], []])).toBe(false);
    expect(isAgreed([["1"], []])).toBe(false);
    expect(isAgreed([[], ["1"], ["1"]])).toBe(true);
});

test("rows are the number of signs in each picked match multiplied together", () => {
    expect(countRows([["1"], ["X"]])).toBe(1);
    expect(countRows([["1", "X"], ["2"], ["1", "X", "2"], ["1", "2"]])).toBe(12);
});

test("matches without a pick are left out of the rows", () => {
    expect(countRows([[], ["1", "X"], [], ["1", "X", "2"]])).toBe(6);
});

test("no picks gives 0 rows", () => {
    expect(countRows([])).toBe(0);
    expect(countRows([[], []])).toBe(0);
});

test("the totals of a proposal are its rows, what they cost and its picked matches", () => {
    expect(totalsOf([["1", "X"], [], ["1", "X", "2"]], 2)).toEqual({
        rows: 6,
        cost: 12,
        picked: 2,
    });
    expect(totalsOf([[], []], 2)).toEqual({ rows: 0, cost: 0, picked: 0 });
});
