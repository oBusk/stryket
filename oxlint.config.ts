import solidV2 from "eslint-plugin-solid/configs/v2";
import { defineConfig } from "oxlint";

export default defineConfig({
    jsPlugins: ["eslint-plugin-solid", "eslint-plugin-better-tailwindcss"],
    ignorePatterns: ["dist", "worker-configuration.d.ts"],
    // Warnings fail the run, so that they cannot pass CI unread.
    options: { denyWarnings: true },
    settings: {
        ...solidV2.settings,
        // Where Tailwind's config lives (v4: the CSS file), so the rules know our theme.
        "better-tailwindcss": { entryPoint: "src/App.css" },
    },
    rules: {
        ...solidV2.rules,
        // Class order and wrapping are oxfmt's job (sortTailwindcss).
        "better-tailwindcss/no-unknown-classes": "error",
        "better-tailwindcss/no-conflicting-classes": "error",
        "better-tailwindcss/no-duplicate-classes": "error",
        // rootFontSize lets it turn px values into scale classes (mt-[16px] → mt-4).
        "better-tailwindcss/enforce-canonical-classes": ["warn", { rootFontSize: 16 }],
    },
});
