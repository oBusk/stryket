import { env } from "cloudflare:workers";

import { drawsUrl, type DrawsResponse, parseCurrentRound } from "../round/svenskaSpel";
import type { ProbeResult } from "./ProbeLog";

const log = () => env.PROBE_LOG.getByName("svenska-spel");

/** Asks Svenska Spel for the round, past the cache, and records exactly what came back. */
export async function runProbe(source: ProbeResult["source"]): Promise<void> {
    const start = Date.now();
    let status = 0;
    let detail: string;
    try {
        const response = await fetch(drawsUrl("stryktipset"), { cache: "no-store" });
        status = response.status;
        detail = describe(await response.text());
    } catch (error) {
        detail = String(error);
    }
    const at = new Date(start).toISOString();
    await log().add({ at, source, status, ms: Date.now() - start, detail });
}

export async function listProbes(): Promise<ProbeResult[]> {
    return log().list();
}

function describe(body: string): string {
    try {
        const response: DrawsResponse = JSON.parse(body);
        const draws = response.draws.map((d) => `${d.drawNumber} ${d.drawState}`).join(", ");
        const round = parseCurrentRound("stryktipset", response);
        return `Omgångar: ${draws || "inga"}. Öppen: ${round ? round.number : "ingen"}.`;
    } catch (error) {
        return `${error}: ${body.slice(0, 500)}`;
    }
}
