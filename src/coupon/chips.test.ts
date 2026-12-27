import { expect, test } from "vitest";

import { chipsOf, YOUR_CHIP } from "./chips";
import type { Participant } from "./proposal";

/** Participants with these names, who have their name as id too. */
const named = (...names: string[]): Participant[] =>
    names.map((name) => ({ id: name, name, picks: {} }));

test("gives everyone a short name, and a colour by the order they joined", () => {
    expect(chipsOf(named("Bo", "Cissi"), null)).toEqual([
        { label: "Bo", color: 0 },
        { label: "Ci", color: 1 },
    ]);
});

test("you are Du, in a colour of your own, and the others keep theirs", () => {
    expect(chipsOf(named("Bo", "Cissi", "Maja"), "Cissi")).toEqual([
        { label: "Bo", color: 0 },
        YOUR_CHIP,
        { label: "Ma", color: 2 },
    ]);
});

test("your name doesn't make the others' longer, since it isn't shown", () => {
    const labels = chipsOf(named("Anna", "Annika", "Bo"), "Anna").map(({ label }) => label);
    expect(labels).toEqual(["Du", "An", "Bo"]);
});

test("nobody else is shortened to Du, also when you have no name", () => {
    expect(chipsOf(named("Duncan"), null)).toEqual([{ label: "Dun", color: 0 }]);
});
