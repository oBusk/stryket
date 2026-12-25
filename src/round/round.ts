/** The games we support, by Svenska Spel's id, with the name people know them by. */
export const GAME_NAMES = { stryktipset: "Stryktipset" } as const;
export type Game = keyof typeof GAME_NAMES;

export type Sign = "1" | "X" | "2";

/** Svenska Spel's numbered set of matches for one game, open for betting until `closesAt`. */
export interface Round {
    game: Game;
    number: number;
    /** Calendar week of the deadline, which is what people call the round by. */
    week: number;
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
    /** ISO 8601 with offset. */
    startsAt: string;
    /** Missing until Svenska Spel publishes them. */
    odds?: Record<Sign, number>;
    /** Percent of all bets placed on each sign. Missing until Svenska Spel publishes it. */
    svenskaFolket?: Record<Sign, number>;
}
