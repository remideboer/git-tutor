// Section 10: a team agrees on its branches. The choice of a strategy counts when the reason fits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { goalStatus, tasksUntilOpen } from "../src/core/progress.ts";
import { course } from "./helpers.ts";
import { strategy, Student } from "./sections.ts";

const choices = [...strategy.explanation, ...strategy.practice, ...strategy.challenges]
  .flatMap((t) => [t.ask, ...t.questions, ...t.followUp.steps.map((s) => s.ask)]).concat(strategy.quiz.flatMap((q) => q.variants)).filter((q) => q?.options[0]!.reasons);

test("every choice shows the same three strategies, and each can be right with a good reason", () => {
  assert.equal(choices.length, 8);
  for (const q of choices) {
    assert.deepEqual(q!.options.map((o) => o.text).sort(), ["Alles op `main`", "Eén branch per taak", "Werken met `develop`"]);
    assert.equal(q!.options.filter((o) => o.fit === "more").length, 1, q!.text);
  }
  // Each strategy fits best somewhere, so the student never learns that one is always the best.
  const best = new Set(choices.map((q) => q!.options.find((o) => o.fit === "more")!.text));
  assert.equal(best.size, 3);
});

test("the place of the best strategy and of the good reason changes", () => {
  const at = (list: (number | undefined)[]) => new Set(list).size;
  assert.ok(at(choices.map((q) => q!.options.findIndex((o) => o.fit === "more"))) > 1);
  assert.equal(at(choices.flatMap((q) => q!.options.map((o) => o.reasons!.findIndex((r) => r.correct)))), 2);
});

test("a strategy that fits less, with a good reason, still gives Zelfstandig gelukt", async () => {
  const s = await new Student({ sectionId: "strategie" }).start(), { engine } = s;
  engine.own.run = { ...engine.run, place: { phase: "quiz" } };
  while (engine.quizItem) {
    const q = engine.quizVariant(engine.quizItem);
    if (!q.options[0]!.reasons) { await s.answerRight(); continue; }
    const less = q.options.findIndex((o) => o.fit === "less");
    await engine.dispatch({ type: "answer", option: less });
    await engine.dispatch({ type: "answer", option: q.options[less]!.reasons!.findIndex((r) => r.correct) });
  }
  engine.own.challengeAchieved = true;
  for (const goal of strategy.learningGoals) assert.equal(goalStatus(strategy, goal.id, engine.own), "underControl", goal.id);
});

test("the section comes after GitLab and before the final assignment", () => {
  const ids = course.sections.map((x) => x.id), at = ids.indexOf("strategie");
  assert.deepEqual(ids.slice(at - 1), ["gitlab", "strategie", "eindopdracht"]);
  assert.equal(course.sections[at]!.number, 10);
  const s = { version: 2 as const, sections: {}, badges: {}, opened: [] };
  assert.ok(tasksUntilOpen(course, at, s) > 0);
});
