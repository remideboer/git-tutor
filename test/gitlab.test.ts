// The section about GitLab, with an imitated server and real Git over http. Nothing here needs a network.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { after, describe, test } from "node:test";
import { renderScreen } from "../src/core/render.ts";
import { run } from "../src/core/run.ts";
import { buildPrompt } from "../src/core/socratic.ts";
import type { Task } from "../src/core/types.ts";
import { answerGit, closes, toAddress } from "../src/subject/gitlab.ts";
import { subject } from "../src/subject/index.ts";
import { G } from "../src/subject/text.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { GitLabStudent, stopAll } from "./gitlab-student.ts";
import { course, finished, type Student } from "./helpers.ts";

const section = course.sections.find((s) => s.id === "gitlab")!.section!;
const tasks = [...section.explanation, ...section.practice, ...section.challenges];
after(stopAll);

const TOKEN = "web token: glpat-eerste-token";
const READY = [TOKEN, "web project: git-oefenen"];
const PUSHED = ["git push -u origin spelregels"];
const REQUEST = [...PUSHED, "web mr: spelregels"];
const WEEK = ["web issue: Zet het weekmenu online", "git switch -c weekmenu", "git add weekmenu.md", 'git commit -m "Menu"', "git push -u origin weekmenu", "web mr: weekmenu | Closes #{issue:Zet het weekmenu online}"];
const MENU = "write weekmenu.md: Maandag: soep\\nDinsdag: spaghetti\\nWoensdag: rijst\\n";
const HOURS = ["web issue: Zet de openingstijden online", "git switch -c openingstijden", "git add .", 'git commit -m "Tijden"', "git push -u origin openingstijden", "web mr: openingstijden | Closes #{issue:Zet de openingstijden online}"];
const TIMES = "write openingstijden.md: Maandag: 9 uur\\nVrijdag: 10 uur\\nZaterdag: 11 uur\\n";
const HOME = ["git switch main", "git pull"];

