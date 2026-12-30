import { defineConfig } from "vitest/config";

// Separate from vite.config.ts: the Cloudflare plugin there starts a Workers runtime,
// which these plain unit tests don't need.
export default defineConfig({
    test: {
        include: ["src/**/*.test.ts"],
        // Vitest otherwise leaves CSS files empty, also when a test asks for their text.
        css: { include: [/\.css\?raw$/] },
    },
});
