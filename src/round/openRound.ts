import { env } from "cloudflare:workers";

import type { Round, RoundOdds } from "./round";
import { fetchCurrentRound, fetchOdds, type SvenskaSpelApi } from "./svenskaSpel";

// Runs on the server only.

const svenskaSpel = (): SvenskaSpelApi => ({
    baseUrl: env.SVENSKA_SPEL_URL,
    cacheSeconds: env.CACHE_SECONDS,
    answerWithinSeconds: env.ANSWER_WITHIN_SECONDS,
});

/** The round that new coupons are for, or null when none is open. */
export function fetchOpenRound(): Promise<Round | null> {
    return fetchCurrentRound(svenskaSpel(), "stryktipset");
}

/** The latest odds and Svenska folket for a round, also after it has closed. */
export function fetchLatestOdds(round: Round): Promise<RoundOdds> {
    return fetchOdds(svenskaSpel(), round);
}
