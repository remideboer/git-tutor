import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { announcement, renderScreen } from "../src/core/render.ts";
import { gitVariables } from "../src/core/git.ts";
import { goalStatus, levelOf, sectionStatus, tasksUntilOpen } from "../src/core/progress.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { renderPicture } from "../src/core/picture.ts";
import { T } from "../src/core/text.ts";
import type { Course } from "../src/core/types.ts";
import { course, MemoryStore, section, Student } from "./helpers.ts";

async function finishTask(s: Student): Promise<void> {
  for (const step of s.engine.task!.demo) {
    if (step.command) await s.type(step.command);
    else { await s.sandbox.runDemoStep(step); await s.engine.repositoryChanged(); }
  }
  if (s.engine.task!.ask) await s.answerRight();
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
  assert.match(renderScreen(engine), /Zelfstandig gelukt/);
});

test("progress and place survive a restart", async () => {
  const s = await new Student().start();
  await s.engine.dispatch({ type: "next" });
  for (let i = 0; i < 2; i++) {
    await finishTask(s);
    await s.engine.dispatch({ type: "next" });
  }
  await s.engine.dispatch({ type: "help" });
  await s.type("git add plan");
  const saved = s.store.text!;
  const store = new MemoryStore();
  store.text = saved;
  const later = await new Student({ root: s.sandbox.root, store }).start();
  assert.deepEqual(later.engine.run.place, { phase: "explain", index: 2 });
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

test("a task with a question is finished only by the right answer", async () => {
  const s = await new Student().start();
  const { engine } = s;
  await s.goTo("uitleg-git-map");
  const html = renderScreen(engine);
  assert.ok(html.includes(T.openExplorer) && html.includes('id="answer-0"'));
  assert.equal(html.includes(T.check), false, "the answer is the check");
  await s.answerWrong();
  assert.equal(engine.run.mode, "do");
  assert.equal(engine.moment.feedback!.correct, false);
  assert.match(renderScreen(engine), new RegExp(T.tryAnother));
  assert.match(renderScreen(engine), new RegExp(`${T.notRight}.*${T.yourAnswer}`, "s"), "the answer stands right above the feedback about it");
  assert.equal(renderScreen(engine).includes(T.yourQuestion), false, "the question itself is still on the screen");
  await s.answerWrong();
  assert.equal(engine.needsSmallerStep, true);
  for (let i = 0; i < 4; i++) await engine.dispatch({ type: "help" });
  await engine.dispatch({ type: "choice", option: 0 });
  assert.equal(engine.run.mode, "do", "a help option is not an answer");
  assert.equal((renderScreen(engine).match(/✓ /g) ?? []).length, 1, "only the chosen help option is marked");
  await s.answerWrong();
  assert.equal(engine.run.stuck, true);
  await s.answerRight();
  assert.equal(engine.run.mode, "done");
  assert.match(renderScreen(engine), new RegExp(`${T.right}.*${T.yourQuestion}.*${T.yourAnswer}`, "s"), "the question has left the screen, so the feedback repeats it");
  await engine.dispatch({ type: "restore" });
  assert.equal(engine.run.mode, "do", "after restoring the question is open again");
});

test("after a command the screen explains what Git really prints", async () => {
  const s = await new Student().start();
  const variable = /[0-9a-f]{7}|\b(?:main|master)\b|\S*\/oefenmap\/\.git\//g;
  const same = (text: string) => text.replace(variable, "*").trim();
  for (const task of section.explanation.filter((t) => t.gitSays)) {
    await s.goTo(task.id);
    const [program, ...args] = splitCommand(task.demo[0]!.command!);
    const output = execFileSync(program!, args, { cwd: s.sandbox.env.practiceDir, encoding: "utf8", env: { ...process.env, ...gitVariables(s.sandbox.env) } });
    const real = output.split("\n").map(same).filter(Boolean);
    assert.deepEqual(task.gitSays!.filter((l) => l.line).map((l) => same(l.line!.replace("{gitpad}", s.engine.folderPath("git")))), real, task.id);
    await s.engine.repositoryChanged();
    const html = renderScreen(s.engine);
    assert.ok(html.includes(T.gitSays), task.id);
    assert.equal(html.includes(T.gitSaysNothing), real.length === 0, task.id);
  }
  assert.deepEqual(section.explanation.filter((t) => t.demo[0]!.command && !t.gitSays), [], "every command is explained");
});

test("practice tasks explain the signs in the real commit output", async () => {
  const s = await new Student().start();
  const cwd = s.sandbox.env.practiceDir;
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...gitVariables(s.sandbox.env) } });
  const same = (text: string) => text.replace(/[0-9a-f]{7}|\b(?:main|master)\b/g, "*").trim();
  const tasks = section.practice.filter((t) => t.gitSays);
  assert.deepEqual(tasks.map((t) => t.id), ["oefenen-klaarzetten", "oefenen-wijzigen"]);
  for (const task of tasks) {
    await s.goTo(task.id);
    let output = "";
    for (const step of task.demo) {
      if (step.write) fs.writeFileSync(path.join(cwd, step.write.path), step.write.text);
      else output += git(...splitCommand(step.command!).slice(1));
    }
    const real = output.split("\n").map(same);
    for (const { line } of task.gitSays!) if (line) assert.ok(real.includes(same(line)), `${task.id}: ${line}`);
  }
  // A student who changes an existing line sees a minus sign too, so the text must explain it.
  await s.goTo("oefenen-wijzigen");
  await s.engine.dispatch({ type: "restore" });
  const notes = path.join(cwd, "notities.md");
  fs.writeFileSync(notes, fs.readFileSync(notes, "utf8").replace("moment.", "moment van je werk."));
  git("add", "notities.md");
  assert.match(git("commit", "-m", "x"), /1 insertion\(\+\), 1 deletion\(-\)/);
  assert.ok(tasks[1]!.gitSays!.some((l) => l.meaning.includes("1 deletion(-)")));
});

