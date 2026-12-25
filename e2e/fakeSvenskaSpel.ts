import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import response from "../src/round/fixtures/stryktipset-4985.json" with { type: "json" };

const [draw] = response.draws;

/** A round that stays open: the app uses the real clock, so its deadline is far away. */
export const WEEK_52 = { number: 4985, closesAt: "2099-12-26T15:59:00+01:00" };

interface FakeRound {
    number: number;
    closesAt: string;
    /** Whether odds and Svenska folket are published yet. They are unless this is false. */
    published?: boolean;
}

/** Stands in for Svenska Spel's API. No round is open until a test says so. */
export class FakeSvenskaSpel {
    /** How many times the app has asked for the rounds. */
    requests = 0;
    #draws: object[] = [];
    #server = createServer((request, answer) => {
        if (request.url !== "/draw/1/stryktipset/draws") {
            answer.writeHead(404).end();
            return;
        }
        this.requests++;
        // The real API sets a cookie on every answer, which some caches refuse to store.
        answer.writeHead(200, { "Content-Type": "application/json", "Set-Cookie": "devid=fake" });
        answer.end(JSON.stringify({ draws: this.#draws }));
    });

    /** Starts answering, and returns the address to use as SVENSKA_SPEL_URL. */
    async listen(): Promise<string> {
        await new Promise<void>((resolve) => this.#server.listen(0, "127.0.0.1", resolve));
        return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
    }

    /** Opens these rounds and no others. The rest of each round is from a real answer. */
    openRounds(...rounds: FakeRound[]): void {
        this.#draws = rounds.map(({ number, closesAt, published = true }) => ({
            ...draw,
            drawNumber: number,
            regCloseTime: closesAt,
            drawEvents: published
                ? draw.drawEvents
                : draw.drawEvents.map((e) => ({ ...e, odds: null, svenskaFolket: null })),
        }));
    }

    reset(): void {
        this.requests = 0;
        this.#draws = [];
    }

    async close(): Promise<void> {
        this.#server.closeAllConnections();
        await new Promise((resolve) => this.#server.close(resolve));
    }
}
