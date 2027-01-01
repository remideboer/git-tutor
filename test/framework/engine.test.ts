// The route through a section, help, levels, badges and saved progress, with the tasks of the preparation.
import assert from "node:assert/strict";
import { test } from "node:test";
import { goalStatus, levelOf, sectionStatus, tasksUntilOpen } from "../../src/core/progress.ts";
import { announcement, renderScreen } from "../../src/core/render.ts";
import { T } from "../../src/core/text.ts";
import { config } from "../../src/subject/config.ts";
import { finishTask, MemoryStore } from "../helpers.ts";
import { course, les, Student } from "./fixture.ts";

async function toQuiz(s: Student): Promise<void> {
  await s.engine.dispatch({ type: "next" });
  while (s.engine.run.place.phase !== "quiz") {
    await finishTask(s);
    assert.equal(s.engine.run.mode, "done");
    await s.engine.dispatch({ type: "next" });
  }
}
const answerAll = async (s: Student) => { for (let i = 0; i < 3; i++) await s.answerRight(); };

test("a student can finish the whole section without Copilot", async () => {
  const s = await new Student().start(), { engine } = s;
  assert.equal(engine.run.place.phase, "goal");
  assert.match(renderScreen(engine), new RegExp(`Level 0 van 3 .*Scherm 1 van ${engine.places.length} .*Badges: 0 van ${course.badges.length}`));
  assert.ok(tasksUntilOpen({ ...course, sections: [course.sections[1]!, { ...course.sections[1]!, id: "x" }] }, 1, engine.progress) > 0);
  await toQuiz(s);
  assert.equal(tasksUntilOpen({ ...course, sections: [course.sections[1]!, { ...course.sections[1]!, id: "x" }] }, 1, engine.progress), 0, "the next section opens after the practice tasks");
  assert.deepEqual(levelOf(les, engine.own), { practised: true, explained: false, independent: false, level: 1 });

  const first = engine.quizItem!.id;
  await s.answerWrong();
  assert.equal(engine.moment.feedback!.correct, false);
  await engine.dispatch({ type: "goto", phase: "quiz" });
  assert.notEqual(engine.quizItem!.id, first, "a missed question returns later");
  while (engine.quizItem) {
    if (engine.quizItem.id === first) assert.equal(engine.quizVariant(engine.quizItem), les.quiz[0]!.variants[1], "as a new variant");
    await s.answerRight();
    await engine.dispatch({ type: "goto", phase: "quiz" });
  }
  assert.equal(levelOf(les, engine.own).level, 2);
  assert.equal(sectionStatus(les, engine.own), "practising");

  await engine.dispatch({ type: "next" });
  assert.equal(engine.run.place.phase, "challenge");
  await finishTask(s);
  assert.equal(engine.run.mode, "questions");
  await answerAll(s);
  assert.equal(levelOf(les, engine.own).level, 3);
  assert.equal(sectionStatus(les, engine.own), "underControl");
  assert.deepEqual(Object.keys(engine.progress.badges), ["eerste-map"]);
  await engine.dispatch({ type: "next" });
  assert.match(renderScreen(engine), /Zelfstandig gelukt/);
});

test("a challenge with help step 4 does not count, a new challenge does", async () => {
  const s = await new Student().start(), { engine } = s;
  await toQuiz(s);
  await engine.dispatch({ type: "goto", phase: "challenge" });
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  await finishTask(s);
  await answerAll(s);
  assert.equal(engine.own.challengeAchieved, false);
  assert.equal(goalStatus(les, "maken", engine.own) === "underControl", false);
  const before = engine.task!.id;
  await engine.dispatch({ type: "newChallenge" });
  assert.notEqual(engine.task!.id, before);
  for (let i = 0; i < 3; i++) await engine.dispatch({ type: "help" });
  await finishTask(s);
  await answerAll(s);
  assert.equal(engine.own.challengeAchieved, true, "help steps 1 to 3 are allowed");
});

test("progress and place survive a restart", async () => {
  const s = await new Student().start();
  await s.engine.dispatch({ type: "next" });
  for (let i = 0; i < 2; i++) { await finishTask(s); await s.engine.dispatch({ type: "next" }); }
  await s.engine.dispatch({ type: "help" });
  const store = new MemoryStore();
  store.text = s.store.text!;
  const later = await new Student({ root: s.sandbox.root, store }).start();
  assert.deepEqual(later.engine.run.place, { phase: "explain", index: 2 });
  assert.equal(later.engine.run.helpShown, 1);
  assert.equal(later.engine.own.tasks[les.explanation[0]!.id]!.done, true);
  assert.match(renderScreen(later.engine), /Welkom terug/);
  await finishTask(later);
  assert.equal(later.engine.run.mode, "done");
});

