// Section 4: making branches and switching between them.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { gitVariables } from "../src/core/git.ts";
import { branchRows, describePicture, renderPicture } from "../src/core/picture.ts";
import { renderScreen } from "../src/core/render.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { buildPrompt } from "../src/core/socratic.ts";
import { T } from "../src/core/text.ts";
import { branches, Student } from "./helpers.ts";

const start = (options = {}) => new Student({ sectionId: "branches", tracked: true, ...options }).start();

test("each explanation step starts in the end state of the previous step", async () => {
  const s = await start();
  const content = async () => {
    const { staged, working, workingFiles, branches: all } = await s.sandbox.read();
    return { staged, working, workingFiles, current: all!.current, list: all!.list.map((b) => [b.name, b.commits.map((c) => [c.message, c.files])]) };
  };
  for (const [i, task] of branches.explanation.entries()) {
    const before = i > 0 ? await content() : undefined;
    await s.sandbox.build(task.setup);
    if (before) assert.deepEqual(await content(), before, task.id);
    for (const step of task.demo) await s.sandbox.runDemoStep(step);
  }
});

test("the explained lines are really printed by Git", async () => {
  const s = await start();
  for (const task of branches.explanation.filter((t) => t.example)) {
    await s.goTo(task.id);
    const [program, ...args] = splitCommand(task.demo[0]!.command!);
    const log = path.join(s.sandbox.root, "output.txt"), out = fs.openSync(log, "w");
    execFileSync(program!, args, { cwd: s.sandbox.env.practiceDir, stdio: ["ignore", out, out], env: { ...process.env, ...gitVariables(s.sandbox.env) } });
    fs.closeSync(out);
    const real = fs.readFileSync(log, "utf8");
    assert.equal(task.example![0]!.text, real, task.id);
    for (const { line } of task.gitSays!) if (line) assert.ok(real.split("\n").includes(line), `${task.id}: ${line}`);
  }
});

test("messages about branches are explained", async () => {
  const s = await start();
  const seen = async (task: string, ...lines: string[]) => { await s.goTo(task); for (const line of lines) await s.act(line); return s.engine.moment.error?.id; };
  assert.equal(await seen("oefenen-eerst-bewaren", "git switch main"), "wisselen-met-wijziging");
  assert.equal(await seen("uitleg-switch", "git switch -c dieren"), "branch-bestaat-al");
  assert.equal(await seen("uitleg-branch-maken", "git switch -c mooi weer"), "branch-met-spatie");
  assert.equal(await seen("uitleg-branch-maken", "git switch weer"), "branch-onbekend");
  assert.equal(await seen("uitleg-switch", "git switch"), "branch-zonder-naam");
  assert.equal(await seen("uitleg-branch-maken", "git switch -c"), "branch-nieuw-zonder-naam");
});

test("after switching, the lesson names the branch and does not call old commits new", async () => {
  const s = await start();
  await s.goTo("uitleg-switch");
  await s.type("git switch dieren");
  assert.deepEqual(s.engine.moment.changes, ["De huidige branch is nu dieren."]);
  await s.goTo("uitleg-branch-maken");
  await s.type("git switch -c weer");
  assert.deepEqual(s.engine.moment.changes, ["Er is een nieuwe branch: weer.", "De huidige branch is nu weer."]);
});

test("the picture puts every commit once, newest first, with the name at the newest commit of a branch", () => {
  const picture = { working: [], staged: [], branch: "b", branches: { main: ["m3", "m2", "m1"], a: ["a1", "m1"], b: ["b1", "a1", "m1"], c: ["m1"] } };
  const rows = branchRows(picture.branches);
  assert.deepEqual(rows.map((r) => r.message).sort(), ["a1", "b1", "m1", "m2", "m3"]);
  for (const list of Object.values(picture.branches)) assert.deepEqual(rows.map((r) => r.message).filter((m) => list.includes(m)), list);
  assert.deepEqual(rows.at(-1), { message: "m1", lane: 0, names: ["c"] });
  assert.equal(renderPicture(picture).match(/class="branch-name here"/g)?.length, 2, "once in each shape of the picture");
  assert.match(describePicture(picture).join(" "), /Commits van de branch a, met de nieuwste eerst: a1; m1\..*De huidige branch is b\./);
});

test("two commits with the same message are two circles", async () => {
  const s = await start();
  await s.goTo("uitleg-commit-op-branch");
  for (const text of ["x", "y"]) { await s.edit("regels.md", `${text}\n`); await s.type('git commit -am "Klaar"'); }
  assert.equal(branchRows(s.engine.now.branches!).filter((r) => r.message.startsWith("Klaar")).length, 2);
});

test("the picture hides the names that the student has to look up", async () => {
  const s = await start();
  await s.goTo("oefenen-branches-bekijken");
  const figures = () => renderScreen(s.engine).split("<figure>").slice(1).join("").split("</figure>").slice(0, -1).join("");
  assert.doesNotMatch(figures(), />kas<|branch is kas|branch kas/);
  assert.ok(renderScreen(s.engine).includes("Staat er"));
  await s.type("git branch");
  await s.answerRight();
  assert.match(figures(), />kas</);
  assert.ok(!T.branchHidden.includes("kas"));
});

test("the model gets no branch name that the student made up", async () => {
  const s = await start();
  await s.goTo("uitleg-branch-maken");
  await s.type("git switch -c jan-jansen");
  const prompt = buildPrompt({ section: branches, task: s.engine.task!, state: s.engine.state!, commands: [], helpShown: 0, turns: [] });
  assert.doesNotMatch(prompt, /jansen/);
  assert.match(prompt, /Huidige branch: \[andere branch\]/);
});
