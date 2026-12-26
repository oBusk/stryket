import { env } from "cloudflare:workers";

import type { Round } from "./round";
import { fetchCurrentRound, fetchRound, type SvenskaSpelApi } from "./svenskaSpel";

// Runs on the server only.

const svenskaSpel = (): SvenskaSpelApi => ({
    baseUrl: env.SVENSKA_SPEL_URL,
    cacheSeconds: env.CACHE_SECONDS,
});

/** The round that new coupons are for, or null when none is open. */
export function fetchOpenRound(): Promise<Round | null> {
    return fetchCurrentRound(svenskaSpel(), "stryktipset");
}

/** The latest about a round, or null if it is no longer there. */
export function fetchLatestRound({ game, number }: Round): Promise<Round | null> {
    return fetchRound(svenskaSpel(), game, number);
}