test("a stored place follows the task id; an unknown task starts the phase again", async () => {
  const load = async (place: object, prepared: string) => {
    const store = new MemoryStore();
    const run = { place, prepared, mode: "do", step: 0, baseline: 0, failures: 0, helpShown: 0, helpUsed: 0, stuck: false, questionAnswered: false };
    store.text = JSON.stringify({ version: 2, badges: {}, opened: [], sections: { les: { tasks: {}, quiz: {}, challengeRuns: 0, challengeAchieved: false, run } } });
    return (await new Student({ store }).start()).engine;
  };
  assert.deepEqual((await load({ phase: "practice", index: 1 }, "oefenen-mkdir")).run.place, { phase: "practice", index: les.practice.findIndex((t) => t.id === "oefenen-mkdir") });
  for (const place of [{ phase: "practice", index: 2 }, { phase: "practice", index: 99 }, { phase: "explain", index: 1 }, { phase: "challenge" }]) {
    const engine = await load(place, "verdwenen-taak");
    assert.equal(engine.run.prepared, engine.task!.id);
    assert.ok(renderScreen(engine));
  }
});

test("help follows the fixed order and two failures bring a smaller step", async () => {
  const s = await new Student().start(), { engine } = s;
  await s.goTo("oefenen-mkdir");
  await engine.dispatch({ type: "check" });
  assert.equal(engine.needsSmallerStep, false);
  await engine.dispatch({ type: "check" });
  assert.equal(engine.needsSmallerStep, true);
  assert.match(renderScreen(engine), new RegExp(T.smallerStep));
  await engine.dispatch({ type: "show" });
  assert.equal(engine.run.mode, "do", "no demonstration before the student is stuck");
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  assert.equal(engine.run.stuck, false, "help step 4 alone is not stuck");
  await engine.dispatch({ type: "check" });
  assert.equal(engine.run.stuck, true);
  const html = renderScreen(engine);
  assert.ok(html.includes(T.think) && html.includes(T.show));
});

test("a task with a question is finished only by the right answer", async () => {
  const s = await new Student().start(), { engine } = s;
  await s.goTo("uitleg-pwd");
  assert.equal(renderScreen(engine).includes(T.check), false, "the answer is the check");
  await s.answerWrong();
  assert.equal(engine.run.mode, "do");
  assert.match(renderScreen(engine), new RegExp(`${T.notRight}.*${T.yourAnswer}`, "s"), "the answer stands right above the feedback about it");
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  await engine.dispatch({ type: "choice", option: 0 });
  assert.equal(engine.run.mode, "do", "a help option is not an answer");
  await s.answerRight();
  assert.equal(engine.run.mode, "done");
  assert.match(renderScreen(engine), new RegExp(`${T.right}.*${T.yourQuestion}.*${T.yourAnswer}`, "s"), "the question has left the screen, so the feedback repeats it");
  await engine.dispatch({ type: "restore" });
  assert.equal(engine.run.mode, "do", "after restoring the question is open again");
});

test("restore brings back the start of the step and keeps progress", async () => {
  const s = await new Student().start();
  await s.goTo("oefenen-mkdir");
  await s.type("mkdir verkeerd");
  await s.engine.dispatch({ type: "restore" });
  assert.equal(s.engine.state!.folders.includes("verkeerd"), false);
  assert.equal(s.engine.moment.notice, T.restored);
});

test("every screen is safe HTML and announces changes", async () => {
  const s = await new Student().start();
  await s.goTo("oefenen-mkdir");
  await s.type("mkdir a&b");
  assert.equal(renderScreen(s.engine).includes("a&b"), false);
  assert.match(announcement(s.engine), /a&b/);
});

test("each screen has one picture called \"De afbeelding\", next to the text about it", async () => {
  const s = await new Student().start(), { engine } = s;
  const titles = () => [...renderScreen(engine).matchAll(/<figcaption>(.*?)<\/figcaption>/g)].map((m) => m[1]);
  await s.goTo("oefenen-mkdir");
  assert.deepEqual(titles(), [T.pictureAfter, T.pictureNow]);
  await engine.dispatch({ type: "check" });
  const open = renderScreen(engine), at = (text: string) => { assert.ok(open.includes(text), text); return open.indexOf(text); };
  assert.ok(at(T.pictureNow) < at(T.notYet) && at(T.notYet) < at(T.check), "the picture, the message and the button stand together");
  await finishTask(s);
  assert.deepEqual(titles(), [T.pictureNow, T.pictureBefore]);
  assert.match(renderScreen(engine), new RegExp(`${T.done}(?:(?!<h[123]).)*</section><figure><figcaption>${T.pictureNow}`, "s"), "nothing stands between the text and the picture");
});

