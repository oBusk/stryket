import { beforeEach, expect, test, vi } from "vitest";

import {
    openedCoupons,
    rememberedParticipant,
    rememberOpened,
    rememberParticipant,
} from "./deviceMemory";

let stored: Map<string, string>;

beforeEach(() => {
    stored = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => void stored.set(key, value),
    });
});

test("remembers a participant on that coupon only", () => {
    rememberParticipant("coupon", "Åsa");

    expect(rememberedParticipant("coupon")).toBe("Åsa");
    expect(rememberedParticipant("another")).toBeNull();
});

test("lists each opened coupon once, the last opened first", () => {
    for (const id of ["a", "b", "a"]) rememberOpened(id);

    expect(openedCoupons()).toEqual(["a", "b"]);
});

test("keeps the ten coupons opened last", () => {
    for (let id = 0; id <= 10; id++) rememberOpened(String(id));

    expect(openedCoupons()).toEqual(["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"]);
});

test.each(["{", "5"])("lists nothing, and recovers, when %s is stored", (value) => {
    rememberOpened("a");
    for (const key of stored.keys()) stored.set(key, value);

    expect(openedCoupons()).toEqual([]);
    rememberOpened("b");
    expect(openedCoupons()).toEqual(["b"]);
});

test("remembers nothing, but doesn't fail, when the browser blocks site data", () => {
    const blocked = () => {
        throw new DOMException("Access is denied", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });

    rememberParticipant("coupon", "Åsa");
    rememberOpened("coupon");

    expect(rememberedParticipant("coupon")).toBeNull();
    expect(openedCoupons()).toEqual([]);
});
