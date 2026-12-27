import { liveQuery, query, revalidate } from "@solidjs/router";
import { respond } from "@solidjs/web";
import { GET } from "@solidjs/web/server-functions";
import { exports } from "cloudflare:workers";

import { fetchLatestOdds, fetchOpenRound } from "../round/openRound";
import type { Round, RoundOdds } from "../round/round";
import { connectToCoupon } from "./liveCoupon";
import type { CouponSummary, Pick, SavedParticipant } from "./proposal";

/** The coupon's own copy of its round, or null if there is no such coupon. */
export const couponRoundQuery = query(async (id: string): Promise<Round | null> => {
    "use server";
    return exports.Coupon.getByName(id).getRound();
}, "couponRound");

/**
 * Who is on the coupon and what they have picked, kept up to date while something on the page
 * reads it. After a lost connection it reconnects by itself, and `status` tells which it is.
 */
export const couponStateQuery = liveQuery(connectToCoupon, "couponState");

/**
 * The latest odds and Svenska folket for the coupon's round, or null if there is no such coupon.
 * It asks by coupon and not by round, so that nobody can make us ask Svenska Spel about any
 * round they like. Not a `query`, for the same reason as {@link fetchCouponSummary}.
 */
export const fetchCouponOdds = GET(async (id: string): Promise<RoundOdds | null> => {
    "use server";
    const round = await exports.Coupon.getByName(id).getRound();
    return round && fetchLatestOdds(round);
});

/** Fetches the coupon's state again over a new connection, without waiting to reconnect. */
export function reconnect(id: string): void {
    revalidate(couponStateQuery.keyFor(id));
}

/**
 * Sums up a coupon as it is now, or returns null if there is no such coupon. Not a `query`:
 * the router reuses an answer for as long as something on the page reads it, however old it is.
 */
export const fetchCouponSummary = GET(async (id: string): Promise<CouponSummary | null> => {
    "use server";
    return exports.Coupon.getByName(id).getSummary();
});

/**
 * Creates a coupon for the current round and returns its id. Returns null if that isn't the
 * round the visitor was looking at, so that nobody gets a coupon for a round they haven't seen.
 */
export async function createCoupon(roundNumber: number): Promise<string | null> {
    "use server";
    const round = await fetchOpenRound();
    if (round?.number !== roundNumber) return null;
    // The link is all that protects a coupon, so its id must be impossible to guess.
    const id = crypto.randomUUID();
    await exports.Coupon.getByName(id).create(round);
    return id;
}

/**
 * Joins with a new name, or as the participant who already has it. Returns null if the name is
 * new and the coupon is locked.
 */
export async function joinCoupon(id: string, name: string): Promise<SavedParticipant | null> {
    "use server";
    return changed(await exports.Coupon.getByName(id).join(name));
}

/**
 * Gives a participant another name and returns them with it, or "taken" if someone else on the
 * coupon has it, or null if it was refused because the coupon is locked.
 */
export async function renameParticipant(
    id: string,
    participantId: string,
    name: string,
): Promise<SavedParticipant | "taken" | null> {
    "use server";
    return changed(await exports.Coupon.getByName(id).rename(participantId, name));
}

/**
 * Removes a participant, and returns a version of the coupon's state without them, or null if it
 * was refused because the coupon is locked.
 */
export async function removeParticipant(id: string, participantId: string): Promise<number | null> {
    "use server";
    return changed(await exports.Coupon.getByName(id).remove(participantId));
}

/**
 * Saves a participant's pick for a match, and returns a version of the coupon's state that
 * includes it, or null if it was refused because the coupon is locked.
 */
export async function savePick(
    id: string,
    participantId: string,
    match: number,
    pick: Pick,
): Promise<number | null> {
    "use server";
    return changed(await exports.Coupon.getByName(id).setPick(participantId, match, pick));
}

/** Answers a change. The new state arrives live, so the page has no reason to fetch anything. */
function changed<T>(answer: T): T {
    return respond(answer, { revalidate: [] });
}
