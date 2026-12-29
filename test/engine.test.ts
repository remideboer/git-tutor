import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { announcement, renderScreen } from "../src/core/render.ts";
import { goalStatus, levelOf, sectionStatus, tasksUntilOpen } from "../src/core/progress.ts";
import { T } from "../src/core/text.ts";
import type { Course } from "../src/core/types.ts";
import { course, MemoryStore, section, Student } from "./helpers.ts";

async function finishTask(s: Student): Promise<void> {
  for (const step of s.engine.task!.demo) {
    if (step.command) await s.type(step.command);
    else { await s.sandbox.runDemoStep(step); await s.engine.repositoryChanged(); }
  }
}

async function toQuiz(s: Student): Promise<void> {
  await s.engine.dispatch({ type: "next" });
  while (s.engine.run.place.phase !== "quiz") {
    await finishTask(s);
    assert.equal(s.engine.run.mode, "done");
    await s.engine.dispatch({ type: "next" });
  }
}

test("a student can finish the whole section without Copilot", async () => {
  const s = await new Student().start();
  const { engine } = s;
  assert.equal(engine.run.place.phase, "goal");
  await toQuiz(s);
  assert.deepEqual(levelOf(section, engine.own), { practised: true, explained: false, independent: false, level: 1 });

  const first = engine.quizItem!.id;
  await s.answerWrong();
  assert.equal(engine.moment.feedback!.correct, false);
  await engine.dispatch({ type: "goto", phase: "quiz" });
  assert.notEqual(engine.quizItem!.id, first, "a missed question returns later");
  while (engine.quizItem) {
    if (engine.quizItem.id === first) assert.equal(engine.quizVariant(engine.quizItem), section.quiz[0]!.variants[1], "as a new variant");
    await s.answerRight();
    await engine.dispatch({ type: "goto", phase: "quiz" });
  }
  assert.equal(levelOf(section, engine.own).level, 2);
  assert.equal(sectionStatus(section, engine.own), "practising");

  await engine.dispatch({ type: "next" });
  assert.equal(engine.run.place.phase, "challenge");
  await finishTask(s);
  assert.equal(engine.run.mode, "questions");
  assert.match(renderScreen(engine), /menu\.md en prijzen\.md/, "questions name the student's own files");
  for (let i = 0; i < 3; i++) await s.answerRight();
  assert.equal(levelOf(section, engine.own).level, 3);
  assert.equal(sectionStatus(section, engine.own), "underControl");
  assert.deepEqual(Object.keys(engine.progress.badges).sort(), ["bewuste-keuze", "eerste-commit"]);
  await engine.dispatch({ type: "next" });
  assert.match(renderScreen(engine), /Onder controle/);
});

test("progress and place survive a restart", async () => {
  const s = await new Student().start();
  await s.engine.dispatch({ type: "next" });
  await finishTask(s);
  await s.engine.dispatch({ type: "next" });
  await s.engine.dispatch({ type: "help" });
  await s.type("git add plan");
  const saved = s.store.text!;
  const store = new MemoryStore();
  store.text = saved;
  const later = await new Student({ root: s.sandbox.root, store }).start();
  assert.deepEqual(later.engine.run.place, { phase: "explain", index: 1 });
  assert.equal(later.engine.run.helpShown, 1);
  assert.equal(later.engine.own.tasks["uitleg-repository"]!.done, true);
  assert.equal(later.engine.own.tasks["uitleg-staging"]!.attempts, 1);
  assert.match(renderScreen(later.engine), /Welkom terug/);
  await later.type("git add plan.md");
  assert.equal(later.engine.run.mode, "done");
});

test("help follows the fixed order and two failures bring a smaller step", async () => {
  const s = await new Student().start();
  const { engine } = s;
  await engine.dispatch({ type: "next" });
  await engine.dispatch({ type: "check" });
  assert.equal(engine.needsSmallerStep, false);
  await s.type("git comit");
  assert.match(engine.moment.error!.meaning, /comit/);
  assert.equal(engine.needsSmallerStep, true);
  assert.match(renderScreen(engine), new RegExp(T.smallerStep));
  assert.equal(engine.run.stuck, false);
  await engine.dispatch({ type: "show" });
  assert.equal(engine.run.mode, "do", "no demonstration before the student is stuck");
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  assert.equal(engine.run.stuck, false, "help step 4 alone is not stuck");
  await engine.dispatch({ type: "check" });
  assert.equal(engine.run.stuck, true);
  const html = renderScreen(engine);
  assert.ok(html.includes(T.think) && html.includes(T.show));
});

