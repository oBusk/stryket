import { query } from "@solidjs/router";

import type { Game, Round } from "./round";
import { fetchCurrentRound } from "./svenskaSpel";

/** The round open for betting, or null between rounds. */
export const roundQuery = query(async (game: Game): Promise<Round | null> => {
    "use server";
    return fetchCurrentRound(game);
}, "round");
