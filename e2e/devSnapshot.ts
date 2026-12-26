// `pnpm dev:snapshot`: the dev server, reading a saved round instead of asking Svenska Spel.
// For when no round is open, or Svenska Spel can't be reached, as in cloud sessions.

import { spawn } from "node:child_process";

import { FakeSvenskaSpel, WEEK_52 } from "./fakeSvenskaSpel.ts";

const svenskaSpel = new FakeSvenskaSpel();
svenskaSpel.openRounds(WEEK_52);

const vite = spawn("vite", process.argv.slice(2), {
    stdio: "inherit",
    env: {
        ...process.env,
        SVENSKA_SPEL_URL: await svenskaSpel.listen(),
        // Makes the line above override `vars` in wrangler.jsonc.
        CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
    },
});

// Ctrl+C reaches Vite too. Stop when it has.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => vite.kill());
vite.on("error", (error) => {
    console.error(error);
    process.exit(1);
});
vite.on("exit", (code) => process.exit(code ?? 1));
