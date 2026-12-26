import { type Game, hasClosed, type Match, type Round, type Sign } from "./round";

/** How long Svenska Spel gets to answer. */
const ANSWER_WITHIN_MS = 10_000;

/** The fields we use from Svenska Spel's undocumented draws endpoint. */
interface DrawsResponse {
    draws: Draw[];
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
}

/** The current round according to Svenska Spel, see {@link parseCurrentRound}. */
export function fetchCurrentRound(api: SvenskaSpelApi, game: Game): Promise<Round | null> {
    return readDraws(api, game, (answer) => parseCurrentRound(game, answer, new Date()));
}

/** The latest about one round, or null if Svenska Spel no longer offers it. */
export function fetchRound(api: SvenskaSpelApi, game: Game, number: number): Promise<Round | null> {
    return readDraws(api, game, (answer) => parseRound(game, answer, number));
}

/**
 * What `read` makes of the game's draws. Everyone served by the same Cloudflare data centre
 * shares one answer for a while, but never one that couldn't be read.
 */
async function readDraws<T>(
    { baseUrl, cacheSeconds }: SvenskaSpelApi,
    game: Game,
    read: (answer: DrawsResponse) => T,
): Promise<T> {
    const url = `${baseUrl}/draw/1/${game}/draws`;
    const cache = await caches.open("draws");
    const cached = await cache.match(url);
    if (cached) return read(await cached.json<DrawsResponse>());

    const response = await fetch(url, { signal: AbortSignal.timeout(ANSWER_WITHIN_MS) });
    if (!response.ok) throw new Error(`Svenska Spel answered ${response.status} for ${game}`);
    const answer = await response.json<DrawsResponse>();
    const result = read(answer);
    const maxAge = Math.min(cacheSeconds, secondsToNextDeadline(answer));
    await cache.put(
        url,
        Response.json(answer, { headers: { "Cache-Control": `max-age=${maxAge}` } }),
    );
    return result;
}

/** Another round may open when one closes, so an answer is out of date from then on. */
function secondsToNextDeadline({ draws }: DrawsResponse): number {
    const now = Date.now();
    const deadlines = draws.map((d) => Date.parse(d.regCloseTime)).filter((time) => time > now);
    return Math.floor((Math.min(...deadlines) - now) / 1_000);
}

/**
 * The round open for betting at `now`, the one that closes first if there are several, or
 * null. The deadline decides together with Svenska Spel's own state, which may lag behind.
 */
export function parseCurrentRound(game: Game, { draws }: DrawsResponse, now: Date): Round | null {
    const [draw] = draws
        .filter((d) => d.drawState === "Open" && !hasClosed(d.regCloseTime, now))
        .sort((a, b) => Date.parse(a.regCloseTime) - Date.parse(b.regCloseTime));
    return draw ? toRound(game, draw) : null;
}

/**
 * The round with the number, or null if it isn't there. It is found also when it has closed,
 * since that may be because its deadline was moved to an earlier time.
 */
export function parseRound(game: Game, { draws }: DrawsResponse, number: number): Round | null {
    const draw = draws.find((d) => d.drawNumber === number);
    return draw ? toRound(game, draw) : null;
}

function toRound(game: Game, draw: Draw): Round {
    return {
        game,
        number: draw.drawNumber,
        week: weekOf(draw.regCloseTime),
        closesAt: draw.regCloseTime,
        rowPrice: parseDecimal(draw.rowPrice),
        matches: draw.drawEvents.map(parseMatch),
    };
}

function parseMatch({ eventNumber, match, odds, svenskaFolket }: DrawEvent): Match {
    return {
        number: eventNumber,
        home: teamName(match.participants, "home"),
        away: teamName(match.participants, "away"),
        startsAt: match.matchStart,
        odds: parseSignValues(odds),
        svenskaFolket: parseSignValues(svenskaFolket),
    };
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
