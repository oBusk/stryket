import { expect, test } from "vitest";

import { initialsOf } from "./names";

test("the initials are the first two letters", () => {
    expect(initialsOf(["Anna", "Bo", "Cissi"])).toEqual(["An", "Bo", "Ci"]);
});

test("uses more letters only for names that are the same, until they differ", () => {
    expect(initialsOf(["Anna", "Anders", "Andreas", "Bo"])).toEqual(["Ann", "Ande", "Andr", "Bo"]);
});

test("keeps a name whole when another one continues it", () => {
    expect(initialsOf(["An", "Anna", "B"])).toEqual(["An", "Ann", "B"]);
});

test("doesn't tell names apart by case or by how a letter is encoded", () => {
    expect(initialsOf(["anna", "Anders"])).toEqual(["ann", "And"]);
    expect(initialsOf(["A\u030Asa", "\u00C5ke"])).toEqual(["\u00C5s", "\u00C5k"]);
    expect(initialsOf(["A\u030Asa", "\u00C5sne"])).toEqual(["\u00C5sa", "\u00C5sn"]);
});

test("never cuts a character in half", () => {
    expect(initialsOf(["B😀sse"])).toEqual(["B😀"]);
});

test("doesn't count a space as a letter", () => {
    expect(initialsOf(["Anna", "Anna Berg"])).toEqual(["Anna", "Anna B"]);
    expect(initialsOf(["J Svensson"])).toEqual(["J S"]);
});
