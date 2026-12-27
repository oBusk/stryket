import { cloudflare } from "@cloudflare/vite-plugin";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

/** Where to read rounds from in dev, if not from Svenska Spel. Set by e2e/devSnapshot.ts. */
const devSvenskaSpelUrl = process.env.DEV_SVENSKA_SPEL_URL;

export default defineConfig(({ command }) => ({
    plugins: [
        solid({ start: true, ssr: true, serverFunctions: true }),
        tailwindcss(),
        // Runs Solid's server environment in the Workers runtime, in dev as well as deployed.
        cloudflare({
            viteEnvironment: { name: "ssr" },
            // Never in a build, which could be deployed.
            config:
                command === "serve" && devSvenskaSpelUrl
                    ? { vars: { SVENSKA_SPEL_URL: devSvenskaSpelUrl } }
                    : undefined,
        }),
    ],
}));
