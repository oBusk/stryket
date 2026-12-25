import { cloudflare } from "@cloudflare/vite-plugin";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [
        solid({ start: true, ssr: true, serverFunctions: true }),
        // Runs Solid's server environment in the Workers runtime, in dev as well as deployed.
        cloudflare({ viteEnvironment: { name: "ssr" } }),
    ],
});
