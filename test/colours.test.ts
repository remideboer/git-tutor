import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { renderAppearance } from "../src/core/appearance.ts";
import { COLOUR_NAMES, contrast, isColour, lowest, mix, parseColour, readable, SETTINGS, type Rgb } from "../src/core/colours.ts";
import { renderPicture } from "../src/core/picture.ts";
import { renderScreen } from "../src/core/render.ts";
import { T } from "../src/core/text.ts";
import { course, Student } from "./helpers.ts";

const css = readFileSync(new URL("../media/style.css", import.meta.url), "utf8");
const { contributes } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const rgb = (text: string) => parseColour(text)!;
/** "Game 2" has its own background, except in a high-contrast theme. */
const OWN_GROUNDS: Record<string, typeof GROUNDS> = { "game-2": { light: ["#fafcf2", "#eff6d2"], dark: ["#0b0e08", "#151c0c", "#000000"] } };

/** Editor backgrounds of themes that come with VS Code, and of the theme "Game 1". */
const GROUNDS = { light: ["#ffffff", "#f5f5f5", "#fdf6e3", "#eceffb"], dark: ["#1e1e1e", "#1f1f1f", "#272822", "#002b36", "#000c18", "#16183a", "#000000"] };

test("every colour of every theme is readable as text, also on its own tint", () => {
  for (const theme of course.themes) for (const kind of ["light", "dark"] as const) for (const name of COLOUR_NAMES) for (const ground of (OWN_GROUNDS[theme.id] ?? GROUNDS)[kind]) {
    const value = lowest(rgb(theme[kind][name]), [rgb(ground)], theme.id in OWN_GROUNDS ? 0.08 : kind === "light" ? 0.09 : 0.14);
    assert.ok(value >= 4.5, `${theme.id} ${kind} ${name} on ${ground}: ${value.toFixed(2)}`);
  }
});

test("any colour that a student chooses becomes readable, and a readable colour stays the same", () => {
  for (const ground of [...GROUNDS.light, ...GROUNDS.dark, "#808080"]) for (const own of ["#ffff00", "#000080", "#ffffff", "#000000", "#777777", "#ff0000", "#00ff00"]) {
    const shown = readable(rgb(own), [rgb(ground)], 0.1, 4.5);
    assert.ok(contrast(shown, rgb(ground)) >= 4.5, `${own} on ${ground}`);
    if (lowest(rgb(own), [rgb(ground)], 0.1) >= 4.5) assert.deepEqual(shown, rgb(own));
  }
});

test("reads the colour notations of VS Code themes", () => {
  assert.deepEqual([parseColour("#fff"), parseColour("rgb(1, 2, 3)"), parseColour("#00000080"), parseColour("rgba(0, 0, 0, 0.5)")], [[255, 255, 255], [1, 2, 3], [127, 127, 127], [128, 128, 128]]);
  assert.equal(parseColour(""), undefined);
  assert.deepEqual([isColour("#a34a00"), isColour("red"), isColour("")], [true, false, false]);
});

