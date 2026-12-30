import { defineConfig } from "@playwright/test";

import browserTests from "./playwright.config.ts";

/** For `pnpm screenshots`, which uses the browser tests' app, helpers and browser. */
export default defineConfig(browserTests, {
    testMatch: "pictures.ts",
    // Most of the pictures are taken in one test, which would be too long on a slow computer.
    timeout: 120_000,
    reporter: "list",
});