test("the next section opens after the practice tasks, with or without help", async () => {
  const twoSections: Course = { ...course, sections: [{ id: "basis", number: 1, title: "Basis", section }, { id: "x", number: 2, title: "X", section: { ...section, id: "x" } }] };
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

test("on every screen the button to go on is at the bottom, next to the previous button", async () => {
  const seen = new Set<string>();
  const look = (s: Student) => {
    const html = renderScreen(s.engine);
    const body = html.slice(html.indexOf('<div class="screen"'), html.indexOf("<nav"));
    const nav = html.slice(html.indexOf("<nav"));
    assert.doesNotMatch(body, new RegExp(`id="(?:continue|next|demo)"|>(?:${T.next}|${T.previous})</button>`));
    const ids = [...nav.matchAll(/<button[^>]*? id="([^"]+)"/g)].map((m) => m[1]!);
    assert.ok(ids.length <= 2 && (ids.length < 2 || ids[0] === "previous"), ids.join());
    ids.forEach((id) => seen.add(`${s.engine.run.place.phase} ${id}`));
    return ids;
  };
  const s = await new Student({ sectionId: "terminal" }).start();
  look(s);
  await s.engine.dispatch({ type: "next" });
  await s.engine.dispatch({ type: "startCheck" });
  const { engine } = s;
  while (engine.startItem) {
    look(s);
    await engine.dispatch({ type: "skipItem" });
    look(s);
    if (engine.moment.item) await engine.dispatch({ type: "nextItem" });
  }
  assert.deepEqual(look(s), ["previous", "next"], "the result of the start check");
  await engine.dispatch({ type: "startCheck" });
  const question = engine.startQuestion(engine.startItem!);
  await engine.dispatch({ type: "answer", option: question!.options.findIndex((o) => o.correct) });
  assert.deepEqual(look(s), ["previous", "continue"], "an answered item of the start check");

  const basis = await new Student().start();
  await basis.goTo("oefenen-commit");
  await basis.getStuck();
  await basis.engine.dispatch({ type: "show" });
  assert.deepEqual(look(basis), ["previous", "demo"]);
  basis.engine.own.run = { ...basis.engine.run, mode: "do", place: { phase: "quiz" } };
  await basis.engine.dispatch({ type: "goto", phase: "quiz" });
  assert.deepEqual(look(basis), ["previous"]);
  await basis.answerRight();
  assert.deepEqual(look(basis), ["previous", "continue"]);
});

test("each screen has one picture called \"De afbeelding\", next to the text about it", async () => {
  const s = await new Student().start();
  const { engine } = s;
  const titles = () => [...renderScreen(engine).matchAll(/<figcaption>(.*?)<\/figcaption>/g)].map((m) => m[1]);
  await s.goTo("uitleg-repository");
  assert.deepEqual(titles(), [T.pictureAfter, T.pictureNow]);
  await engine.dispatch({ type: "check" });
  const open = renderScreen(engine), at = (text: string) => { assert.ok(open.includes(text), text); return open.indexOf(text); };
  assert.ok(at(T.pictureNow) < at(T.notYet) && at(T.notYet) < at(T.check), "the picture, the message and the button stand together");
  await s.type("git init");
  await engine.dispatch({ type: "check" });
  assert.equal(engine.run.mode, "done");
  assert.deepEqual(titles(), [T.pictureNow, T.pictureBefore]);
  assert.match(renderScreen(engine), new RegExp(`${T.done}(?:(?!<h[123]).)*</section><figure><figcaption>${T.pictureNow}`, "s"), "nothing stands between the text and the picture");
});

test("a step that only looks at something shows one picture", async () => {
  const s = await new Student().start();
  await s.goTo("uitleg-git-map");
  const html = renderScreen(s.engine);
  assert.equal(html.match(/<figcaption>/g)?.length, 1);
  assert.ok(html.includes(T.pictureSameLook));
});

test("a picture has a narrow shape with the boxes below each other and room for a longer message", () => {
  const message = "Zet presentatie in de agenda";
  const [wide, narrow] = renderPicture({ working: ["a.md"], commits: [message] }).split(/(?=<svg)/) as [string, string];
  const places = (svg: string, side: string) => new Set([...svg.matchAll(new RegExp(`class="zone [^>]* ${side}="(\\d+)"`, "g"))].map((m) => m[1])).size;
  assert.deepEqual([places(wide, "x"), places(wide, "y")], [3, 1]);
  assert.deepEqual([places(narrow, "x"), places(narrow, "y")], [1, 3]);
  assert.ok(narrow.includes(`>${message}<`) && !wide.includes(`>${message}<`));
});
