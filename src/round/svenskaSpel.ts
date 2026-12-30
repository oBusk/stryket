import {
    type Game,
    hasClosed,
    type Match,
    type MatchOdds,
    type Round,
    type RoundOdds,
    type Sign,
} from "./round";

// The fields we use from Svenska Spel's undocumented API.

/** Answers about the rounds that are open. */
interface DrawsResponse {
    draws: Draw[];
}

/** Answers about one round, also after it has closed. */
interface DrawResponse {
    draw: Draw;
}

interface Draw {
    drawNumber: number;
    drawState: string;
    regCloseTime: string;
    rowPrice: string;
    drawEvents: DrawEvent[];
}

interface DrawEvent {
    eventNumber: number;
    match: {
        matchStart: string;
        participants: Team[];
    };
    odds: SignValues | null;
    svenskaFolket: SignValues | null;
}

interface Team {
    type: string;
    name: string;
}

interface SignValues {
    one: string | null;
    x: string | null;
    two: string | null;
}

/** How to reach Svenska Spel's API. */
export interface SvenskaSpelApi {
    baseUrl: string;
    /** How long an answer is reused, so that a busy evening is still only a few calls. */
    cacheSeconds: number;
    /** How long Svenska Spel gets to answer. */
    answerWithinSeconds: number;
}

/** The current round according to Svenska Spel, see {@link parseCurrentRound}. */
export function fetchCurrentRound(api: SvenskaSpelApi, game: Game): Promise<Round | null> {
    return fetchCached(
        api,
        `${game}/draws`,
        (answer: DrawsResponse) => parseCurrentRound(game, answer, new Date()),
        // Never past the deadline, so that a cached round is always still open.
        (round) => (round ? secondsUntil(round.closesAt) : Infinity),
    );
}

/** The latest odds and Svenska folket for a round, which may have closed. */
export function fetchOdds(
    api: SvenskaSpelApi,
    { game, number }: Pick<Round, "game" | "number">,
): Promise<RoundOdds> {
    return fetchCached(api, `${game}/draws/${number}`, parseOdds);
}

/**
 * What `read` makes of Svenska Spel's answer. Everyone served by the same Cloudflare data
 * centre shares it for a while, or at most for as many seconds as `usableFor` says.
 */
async function fetchCached<Answer, T>(
    { baseUrl, cacheSeconds, answerWithinSeconds }: SvenskaSpelApi,
    path: string,
    read: (answer: Answer) => T,
    usableFor: (value: T) => number = () => Infinity,
): Promise<T> {
    const url = `${baseUrl}/draw/1/${path}`;
    const cache = await caches.open("svenska-spel");
    const cached = await cache.match(url);
    if (cached) return cached.json<T>();

    const response = await fetch(url, {
        signal: AbortSignal.timeout(answerWithinSeconds * 1_000),
    });
    if (!response.ok) throw new Error(`Svenska Spel answered ${response.status} for ${path}`);
    const value = read(await response.json<Answer>());
    const maxAge = Math.min(cacheSeconds, usableFor(value));
    await cache.put(
        url,
        Response.json(value, { headers: { "Cache-Control": `max-age=${maxAge}` } }),
    );
    return value;
}

function secondsUntil(time: string): number {
    return Math.floor((Date.parse(time) - Date.now()) / 1_000);
}

/**
 * The round open for betting at `now`, the one that closes first if there are several, or
 * null. The deadline decides together with Svenska Spel's own state, which may lag behind.
 * Throws rather than say that none is open because of a round it can't read.
 */
export function parseCurrentRound(game: Game, { draws }: DrawsResponse, now: Date): Round | null {
    const [draw] = draws
        .filter((d) => d.drawState === "Open" && !hasClosed(d.regCloseTime, now))
        .sort((a, b) => Date.parse(a.regCloseTime) - Date.parse(b.regCloseTime));
    if (!draw) {
        if (draws.some(isUnreadable))
            throw new Error("Svenska Spel sent a round without a state or deadline");
        return null;
    }
    return {
        game,
        number: draw.drawNumber,
        week: weekOf(draw.regCloseTime),
        closesAt: draw.regCloseTime,
        rowPrice: parseDecimal(draw.rowPrice),
        matches: draw.drawEvents.map(parseMatch),
    };
}

/** Whether it can't be told if the round is open. */
function isUnreadable({ drawState, regCloseTime }: Draw): boolean {
    return !drawState || (drawState === "Open" && Number.isNaN(Date.parse(regCloseTime)));
}

function parseMatch({ eventNumber, match }: DrawEvent): Match {
    return {
        number: eventNumber,
        home: teamName(match.participants, "home"),
        away: teamName(match.participants, "away"),
        startsAt: match.matchStart,
    };
}

export function parseOdds({ draw }: DrawResponse): RoundOdds {
    return Object.fromEntries(
        draw.drawEvents.map(({ eventNumber, odds, svenskaFolket }): [number, MatchOdds] => [
            eventNumber,
            { odds: parseSignValues(odds), svenskaFolket: parseSignValues(svenskaFolket) },
        ]),
    );
}

/** The ISO week that a time falls in, in Sweden. */
function weekOf(time: string): number {
    const { weekOfYear } = Temporal.Instant.from(time).toZonedDateTimeISO("Europe/Stockholm");
    if (weekOfYear === undefined) throw new Error(`No week for "${time}"`);
    return weekOfYear;
}

function teamName(teams: Team[], side: "home" | "away"): string {
    const team = teams.find((t) => t.type === side);
    if (!team) throw new Error(`Svenska Spel sent a match without a ${side} team`);
    return team.name;
}

/** The value of each sign, or undefined unless all three are published. */
function parseSignValues(values: SignValues | null): Record<Sign, number> | undefined {
    if (!values?.one || !values.x || !values.two) return undefined;
    return {
        "1": parseDecimal(values.one),
        X: parseDecimal(values.x),
        "2": parseDecimal(values.two),
    };
}

/** Svenska Spel writes numbers as Swedish text, like "4,20". */
function parseDecimal(text: string): number {
    const value = Number(text.replace(",", "."));
    if (Number.isNaN(value)) throw new Error(`Svenska Spel sent "${text}" where a number belongs`);
    return value;
}