test("on every screen the button to go on is at the bottom, next to the previous button", async () => {
  const look = (s: Student) => {
    const html = renderScreen(s.engine), nav = html.slice(html.indexOf("<nav")), body = html.slice(html.indexOf('<div class="screen"'), html.indexOf("<nav"));
    assert.doesNotMatch(body, new RegExp(`id="(?:continue|next|demo)"|>(?:${T.next}|${T.previous})</button>`));
    const ids = [...nav.matchAll(/<button[^>]*? id="([^"]+)"/g)].map((m) => m[1]!);
    assert.ok(ids.length <= 2 && (ids.length < 2 || ids[0] === "previous"), ids.join());
    return ids;
  };
  const s = await new Student({ sectionId: "terminal" }).start(), { engine } = s;
  look(s);
  await engine.dispatch({ type: "next" });
  await engine.dispatch({ type: "startCheck" });
  while (engine.startItem) {
    look(s);
    await engine.dispatch({ type: "skipItem" });
    if (engine.moment.item) await engine.dispatch({ type: "nextItem" });
  }
  assert.deepEqual(look(s), ["previous", "next"], "the result of the start check");
  const own = await new Student().start();
  await own.goTo("oefenen-mkdir");
  await own.getStuck();
  await own.engine.dispatch({ type: "show" });
  assert.deepEqual(look(own), ["previous", "demo"]);
  own.engine.own.run = { ...own.engine.run, mode: "do", place: { phase: "quiz" } };
  await own.engine.dispatch({ type: "goto", phase: "quiz" });
  assert.deepEqual(look(own), ["previous"]);
  await own.answerRight();
  assert.deepEqual(look(own), ["previous", "continue"]);
});

test("an answer counts only when the step is really done: a need can ask for a state", async () => {
  const s = await new Student().start();
  await s.goTo("uitleg-pwd");
  const { task } = s.engine, own = task!.needs;
  task!.needs = [{ state: { folderExists: "video" }, text: "Maak eerst de map." }];
  try {
    await s.answerRight();
    assert.equal(s.engine.moment.need, "Maak eerst de map.");
    assert.equal(s.engine.run.mode, "do");
    await s.type("mkdir video");
    await s.answerRight();
    assert.equal(s.engine.run.mode, "done");
  } finally { task!.needs = own; }
});

test("the next question of a challenge starts without a sign, because the feedback is about the previous one", async () => {
  const s = await new Student().start(), task = les.challenges[0]!;
  await s.goTo(task.id);
  await finishTask(s);
  for (let i = 0; s.engine.run.mode === "questions"; i++) {
    const options = /<ol class="options">.*?<\/ol>/s.exec(renderScreen(s.engine))![0];
    assert.doesNotMatch(options, /✓|↻/, `question ${i + 1}`);
    await s.answerRight();
  }
  assert.equal(s.engine.run.mode, "done");
});

test("a message that the task asks for is explained, but it is not a failed attempt", async () => {
  const command = { program: "x", verb: "maak", args: [], exit: 1, messages: ["Error: x"] };
  for (const expected of [undefined, true] as const) {
    const rule = { id: "verwacht", message: "Error: x", meaning: "Dit hoort zo.", firstStep: "Lees de melding.", ...(expected ? { expected } : {}) };
    const s = await new Student({ course: { ...course, errors: [rule] } }).start(), { engine } = s;
    await s.goTo("oefenen-mkdir");
    for (let i = 0; i < 2; i++) await engine.folderChanged([command]);
    assert.match(renderScreen(engine), /Dit hoort zo\./);
    assert.equal(engine.needsSmallerStep, !expected);
  }
});

test("a code block with the id of a box draws that box in the explanation, and other code stays code", async () => {
  const [zone] = config.zones, first = { ...les.explanation[0]!, text: `Uitleg.\n\n\`\`\`${zone!.id} Zo <b>staat het er\na.md\n\`\`\`\n\n\`\`\`js\nlet a;\n\`\`\`` };
  const s = await new Student({ course: { ...course, sections: [course.sections[0]!, { ...course.sections[1]!, section: { ...les, explanation: [first, ...les.explanation.slice(1)] } }] } }).start();
  await s.goTo(first.id);
  const html = renderScreen(s.engine);
  assert.match(html, /<figcaption>Zo &lt;b&gt;staat het er<\/figcaption><svg/);
  assert.ok(html.includes(">a.md<") && html.includes("let a;"));
});
