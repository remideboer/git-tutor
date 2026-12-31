// Every exercise with real Git: a correct, an incorrect and an alternative solution.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { toTree } from "../src/core/git.ts";
import { renderScreen } from "../src/core/render.ts";
import { T } from "../src/core/text.ts";
import { branches, history, problems, remote, section, Student, terminal } from "./helpers.ts";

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
  "oefenen-pwd": { incorrect: ["cd planten", "wrong answer"], alternative: ["cd planten", "cd ../dieren", "right answer"] },
  "oefenen-cd": { incorrect: ["wrong answer"], alternative: ["ls school", "cd vrienden", "cd ../school", "right answer"] },
  "oefenen-terug": { incorrect: ["cd rechts", "ls", "right note"], alternative: ["cd links", "wrong note", "right note", "cd ../rechts", "right answer"] },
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
  "oefenen-klaar-bekijken": { incorrect: ["git diff", "wrong answer"], alternative: ["git diff --cached", "git diff drank.md", "right answer"] },
  "oefenen-log": { incorrect: ["wrong answer"], alternative: ["git log --reverse", "right answer"] },
  "oefenen-speuren": { incorrect: ["git show {hash1}", "wrong answer"], alternative: ["git log -p", "right answer"] },
  "oefenen-eerst-kijken": { incorrect: ["git diff", "right note", "git add .", 'git commit -m "Alles"'], alternative: ["git diff verslag.md", "right note", 'git commit -m "Rooster" rooster.md'] },
  "challenge-winkel": {
    incorrect: ["write prijzen.md: Appel: 1,00\\nBrood: 3,00\\nKaas: 5,50\\n", 'git commit -am "Alles"'],
    alternative: ["git log -p", "write prijzen.md: Kaas: 5,50\\nAppel: 1,00\\nBrood: 3,00\\n", 'git commit -m "Prijs" prijzen.md'],
  },
  "challenge-museum": {
    incorrect: ["write tijden.md: Zondag: 12 uur\\n", "git add tijden.md", 'git commit -m "Regel weg"'],
    alternative: ["write tijden.md: Zaterdag: 10 uur\\nZondag: 12 uur\\nMaandag: gesloten\\n", "git stage tijden.md", 'git commit -m "Tijd"'],
  },
};
const REMOTE: typeof CASES = {
  "uitleg-clone": { incorrect: ["git clone ../server/ries.git"], alternative: ["git clone ../server/reis.git reis"] },
  "uitleg-origin": { incorrect: ["git status", "right answer"], alternative: ["cd reis", "git status -sb", "right answer"] },
  "uitleg-push": { incorrect: ["git status"], alternative: ["git push origin HEAD"] },
  "uitleg-fetch": { incorrect: ["git pull"], alternative: ["git fetch origin"] },
  "uitleg-behind": { incorrect: ["wrong answer"], alternative: ["git status -sb", "right answer"] },
  "uitleg-pull": { incorrect: ["git fetch", "right answer"], alternative: ["git merge", "right answer"] },
  "oefenen-clone": { incorrect: ["git init", "right answer"], alternative: ["git clone ../server/muziek.git", "cd muziek", "right answer"] },
  "oefenen-push": { incorrect: ["wrong note", "git status", "right note"], alternative: ["git status", "right note", "git push --all"] },
  "oefenen-delen": { incorrect: ["edit boodschappen.md: Kaas", 'git commit -am "Kaas"'], alternative: ["edit boodschappen.md: Kaas", 'git commit -am "Kaas"', "git push origin HEAD"] },
  "oefenen-fetch": { incorrect: ["git status", "right answer"], alternative: ["git remote update", "git status -sb", "right answer"] },
  "oefenen-pull": { incorrect: ["git fetch", "right answer"], alternative: ["git fetch", "git merge", "right answer"] },
  "oefenen-eerst-pull": { incorrect: ["edit taken.md: Drinken: Lisa", 'git commit -am "Drinken"', "git push"], alternative: ["git fetch", "git merge", "edit taken.md: Drinken: Lisa", 'git commit -am "Drinken"', "git push"] },
  "challenge-festival": {
    incorrect: ["git clone ../server/festival.git", "cd festival", "edit programma.md: Zondag: jazz", 'git commit -am "Zondag"', "git push"],
    alternative: ["git clone ../server/festival.git", "cd festival", "git fetch", "git merge", "edit programma.md: Zondag: jazz", 'git commit -am "Zondag"', "git push"],
  },
  "challenge-krant": {
    incorrect: ["git clone ../server/krant.git", "cd krant", "git pull", "write artikelen.md: Pagina 3: puzzel", 'git commit -am "Puzzel"', "git push"],
    alternative: ["git clone ../server/krant.git", "cd krant", "git pull", "edit artikelen.md: Pagina 3: puzzel", 'git commit -am "Puzzel"', "git push origin HEAD"],
  },
};
const BRANCHES: typeof CASES = {
  "uitleg-branch": { incorrect: ["wrong answer"], alternative: ["git branch -v", "right answer"] },
  "uitleg-switch": { incorrect: ["git switch dier"], alternative: ["git checkout dieren"] },
  "uitleg-terug-naar-main": { incorrect: ["wrong answer"], alternative: ["git checkout main", "right answer"] },
  "uitleg-branch-maken": { incorrect: ["git switch weer"], alternative: ["git branch weer", "git switch weer"] },
  "uitleg-commit-op-branch": { incorrect: ["git switch main", "edit regels.md: x", 'git commit -am "Regen"'], alternative: ["edit regels.md: x", 'git commit -am "Regen"'] },
  "oefenen-branches-bekijken": { incorrect: ["wrong answer"], alternative: ["git status", "right answer"] },
  "oefenen-wisselen": { incorrect: ["git switch zomer", "wrong answer"], alternative: ["git checkout actie", "right answer"] },
  "oefenen-branch-maken": { incorrect: ["git branch kleuren"], alternative: ["git checkout -b kleuren"] },
  "oefenen-apart": { incorrect: ["edit recept.md: Extra: aardbei", 'git commit -am "Fruit"', "git switch -c fruit"], alternative: ["edit recept.md: Extra: aardbei", "git switch -c fruit", 'git commit -am "Fruit"'] },
  "oefenen-vanaf-main": { incorrect: ["git switch -c route"], alternative: ["git switch -c route main"] },
  "oefenen-eerst-bewaren": { incorrect: ["git switch main"], alternative: ['git commit -am "Yoga"', "git checkout main"] },
  "challenge-bakker": {
    incorrect: ["git switch -c koffie", "edit prijzen.md: Koffie: 2 euro", 'git commit -am "Koffie"', "git switch main"],
    alternative: ["git switch -c koffie main", "edit prijzen.md: Koffie: 2 euro", 'git commit -am "Koffie"', "git checkout main"],
  },
  "challenge-schoolfeest": {
    incorrect: ["git switch main"],
    alternative: ['git commit -am "Band"', "git switch -c snacks main", "edit feest.md: Snack: friet", 'git commit -am "Snack"'],
  },
};
Object.assign(CASES, TERMINAL, HISTORY, REMOTE, BRANCHES);

