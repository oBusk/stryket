import { type Game, hasClosed, type Match, type Round, type Sign } from "./round";

/** How long an answer is reused at most, so that a busy evening is still only a few calls. */
const MAX_CACHE_SECONDS = 60;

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

/**
 * The current round according to the API at `baseUrl`, see {@link parseCurrentRound}.
 * Everyone served by the same Cloudflare data centre shares one answer for a while.
 */
export async function fetchCurrentRound(baseUrl: string, game: Game): Promise<Round | null> {
    const url = `${baseUrl}/draw/1/${game}/draws`;
    const cache = await caches.open("current-round");
    const cached = await cache.match(url);
    if (cached) return cached.json<Round | null>();

    const response = await fetch(url);
    if (!response.ok) throw new Error(`Svenska Spel answered ${response.status} for ${game}`);
    const draws = await response.json<DrawsResponse>();
    const now = new Date();
    const round = parseCurrentRound(game, draws, now);
    await cache.put(
        url,
        Response.json(round, {
            headers: { "Cache-Control": `max-age=${cacheSeconds(round, now)}` },
        }),
    );
    return round;
}

/** Never past the deadline, so that a cached round is always still open. */
function cacheSeconds(round: Round | null, now: Date): number {
    if (!round) return MAX_CACHE_SECONDS;
    const secondsLeft = Math.floor((Date.parse(round.closesAt) - now.getTime()) / 1000);
    return Math.min(MAX_CACHE_SECONDS, secondsLeft);
}

/**
 * The round open for betting at `now`, the one that closes first if there are several, or
 * null. The deadline decides together with Svenska Spel's own state, which may lag behind.
 */
export function parseCurrentRound(game: Game, { draws }: DrawsResponse, now: Date): Round | null {
    const [draw] = draws
        .filter((d) => d.drawState === "Open" && !hasClosed(d.regCloseTime, now))
        .sort((a, b) => Date.parse(a.regCloseTime) - Date.parse(b.regCloseTime));
    if (!draw) return null;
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
