// Every exercise with the real programs: a correct, an incorrect and an alternative solution.
// The solutions of your own subject are in test/cases.ts.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { toTree } from "../../src/core/folder.ts";
import { cases, checkAfter, exceptions, solveFollowUp } from "../cases.ts";
import { course, finished, problems, Student } from "../helpers.ts";
import { terminalCases } from "./terminal-cases.ts";

// A section on a website needs an imitated website, so the subject tests it itself.
const sections = course.sections.flatMap(({ section }) => (section && !section.service ? section : []));
const all = sections.flatMap((s) => [...s.explanation, ...s.practice, ...s.challenges].map((task) => ({ task, sectionId: s.id })));
const CASES = { ...(sections.some((s) => s.id === "terminal") ? terminalCases : {}), ...cases };

test("lesson content has no problems", () => assert.deepEqual(problems, []));
test("every exercise has test cases", () => assert.deepEqual(all.map(({ task }) => task.id).sort(), Object.keys(CASES).sort()));

for (const { task, sectionId } of all) {
  const student = (tracked = true) => new Student({ sectionId, tracked }).start();
  describe(task.id, { concurrency: true }, () => {
    test("correct solution", async () => {
      const s = await student();
      await s.goTo(task.id);
      assert.equal(finished(s), false, "must not be finished at the start");
      for (const step of task.demo) {
        assert.equal(finished(s), false, "must not be finished before the last step");
        if (step.command) await s.type(step.command);
        else { await s.sandbox.runDemoStep(step); await s.engine.folderChanged(); }
        if (s.engine.openNote) await s.noteRight();
      }
      if (task.ask) {
        assert.equal(finished(s), false, "looking alone does not finish the task");
        await s.answerRight();
      }
      assert.equal(finished(s), true);
      if (task.after?.tree) assert.deepEqual(toTree(s.engine.state!, s.folder), { tree: task.after.tree, here: task.after.here });
      else if (task.after) checkAfter(s, task);
    });

    if (!exceptions.answerWithoutAction.includes(task.id) && (task.ask || task.note)) test("the right answer does not count before the steps are done", async () => {
      const s = await student();
      await s.goTo(task.id);
      if (task.note) {
        await s.noteRight();
        assert.ok(s.engine.openNote && s.engine.moment.need, "the note needs the action");
        await s.satisfy(task.note.needs);
        await s.noteRight();
        assert.equal(s.engine.openNote, undefined);
      }
      if (!task.ask) return;
      await s.answerRight();
      assert.equal(finished(s), false);
      assert.ok(s.engine.moment.need);
      assert.equal(s.engine.moment.feedback, undefined, "says nothing about the answer yet");
      assert.equal(s.engine.taskProgress!.done, false);
    });

    test("incorrect solution gives a specific explanation", async () => {
      const s = await student();
      await s.goTo(task.id);
      for (const line of CASES[task.id]!.incorrect) await s.act(line);
      assert.equal(finished(s), false);
      await s.engine.dispatch({ type: "check" });
      assert.equal(finished(s), false);
      const texts = task.diagnose.map((d) => d.text);
      // Looking leaves no trace, so there the feedback on the answer is the explanation.
      if (texts.length) assert.ok(texts.includes(s.engine.moment.notYet!), `got: ${s.engine.moment.notYet}`);
      else assert.ok(task.ask);
    });

    test("alternative solution", async () => {
      const s = await student();
      await s.goTo(task.id);
      for (const line of CASES[task.id]!.alternative) await s.act(line);
      assert.equal(finished(s), true);
    });

    test("demonstration and similar exercise", async () => {
      const s = await student();
      const { engine } = s;
      await s.goTo(task.id);
      await s.getStuck();
      await engine.dispatch({ type: "show" });
      for (let i = 0; i <= task.demo.length; i++) await engine.dispatch({ type: "demoNext" });
      assert.equal(engine.run.mode, "followUp");
      // The similar exercise uses the same actions with its own files.
      const files = [...JSON.stringify(task.setup).matchAll(/"path":"([^"]+)"/g)].map((m) => m[1]!);
      const others = [...JSON.stringify(task.followUp.setup).matchAll(/"path":"([^"]+)"/g)].map((m) => m[1]!);
      assert.equal(others.some((f) => files.includes(f)), false, "needs other files");
      for (const [i, step] of task.followUp.steps.entries()) {
        assert.equal(engine.run.step, i);
        await s.answerWrong();
        assert.equal(engine.run.questionAnswered, false);
        await s.answerRight();
        assert.equal(engine.run.step, i, `step ${i} must need an action`);
        if (step.ask || step.note) {
          assert.ok(step.needs ?? step.note?.needs, "needs an action before the answer");
          await (step.note ? s.noteRight() : s.answerRight());
          assert.equal(engine.run.step, i, "the right answer does not count before the action");
          assert.ok(engine.moment.need);
          await s.satisfy(step.needs ?? step.note?.needs);
        }
        if (step.note) {
          await s.act("wrong note");
          assert.equal(engine.run.step, i);
          await s.noteRight();
          continue;
        }
        if (step.ask) {
          await s.answerWrong();
          assert.equal(engine.run.step, i, "a wrong answer does not finish the step");
          await s.answerRight();
          continue;
        }
        if ("folderExists" in step.check!) {
          await s.sandbox.runDemoStep({ command: `mkdir ${step.check.folderExists}`, explain: "" });
          await engine.folderChanged();
          continue;
        }
        await solveFollowUp(s, task, i);
      }
      assert.equal(engine.run.mode, "done");
      assert.equal(engine.taskProgress!.done, true);
      assert.ok(engine.taskProgress!.helpSteps.includes(6));
      assert.equal(engine.own.challengeAchieved, false, "a demonstrated challenge does not count as independent");
    });
  });
}
