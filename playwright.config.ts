import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    use: {
        // Far from Sweden, so a time shown in the browser's own time zone fails the test.
        timezoneId: "America/New_York",
        trace: "retain-on-failure",
    },
});