/** `before` brings GitLab in the situation that the earlier steps left. */
const CASES: Record<string, { before: string[]; correct: string[]; incorrect: string[]; alternative: string[] }> = {
  "uitleg-token": { before: [], correct: ["right answer"], incorrect: ["wrong answer"], alternative: ["wrong answer", "right answer"] },
  "uitleg-token-maken": { before: [], correct: [TOKEN], incorrect: [], alternative: ["web token: glpat-a | read_api", TOKEN] },
  "uitleg-project": { before: [TOKEN], correct: ["web project: git-oefenen"], incorrect: ["web project: git-oefenen | public"], alternative: ["web project: git-oefenen"] },
  "uitleg-clone-gitlab": { before: READY, correct: ["git clone {project}"], incorrect: ["git clone {project}x"], alternative: ["git clone {project} git-oefenen"] },
  "uitleg-issue": { before: READY, correct: ["web issue: Schrijf de spelregels"], incorrect: ["web issue: Spelregels"], alternative: ["web issue: schrijf de spelregels."] },
  "uitleg-push-branch": { before: READY, correct: PUSHED, incorrect: ["git push"], alternative: ["git push --set-upstream origin HEAD"] },
  "uitleg-merge-request": { before: [...READY, "git push origin main"], correct: REQUEST, incorrect: PUSHED, alternative: [...PUSHED, "web mr: spelregels | Mijn werk"] },
  "uitleg-closes": { before: [...READY, "web issue: Iets anders", "web issue: Schrijf de spelregels"], correct: [...REQUEST, "web edit: spelregels | Closes #{issue:Schrijf de spelregels}"], incorrect: [...REQUEST, "web edit: spelregels | Closes #1"], alternative: [...PUSHED, "web mr: spelregels | Fixes #{issue:Schrijf de spelregels}"] },
  "uitleg-review": { before: READY, correct: [...REQUEST, "edit spelregels.md: Einde: 11 uur", 'git commit -am "Einde"', "git push"], incorrect: [...REQUEST, "edit spelregels.md: Einde: 11 uur", 'git commit -am "Einde"'], alternative: ["edit spelregels.md: Einde: 11 uur", "git add .", 'git commit -m "x"', ...REQUEST] },
  "uitleg-samenvoegen-gitlab": { before: [...READY, "first uitleg-merge-request", ...REQUEST], correct: ["web merge: spelregels", ...HOME], incorrect: ["web merge: spelregels", "git switch main"], alternative: ["git switch main", "web merge: spelregels", "git fetch", "git merge"] },
  "oefenen-issue": { before: READY, correct: ["web issue: Zet de pauze in het schema"], incorrect: ["web issue: Pauze"], alternative: ["web issue: Pauze", "web issue: Zet de pauze in het schema"] },
  "oefenen-branch-delen": { before: READY, correct: ["git switch -c pauze", "git add pauze.md", 'git commit -m "Pauze"', "git push -u origin pauze"], incorrect: ["git add pauze.md", 'git commit -m "Pauze"', "git push"], alternative: ["git add .", 'git commit -m "Pauze"', "git push", "git checkout -b pauze", "git push -u origin HEAD"] },
  "oefenen-merge-request": { before: READY, correct: ["web issue: Maak een lijst met teams", "git push -u origin teams", "web mr: teams | Closes #{issue:Maak een lijst met teams}"], incorrect: ["web issue: Maak een lijst met teams", "git push -u origin teams", "web mr: teams"], alternative: ["git push -u origin teams", "web mr: teams", "web issue: Maak een lijst met teams", "web edit: teams | closes: #{issue:Maak een lijst met teams}"] },
  "oefenen-review": {
    before: READY, correct: ["git push -u origin prijzen", "web mr: prijzen", "write prijzen.md: Prijs 1: beker\\nPrijs 2: medaille\\nPrijs 3: lintje\\n", "git add prijzen.md", 'git commit -m "Review"', "git push"],
    incorrect: ["git push -u origin prijzen", "web mr: prijzen", "edit prijzen.md: Prijs 3: lintje", 'git commit -am "Half"', "git push"],
    alternative: ["git push -u origin prijzen", "web mr: prijzen", "edit prijzen.md: Prijs 3: lintje", 'git commit -am "Half"', "write prijzen.md: Prijs 1: beker\\nPrijs 2: medaille\\nPrijs 3: lintje\\n", 'git commit -am "Heel"', "git push"],
  },
  "oefenen-naar-main": { before: READY, correct: ["git push -u origin poster", "web mr: poster", "web merge: poster", ...HOME], incorrect: ["git push -u origin poster", "web mr: poster", "web merge: poster", "git switch main"], alternative: ["git push -u origin poster", "git switch main", "web mr: poster", "web merge: poster", "git pull"] },
  "oefenen-token": { before: READY, correct: ["web token: glpat-nieuw"], incorrect: ["web token: glpat-te-veel | api read_api write_repository"], alternative: ["web token: glpat-te-weinig | read_api", "web token: glpat-goed"] },
  "challenge-kantine": { before: READY, correct: [...WEEK, MENU, 'git commit -am "Review"', "git push", "web merge: weekmenu", ...HOME], incorrect: [...WEEK, "web merge: weekmenu", ...HOME], alternative: [MENU, ...WEEK, "web merge: weekmenu", ...HOME] },
  "challenge-bibliotheek": { before: READY, correct: [...HOURS, TIMES, 'git commit -am "Review"', "git push", "web merge: openingstijden", ...HOME], incorrect: [...HOURS, TIMES, 'git commit -am "Review"', "web merge: openingstijden", ...HOME], alternative: [TIMES, ...HOURS, "web merge: openingstijden", ...HOME] },
};

async function at(task: string, before = CASES[task]!.before): Promise<GitLabStudent> {
  const s = await new GitLabStudent().start();
  for (const line of before.filter((l) => !l.startsWith("git") && !l.startsWith("first"))) if (/^web (token|project|issue)/.test(line)) await s.act(line);
  const first = before.find((l) => l.startsWith("first "));
  if (first) { await s.goTo(first.slice(6)); for (const line of before.slice(before.indexOf(first) + 1)) await s.act(line); }
  await s.goTo(task);
  return s;
}
const all = async (s: GitLabStudent, lines: string[]) => { for (const line of lines) await s.act(line); };
const screen = (s: Student) => renderScreen(s.engine);

test("every task about GitLab has test cases", () => assert.deepEqual(tasks.map((t) => t.id).sort(), Object.keys(CASES).sort()));

