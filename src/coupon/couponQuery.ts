import { query, revalidate } from "@solidjs/router";
import { respond } from "@solidjs/web";
import { exports } from "cloudflare:workers";

import { fetchOpenRound } from "../round/openRound";
import type { Round } from "../round/round";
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

/**
 * Fetches the coupon's state again and shows it if it's newer. Unlike revalidating the query,
 * a failure leaves the page as it was.
 */
export async function refreshState(id: string): Promise<void> {
    showState(id, await fetchState(id));
}

async function fetchState(id: string): Promise<CouponState> {
    "use server";
    return withoutRevalidation(await exports.Coupon.getByName(id).getState());
}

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
 * Joins with a new name, or as the participant who already has it. Returns their id, or null
 * if the name is new and the coupon is locked.
 */
export async function joinCoupon(id: string, name: string): Promise<string | null> {
    const { participantId, state } = await sendJoin(id, name);
    showState(id, state);
    return participantId;
}

async function sendJoin(id: string, name: string): Promise<Joined> {
    "use server";
    return withoutRevalidation(await exports.Coupon.getByName(id).join(name));
}

/**
 * Saves a participant's pick for a match. Returns the first state of the coupon that includes
 * it, or a locked state if the coupon can no longer change.
 */
export async function savePick(
    id: string,
    participantId: string,
    match: number,
    pick: Pick,
): Promise<CouponState> {
    const state = await sendPick(id, participantId, match, pick);
    showState(id, state);
    return state;
}

async function sendPick(
    id: string,
    participantId: string,
    match: number,
    pick: Pick,
): Promise<CouponState> {
    "use server";
    return withoutRevalidation(
        await exports.Coupon.getByName(id).setPick(participantId, match, pick),
    );
}

/** Answers with a state, so the page has no reason to fetch its data again. */
function withoutRevalidation<T>(answer: T): T {
    return respond(answer, { revalidate: [] });
}

/** Gives a state to everything that reads `couponStateQuery`, unless theirs is as new. */
function showState(id: string, state: CouponState): void {
    const key = couponStateQuery.keyFor(id);
    const cached = cachedState(key);
    // Without a cached state nobody is reading it, and the next reader asks the server.
    if (!cached) return;
    // Locking doesn't change the version, but nothing changes after it.
    const justLocked = state.locked && !cached.locked;
    if (cached.version >= state.version && !justLocked) return;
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
