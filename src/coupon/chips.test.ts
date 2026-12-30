import { expect, test } from "vitest";

import { chipsOf } from "./chips";
import type { Participant } from "./proposal";

const named = (...names: string[]): Participant[] =>
    names.map((name) => ({ id: name, name, picks: {} }));

test("gives everyone a short name, and a colour by the order they joined", () => {
    expect(chipsOf(named("Bo", "Annika", "Anna"))).toEqual([
        { label: "Bo", color: 0 },
        { label: "Anni", color: 1 },
        { label: "Anna", color: 2 },
    ]);
});

test("nobody is shortened to Du", () => {
    expect(chipsOf(named("Duncan"))).toEqual([{ label: "Dun", color: 0 }]);
});
