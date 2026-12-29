// Every exercise with real Git: a correct, an incorrect and an alternative solution.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { problems, section, Student } from "./helpers.ts";

/** The correct solution is the demonstration from the lesson itself. */
const CASES: Record<string, { incorrect: string[]; alternative: string[] }> = {
  "uitleg-git-map": { incorrect: ["wrong answer"], alternative: ["git init", "right answer"] },
  "uitleg-commit": { incorrect: ["git commit"], alternative: ['git commit --message "Mijn plan"'] },
  "uitleg-staging": { incorrect: ["git add plan"], alternative: ["git add ."] },
  "uitleg-working-directory": { incorrect: ["git status"], alternative: ["edit plan.md: x", "git add -A"] },
  "uitleg-repository": { incorrect: ["git add plan.md"], alternative: ["git init ."] },
  "oefenen-commit": { incorrect: ["git commit -m Voeg taken toe"], alternative: ['git commit -a -m "Taken"'] },
  "oefenen-klaarzetten": { incorrect: ["git add lijst.md"], alternative: ['git commit -am "Oplader"'] },
  "oefenen-wijzigen": { incorrect: ["edit notities.md: x", 'git commit -m "x"'], alternative: ["edit notities.md: x", 'git commit -am "Les 2"'] },
  "oefenen-kiezen": { incorrect: ["git add .", 'git commit -m "Alles"'], alternative: ['git commit -m "Agenda" agenda.md'] },
  "oefenen-repository": { incorrect: ["git add gasten.md"], alternative: ["git init ."] },
  "oefenen-project": { incorrect: ['git commit -m "x"'], alternative: ["git init", "git add .", 'git commit -m "Start"'] },
  "challenge-cafe": {
    incorrect: ["git init", "edit prijzen.md: - Thee: 2", "git add .", 'git commit -m "Alles"'],
    alternative: ["edit prijzen.md: - thee 3", "git init", "git add menu.md prijzen.md", 'git commit -m "Menu"'],
  },
  "challenge-sportclub": {
    incorrect: ["git init", "git add teams.md trainingen.md", 'git commit -m "Zonder wijziging"'],
    alternative: ["edit trainingen.md: Dinsdag team B", "git init", "git add t*.md", "git add teams.md trainingen.md", 'git commit -m "Teams"'],
  },
};

const tasks = [...section.explanation, ...section.practice, ...section.challenges];
const finished = (s: Student) => s.engine.run.mode === "done" || s.engine.run.mode === "questions";

test("lesson content has no problems", () => assert.deepEqual(problems, []));
test("every exercise has test cases", () => assert.deepEqual(tasks.map((t) => t.id).sort(), Object.keys(CASES).sort()));

for (const task of tasks) {
  describe(task.id, { concurrency: true }, () => {
    test("correct solution", async () => {
      const s = await new Student().start();
      await s.goTo(task.id);
      assert.equal(finished(s), false, "must not be finished at the start");
      for (const step of task.demo) {
        assert.equal(finished(s), false, "must not be finished before the last step");
        if (step.command) await s.type(step.command);
        else { await s.sandbox.runDemoStep(step); await s.engine.repositoryChanged(); }
      }
      if (task.ask) {
        assert.equal(finished(s), false, "looking alone does not finish the task");
        await s.answerRight();
      }
      assert.equal(finished(s), true);
      if (task.after?.commits) assert.equal(s.engine.state!.commits.length, task.after.commits.length, "picture shows the right number of commits");
      if (task.after) {
        assert.deepEqual(s.engine.state!.staged.map((f) => f.path), task.after.staged);
        assert.deepEqual(s.engine.state!.working.map((f) => f.path), task.after.working);
      }
    });

    test("incorrect solution gives a specific explanation", async () => {
      const s = await new Student().start();
      await s.goTo(task.id);
      for (const line of CASES[task.id]!.incorrect) await s.act(line);
      assert.equal(finished(s), false);
      await s.engine.dispatch({ type: "check" });
      assert.equal(finished(s), false);
      assert.ok(task.diagnose.some((d) => d.text === s.engine.moment.notYet), `got: ${s.engine.moment.notYet}`);
    });

    test("alternative solution", async () => {
      const s = await new Student().start();
      await s.goTo(task.id);
      for (const line of CASES[task.id]!.alternative) await s.act(line);
      assert.equal(finished(s), true);
    });

    test("demonstration and similar exercise", async () => {
      const s = await new Student().start();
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
      const target = [...new Set(others)];
      for (const [i, step] of task.followUp.steps.entries()) {
        assert.equal(engine.run.step, i);
        await s.answerWrong();
        assert.equal(engine.run.questionAnswered, false);
        await s.answerRight();
        assert.equal(engine.run.step, i, `step ${i} must need an action`);
        const all = JSON.stringify(step.check);
        const last = i === task.followUp.steps.length - 1 || !/fileStaged|filePending|isRepository/.test(all);
        if (/isRepository/.test(all)) await s.type("git init");
        else if (step.do.openFile) await s.edit(step.do.openFile, "Nieuwe regel\n");
        else if (/headCommitFiles|fileCommitted/.test(all) && !/^\{"any"/.test(all) && last) await s.type('git commit -m "Klaar"');
        else await s.type(`git add ${target.filter((f) => new RegExp(`"${f}"`).test(all.replace(/\{"not":\{[^}]*\}\}/g, ""))).join(" ")}`);
      }
      assert.equal(engine.run.mode, "done");
      assert.equal(engine.taskProgress!.done, true);
      assert.ok(engine.taskProgress!.helpSteps.includes(6));
      assert.equal(engine.own.challengeAchieved, false, "a demonstrated challenge does not count as independent");
    });
  });
}
