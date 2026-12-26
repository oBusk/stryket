/** The games we support, by Svenska Spel's id, with the name people know them by. */
const GAME_NAMES = { stryktipset: "Stryktipset" } as const;
export type Game = keyof typeof GAME_NAMES;

export const SIGNS = ["1", "X", "2"] as const;
export type Sign = (typeof SIGNS)[number];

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

/**
 * Whether betting has closed at `now`, which is otherwise the clock of whoever asks. It counts
 * as closed if the deadline can't be read.
 */
export function hasClosed(closesAt: string, now = new Date()): boolean {
    const isOpen = now.getTime() < Date.parse(closesAt);
    return !isOpen;
}

/** What people call the round, like "Stryktipset v 52". */
export function roundName({ game, week }: Round): string {
    return `${GAME_NAMES[game]} v ${week}`;
}
