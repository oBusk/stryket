import { cloudflare } from "@cloudflare/vite-plugin";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

import { FakeSvenskaSpel, WEEK_52 } from "./e2e/fakeSvenskaSpel.ts";

export default defineConfig(async ({ command }) => ({
    plugins: [
        solid({ start: true, ssr: true, serverFunctions: true }),
        tailwindcss(),
        // Runs Solid's server environment in the Workers runtime, in dev as well as deployed.
        cloudflare({
            viteEnvironment: { name: "ssr" },
            // Never in a build, which could be deployed.
            config:
                command === "serve" && process.env.USE_FAKE_DATA
                    ? { vars: { SVENSKA_SPEL_URL: await startFake(process.env.USE_FAKE_DATA) } }
                    : undefined,
        }),
    ],
}));

/**
 * Starts the browser tests' stand-in for Svenska Spel and returns its address. It answers with a
 * saved round that is always open, or that no round is open.
 */
function startFake(data: string): Promise<string> {
    if (data !== "round" && data !== "no-round")
        throw new Error(`USE_FAKE_DATA must be "round" or "no-round", not "${data}"`);
    const svenskaSpel = new FakeSvenskaSpel();
    if (data === "round") svenskaSpel.openRounds(WEEK_52);
    return svenskaSpel.listen();
}
