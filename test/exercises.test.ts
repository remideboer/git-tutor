// Every exercise with real Git: a correct, an incorrect and an alternative solution.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { toTree } from "../src/core/git.ts";
import { history, problems, section, Student, terminal } from "./helpers.ts";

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

const TERMINAL: typeof CASES = {
  "uitleg-pwd": { incorrect: ["wrong answer"], alternative: ["ls", "wrong answer", "right answer"] },
  "uitleg-ls": { incorrect: ["wrong answer"], alternative: ["ls", "right answer"] },
  "uitleg-cd": { incorrect: ["wrong answer"], alternative: ["cd foto", "right answer"] },
  "uitleg-tab": { incorrect: ["wrong answer"], alternative: ["cd ./vakantiefotos/", "right answer"] },
  "uitleg-terug": { incorrect: ["cd foto", "wrong answer"], alternative: ["cd foto", "cd ../foto", "cd ..", "right answer"] },
  "uitleg-mkdir": { incorrect: ["cd foto", "mkdir video"], alternative: ["cd foto", "mkdir ../video"] },
  "oefenen-ls": { incorrect: ["wrong answer"], alternative: ["ls", "right answer"] },
  "oefenen-pwd": { incorrect: ["cd planten", "wrong answer"], alternative: ["cd dieren", "right answer"] },
  "oefenen-cd": { incorrect: ["wrong answer"], alternative: ["ls school", "right answer"] },
  "oefenen-terug": { incorrect: ["cd links", "wrong answer"], alternative: ["cd rechts", "right answer"] },
  "oefenen-mkdir": { incorrect: ["mkdir week1"], alternative: ["cd vakken/taal", "mkdir week1"] },
  "challenge-website": { incorrect: ["mkdir kleuren", "mkdir logo"], alternative: ["mkdir website/beeld/logo", "cd website/stijl", "mkdir kleuren"] },
  "challenge-band": { incorrect: ["cd band", "cd muziek", "mkdir demo", "mkdir zomer"], alternative: ["cd band/optredens", "mkdir zomer", "cd ../muziek", "mkdir demo"] },
};
const HISTORY: typeof CASES = {
  "uitleg-status": { incorrect: ["wrong answer"], alternative: ["git status --short", "right answer"] },
  "uitleg-verschil": { incorrect: ["wrong answer"], alternative: ["git diff reis.md", "right answer"] },
  "uitleg-klaar": { incorrect: ["git status", "right answer"], alternative: ["git add .", "git status", "right answer"] },
  "uitleg-log": { incorrect: ["wrong answer"], alternative: ["git log --oneline", "right answer"] },
  "uitleg-hash": { incorrect: ["wrong answer"], alternative: ["git log", "right answer"] },
  "uitleg-commit-bekijken": { incorrect: ["git show {hash2}", "wrong answer"], alternative: ["git show", "right answer"] },
  "oefenen-nieuw-bestand": { incorrect: ["wrong answer"], alternative: ["git status -s", "right answer"] },
  "oefenen-verschil": { incorrect: ["git status", "wrong answer"], alternative: ["git diff training.md", "right answer"] },
  "oefenen-klaar-bekijken": { incorrect: ["git diff", "wrong answer"], alternative: ["git diff --cached", "right answer"] },
  "oefenen-log": { incorrect: ["wrong answer"], alternative: ["git log --reverse", "right answer"] },
  "oefenen-speuren": { incorrect: ["git show {hash1}", "wrong answer"], alternative: ["git log -p", "right answer"] },
  "oefenen-eerst-kijken": { incorrect: ["git add .", 'git commit -m "Alles"'], alternative: ['git commit -m "Rooster" rooster.md'] },
  "challenge-winkel": {
    incorrect: ["write prijzen.md: Appel: 1,00\\nBrood: 3,00\\nKaas: 5,50\\n", 'git commit -am "Alles"'],
    alternative: ["git log -p", "write prijzen.md: Kaas: 5,50\\nAppel: 1,00\\nBrood: 3,00\\n", 'git commit -m "Prijs" prijzen.md'],
  },
  "challenge-museum": {
    incorrect: ["write tijden.md: Zondag: 12 uur\\n", "git add tijden.md", 'git commit -m "Regel weg"'],
    alternative: ["write tijden.md: Zaterdag: 10 uur\\nZondag: 12 uur\\nMaandag: gesloten\\n", "git stage tijden.md", 'git commit -m "Tijd"'],
  },
};
Object.assign(CASES, TERMINAL, HISTORY);

const tasks = [section, terminal, history].flatMap((s) => [...s.explanation, ...s.practice, ...s.challenges]);
const finished = (s: Student) => s.engine.run.mode === "done" || s.engine.run.mode === "questions";

test("lesson content has no problems", () => assert.deepEqual(problems, []));
test("every exercise has test cases", () => assert.deepEqual(tasks.map((t) => t.id).sort(), Object.keys(CASES).sort()));

for (const task of tasks) {
  const sectionId = task.id in TERMINAL ? "terminal" : task.id in HISTORY ? "geschiedenis" : "basis";
  const student = () => new Student({ sectionId }).start();
  describe(task.id, { concurrency: true }, () => {
    test("correct solution", async () => {
      const s = await student();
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
      if (task.after?.tree) assert.deepEqual(toTree(s.engine.state!, s.folder), { tree: task.after.tree, here: task.after.here });
      else if (task.after) {
        assert.deepEqual(s.engine.state!.staged.map((f) => f.path), task.after.staged);
        assert.deepEqual(s.engine.state!.working.map((f) => f.path), task.after.working);
      }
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
      const target = [...new Set(others)];
      for (const [i, step] of task.followUp.steps.entries()) {
        assert.equal(engine.run.step, i);
        await s.answerWrong();
        assert.equal(engine.run.questionAnswered, false);
        await s.answerRight();
        assert.equal(engine.run.step, i, `step ${i} must need an action`);
        if (step.ask) {
          await s.answerWrong();
          assert.equal(engine.run.step, i, "a wrong answer does not finish the step");
          await s.answerRight();
          continue;
        }
        if ("folderExists" in step.check!) {
          await s.sandbox.runDemoStep({ command: `mkdir ${step.check.folderExists}`, explain: "" });
          await engine.repositoryChanged();
          continue;
        }
        const all = JSON.stringify(step.check);
        const last = i === task.followUp.steps.length - 1 || !/fileStaged|filePending|isRepository/.test(all);
        if (/isRepository/.test(all)) await s.type("git init");
        else if (step.do.openFile && "workingFileContains" in step.check!) await s.replace(step.do.openFile, `${step.check.workingFileContains.text}\n`);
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
