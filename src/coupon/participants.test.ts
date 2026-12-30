import { expect, test } from "vitest";

import { showParticipants } from "./participants";

const shown = (...names: string[]) =>
    showParticipants(names.map((name) => ({ id: name, name, picks: {} }))).map(
        ({ name, initials, place }) => [name, initials, place],
    );

test("gives everyone initials that tell them apart, and a place in the order they joined", () => {
    expect(shown("Bo", "Annika", "Anna")).toEqual([
        ["Bo", "Bo", 0],
        ["Annika", "Anni", 1],
        ["Anna", "Anna", 2],
    ]);
});

test("nobody gets the initials Du", () => {
    expect(shown("Duncan")).toEqual([["Duncan", "Dun", 0]]);
});
