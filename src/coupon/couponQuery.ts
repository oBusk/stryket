import { query } from "@solidjs/router";
import { exports } from "cloudflare:workers";

import { fetchOpenRound } from "../round/openRound";
import type { Round } from "../round/round";

/** The coupon's own copy of its round, or null if there is no such coupon. */
export const couponRoundQuery = query(async (id: string): Promise<Round | null> => {
    "use server";
    return exports.Coupon.getByName(id).getRound();
}, "couponRound");

/** Creates a coupon for the current round and returns its id, or null if no round is open. */
export async function createCoupon(): Promise<string | null> {
    "use server";
    const round = await fetchOpenRound();
    if (!round) return null;
    // The link is all that protects a coupon, so its id must be impossible to guess.
    const id = crypto.randomUUID();
    await exports.Coupon.getByName(id).create(round);
    return id;
}
