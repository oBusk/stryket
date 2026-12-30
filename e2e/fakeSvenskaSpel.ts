import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import response from "../src/round/fixtures/stryktipset-4985.json" with { type: "json" };
import betweenRounds from "../src/round/fixtures/stryktipset-between-rounds.json" with { type: "json" };

const [draw] = response.draws;

/** A round that stays open: the app uses the real clock, so its deadline is far away. */
export const WEEK_52 = { number: 4985, closesAt: "2099-12-26T15:59:00+01:00" };

export interface FakeRound {
    number: number;
    closesAt: string;
    /** The way Svenska Spel writes it, such as "2,00". It's 1 krona unless a test says otherwise. */
    rowPrice?: string;
    /** Whether odds and Svenska folket are published yet. They are unless this is false. */
    published?: boolean;
    /** Whether only the odds are missing, as they are a few weeks after the round. */
    oddsGone?: boolean;
    /** The odds of the first match, for 1, X and 2, the way Svenska Spel writes them. */
    odds?: [string, string, string];
    /** Svenska folket for the first match, in percent for 1, X and 2. */
    svenskaFolket?: [string, string, string];
}

function signValues([one, x, two]: [string, string, string]) {
    return { one, x, two };
}

function drawEventsOf({ published = true, oddsGone, odds, svenskaFolket }: FakeRound): object[] {
    if (!published) return draw.drawEvents.map((e) => ({ ...e, odds: null, svenskaFolket: null }));
    if (oddsGone) return draw.drawEvents.map((e) => ({ ...e, odds: null }));
    const [first, ...rest] = draw.drawEvents;
    return [
        {
            ...first,
            odds: odds ? signValues(odds) : first.odds,
            svenskaFolket: svenskaFolket ? signValues(svenskaFolket) : first.svenskaFolket,
        },
        ...rest,
    ];
}

/** The ways in which Svenska Spel can't be reached. */
export const TROUBLES = ["no answer", "error", "silence", "unreadable answer"] as const;
export type Trouble = (typeof TROUBLES)[number];

const DRAWS_URL = /^\/draw\/1\/stryktipset\/draws(?:\/(\d+))?$/;

/**
 * Stands in for Svenska Spel's API. No round is open until a test says so, and until then it
 * answers what the real API does between rounds.
 */
export class FakeSvenskaSpel {
    /** How many times the app has asked for the rounds that are open. */
    requests = 0;
    #draws: object[] = [];
    /** Every round there has been, by number. Like the real API, it answers about closed ones. */
    #known = new Map<string, object>();
    #trouble: Trouble | null = null;
    #server = createServer((request, answer) => {
        const [url, number] = DRAWS_URL.exec(request.url ?? "") ?? [];
        if (url && !number) this.requests++;
        if (this.#trouble === "silence") return;
        if (this.#trouble === "no answer") {
            request.socket.destroy();
            return;
        }
        if (this.#trouble === "unreadable answer") {
            answer.writeHead(200, { "Content-Type": "text/html" }).end("<h1>Vi är strax åter</h1>");
            return;
        }
        if (this.#trouble === "error") {
            answer.writeHead(503).end();
            return;
        }
        const body = number
            ? { draw: this.#known.get(number) }
            : { ...betweenRounds, draws: this.#draws };
        if (!url || (number && !body.draw)) {
            answer.writeHead(404).end();
            return;
        }
        // The real API sets a cookie on every answer, which some caches refuse to store.
        answer.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": "devid=fake" });
        answer.end(JSON.stringify(body));
    });

    /** Starts answering, and returns the address to use as SVENSKA_SPEL_URL. */
    async listen(): Promise<string> {
        await new Promise<void>((resolve) => this.#server.listen(0, "127.0.0.1", resolve));
        return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
    }

    /** Opens these rounds and no others. The rest of each round is from a real answer. */
    openRounds(...rounds: FakeRound[]): void {
        this.#draws = rounds.map((round) => ({
            ...draw,
            drawNumber: round.number,
            regCloseTime: round.closesAt,
            rowPrice: round.rowPrice ?? draw.rowPrice,
            drawEvents: drawEventsOf(round),
        }));
        for (const [index, { number }] of rounds.entries())
            this.#known.set(String(number), this.#draws[index]);
    }

    /**
     * From now on hangs up, answers with an error, keeps everyone waiting, or answers with
     * something other than rounds.
     */
    goDown(trouble: Trouble): void {
        this.#trouble = trouble;
    }

    /** From now on answers as usual. */
    comeBack(): void {
        this.#trouble = null;
    }

    reset(): void {
        this.requests = 0;
        this.#draws = [];
        this.#known.clear();
        this.#trouble = null;
        // Lets go of requests that were never answered.
        this.#server.closeAllConnections();
    }

    async close(): Promise<void> {
        this.#server.closeAllConnections();
        await new Promise((resolve) => this.#server.close(resolve));
    }
}
