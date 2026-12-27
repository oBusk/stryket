import { cloudflare } from "@cloudflare/vite-plugin";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

import { FakeSvenskaSpel, WEEK_52 } from "./e2e/fakeSvenskaSpel.ts";

/** Set by `pnpm dev:round` and `pnpm dev:no-round`. */
const fakeState = process.env.FAKE_SVENSKA_SPEL;

export default defineConfig(async ({ command }) => ({
    plugins: [
        solid({ start: true, ssr: true, serverFunctions: true }),
        tailwindcss(),
        // Runs Solid's server environment in the Workers runtime, in dev as well as deployed.
        cloudflare({
            viteEnvironment: { name: "ssr" },
            // Never in a build, which could be deployed.
            config:
                command === "serve" && fakeState
                    ? { vars: { SVENSKA_SPEL_URL: await startFakeSvenskaSpel(fakeState) } }
                    : undefined,
        }),
    ],
}));

/**
 * Starts the browser tests' stand-in for Svenska Spel and returns its address. It answers with a
 * saved round that is always open, or that no round is open.
 */
function startFakeSvenskaSpel(state: string): Promise<string> {
    if (state !== "round" && state !== "no-round")
        throw new Error(`FAKE_SVENSKA_SPEL must be "round" or "no-round", not "${state}"`);
    const svenskaSpel = new FakeSvenskaSpel();
    if (state === "round") svenskaSpel.openRounds(WEEK_52);
    return svenskaSpel.listen();
}
