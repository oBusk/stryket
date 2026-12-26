import { test as base } from "@playwright/test";
import { createTestHarness, type TestHarness } from "wrangler";

import { FakeSvenskaSpel } from "./fakeSvenskaSpel";

interface TestFixtures {
    svenskaSpel: FakeSvenskaSpel;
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
            const app = createTestHarness({
                workers: [
                    {
                        configPath: "./dist/server/wrangler.json",
                        vars: { ...vars, SVENSKA_SPEL_URL: await svenskaSpel.listen() },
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

    // The address can change when the app is reset, so ask for it in every test.
    baseURL: async ({ server }, use) => use((await server.app.listen()).url.href),

    /** Empties the app's storage and cache after each test. */
    cleanSlate: [
        async ({ server }, use, testInfo) => {
            await use();
            if (testInfo.status !== testInfo.expectedStatus) server.app.debug();
            server.svenskaSpel.reset();
            await server.app.reset();
        },
        { auto: true },
    ],
});

export { expect } from "@playwright/test";