for (const task of tasks) describe(task.id, { concurrency: true }, () => {
  const c = CASES[task.id]!;
  test("correct solution", async () => {
    const s = await at(task.id);
    const expected = screen(s).includes("Voorbeeld: zo is het na deze stap");
    const wanted = task.after && subject.picture.complete!(s.engine.task!.after!, s.engine.now, s.engine.run.before);
    assert.equal(expected, !!task.after && !["uitleg-token", "uitleg-closes", "oefenen-token"].includes(task.id));
    for (const line of c.correct) { assert.equal(finished(s), false, `finished before: ${line}`); await s.act(line); }
    assert.equal(finished(s), true, s.engine.moment.notYet);
    if (wanted) {
      const now = s.engine.now, names = (p: typeof now) => [p.branch, p.repository, p.commits?.length, p.gitlab!.token, p.gitlab!.missing,
        p.gitlab!.branches!.map((b) => b.name).sort(), p.gitlab!.issues!.map((i) => [i.title, !!i.closed]), p.gitlab!.requests!.map((r) => [r.branch, r.state ?? "open"])];
      // The steps of the explanation follow each other. Here some start without the work of the earlier step.
      if (!["uitleg-merge-request", "uitleg-closes", "uitleg-review", "uitleg-samenvoegen-gitlab"].includes(task.id)) assert.deepEqual(names(now), names(wanted), "the example shows the result");
    }
  });

  test("incorrect solution gives a specific explanation", async () => {
    const s = await at(task.id);
    await all(s, c.incorrect);
    assert.equal(finished(s), false);
    if (!task.diagnose.length) { assert.equal(s.engine.moment.feedback?.correct, false); return; }
    const refused = s.engine.moment.notYet;
    if (refused) assert.match(refused, /niet bewaard/);
    await s.engine.dispatch({ type: "check" });
    assert.equal(finished(s), false);
    assert.ok(s.engine.task!.diagnose.map((d) => d.text).includes(s.engine.moment.notYet!), `got: ${s.engine.moment.notYet}`);
  });

  test("alternative solution", async () => {
    const s = await at(task.id);
    await all(s, c.alternative);
    assert.equal(finished(s), true, s.engine.moment.notYet);
  });

  test("the demonstration changes nothing, and the same kind of task follows", async () => {
    const s = await at(task.id), { engine } = s;
    await s.getStuck();
    await engine.dispatch({ type: "show" });
    const before = (await s.server.web()).log && JSON.stringify(await s.sandbox.read());
    for (let i = 0; i < task.demo.length; i++) { await engine.dispatch({ type: "demoNext" }); assert.match(screen(s), new RegExp(`Stap ${i + 1} van ${task.demo.length}`)); }
    assert.equal(JSON.stringify(await s.sandbox.read()), before);
    await engine.dispatch({ type: "demoNext" });
    assert.equal(engine.run.mode, "followUp");
    // The example uses other names than the work of the student.
    for (const name of JSON.stringify(engine.task!.setup).match(/(?<="path":")\w+/g) ?? []) assert.doesNotMatch(JSON.stringify(task.demo), new RegExp(`\\b${name}\\b`));
    let todo = [...c.correct];
    for (const [i, step] of task.followUp.steps.entries()) {
      assert.equal(engine.run.step, i);
      await s.answerWrong();
      assert.equal(engine.run.questionAnswered, false);
      await s.answerRight();
      assert.equal(engine.run.step, i, `step ${i} must need an action`);
      assert.ok(step.hint);
      while (todo.length && engine.run.mode === "followUp" && engine.run.step === i) await s.act(todo.shift()!);
      // The next step starts with a question again, so what was done too early must still count.
    }
    assert.equal(engine.run.mode, "done", `left: ${todo}, step ${engine.run.step}`);
  });

  test("the picture is complete as text and in both shapes", async () => {
    const s = await at(task.id);
    for (const step of task.demo) {
      const lines = subject.picture.describe!(step.picture!).join(" ");
      for (const { title } of step.picture!.gitlab!.issues ?? []) assert.ok(lines.includes(title));
      assert.match(subject.picture.draw!(step.picture!, true), /^<svg class="picture narrow"/);
    }
    assert.doesNotMatch(screen(s), /undefined|\{ronde\}|\{nummer\}|\{issue|\{project\}/);
  });
});

test("a practice task that is done again uses other names", async () => {
  const s = await at("oefenen-branch-delen");
  await all(s, CASES["oefenen-branch-delen"]!.correct);
  await s.engine.dispatch({ type: "again" });
  assert.match(s.engine.task!.do.what, /pauze-2\.md/);
  assert.equal(finished(s), false);
  assert.deepEqual(s.engine.state!.working.map((f) => f.path), ["pauze-2.md"]);
  await all(s, ["git switch -c pauze-2", "git add .", 'git commit -m "Weer"', "git push -u origin pauze-2"]);
  assert.equal(finished(s), true);
  await s.engine.dispatch({ type: "restore" });
  assert.match(s.engine.task!.do.what, /pauze-3\.md/);
});

test("work on GitLab stays after restoring, and the step goes on from there", async () => {
  const s = await at("oefenen-review");
  await all(s, ["git push -u origin prijzen", "web mr: prijzen"]);
  assert.match(screen(s), /Zet onderaan een regel: <code>Prijs 3: lintje/);
  await s.engine.dispatch({ type: "restore" });
  assert.equal(s.engine.state!.gitlab!.current, "prijzen");
  assert.deepEqual([s.engine.state!.working.length, s.engine.state!.staged.length], [0, 0]);
  await all(s, CASES["oefenen-review"]!.correct.slice(2));
  assert.equal(finished(s), true);
});

test("the review appears only when there is a merge request", async () => {
  const s = await at("oefenen-review");
  assert.match(screen(s), /De review verschijnt hier/);
  assert.doesNotMatch(screen(s), /Zet onderaan een regel: <code>Prijs 3: lintje/);
});

test("a lost connection gives a recovery step and keeps what is known", async () => {
  const s = await at("oefenen-issue"), { problems } = G.service;
  await s.server.web({ down: true });
  await s.engine.dispatch({ type: "check" });
  assert.match(screen(s), new RegExp(problems.offline.text));
  assert.deepEqual(s.engine.state!.gitlab!.branches.map((b) => b.name), ["main"]);
  await s.server.web({ down: false });
  await s.server.web({ token: "glpat-tweede", revoke: "glpat-eerste-token" });
  await s.type("git pull");
  assert.match(s.engine.moment.error!.meaning, /Authentication failed/);
  assert.match(screen(s), new RegExp(problems.rejected.text));
  await s.connect("glpat-eerste-token");
  assert.equal(s.engine.moment.notYet, G.service.refused.rejected);
  await s.connect("glpat-tweede");
  assert.doesNotMatch(screen(s), new RegExp(G.service.problem));
  s.secret = undefined;
  await s.type("git pull");
  assert.match(s.engine.moment.error!.meaning, /nog geen token bewaard/);
});

test("starting without a connection leaves the folder empty, and connecting fills it", async () => {
  const s = await at("oefenen-issue");
  const secret = s.secret!;
  s.secret = undefined;
  await s.goTo("oefenen-branch-delen");
  assert.equal(s.engine.state!.repository, false);
  assert.deepEqual(fs.readdirSync(s.sandbox.env.practiceDir), []);
  assert.match(screen(s), new RegExp(G.service.problems.noToken.text));
  await s.connect(secret);
  assert.equal(s.engine.state!.repository, true);
  assert.ok("pauze.md" in s.engine.state!.workingFiles);
});

test("the token is in no file, screen, state or prompt, and the extension only reads", async () => {
  const s = await at("challenge-kantine"), { engine } = s;
  await all(s, CASES["challenge-kantine"]!.correct);
  const files = fs.readdirSync(s.sandbox.root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  for (const f of files) assert.ok(!fs.readFileSync(path.join(f.parentPath, f.name)).includes("glpat-"), f.name);
  const prompt = buildPrompt({ section, task: engine.task as Task, state: engine.state!, commands: [], helpShown: 4, turns: [] });
  assert.doesNotMatch(screen(s) + JSON.stringify(engine.state) + s.store.text + JSON.stringify(s.sandbox.env) + prompt, /glpat-/);
  assert.doesNotMatch(prompt, /student1|127\.0\.0\.1|Menu/);
  await s.server.web();
  const api = s.server.log.filter((l) => l.includes("/api/"));
  assert.ok(api.length > 20);
  assert.ok(api.every((l) => l.startsWith("GET ")) && !s.server.log.some((l) => l.includes("glpat-")));
});

test("without an answer Git stops, and no other program asks for a name or password", { skip: process.platform === "win32" }, async () => {
  const s = await at("oefenen-issue"), { root } = s.sandbox, program = path.join(root, "askpass.sh"), opened = path.join(root, "opened");
  fs.writeFileSync(program, `#!/bin/sh\ntouch "${opened}"\n`, { mode: 0o755 });
  const { stderr } = await run("git", ["clone", "http://localhost:" + new URL(s.server.address).port + "/student1/git-oefenen.git", "ander"],
    { cwd: s.sandbox.env.practiceDir, env: { ...process.env, SSH_ASKPASS: program, ...subject.variables(s.sandbox.env) } });
  assert.match(stderr, /could not read Username/);
  assert.equal(fs.existsSync(opened), false);
});

test("Git gets the token only for the own GitLab", () => {
  const own = { address: "https://gitlab.school.nl", secret: "geheim" };
  assert.match(answerGit("protocol=https\nhost=gitlab.school.nl\n", own), /password=geheim/);
  for (const other of ["protocol=https\nhost=gitlab.com\n", "protocol=http\nhost=gitlab.school.nl\n", "protocol=https\nhost=gitlab.school.nl.boef.nl\n", ""]) assert.equal(answerGit(other, own), "");
  assert.equal(answerGit("protocol=https\nhost=gitlab.school.nl\n", { ...own, secret: undefined }), "quit=1\n");
});

test("an address must be safe", () => {
  assert.equal(toAddress("gitlab.school.nl"), "https://gitlab.school.nl");
  assert.equal(toAddress(" https://gitlab.school.nl/groep/project/ "), "https://gitlab.school.nl");
  assert.equal(toAddress("https://school.nl/gitlab/", true), "https://school.nl/gitlab");
  assert.equal(toAddress("https://school.nl/gitlab/users/sign_in", true), "https://school.nl/gitlab");
  for (const bad of ["http://gitlab.school.nl", "gitlab", "javascript:alert(1)", "file:///etc", ""]) assert.equal(toAddress(bad), undefined, bad);
  assert.equal(toAddress("http://127.0.0.1:8080"), "http://127.0.0.1:8080");
});

test("without the right to make a project the lesson says what to ask, and then finds the project in a group", async () => {
  const s = await at("uitleg-project", []);
  await s.server.web({ mayCreate: false });
  await s.act("web token: glpat-eerste");
  await s.engine.dispatch({ type: "check" });
  assert.match(s.engine.moment.notYet!, /mag jij geen project maken.*Maintainer/);
  await s.server.web({ project: "git-oefenen", group: true });
  await s.engine.dispatch({ type: "check" });
  assert.equal(s.engine.moment.notYet, undefined);
  assert.match(s.engine.state!.gitlab!.project!.clone, /\/klas\/git-oefenen\.git$/);
  assert.ok(!JSON.stringify(s.engine.state).includes("Sam Student"));
  await s.goTo("uitleg-clone-gitlab");
  await s.type(subject.fill!("git clone {project}", s.engine.state));
  assert.equal(s.engine.state!.repository, true);
});

test("the address in use is on the screen, with a button to change it", async () => {
  const s = await at("uitleg-token", []), { texts } = subject.service!;
  assert.ok(screen(s).includes(s.server.address) && screen(s).includes(texts.changeAddress));
  s.sandbox.connection = async () => ({ address: undefined, secret: undefined });
  await s.engine.dispatch({ type: "connected" });
  assert.ok(screen(s).includes(texts.noAddress) && screen(s).includes(texts.enterAddress));
});

test("finds the issues that a merge request closes", () => {
  assert.deepEqual(closes("Closes #1"), [1]);
  assert.deepEqual(closes("fixes: #2, #3 and #4"), [2, 3, 4]);
  assert.deepEqual(closes("Zie #5"), []);
  assert.deepEqual(closes(null), []);
});

test("the explained lines are really printed", async () => {
  for (const [id, command] of [["uitleg-clone-gitlab", "git clone {project}"], ["uitleg-push-branch", "git push -u origin spelregels"]] as const) {
    const s = await at(id), { stdout, stderr } = await run("git", splitCommand(subject.fill!(command, s.engine.state)).slice(1), { cwd: path.join(s.sandbox.env.practiceDir, s.folder), env: { ...process.env, ...subject.variables(s.sandbox.env) } }), output = stdout + stderr, squeeze = (t: string) => t.replace(/\s+/g, " ").trim();
    for (const { line } of s.engine.task!.explainOutput!) if (line) assert.ok(squeeze(output).includes(squeeze(line)), output);
  }
});

test("the buttons open pages of the own server and project", async () => {
  const s = await at("uitleg-merge-request"), { pages } = subject.service!, { address } = s.server, project = `${address}/student1/git-oefenen`;
  assert.equal(pages.newRequest!.url(address, s.engine.state), `${project}/-/merge_requests/new`);
  await all(s, REQUEST);
  assert.equal(pages.newRequest!.url(address, s.engine.state), `${project}/-/merge_requests/new?merge_request%5Bsource_branch%5D=spelregels`);
  assert.equal(pages.request!.url(address, s.engine.state), `${project}/-/merge_requests/1`);
  assert.equal(pages.newIssue!.url(address, undefined), `${address}/projects/new#blank_project`);
});
