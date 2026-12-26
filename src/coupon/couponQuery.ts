import { query, revalidate } from "@solidjs/router";
import { respond } from "@solidjs/web";
import { GET } from "@solidjs/web/server-functions";
import { exports } from "cloudflare:workers";

import { fetchOpenRound } from "../round/openRound";
import { type Round, roundName } from "../round/round";
import type { Joined } from "./Coupon";
import type { CouponState, Pick } from "./proposal";

/** The coupon's own copy of its round, or null if there is no such coupon. */
export const couponRoundQuery = query(async (id: string): Promise<Round | null> => {
    "use server";
    return exports.Coupon.getByName(id).getRound();
}, "couponRound");

/** Who is on the coupon and what they have picked. */
export const couponStateQuery = query(async (id: string): Promise<CouponState> => {
    "use server";
    return exports.Coupon.getByName(id).getState();
}, "couponState");

/** What tells a coupon from others in a list. */
export interface CouponSummary {
    roundName: string;
    /** The participants' names, in the order they joined. */
    names: string[];
}

/**
 * Sums up a coupon as it is now, or returns null if there is no such coupon. Not a `query`:
 * the router reuses an answer for as long as something on the page reads it, however old it is.
 */
export const fetchCouponSummary = GET(async (id: string): Promise<CouponSummary | null> => {
    "use server";
    const coupon = exports.Coupon.getByName(id);
    const [round, state] = await Promise.all([coupon.getRound(), coupon.getState()]);
    if (!round) return null;
    return { roundName: roundName(round), names: state.participants.map(({ name }) => name) };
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

/** Joins with a new name, or as the participant who already has it. Returns their id. */
export async function joinCoupon(id: string, name: string): Promise<string> {
    const { participantId, state } = await sendJoin(id, name);
    showState(id, state);
    return participantId;
}

async function sendJoin(id: string, name: string): Promise<Joined> {
    "use server";
    return changed(await exports.Coupon.getByName(id).join(name));
}

/**
 * Saves a participant's pick for a match, and returns the first version of the coupon's state
 * that includes it.
 */
export async function savePick(
    id: string,
    participantId: string,
    match: number,
    pick: Pick,
): Promise<number> {
    const state = await sendPick(id, participantId, match, pick);
    showState(id, state);
    return state.version;
}

async function sendPick(
    id: string,
    participantId: string,
    match: number,
    pick: Pick,
): Promise<CouponState> {
    "use server";
    return changed(await exports.Coupon.getByName(id).setPick(participantId, match, pick));
}

/** Answers a change with the new state, so the page has no reason to fetch its data again. */
function changed<T>(answer: T): T {
    return respond(answer, { revalidate: [] });
}

/** Gives a state to everything that reads `couponStateQuery`, unless they have a newer one. */
function showState(id: string, state: CouponState): void {
    const key = couponStateQuery.keyFor(id);
    const cached = cachedState(key);
    // Without a cached state nobody is reading it, and the next reader asks the server.
    if (!cached || cached.version >= state.version) return;
    query.set(key, state);
    // Not forced, so readers take the state above instead of asking the server.
    revalidate(key, false);
}

function cachedState(key: string): CouponState | undefined {
    try {
        return query.get(key);
    } catch {
        // The router throws for a key it has no entry for, and it removes entries that
        // haven't been read for a few minutes.
        return undefined;
    }
}