const tasks = [section, terminal, history, remote, branches].flatMap((s) => [...s.explanation, ...s.practice, ...s.challenges]);
const finished = (s: Student) => s.engine.run.mode === "done" || s.engine.run.mode === "questions";

test("lesson content has no problems", () => assert.deepEqual(problems, []));
test("every exercise has test cases", () => assert.deepEqual(tasks.map((t) => t.id).sort(), Object.keys(CASES).sort()));

for (const task of tasks) {
  const sectionId = task.id in TERMINAL ? "terminal" : task.id in HISTORY ? "geschiedenis" : task.id in REMOTE ? "remote" : task.id in BRANCHES ? "branches" : "basis";
  const student = (tracked = true) => new Student({ sectionId, tracked }).start();
  describe(task.id, { concurrency: true }, () => {
    test("correct solution", async () => {
      const s = await student();
      await s.goTo(task.id);
      assert.equal(finished(s), false, "must not be finished at the start");
      for (const step of task.demo) {
        assert.equal(finished(s), false, "must not be finished before the last step");
        if (step.command) await s.type(step.command);
        else { await s.sandbox.runDemoStep(step); await s.engine.repositoryChanged(); }
        if (s.engine.openNote) await s.noteRight();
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
        assert.deepEqual(s.engine.now.fetched ?? [], task.after.fetched ?? []);
        assert.equal(s.engine.now.remote?.length, task.after.remote?.length);
        assert.equal(s.engine.now.branch, task.after.branch);
        // The student makes up some messages, so those only have to be in the same place.
        const free = (list: Record<string, string[]> = {}) => Object.entries(list).map(([name, commits]) => [name, commits.length, commits.slice(1)]).sort();
        assert.deepEqual(free(s.engine.now.branches), free(task.after.branches));
      }
    });

    // The folder check in Basis is done in the Explorer, which the extension cannot see.
    if (task.id !== "uitleg-git-map" && (task.ask || task.note)) test("the right answer does not count before the steps are done", async () => {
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
      const target = [...new Set(others)];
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
          await engine.repositoryChanged();
          continue;
        }
        const all = JSON.stringify(step.check);
        if (sectionId === "remote") {
          const { remote: name } = s.sandbox, file = target.find((f) => all.includes(`"${f}"`));
          if (/upToDate/.test(all)) await s.type(engine.state!.repository ? "git pull" : `git clone ../server/${name}.git`);
          else if (/"fetched"/.test(all)) await s.type("git fetch");
          else if (/"pushed"/.test(all)) await s.type("git push");
          else if (step.do.openFile) await s.edit(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)?.[1] ?? "Nieuwe regel"}\n`);
          else { await s.type(`git add ${file}`); await s.type('git commit -m "Klaar"'); }
          continue;
        }
        if (sectionId === "branches") {
          const to = /"branch":"([^"]+)"/.exec(all)?.[1];
          if (step.do.openFile) await s.edit(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)![1]}\n`);
          else if (/branchFileContains|headCommitFiles/.test(all)) { await s.type(`git add ${target.find((f) => all.includes(`"${f}"`))}`); await s.type('git commit -m "Klaar"'); }
          else await s.type(engine.state!.branches!.list.some((b) => b.name === to) ? `git switch ${to}` : `git switch -c ${to}`);
          continue;
        }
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

describe("a step that was not done", () => {
  const at = async (sectionId: string, id: string, tracked: boolean) => {
    const s = await new Student({ sectionId, tracked }).start();
    await s.goTo(id);
    return s;
  };

  test("the lesson works when VS Code cannot tell the folder of the terminal", async () => {
    const s = await at("terminal", "oefenen-terug", false);
    await s.answerRight();
    assert.equal(finished(s), false, "the question comes after the note");
    await s.noteRight();
    await s.answerRight();
    assert.equal(finished(s), true);
  });

  test("the note accepts any order and form, and keeps only the text of the lesson", async () => {
    for (const text of ["stoel.md, lamp.md", "Lamp en Stoel", " lamp.md\tSTOEL.md ", "`lamp.md` `stoel.md`"]) {
      const s = await at("terminal", "oefenen-terug", true);
      await s.type("cd links");
      await s.engine.dispatch({ type: "note", text: "lamp.md en Kim" });
      assert.ok(s.engine.moment.noteWrong);
      await s.engine.dispatch({ type: "note", text });
      assert.equal(s.engine.openNote, undefined, text);
      assert.doesNotMatch(s.store.text!, /Kim|STOEL/);
    }
  });

  test("the picture hides the names until the student has found them", async () => {
    const s = await at("terminal", "oefenen-terug", true);
    const names = () => { const html = renderScreen(s.engine).split("<figure>").slice(1).join(""); return ["stoel.md", "kast.md"].map((n) => html.includes(n)); };
    assert.deepEqual(names(), [false, false]);
    assert.ok(!renderScreen(s.engine).includes(T.pictureAfter), "the end of part 2 is not the end of part 1");
    await s.type("cd links");
    await s.noteRight();
    assert.deepEqual(names(), [true, false], "the note shows the names in links");
    assert.match(renderScreen(s.engine), /Jouw notitie/);
    await s.type("cd ../rechts");
    await s.answerRight();
    assert.deepEqual(names(), [true, true]);
  });

  test("the request to do a step first goes away after the student moves", async () => {
    const s = await at("terminal", "oefenen-cd", true);
    await s.answerRight();
    assert.match(s.engine.moment.need!, /`oefenmap`.*`school`/);
    await s.type("cd school");
    assert.equal(s.engine.moment.need, undefined);
  });

  test("a command that failed does not count, and a text that is still open does", async () => {
    const s = await at("geschiedenis", "oefenen-speuren", true);
    await s.type("git show bestaatniet");
    await s.answerRight();
    assert.equal(finished(s), false);
    await s.engine.repositoryChanged([], [{ verb: "show", args: ["abc1234"], exit: 0, messages: [] }]);
    await s.answerRight();
    assert.equal(finished(s), true);
  });

  test("status counts only after the file is staged", async () => {
    const s = await at("geschiedenis", "uitleg-klaar", true);
    await s.type("git status");
    await s.type("git add reis.md");
    await s.answerRight();
    assert.equal(finished(s), false);
    await s.type("git status");
    await s.answerRight();
    assert.equal(finished(s), true);
  });

  test("a follow-up goes on when Git's log never arrives", async () => {
    const s = await at("geschiedenis", "uitleg-status", true);
    await s.getStuck();
    await s.engine.dispatch({ type: "show" });
    for (let i = 0; i < 2; i++) await s.engine.dispatch({ type: "demoNext" });
    for (let i = 0; i < 4; i++) await s.answerRight();
    assert.notEqual(s.engine.run.mode, "done");
    await s.answerRight();
    assert.equal(s.engine.run.mode, "done");
  });
});
