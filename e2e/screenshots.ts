import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { parseArgs } from "node:util";

import { chromium, type Page } from "@playwright/test";

// Takes pictures of the states in pictures.ts, and can list which of them have changed since an
// earlier run. It's a tool to look with, not a test: differences are no failure.

const USAGE = "Usage: pnpm screenshots [name] [--compare <name of an earlier run>]";

const { name, earlier } = readArguments();
const folderOf = (run: string) => `screenshots/${run}`;
if (earlier && !existsSync(folderOf(earlier)))
    fail(`There are no pictures in ${folderOf(earlier)}`);

saveRun(name);
if (earlier) await compare(folderOf(earlier), folderOf(name));

/** Replaces the run's pictures with new ones. If any of them fails, the run is left as it was. */
function saveRun(run: string): void {
    const folder = folderOf(run);
    const unfinished = folderOf(`.unfinished-${run}`);
    rmSync(unfinished, { recursive: true, force: true });
    const { status } = spawnSync("playwright", ["test", "--config", "screenshots.config.ts"], {
        stdio: "inherit",
        env: { ...process.env, SCREENSHOTS_FOLDER: unfinished },
    });
    if (status !== 0) fail(`Not every picture could be taken, so ${folder} has no new ones.`);
    rmSync(folder, { recursive: true, force: true });
    renameSync(unfinished, folder);
    console.log(`Saved the pictures in ${folder}`);
}

function readArguments() {
    try {
        const { values, positionals } = parseArgs({
            allowPositionals: true,
            options: { compare: { type: "string" } },
        });
        const [name = "latest", ...rest] = positionals;
        const names = values.compare === undefined ? [name] : [name, values.compare];
        // The folder is replaced, so it must never be another one than ours.
        if (rest.length > 0 || !names.every((n) => /^\w[\w.-]*$/.test(n))) fail(USAGE);
        if (name === values.compare) fail("The new pictures would replace those to compare with.");
        return { name, earlier: values.compare };
    } catch (error) {
        return fail(`${(error as Error).message}\n${USAGE}`);
    }
}

function fail(message: string): never {
    console.error(message);
    process.exit(1);
}

/** Lists the pictures that aren't the same in both folders. */
async function compare(before: string, after: string): Promise<void> {
    const [old, current] = [before, after].map((folder) => new Set(readdirSync(folder)));
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const differences: string[] = [];
    for (const file of [...old.union(current)].sort()) {
        if (!current.has(file)) differences.push(`${file}: only in ${before}`);
        else if (!old.has(file)) differences.push(`${file}: only in ${after}`);
        else {
            const [a, b] = [before, after].map((folder) => readFileSync(`${folder}/${file}`));
            const pixels = a.equals(b) ? 0 : await differentPixels(page, a, b);
            if (pixels > 0) differences.push(`${file}: ${pixels} pixels differ`);
        }
    }
    await browser.close();
    console.log(
        differences.length > 0
            ? `Different from ${before}:\n${differences.join("\n")}`
            : `Every picture is the same as in ${before}`,
    );
}

/** Any difference in colour counts, and so does a pixel that only the larger picture has. */
function differentPixels(page: Page, before: Buffer, after: Buffer): Promise<number> {
    const urls = [before, after].map((png) => `data:image/png;base64,${png.toString("base64")}`);
    // The browser is what can read a picture here without another dependency.
    return page.evaluate(`(async () => {
        const pictures = await Promise.all(${JSON.stringify(urls)}.map(async (url) => {
            const image = new Image();
            image.src = url;
            await image.decode();
            return image;
        }));
        const width = Math.max(...pictures.map((picture) => picture.width));
        const height = Math.max(...pictures.map((picture) => picture.height));
        const [before, after] = pictures.map((picture) => {
            const context = new OffscreenCanvas(width, height).getContext("2d");
            context.drawImage(picture, 0, 0);
            return new Uint32Array(context.getImageData(0, 0, width, height).data.buffer);
        });
        return before.reduce((count, pixel, index) => count + (pixel !== after[index]), 0);
    })()`);
}
