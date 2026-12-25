import { query } from "@solidjs/router";
import { env } from "cloudflare:workers";

import type { Round } from "./round";
import { fetchCurrentRound } from "./svenskaSpel";

/**
 * The round open for betting, or null when none is. The server function has to be defined
 * here and not in a module of its own: only the browser runs this query, and the server
 * answers 405 for a function it hasn't loaded.
 */
export const currentRoundQuery = query(async (): Promise<Round | null> => {
    "use server";
    return fetchCurrentRound(env.SVENSKA_SPEL_URL, "stryktipset");
}, "currentRound");
