import { env } from "cloudflare:workers";

import type { Round } from "./round";
import { fetchCurrentRound } from "./svenskaSpel";

/** The round that new coupons are for, or null when none is open. Runs on the server only. */
export function fetchOpenRound(): Promise<Round | null> {
    return fetchCurrentRound(env.SVENSKA_SPEL_URL, "stryktipset");
}
