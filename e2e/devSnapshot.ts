// `pnpm dev:snapshot`: the dev server, reading a saved round instead of asking Svenska Spel.
// For when no round is open, or Svenska Spel can't be reached.

import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { FakeSvenskaSpel, WEEK_52 } from "./fakeSvenskaSpel.ts";

const svenskaSpel = new FakeSvenskaSpel();
svenskaSpel.openRounds(WEEK_52);

// Not the `vite` command: on Windows that is a script, which can't be started without a shell.
const viteCli = fileURLToPath(new URL("bin/vite.js", import.meta.resolve("vite/package.json")));
const vite = spawn(process.execPath, [viteCli, ...process.argv.slice(2)], {
    stdio: "inherit",
    // Read by vite.config.ts.
    env: { ...process.env, DEV_SVENSKA_SPEL_URL: await svenskaSpel.listen() },
});

// Ctrl+C reaches Vite too. Stop when it has.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => vite.kill());
vite.on("error", (error) => {
    console.error(error);
    process.exit(1);
});
vite.on("exit", (code) => process.exit(code ?? 1));
