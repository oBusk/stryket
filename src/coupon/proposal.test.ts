import { expect, test } from "vitest";

import { isAgreed } from "./proposal";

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