test("a challenge with help step 4 does not count, a new challenge does", async () => {
  const s = await new Student().start();
  const { engine } = s;
  await toQuiz(s);
  await engine.dispatch({ type: "goto", phase: "challenge" });
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  await finishTask(s);
  for (let i = 0; i < 3; i++) await s.answerRight();
  assert.equal(engine.own.challengeAchieved, false);
  assert.equal(goalStatus(section, "commit", engine.own), "practising");
  const before = engine.task!.id;
  await engine.dispatch({ type: "newChallenge" });
  assert.notEqual(engine.task!.id, before);
  for (let i = 0; i < 3; i++) await engine.dispatch({ type: "help" });
  await finishTask(s);
  for (let i = 0; i < 3; i++) await s.answerRight();
  assert.equal(engine.own.challengeAchieved, true, "help steps 1 to 3 are allowed");
});

test("restore brings back the start of the step and keeps progress", async () => {
  const s = await new Student().start();
  await s.goTo("oefenen-kiezen");
  await s.type("git add .");
  await s.type('git commit -m "Alles"');
  await s.engine.dispatch({ type: "restore" });
  assert.equal(s.engine.state!.commits.length, 1);
  assert.deepEqual(s.engine.state!.working.map((f) => f.path), ["agenda.md", "ideeen.md"]);
  assert.equal(s.engine.moment.notice, T.restored);
});

test("the next section opens after the practice tasks, with or without help", async () => {
  const twoSections: Course = { ...course, sections: [course.sections[0]!, { id: "x", number: 2, title: "X", section: { ...section, id: "x" } }] };
  const s = await new Student().start();
  assert.equal(tasksUntilOpen(twoSections, 1, s.engine.progress), 6);
  await toQuiz(s);
  assert.equal(tasksUntilOpen(twoSections, 1, s.engine.progress), 0);
});

test("every screen is safe HTML and announces changes", async () => {
  const s = await new Student().start();
  await s.goTo("oefenen-commit");
  await s.type('git commit -m "<img src=x onerror=alert(1)>"');
  const html = renderScreen(s.engine);
  assert.equal(html.includes("<img"), false);
  assert.match(announcement(s.engine), /nieuwe commit/);
});

test("explains the expected Git messages", async () => {
  const s = await new Student().start();
  const expect = async (task: string, line: string, id: string) => {
    await s.goTo(task);
    await s.type(line);
    assert.equal(s.engine.moment.error?.id, id, line);
  };
  await expect("oefenen-commit", "git comit", "typefout");
  await expect("oefenen-commit", "git commit", "commit-zonder-m");
  await expect("oefenen-commit", "git commit -m", "commit-zonder-bericht");
  await expect("oefenen-commit", 'git commit -m ""', "leeg-bericht");
  await expect("oefenen-commit", "git commit -m Voeg taken toe", "commit-zonder-aanhalingstekens");
  await expect("oefenen-klaarzetten", 'git commit -m "x"', "niets-klaargezet");
  await expect("oefenen-klaarzetten", "git add", "add-zonder-bestand");
  await expect("oefenen-klaarzetten", "git add lijst", "add-onbekend-bestand");
  await expect("oefenen-project", "git add project.md", "geen-repository");
  await expect("oefenen-project", "git log --onzin", "geen-repository");
  await expect("oefenen-commit", "git log --onzin", "overig");
  await s.type("git add taken.md");
  assert.equal(s.engine.moment.error?.id, undefined, "a command that works clears the message");
  fs.writeFileSync(path.join(s.sandbox.env.practiceDir, ".git", "index.lock"), "");
  await s.edit("taken.md", "x");
  await s.type("git add taken.md");
  assert.equal(s.engine.moment.error?.id, "bezet");
});
