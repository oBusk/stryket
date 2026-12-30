import { expect, test } from "vitest";

import logo from "../public/icon.svg?raw";
import document from "./Document.tsx?raw";
import pencil from "./pencil.svg?raw";

import css from "./App.css?raw";

/** The light and dark value of a colour in the theme. */
const colorIn = (name: string) =>
    new RegExp(`--color-${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(css)?.slice(1);

test("the logo and the browser's own bars have the theme's colours", () => {
    const inLogo = (part: string) =>
        [...logo.matchAll(new RegExp(`\\.${part} { fill: (#\\w+) }`, "g"))].map(
            ([, color]) => color,
        );

    expect(inLogo("tile")).toEqual(colorIn("print"));
    expect(inLogo("box")).toEqual(colorIn("on-print"));
    expect(inLogo("pencil")).toEqual(colorIn("pencil"));
    const bars = [...document.matchAll(/name="theme-color" content="(#\w+)"/g)];
    expect(bars.map(([, color]) => color)).toEqual(colorIn("sheet"));
});

test("the pencil stroke in the app is the logo's", () => {
    const strokeIn = (svg: string) => /transform="[^"]+" d="[^"]+"/.exec(svg)?.[0];

    expect(strokeIn(pencil)).toBeDefined();
    expect(strokeIn(pencil)).toBe(strokeIn(logo));
});
