/** A pools bet where every match is tipped 1, X or 2. The value is Svenska Spel's name for it. */
export type Game = "stryktipset";

export const SIGNS = ["1", "X", "2"] as const;
export type Sign = (typeof SIGNS)[number];

/** Svenska Spel's numbered set of matches for one game, open for betting until `closesAt`. */
export interface Round {
    game: Game;
    number: number;
    /** ISO 8601 with offset. */
    closesAt: string;
    /** Price of one row in kronor. */
    rowPrice: number;
    matches: Match[];
}

export interface Match {
    number: number;
    home: string;
    away: string;
    league: string;
    /** ISO 8601 with offset. */
    startsAt: string;
    /** Missing until Svenska Spel publishes them. */
    odds?: Record<Sign, number>;
    /** Percent of all bets placed on each sign. Missing until Svenska Spel publishes it. */
    svenskaFolket?: Record<Sign, number>;
}
