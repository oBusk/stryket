import { defineConfig } from "@playwright/test";

/** Claude Code cloud sessions come with a browser. `pnpm test:browser` doesn't install one there. */
const inCloudSession = process.env.CLAUDE_CODE_REMOTE === "true";

export default defineConfig({
    testDir: "e2e",
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    use: {
        // Far from Sweden, so a time shown in the browser's own time zone fails the test.
        timezoneId: "America/New_York",
        // Keeping a failed test's trace means recording every test, which takes longer. In a cloud
        // session, run the failed test again with `--trace on` instead.
        trace: inCloudSession ? "off" : "retain-on-failure",
        launchOptions: inCloudSession ? { executablePath: "/opt/pw-browsers/chromium" } : {},
    },
});
