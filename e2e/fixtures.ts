import { readFileSync } from "node:fs";

import { test as base, type Page } from "@playwright/test";
import { createTestHarness, type TestHarness } from "wrangler";

import { expectYouAre } from "./couponPage";
import { FakeSvenskaSpel } from "./fakeSvenskaSpel";

/** Longer than any test may take, so that no test gets there without moving a clock. */
const DEADLINE_IN_MS = 60_000;

/** A deadline that passes when the test says so. */
export interface Deadline {
    /** ISO 8601. */
    closesAt: string;
    /**
     * Moves the clocks of the server and of these pages past the deadline. `page` is ready for
     * it, but any other page needs `page.clock.install()` before it is loaded.
     */
    pass(...pages: Page[]): Promise<void>;
    /** Leaves every page behind, like a device whose clock is slow. */
    passOnServer(): Promise<void>;
}

/**
 * Who has joined a coupon, in that order, and their picks: one for each match, from the first, such
 * as "1 1X - 2". A "-" is no pick, and matches at the end can be left out.
 */
export type Proposals = Record<string, string>;

export interface StoredCoupon {
    /** Its address, without the server's. */
    path: string;
    /** Opens the coupon on a device that remembers this participant. */
    openAs(page: Page, name: string): Promise<void>;
}

/** What e2e/server.js adds to the app, apart from creating coupons. */
interface TestControls {
    moveClock(ms: number): Promise<void>;
    startOver(): Promise<void>;
}

const controlsOf = async (app: TestHarness) =>
    (await app.getWorker().getExport()) as unknown as TestControls;

interface TestFixtures {
    /** Opens an address on a device of its own, like another person's. */
    visit: (url: string) => Promise<Page>;
    svenskaSpel: FakeSvenskaSpel;
    deadline: Deadline;
    /**
     * Creates a coupon for the open round straight on the server, for tests where creating it,
     * joining and picking is only the set-up. It takes a fraction of the time.
     */
    storeCoupon: (proposals: Proposals) => Promise<StoredCoupon>;
    cleanSlate: void;
}

interface WorkerFixtures {
    /** Settings that differ from wrangler.jsonc. */
    vars: Record<string, number>;
    /** The built app in the local Workers runtime, reading rounds from its own fake. */
    server: { app: TestHarness; svenskaSpel: FakeSvenskaSpel };
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
    vars: [{}, { option: true, scope: "worker" }],

    server: [
        async ({ vars }, use) => {
            const svenskaSpel = new FakeSvenskaSpel();
            const builtConfig = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
            const app = createTestHarness({
                workers: [
                    {
                        config: {
                            ...builtConfig,
                            // Loads the built app, and lets a test move its clock.
                            main: "e2e/server.js",
                            no_bundle: false,
                            assets: { directory: "dist/client" },
                            vars: {
                                ...builtConfig.vars,
                                ...vars,
                                SVENSKA_SPEL_URL: await svenskaSpel.listen(),
                            },
                        },
                    },
                ],
            });
            await app.listen();
            await use({ app, svenskaSpel });
            await app.close();
            await svenskaSpel.close();
        },
        { scope: "worker" },
    ],

    svenskaSpel: ({ server }, use) => use(server.svenskaSpel),

    deadline: async ({ server, page }, use) => {
        // Before the page loads, so that its timers follow the clock.
        await page.clock.install();
        const passOnServer = async () => {
            await (await controlsOf(server.app)).moveClock(DEADLINE_IN_MS);
        };
        const passOnPage = async (page: Page) => {
            // Playwright would install the clock now, which leaves timers that are running behind.
            const native = "Function.prototype.toString.call(Date).includes('[native code]')";
            if (await page.evaluate(native))
                throw new Error("Call page.clock.install() before the page is loaded");
            await page.clock.fastForward(DEADLINE_IN_MS);
        };
        await use({
            closesAt: new Date(Date.now() + DEADLINE_IN_MS).toISOString(),
            passOnServer,
            async pass(...pages) {
                await passOnServer();
                for (const page of pages) await passOnPage(page);
            },
        });
    },

    storeCoupon: ({ server }, use) =>
        use(async (proposals) => {
            const answer = await server.app.fetch("/test/create-coupon", {
                method: "POST",
                body: JSON.stringify(proposals),
            });
            if (!answer.ok) throw new Error(`Couldn't store a coupon: ${await answer.text()}`);
            const { id, participantIds } = (await answer.json()) as {
                id: string;
                participantIds: Record<string, string>;
            };
            const path = `/kupong/${id}`;
            return {
                path,
                async openAs(page, name) {
                    // As in src/coupon/deviceMemory.ts. It runs on every load, and may not undo
                    // what the page has remembered since.
                    const [key, value] = [`participant:${id}`, participantIds[name]];
                    await page.addInitScript(
                        `localStorage.getItem("${key}") ?? localStorage.setItem("${key}", "${value}");`,
                    );
                    await page.goto(path);
                    await expectYouAre(page, name);
                },
            };
        }),

    baseURL: async ({ server }, use) => use((await server.app.listen()).url.href),

    visit: async ({ browser, baseURL }, use) => {
        const visitors: Page[] = [];
        await use(async (url) => {
            const visitor = await browser.newPage({ baseURL });
            visitors.push(visitor);
            await visitor.goto(url);
            return visitor;
        });
        for (const visitor of visitors) await visitor.close();
    },

    /** Keeps a test from affecting the next one. After a failure, that one gets a new server. */
    cleanSlate: [
        async ({ server }, use, testInfo) => {
            await use();
            // Not `debug`, which goes back to when the server started.
            if (testInfo.status !== testInfo.expectedStatus) console.log(server.app.getLogs());
            server.svenskaSpel.reset();
            server.app.clearLogs();
            await (await controlsOf(server.app)).startOver();
        },
        { auto: true },
    ],
});

export { expect } from "@playwright/test";
