// The order of the lessons, and progress that was saved by an older version.
import assert from "node:assert/strict";
import * as path from "node:path";
import { test } from "node:test";
import type { RepoState } from "../src/subject/git.ts";
import { levelOf, loadProgress } from "../src/core/progress.ts";
import { renderScreen } from "../src/core/render.ts";
import type { SetupStep } from "../src/core/types.ts";
import { Sandbox } from "../src/core/sandbox.ts";
import { MemoryStore, temporaryFolder } from "./helpers.ts";
import { history, section, Student } from "./sections.ts";

const done = { attempts: 2, helpSteps: [1], done: true, lastHelp: 1 };
const open = { attempts: 1, helpSteps: [], done: false, lastHelp: 0 };
const run = (place: object, prepared?: string, rest: object = {}) => ({
  place, prepared, mode: "do", step: 0, baseline: 0, failures: 0, helpShown: 0, helpUsed: 0, stuck: false, questionAnswered: false, ...rest,
});

/** Progress as version 0.1.0 of the extension stored it. */
function savedByVersion1(basis: object): MemoryStore {
  const store = new MemoryStore();
  store.text = JSON.stringify({
    version: 1, badges: { "eerste-commit": "2026-12-01T10:00:00.000Z" }, opened: ["basis"], current: "basis",
    sections: { basis: { tasks: {}, quiz: {}, challengeRuns: 0, challengeAchieved: false, ...basis } },
  });
  return store;
}

/** A practice folder in the state that the older version left behind. */
async function resume(store: MemoryStore, folder: SetupStep[]): Promise<Student> {
  const s = new Student({ store });
  await s.sandbox.create();
  await s.sandbox.build(folder);
  await s.engine.start();
  return s;
}

const content = (s: RepoState) => ({ ...s, commits: s.commits.map(({ message, files }) => ({ message, files })) });

test("explanation and practice both start in an ordinary folder and with git init", async () => {
  for (const task of [section.explanation[0]!, section.practice[0]!]) {
    const s = await new Student().start();
    await s.goTo(task.id);
    assert.equal(s.engine.state!.repository, false, task.id);
    await s.type("git init");
    assert.equal(s.engine.run.mode, "done", task.id);
  }
});

test("progress of 0.1.4: the extra step does not move a student or undo finished work", async () => {
  const load = async (index: number, prepared: string, tasks: object, folder: SetupStep[]) => {
    const store = new MemoryStore();
    const basis = { tasks, quiz: {}, challengeRuns: 0, challengeAchieved: false, run: run({ phase: "explain", index }, prepared) };
    store.text = JSON.stringify({ version: 2, sections: { basis }, badges: {}, opened: ["basis"], current: "basis" });
    return resume(store, folder);
  };
  const plan = { write: { path: "plan.md", text: "x\n" } };
  const s = await load(1, "uitleg-staging", { "uitleg-repository": done, "uitleg-staging": open }, [{ init: true }, plan]);
  assert.equal(s.engine.task!.id, "uitleg-staging");
  assert.deepEqual(s.engine.run.place, { phase: "explain", index: 2 });
  await s.type("git add plan.md");
  assert.equal(s.engine.run.mode, "done");
  await s.engine.dispatch({ type: "previous" });
  assert.equal(s.engine.task!.id, "uitleg-git-map", "the new step is one click back");
  await s.answerRight();
  assert.equal(s.engine.run.mode, "done");

  const last = await load(3, "uitleg-working-directory", { "uitleg-working-directory": open }, [{ init: true }, plan]);
  assert.deepEqual(last.engine.run.place, { phase: "explain", index: 4 });
});

test("progress of 0.1.0: the explanation continues at git init", async () => {
  const store = savedByVersion1({
    tasks: { "uitleg-commit": done, "uitleg-staging": open },
    run: run({ phase: "explain", index: 1 }, "uitleg-staging", { helpShown: 2 }),
  });
  const plan = { write: { path: "plan.md", text: "x\n" } };
  const s = await resume(store, [{ init: true }, plan, { stage: "plan.md" }, { commit: "A" }]);
  assert.equal(s.engine.task!.id, "uitleg-repository");
  assert.equal(s.engine.state!.repository, false, "the folder is prepared again");
  assert.equal(s.engine.own.tasks["uitleg-commit"]!.done, true);
  assert.match(renderScreen(s.engine), /Welkom terug/);
  await s.type("git init");
  assert.equal(s.engine.run.mode, "done");
});

