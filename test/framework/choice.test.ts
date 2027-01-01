// A choice without right or wrong: it counts as soon as the reason fits the situation.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { loadCourse } from "../../src/core/loader.ts";
import { announcement, renderScreen } from "../../src/core/render.ts";
import { T } from "../../src/core/text.ts";
import type { Option, Question, Section } from "../../src/core/types.ts";
import { temporaryFolder } from "../helpers.ts";
import { course, files, les, Student } from "./fixture.ts";

const reasons = (name: string): Option[] => [{ text: `${name} nee`, feedback: `${name} past niet` }, { text: `${name} ja`, correct: true, feedback: `${name} past` }];
const choice = (text: string): Question => ({
  text, options: [{ text: "Bus", fit: "less", feedback: "De bus is traag.", reasons: reasons("bus") }, { text: "Fiets", fit: "more", feedback: "De fiets is snel.", reasons: reasons("fiets") }],
});
const [first, ...rest] = les.quiz;
const own: Section = {
  ...les, quiz: [{ ...first!, variants: [choice("Hoe ga je?"), choice("Hoe ga je morgen?")] }, ...rest],
  challenges: les.challenges.map((c) => ({ ...c, questions: [choice("Hoe ga je nu?"), ...c.questions.slice(1)] })),
};
const withChoice = { ...course, sections: [course.sections[0]!, { ...course.sections[1]!, section: own }] };

async function atQuiz(): Promise<Student> {
  const s = await new Student({ course: withChoice }).start();
  s.engine.own.run = { ...s.engine.run, place: { phase: "quiz" } };
  return s;
}
const answer = (s: Student, option: number) => s.engine.dispatch({ type: "answer", option });

test("an option that fits less counts too, when the reason fits", async () => {
  const s = await atQuiz(), { engine } = s, id = own.quiz[0]!.id;
  await answer(s, 0);
  assert.equal(engine.own.quiz[id], undefined, "the choice itself is not an answer");
  const html = renderScreen(engine);
  for (const part of ["Hoe ga je?", T.yourChoice, "Bus", T.whichReason, "bus ja", T.reconsider]) assert.ok(html.includes(part), part);
  assert.doesNotMatch(html, /De bus is traag|Fiets/, "says nothing about the choice yet");
  await answer(s, 1);
  assert.deepEqual(engine.own.quiz[id], { correct: true, misses: 0 });
  const after = renderScreen(engine);
  for (const part of [T.reasonFits, T.fit.less, "De bus is traag.", "bus past"]) assert.ok(after.includes(part), part);
  assert.ok(announcement(engine).includes(T.reasonFits));
});

test("a reason that does not fit brings the question back later, in another variant", async () => {
  const s = await atQuiz(), { engine } = s;
  await answer(s, 1);
  await answer(s, 0);
  assert.deepEqual(engine.own.quiz[own.quiz[0]!.id], { correct: false, misses: 1 });
  assert.ok(renderScreen(engine).includes(T.reasonNot));
  assert.equal(engine.run.chosen, undefined);
  assert.equal(engine.quizVariant(own.quiz[0]!).text, "Hoe ga je morgen?");
});

test("the student can change the choice, and it survives closing VS Code", async () => {
  const s = await atQuiz();
  await answer(s, 0);
  const later = await new Student({ course: withChoice, store: s.store, root: s.sandbox.root }).start();
  assert.ok(renderScreen(later.engine).includes("bus ja"));
  await later.engine.dispatch({ type: "reconsider" });
  assert.equal(later.engine.run.chosen, undefined);
  assert.ok(renderScreen(later.engine).includes("Fiets"));
});

test("in a challenge a wrong reason can be tried again, and the next question starts without a choice", async () => {
  const s = await new Student({ course: withChoice }).start(), { engine } = s;
  await s.goTo(own.challenges[0]!.id);
  engine.run.mode = "questions";
  await answer(s, 1);
  await answer(s, 0);
  assert.equal(engine.run.step, 0);
  assert.ok(renderScreen(engine).includes(T.tryReason));
  await answer(s, 1);
  assert.equal(engine.run.step, 1);
  assert.equal(engine.run.chosen, undefined);
  assert.ok(renderScreen(engine).includes(T.fit.more));
});

test("a mistake in a choice is reported with its place", () => {
  const root = path.join(temporaryFolder(), "lessons");
  fs.cpSync(files, root, { recursive: true });
  const quiz = path.join(root, "00-terminal", "quiz.yaml");
  const options = (fit: string, right: string) => `        options:\n${["a", "b"].map((o) => `          - text: ${o}\n            fit: ${fit}\n            feedback: x\n            reasons:\n              - { text: r, feedback: x${right} }\n              - { text: s, feedback: x }\n`).join("")}`;
  const check = (body: string) => {
    fs.writeFileSync(quiz, fs.readFileSync(path.join(files, "00-terminal", "quiz.yaml"), "utf8").replace(/\r\n/g, "\n").replace(/(variants:\n\s+- text: .*\n)(?:\s+output:.*\n)?\s+options:\n(?:\s+- \{.*\n)+/, (_, start: string) => `${start}${body}`));
    return loadCourse(root).problems.join("\n");
  };
  assert.equal(check(options("more", ", correct: true")), "");
  assert.match(check(options("good", ", correct: true")), /quiz\.yaml.*use "more" or "less"/);
  assert.match(check(options("less", ", correct: true")), /needs an option with "fit: more"/);
  assert.match(check(options("more", "")), /needs a reason that fits the situation and one that does not/);
});
