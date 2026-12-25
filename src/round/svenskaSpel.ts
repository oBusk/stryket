import { type Game, type Match, type Round, type Sign } from "./round";

/** How long Cloudflare may reuse an answer, so that a busy evening is still only a few calls. */
const CACHE_SECONDS = 120;

/** The fields we use from Svenska Spel's undocumented draws endpoint. */
export interface DrawsResponse {
    draws: {
        drawNumber: number;
        drawState: string;
        regCloseTime: string;
        rowPrice: string;
        drawEvents: {
            eventNumber: number;
            match: {
                matchStart: string;
                participants: { type: string; name: string }[];
                league: { name: string };
            };
            odds: SignValues | null;
            svenskaFolket: SignValues | null;
        }[];
    }[];
}

interface SignValues {
    one: string | null;
    x: string | null;
    two: string | null;
}

export function drawsUrl(game: Game): string {
    return `https://api.www.svenskaspel.se/draw/1/${game}/draws`;
}

/** The round open for betting, or null between rounds. */
export async function fetchCurrentRound(game: Game): Promise<Round | null> {
    const response = await fetch(drawsUrl(game), {
        cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": CACHE_SECONDS } },
    });
    if (!response.ok) throw new Error(`Svenska Spel answered ${response.status} for ${game}`);
    return parseCurrentRound(game, await response.json<DrawsResponse>());
}

export function parseCurrentRound(game: Game, { draws }: DrawsResponse): Round | null {
    const draw = draws.find((d) => d.drawState === "Open");
    if (!draw) return null;
    return {
        game,
        number: draw.drawNumber,
        closesAt: draw.regCloseTime,
        rowPrice: parseDecimal(draw.rowPrice),
        matches: draw.drawEvents.map(({ eventNumber, match, odds, svenskaFolket }): Match => ({
            number: eventNumber,
            home: teamName(match.participants, "home"),
            away: teamName(match.participants, "away"),
            league: match.league.name,
            startsAt: match.matchStart,
            odds: parseSignValues(odds),
            svenskaFolket: parseSignValues(svenskaFolket),
        })),
    };
}

function teamName(participants: { type: string; name: string }[], side: "home" | "away"): string {
    const team = participants.find((p) => p.type === side);
    if (!team) throw new Error(`Svenska Spel sent a match without a ${side} team`);
    return team.name;
}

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
