// Section 2: looking at the history. Most commands only show something, so the texts must match what Git prints.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { tasksUntilOpen } from "../src/core/progress.ts";
import { announcement, renderScreen } from "../src/core/render.ts";
import { G } from "../src/subject/text.ts";
import { course, lessons } from "./helpers.ts";
import { history, Student } from "./sections.ts";

const start = () => new Student({ sectionId: "geschiedenis" }).start();

test("every command of the explanation is shown and explained", () => {
  assert.deepEqual(history.explanation.filter((t) => !t.explainOutput || !t.example), []);
});

test("the screen, the options and the demo name the hashes of the student's own commits", async () => {
  const s = await start();
  for (const task of [...history.explanation, ...history.practice]) {
    await s.goTo(task.id);
    assert.doesNotMatch(renderScreen(s.engine) + announcement(s.engine), /\{hash\d\}/, task.id);
  }
  await s.goTo("uitleg-hash");
  const [newest, older] = s.engine.state!.commits.map((c) => c.hash);
  const html = renderScreen(s.engine);
  assert.ok(html.includes(`<code>${newest}</code>`) && html.includes(`<code>${older}</code>`));
  assert.ok(html.includes(`class="hash"`), "the picture shows the hash");
  assert.ok(html.includes(G.pictureSameGit), "looking changes nothing");
});

test("a task with an action and a question needs both, and the answer comes after the action", async () => {
  const s = await start();
  await s.goTo("uitleg-klaar");
  await s.type("git status");
  await s.answerRight();
  assert.equal(s.engine.run.mode, "do");
  assert.match(s.engine.moment.notYet!, /vak working directory/);
  assert.equal(s.engine.moment.feedback, undefined);
  await s.type("git add reis.md");
  assert.equal(s.engine.run.mode, "do", "the student also looks at the new situation");
  await s.type("git status");
  await s.answerRight();
  assert.equal(s.engine.run.mode, "done");
});

test("the comparison shows both versions with signs, and as text", async () => {
  const s = await start();
  await s.goTo("uitleg-verschil");
  const html = renderScreen(s.engine);
  assert.match(html, /class="sign"[^>]*>-<\/text>/);
  assert.match(html, /class="sign"[^>]*>\+<\/text>/);
  assert.ok(html.includes("Plek: kast") && html.includes("Plek: tas"));
});

test("output in a quiz question is shown as text", async () => {
  const s = await start();
  s.engine.own.run = { ...s.engine.run, place: { phase: "quiz" } };
  await s.engine.dispatch({ type: "goto", phase: "quiz" });
  assert.match(renderScreen(s.engine), /<pre><code>Changes to be committed:/);
});

test("the section is open after Basis and gives two badges with an icon and its maker", async () => {
  const basis = await new Student().start();
  assert.equal(tasksUntilOpen(course, course.sections.findIndex((x) => x.id === "geschiedenis"), basis.engine.progress), 6);
  const s = await start();
  await s.goTo("oefenen-speuren");
  await s.satisfy(s.engine.task!.needs);
  await s.answerRight();
  assert.ok(s.engine.progress.badges["speurder"]);
  assert.match(renderScreen(s.engine), /class="badge-icon"/);
  s.engine.own.run = { ...s.engine.run, place: { phase: "result" } };
  const html = renderScreen(s.engine);
  for (const badge of course.badges) assert.ok(html.includes(badge.title) && html.includes(badge.author), badge.id);
  assert.ok(html.includes("https://game-icons.net") && html.includes("https://creativecommons.org/licenses/by/3.0/"));
  const licence = fs.readFileSync(path.join(lessons, "gedeeld/iconen/LICENSE.md"), "utf8");
  for (const badge of course.badges) assert.match(licence, new RegExp(`${badge.icon}.*\\|.*${badge.author}`));
});

test("explains the expected Git messages when looking", async () => {
  const s = await start();
  for (const [line, id] of [
    ["git show 1234567", "hash-onbekend"], ["git log oneline", "hash-onbekend"], ["git diff staged", "hash-onbekend"],
    [`git show ${"0123456789".repeat(4)}`, "hash-onbekend-lang"], ["git log --onelin", "optie-log"], ["git log -oneline", "optie-log"],
    ["git diff --stagd", "optie-diff"], ["git status --onzin", "optie-status"], ["git status -staged", "optie-letter"], ["git staus", "typefout"],
  ] as const) {
    await s.goTo("uitleg-hash");
    await s.type(line);
    assert.equal(s.engine.moment.error?.id, id, line);
  }
  await s.type("git log --oneline");
  assert.equal(s.engine.moment.error, undefined);
});
