import { DurableObject } from "cloudflare:workers";

export interface ProbeResult {
    /** ISO 8601 in UTC. */
    at: string;
    /** What made the call: the hourly timer or a click on the page. */
    source: "timer" | "page";
    /** HTTP status, or 0 if the call never got an answer. */
    status: number;
    ms: number;
    /** The rounds in the answer, or why there are none. */
    detail: string;
}

/** Keeps every probe result, since Workers Logs would drop them after a few days. */
export class ProbeLog extends DurableObject<Env> {
    add(result: ProbeResult): void {
        this.ctx.storage.kv.put(`${result.at} ${result.source}`, result);
    }

    /** Newest first. */
    list(): ProbeResult[] {
        return [...this.ctx.storage.kv.list<ProbeResult>({ reverse: true })].map(([, r]) => r);
    }
}
