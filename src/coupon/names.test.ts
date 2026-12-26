import { expect, test } from "vitest";

import { shortNames } from "./names";

test("shortens names to their first two letters", () => {
    expect(shortNames(["Anna", "Bo", "Cissi"])).toEqual(["An", "Bo", "Ci"]);
});

test("uses more letters only for names that are the same, until they differ", () => {
    expect(shortNames(["Anna", "Anders", "Andreas", "Bo"])).toEqual(["Ann", "Ande", "Andr", "Bo"]);
});

test("keeps a name whole when another one continues it", () => {
    expect(shortNames(["An", "Anna", "B"])).toEqual(["An", "Ann", "B"]);
});

test("doesn't tell names apart by case or by how a letter is encoded", () => {
    expect(shortNames(["anna", "Anders"])).toEqual(["ann", "And"]);
    expect(shortNames(["A\u030Asa", "\u00C5ke"])).toEqual(["\u00C5s", "\u00C5k"]);
    expect(shortNames(["A\u030Asa", "\u00C5sne"])).toEqual(["\u00C5sa", "\u00C5sn"]);
});

test("never cuts a character in half", () => {
    expect(shortNames(["B😀sse"])).toEqual(["B😀"]);
});

test("doesn't count a space as a letter", () => {
    expect(shortNames(["Anna", "Anna Berg"])).toEqual(["Anna", "Anna B"]);
    expect(shortNames(["J Svensson"])).toEqual(["J S"]);
});
