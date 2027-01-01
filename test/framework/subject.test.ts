// Does the subject fit the framework? These tests find what a new tutor forgets to fill in.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { explainError, toCommand } from "../../src/core/explain.ts";
import { MAX_ROWS, describeChange, describePicture, renderCompare, renderPicture, wrap } from "../../src/core/picture.ts";
import type { Picture } from "../../src/core/types.ts";
import { config } from "../../src/subject/config.ts";
import { subject } from "../../src/subject/index.ts";
import { S } from "../../src/subject/text.ts";
import { EMPTY_STATE } from "../cases.ts";
import { course, problems } from "../helpers.ts";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("package.json")), { contributes } = manifest;

test("the subject fits package.json", () => {
  const id = config.id;
  assert.match(id, /^[a-z][A-Za-z0-9]*$/);
  assert.deepEqual(contributes.commands.map((c: { command: string }) => c.command), ["open", "openWindow", "openSection", "look", "restore"].map((name) => `${id}.${name}`));
  assert.deepEqual(contributes.viewsContainers.activitybar.map((v: { id: string }) => v.id), [id]);
  assert.deepEqual(contributes.views[id].map((v: { id: string }) => v.id), [`${id}.overview`]);
  assert.deepEqual(Object.keys(contributes.configuration.properties), [...(subject.service ? [`${id}.${subject.service.setting}`] : []), `${id}.theme`, ...config.zones.map((z) => `${id}.colors.${z.setting}`), `${id}.colors.done`]);
  const others = [...JSON.stringify(contributes).matchAll(/"when":\s*"([a-zA-Z]+)\./g)].map((m) => m[1]);
  assert.deepEqual([...new Set(others)], [id], "every condition uses the id");
});

test("the zones have a colour in every theme and a rule in the style sheet", () => {
  const css = read("media/subject.css");
  assert.equal(new Set(config.zones.map((z) => z.id)).size, config.zones.length);
  for (const { id } of config.zones) {
    assert.notEqual(id, "good", `"good" is the colour of what went well`);
    assert.match(css, new RegExp(`\\.${id} \\{ --zone: var\\(--${id}\\)`), id);
    for (const theme of course.themes) for (const kind of ["light", "dark"] as const) assert.ok(theme[kind][id], `${theme.id} ${kind} ${id}`);
  }
});

test("the lessons load, and every badge belongs to a task that exists", () => {
  assert.deepEqual(problems, []);
  const ids = new Set(course.sections.flatMap(({ section: s }) => (s ? [...s.explanation, ...s.practice, ...s.challenges, ...(s.startCheck?.items ?? [])].map((t) => t.id) : [])));
  for (const badge of course.badges) assert.ok(badge.tasks.every((id) => ids.has(id)), badge.id);
  for (const file of ["media/icon.svg", "media/icon.png"]) assert.ok(existsSync(new URL(`../../${file}`, import.meta.url)), file);
  assert.ok(Object.values(S).every((text) => text.trim()));
});

test("the subject draws its picture and explains it in words", () => {
  const all: Picture[] = [subject.picture.of(EMPTY_STATE, undefined), subject.picture.intro(undefined).picture];
  for (const picture of all) {
    assert.match(renderPicture(picture), /^<svg class="picture wide".*<svg class="picture narrow"/s);
    assert.ok(describePicture(picture).every((line) => line.trim()));
  }
});

test("boxes stand next to each other, or below each other in a narrow panel, and never show more than fits", () => {
  const [first, second = first] = config.zones.filter((z) => z.shape !== "cells"), long = "een-heel-lange-naam-van-een-bestand.md";
  const last = `regel${(first!.rows ?? MAX_ROWS) + 2}`, items = [long, ...Array.from({ length: (first!.rows ?? MAX_ROWS) + 1 }, (_, i) => `regel${i + 2}`)];
  // With one box of this kind both ids are the same, so its items come last.
  const value = { boxes: { [second!.id]: [], [first!.id]: items }, missing: [] };
  const [wide, narrow] = renderPicture(value).split(/(?=<svg class="picture narrow)/) as [string, string];
  const places = (svg: string, side: string) => new Set([...svg.matchAll(new RegExp(`class="zone [^>]* ${side}="(\\d+)"`, "g"))].map((m) => m[1])).size;
  const boxes = new Set([first!.id, second!.id]).size;
  assert.deepEqual([places(wide, "x"), places(wide, "y")], [boxes, 1]);
  assert.deepEqual([places(narrow, "x"), places(narrow, "y")], [1, boxes]);
  assert.ok(narrow.includes(long) && !wide.includes(`>${long}<`));
  assert.ok(!wide.includes(`>${last}<`) && describePicture(value)[0]!.includes(last), "the text names what does not fit in the box");
  const missing = renderPicture({ boxes: {}, missing: [first!.id] });
  assert.equal(missing.match(/class="zone off"/g)?.length, 2, "a box that does not exist yet has no colour");
});

test("a change in the folder is told in words", () => {
  const lines = describeChange(EMPTY_STATE, { ...EMPTY_STATE, folders: ["foto"] });
  assert.ok(lines.length && lines.join(" ").includes("foto"));
});

test("a typed line becomes a command of the subject, and nothing else does", () => {
  const program = "node", added = !config.programs.includes(program);
  if (added) config.programs.push(program);
  try {
    assert.deepEqual(toCommand('C:\\Tools\\Node.exe run "mijn bestand.js"', 1, "Error: x"), { program, verb: "run", args: ["mijn bestand.js"], exit: 1, messages: ["Error: x"] });
    assert.deepEqual(toCommand("node run", 0, "geheim")!.messages, [], "the output of a command that works is not kept");
    assert.equal(toCommand("onbekend run", 1, "x"), undefined);
  } finally { if (added) config.programs.pop(); }
});

test("an error rule can ask for a number of words, for a name with a space in it", () => {
  const rule = { id: "spatie", minArguments: 2, meaning: "x", firstStep: "y" }, command = (args: string[]) => ({ program: "x", verb: "maak", args, exit: 1, messages: [] });
  assert.equal(explainError([rule], command(["mooi", "weer"]), EMPTY_STATE)?.id, "spatie");
  assert.equal(explainError([rule], command(["weer"]), EMPTY_STATE), undefined);
});

test("no text in a picture of a lesson is cut off", () => {
  // The pictures of a website show texts that the website makes itself. Those can be longer.
  const tasks = course.sections.flatMap(({ section: s }) => (s && !s.service ? [...s.explanation, ...s.practice, ...s.challenges] : []));
  const drawn = tasks.flatMap((t) => [t.after, t.halfway].filter((p) => !!p).map((p) => [t.id, renderPicture(p!)]).concat(t.compare ? [[t.id, renderCompare(t.compare)]] : []));
  assert.ok(drawn.length);
  assert.deepEqual(drawn.filter(([, picture]) => picture!.includes("…")).map(([id]) => id), []);
});

test("a long text in a box goes on below, and the box grows with it", () => {
  assert.deepEqual(wrap("kort.md", 22), ["kort.md"]);
  assert.deepEqual(wrap("een bericht van meer dan een regel", 20), ["een bericht van meer", "dan een regel"]);
  assert.deepEqual(wrap("map/verslag-van-de-week.md", 20), ["map/verslag-van-de-", "week.md"]);
  assert.deepEqual(wrap("x".repeat(45), 20), ["x".repeat(20), "x".repeat(20), "x".repeat(5)]);
  const [zone] = config.zones, long = "een-heel-lange-naam-voor-een-bestand-met-nog-meer-tekst.md";
  const boxes = (items: string[]) => renderPicture({ boxes: { [zone!.id]: items } });
  const height = (html: string) => Number(/viewBox="0 0 \d+ (\d+)"/.exec(html)![1]);
  assert.ok(!boxes([long]).includes("…"));
  assert.ok(height(boxes([long, "b.md"])) > height(boxes(["a.md", "b.md"])));
});

test("in a row of cells each name points to its own cell with one value", { skip: !config.zones.some((z) => z.shape === "cells") }, () => {
  const { id } = config.zones.find((z) => z.shape === "cells")!, draw = (items: string[]) => renderPicture({ boxes: { [id]: items } });
  const [wide, narrow] = draw(["score: 5 (int)", 'naam: "Jan: (a)" (string)']).split(/(?=<svg class="picture narrow)/) as [string, string];
  for (const svg of [wide, narrow]) {
    for (const text of ["score", "5", "int", "naam", "&quot;Jan: (a)&quot;", "string"]) assert.ok(svg.includes(`>${text}<`), text);
    assert.equal(svg.match(/class="file /g)?.length, 2);
    assert.equal(svg.match(/class="line /g)?.length, 2);
  }
  assert.ok(!draw([]).includes('class="file') && draw([]).includes('class="cell'), "memory without variables shows empty cells");
  const many = Array.from({ length: 7 }, (_, i) => `getal${i}: ${i} (int)`);
  assert.ok(many.every((_, i) => draw(many).includes(`>getal${i}<`)), "more variables go on in a next row");
});

test("a single box is not larger than one of two boxes", { skip: config.zones.length < 2 }, () => {
  const [one, two] = config.zones, width = (ids: string[]) => /viewBox="0 0 (\d+) /.exec(renderPicture({ boxes: Object.fromEntries(ids.map((id) => [id, ["a.md"]])) }))![1];
  assert.equal(width([one!.id]), width([one!.id, two!.id]));
});
