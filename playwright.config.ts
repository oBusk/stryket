import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    // Playwright's own default is half of the cores.
    workers: process.env.CI ? "100%" : undefined,
    use: {
        // Far from Sweden, so a time shown in the browser's own time zone fails the test.
        timezoneId: "America/New_York",
        trace: "retain-on-failure",
    },
});