test("progress of 0.1.0: an unfinished own project goes on in the same folder", async () => {
  const store = savedByVersion1({
    tasks: { "oefenen-kiezen": done, "oefenen-repository": open },
    run: run({ phase: "practice", index: 4 }, "oefenen-repository"),
  });
  const s = await resume(store, [{ write: { path: "project.md", text: "x\n" } }, { init: true }]);
  assert.equal(s.engine.task!.id, "oefenen-project");
  assert.equal(s.engine.own.tasks["oefenen-repository"], undefined, "the new task is not started");
  await s.type("git add project.md");
  await s.type('git commit -m "Start"');
  assert.equal(s.engine.run.mode, "done");
});

test("progress of 0.1.0: finished work stays finished, also after saving again", async () => {
  const ids = ["oefenen-commit", "oefenen-klaarzetten", "oefenen-wijzigen", "oefenen-kiezen", "oefenen-repository"];
  const store = savedByVersion1({
    tasks: Object.fromEntries(ids.map((id) => [id, done])),
    quiz: Object.fromEntries(section.quiz.map((q) => [q.id, { correct: true, misses: 0 }])),
    challengeAchieved: true, run: run({ phase: "result" }),
  });
  const s = await resume(store, []);
  assert.equal(levelOf(section, s.engine.own).level, 3);
  assert.equal(s.engine.own.tasks["oefenen-project"]!.attempts, 2);
  assert.equal(s.engine.own.tasks["oefenen-repository"]!.attempts, 0, "attempts count once");
  assert.ok(s.engine.progress.badges["eerste-commit"]);
  assert.match(renderScreen(s.engine), /Zelfstandig gelukt/);
  assert.deepEqual(loadProgress(store), s.engine.progress);
});

test("a stored place follows the task id; an unknown task starts the phase again", async () => {
  const load = async (place: object, prepared: string) => {
    const store = new MemoryStore();
    const basis = { tasks: { [prepared]: open }, quiz: {}, challengeRuns: 0, challengeAchieved: false, run: run(place, prepared) };
    store.text = JSON.stringify({ version: 2, sections: { basis }, badges: {}, opened: [] });
    return (await resume(store, [{ init: true }])).engine;
  };
  assert.deepEqual((await load({ phase: "practice", index: 1 }, "oefenen-kiezen")).run.place, { phase: "practice", index: 4 });
  for (const place of [{ phase: "practice", index: 2 }, { phase: "practice", index: 99 }, { phase: "explain", index: 1 }, { phase: "challenge" }]) {
    const engine = await load(place, "verdwenen-taak");
    assert.equal(engine.run.prepared, engine.task!.id);
    assert.ok(renderScreen(engine));
  }
});

test("progress of 0.7.0: a step in progress goes on, with its commits and commands", async () => {
  const load = async (sectionId: string, place: object, task: string, extra: object, folder: SetupStep[]) => {
    const store = new MemoryStore(), { baseline: _, ...old } = run(place, task, extra) as { baseline?: number };
    store.text = JSON.stringify({ version: 2, sections: { [sectionId]: { tasks: { [task]: open }, quiz: {}, challengeRuns: 0, challengeAchieved: false, run: old } }, badges: {}, opened: [sectionId], current: sectionId, folderOf: sectionId });
    const root = path.join(temporaryFolder(), "sandbox"), sandbox = new Sandbox(root);
    await sandbox.create();
    await sandbox.build(folder);
    return new Student({ root, store, sectionId }).start();
  };
  const task = history.explanation[0]!;
  const looked = await load("geschiedenis", { phase: "explain", index: 0 }, task.id, { baseCommits: 2, looked: ["", "status"] }, task.setup);
  await looked.answerRight();
  assert.equal(looked.engine.run.mode, "done", "the command from before the update counts");
  const cafe = section.challenges[0]!, counted = await load("basis", { phase: "challenge" }, cafe.id, { baseCommits: 0 }, cafe.setup);
  for (const step of cafe.demo) { if (step.command) await counted.type(step.command); else { await counted.sandbox.runDemoStep(step); await counted.engine.folderChanged(); } }
  assert.equal(counted.engine.run.mode, "questions", "new commits are counted from the start of the step");
});
