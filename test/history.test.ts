// Section 2: looking at the history. Most commands only show something, so the texts must match what Git prints.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { fillHashes, gitVariables } from "../src/core/git.ts";
import { tasksUntilOpen } from "../src/core/progress.ts";
import { announcement, renderScreen } from "../src/core/render.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { T } from "../src/core/text.ts";
import { course, history, lessons, Student } from "./helpers.ts";

const start = () => new Student({ sectionId: "geschiedenis" }).start();
/** Hashes, the branch name, dates and the line numbers of a part differ per computer. */
const same = (text: string) => text.replace(/\b[0-9a-f]{7,40}\b|\b(?:main|master)\b|^Date: .*|^Author: .*/g, "*").replace(/\s+/g, " ").trim();

test("each explanation step starts in the end state of the previous step", async () => {
  const s = await start();
  const content = async () => {
    const { commits, staged, working } = await s.sandbox.read();
    return { staged, working, commits: commits.map((c) => [c.message, c.files]), text: fs.readFileSync(s.sandbox.filePath("reis.md"), "utf8") };
  };
  for (const [i, task] of history.explanation.entries()) {
    const before = i > 0 ? await content() : undefined;
    await s.sandbox.build(task.setup);
    if (before) assert.deepEqual(await content(), before, task.id);
    const state = await s.sandbox.read();
    for (const step of task.demo) await s.sandbox.runDemoStep({ ...step, command: fillHashes(step.command!, state) });
  }
});

test("the explained lines are really printed by Git", async () => {
  const s = await start();
  for (const task of [...history.explanation, ...history.practice].filter((t) => t.gitSays)) {
    await s.goTo(task.id);
    let output = "", last = "";
    for (const step of task.demo) {
      const [program, ...args] = splitCommand(fillHashes(step.command!, s.engine.state));
      last = execFileSync(program!, args, { cwd: s.sandbox.env.practiceDir, encoding: "utf8", env: { ...process.env, ...gitVariables(s.sandbox.env) } });
      output += last;
    }
    const real = output.split("\n").map(same);
    // The example is the whole answer of the last command, so nothing on the screen is a surprise.
    const example = task.example?.[0]!.text.trimEnd().split("\n").map((line) => same(fillHashes(line, s.engine.state)));
    if (example) assert.deepEqual(example, last.trimEnd().split("\n").map(same), task.id);
    for (const { line } of task.gitSays!) if (line) assert.ok(real.includes(same(line)), `${task.id}: ${line}\n${real.join("\n")}`);
  }
  assert.deepEqual(history.explanation.filter((t) => !t.gitSays || !t.example), [], "every command is explained and shown");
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
  assert.ok(html.includes(T.pictureSameGit), "looking changes nothing");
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