for (const look of ["game", "game-2"]) test(`the texts, buttons and edges of the theme ${look} have enough contrast`, () => {
  const blocks = [...css.matchAll(new RegExp(`html\\[data-look="${look}"\\] body[^{]*\\{([^}]*--vscode-editor-background[^}]*)\\}`, "g"))].map((m) => m[1]!);
  assert.equal(blocks.length, 2);
  for (const block of blocks) {
    const value = (name: string): Rgb => rgb(new RegExp(`--vscode-${name}: (#[0-9a-f]{6})`).exec(block)![1]!);
    const grounds = ["editor-background", "textBlockQuote-background", "textCodeBlock-background", "list-hoverBackground"].map(value);
    for (const text of ["foreground", "descriptionForeground"]) for (const ground of grounds) assert.ok(contrast(value(text), ground) >= 4.5, text);
    for (const kind of ["button", "button-secondary"]) {
      const [text, ground, hover] = kind === "button" ? ["button-foreground", "button-background", "button-hoverBackground"] : ["button-secondaryForeground", "button-secondaryBackground", "button-secondaryHoverBackground"];
      for (const under of [ground!, hover!]) assert.ok(contrast(value(text!), value(under)) >= 4.5, under);
    }
    assert.ok(contrast(value("input-foreground"), value("input-background")) >= 4.5);
    for (const edge of ["focusBorder", "descriptionForeground"]) assert.ok(contrast(value(edge), grounds[0]!) >= 3, edge);
    if (look === "game-2") {
      // The colours of the lessons appear exactly as chosen, so they stay strong: readable on the page, a box and the task box.
      const kind = blocks.indexOf(block) ? "dark" : "light", tint = Number(/--tint: (\d+)%/.exec(block)![1]) / 100;
      const palette = course.themes.find((t) => t.id === look)![kind], page = grounds[0]!;
      for (const name of COLOUR_NAMES) assert.ok(lowest(rgb(palette[name]), [page, grounds[1]!, mix(value("focusBorder"), tint, page)], tint) >= 4.5, `${kind} ${name}`);
      // Headings use the accent colour as text, also on a plate. The active plate stands out from the page.
      for (const ground of grounds) assert.ok(contrast(value("focusBorder"), ground) >= 4.5, "heading");
      assert.ok(contrast(value("button-background"), grounds[0]!) >= 3, "active plate");
      const plate = /--plate: (#\w{6}); --plate-text: (#\w{6})/.exec(block)!;
      assert.ok(contrast(rgb(plate[1]!), rgb(plate[2]!)) >= 4.5, "title");
      assert.ok(OWN_GROUNDS[look]![blocks.indexOf(block) ? "dark" : "light"].includes(/--vscode-editor-background: (#\w{6})/.exec(block)![1]!));
    }
  }
});

test("the game themes are calm: no motion, no sound", () => {
  assert.doesNotMatch(css, /animation|transition|@keyframes|blink/);
  assert.doesNotMatch(readFileSync(new URL("../src/webview/main.ts", import.meta.url), "utf8"), /Audio|\.play\(/);
});

test("the settings of VS Code offer the same themes and colours as the lessons", () => {
  const { properties } = contributes.configuration;
  const theme = properties["gitTutor.theme"];
  assert.deepEqual([theme.enum, theme.enumItemLabels, theme.enumDescriptions], [course.themes.map((t) => t.id), course.themes.map((t) => t.title), course.themes.map((t) => t.description)]);
  assert.equal(theme.default, course.themes[0]!.id);
  assert.deepEqual(Object.keys(properties).slice(1), COLOUR_NAMES.map((name) => `gitTutor.${SETTINGS[name]}`));
  for (const name of COLOUR_NAMES) {
    const setting = properties[`gitTutor.${SETTINGS[name]}`];
    assert.equal(setting.format, undefined, "VS Code rejects an empty field with the format color-hex");
    for (const [value, allowed] of [["", true], ["#a34a00", true], ["#A34A00", true], ["#abc", false], ["a34a00", false], ["rood", false]] as const) {
      assert.equal(new RegExp(setting.pattern).test(value), allowed, value);
    }
  }
});

test("the screen for the colours names the choice in words", () => {
  const html = renderAppearance(course.themes, { theme: course.themes[1]!, own: { good: "#112233" } });
  assert.match(html, /id="theme-game" aria-pressed="true"/);
  assert.ok(html.includes(`(${T.look.chosen})`) && html.includes(T.look.reset));
  for (const name of COLOUR_NAMES) assert.ok(html.includes(`<label for="colour-${name}">${T.look.names[name]}</label>`));
  assert.equal(renderAppearance(course.themes, { theme: course.themes[0]!, own: {} }).includes(T.look.reset), false);
});

test("the line with level and badges shows facts", async () => {
  const s = await new Student().start();
  assert.match(renderScreen(s.engine), new RegExp(`Level 0 van 3 .*Scherm 1 van ${s.engine.places.length} .*Badges: 0 van ${course.badges.length}`));
});

test("a box always has its own colour and always its name", () => {
  const svg = renderPicture({ repository: true, working: ["a.md"], staged: ["b.md"], commits: ["Voeg a toe"] });
  for (const [zone, name] of [["working", "working directory"], ["staged", "staging area"], ["repository", "repository"]] as const) {
    assert.match(svg, new RegExp(`class="zone ${zone}"`));
    assert.match(svg, new RegExp(`class="zone-name ${zone}"[^>]*>${name}<`));
  }
  assert.match(svg, /class="commit repository"/);
});

test("boxes that do not exist yet have no colour", () => {
  assert.equal(renderPicture({ repository: false, working: ["a.md"] }).match(/class="zone off"/g)?.length, 4, "two boxes, in the wide and in the narrow shape");
});

test("the edges of answers and text fields do not use the pale borders of the theme", () => {
  for (const rule of [/^\.option \{.*$/m, /^textarea, input\[type="text"\] \{.*$/m]) assert.match(rule.exec(css)![0], /border: 1px solid var\(--vscode-descriptionForeground\)/);
});
