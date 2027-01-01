// Only what is special about Git. The framework itself is tested in test/framework.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { renderScreen } from "../src/core/render.ts";
import { gitVariables } from "../src/subject/git.ts";
import { redact, type TutorModel } from "../src/core/socratic.ts";
import { config } from "../src/subject/config.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { renderPicture } from "../src/core/picture.ts";
import { T } from "../src/core/text.ts";
import { G } from "../src/subject/text.ts";
import { runGit } from "../src/subject/git.ts";
import { TraceReader } from "../src/subject/trace.ts";
import { Sandbox } from "../src/core/sandbox.ts";
import { course, finished, finishTask, temporaryFolder } from "./helpers.ts";
import { section, Student } from "./sections.ts";

test("after a command the screen explains what Git really prints", async () => {
  const s = await new Student().start();
  const variable = /[0-9a-f]{7}|\b(?:main|master)\b|\S*\/oefenmap\/\.git\//g;
  const same = (text: string) => text.replace(variable, "*").trim();
  for (const task of section.explanation.filter((t) => t.explainOutput)) {
    await s.goTo(task.id);
    const [program, ...args] = splitCommand(task.demo[0]!.command!);
    const output = execFileSync(program!, args, { cwd: s.sandbox.env.practiceDir, encoding: "utf8", env: { ...process.env, ...gitVariables(s.sandbox.env) } });
    const real = output.split("\n").map(same).filter(Boolean);
    assert.deepEqual(task.explainOutput!.filter((l) => l.line).map((l) => same(l.line!.replace("{toolpad}", s.engine.folderPath("tool")))), real, task.id);
    await s.engine.folderChanged();
    const html = renderScreen(s.engine);
    assert.ok(html.includes(T.output), task.id);
    assert.equal(html.includes(T.outputNothing), real.length === 0, task.id);
  }
  assert.deepEqual(section.explanation.filter((t) => t.demo[0]!.command && !t.explainOutput), [], "every command is explained");
});

test("practice tasks explain the signs in the real commit output", async () => {
  const s = await new Student().start();
  const cwd = s.sandbox.env.practiceDir;
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...gitVariables(s.sandbox.env) } });
  const same = (text: string) => text.replace(/[0-9a-f]{7}|\b(?:main|master)\b/g, "*").trim();
  const tasks = section.practice.filter((t) => t.explainOutput);
  assert.deepEqual(tasks.map((t) => t.id), ["oefenen-klaarzetten", "oefenen-wijzigen"]);
  for (const task of tasks) {
    await s.goTo(task.id);
    let output = "";
    for (const step of task.demo) {
      if (step.write) fs.writeFileSync(path.join(cwd, step.write.path), step.write.text);
      else output += git(...splitCommand(step.command!).slice(1));
    }
    const real = output.split("\n").map(same);
    for (const { line } of task.explainOutput!) if (line) assert.ok(real.includes(same(line)), `${task.id}: ${line}`);
  }
  // A student who changes an existing line sees a minus sign too, so the text must explain it.
  await s.goTo("oefenen-wijzigen");
  await s.engine.dispatch({ type: "restore" });
  const notes = path.join(cwd, "notities.md");
  fs.writeFileSync(notes, fs.readFileSync(notes, "utf8").replace("moment.", "moment van je werk."));
  git("add", "notities.md");
  assert.match(git("commit", "-m", "x"), /1 insertion\(\+\), 1 deletion\(-\)/);
  assert.ok(tasks[1]!.explainOutput!.some((l) => l.meaning.includes("1 deletion(-)")));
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

test("a step that only looks at something shows one picture", async () => {
  const s = await new Student().start();
  await s.goTo("uitleg-git-map");
  const html = renderScreen(s.engine);
  assert.equal(html.match(/<figcaption>/g)?.length, 1);
  assert.ok(html.includes(G.pictureSameLook));
});

test("a picture has a narrow shape with the boxes below each other and room for a longer message", () => {
  const message = "feat: zet presentatie in de agenda";
  const [wide, narrow] = renderPicture({ working: ["a.md"], commits: [message] }).split(/(?=<svg)/) as [string, string];
  const places = (svg: string, side: string) => new Set([...svg.matchAll(new RegExp(`class="zone [^>]* ${side}="(\\d+)"`, "g"))].map((m) => m[1])).size;
  assert.deepEqual([places(wide, "x"), places(wide, "y")], [3, 1]);
  assert.deepEqual([places(narrow, "x"), places(narrow, "y")], [1, 3]);
  assert.ok(narrow.includes(`>${message}<`) && !wide.includes(`>${message}<`));
});

test("boxes that do not exist yet have no colour", () => {
  assert.equal(renderPicture({ repository: false, working: ["a.md"] }).match(/class="zone off"/g)?.length, 4, "two boxes, in the wide and in the narrow shape");
});

test("the questions of a challenge name the student's own files", async () => {
  const s = await new Student().start();
  await s.goTo("challenge-cafe");
  await finishTask(s);
  assert.equal(s.engine.run.mode, "questions");
  assert.match(renderScreen(s.engine), /menu\.md en prijzen\.md/);
});

test("the practice window shows .git", () => assert.deepEqual(config.workspaceSettings["files.exclude"], { "**/.git": false }));

/** Windows: the short 8.3 name, such as GIT-TU~1. Other systems: a link. */
function otherSpelling(folder: string): string {
  if (process.platform === "win32") return execFileSync("cmd", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: folder, encoding: "utf8" }).trim();
  const link = path.join(temporaryFolder(), "link");
  fs.symlinkSync(folder, link);
  return link;
}

test("does not use a repository above the practice folder", async () => {
  const parent = temporaryFolder();
  execFileSync("git", ["init", "-q"], { cwd: parent });
  const s = new Sandbox(path.join(parent, "s"));
  await s.create();
  await s.build([{ write: { path: "a.md", text: "a" } }]);
  assert.equal((await s.read()).repository, false);
  await assert.rejects(s.runDemoStep({ command: "git add a.md", explain: "" }));
});

test("does not use a repository above the practice folder when the path has another spelling", async () => {
  const parent = temporaryFolder();
  execFileSync("git", ["init", "-q"], { cwd: parent });
  const s = new Sandbox(path.join(otherSpelling(parent), "s"));
  await s.create();
  assert.notEqual((await runGit(s.env, ["rev-parse", "--show-toplevel"])).code, 0);
});

test("skips shell prompts and child processes in Git's log", () => {
  const line = (event: object) => `${JSON.stringify(event)}\n`;
  const reader = new TraceReader();
  const log = line({ event: "start", sid: "1", argv: ["git", "rev-parse"] }) + line({ event: "exit", sid: "1", code: 128 }) +
    line({ event: "start", sid: "2", argv: ["git", "commit", "-m", "x"] }) + line({ event: "start", sid: "2/3", argv: ["git", "gc"] }) +
    line({ event: "exit", sid: "2/3", code: 0 }) + line({ event: "exit", sid: "2", code: 0 });
  const half = log.length - 20;
  assert.deepEqual(reader.push(log.slice(0, half)), []);
  assert.deepEqual(reader.push(log.slice(half)).map((c) => c.verb), ["commit"]);
});

const at = async (sectionId: string, id: string, tracked: boolean) => {
  const s = await new Student({ sectionId, tracked }).start();
  await s.goTo(id);
  return s;
};

test("a command that failed does not count, and a text that is still open does", async () => {
  const s = await at("geschiedenis", "oefenen-speuren", true);
  await s.type("git show bestaatniet");
  await s.answerRight();
  assert.equal(finished(s), false);
  await s.engine.folderChanged([], [{ program: "git", verb: "show", args: ["abc1234"], exit: 0, messages: [] }]);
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

class FakeModel implements TutorModel {
  prompts: string[] = [];
  reply: () => Promise<string> = async () => "Waar staat je bestand nu?";
  ask(prompt: string): Promise<string> { this.prompts.push(prompt); return this.reply(); }
}

const settle = async (s: Student) => { await new Promise((r) => setTimeout(r, 20)); await s.engine.folderChanged(); };

async function stuckStudent(model?: FakeModel): Promise<Student> {
  const s = await new Student({ model }).start();
  await s.goTo("oefenen-klaarzetten");
  await s.getStuck();
  return s;
}

test("the prompt has the context but no personal data or tokens", async () => {
  const model = new FakeModel();
  const s = await stuckStudent(model);
  await s.type('git commit -m "Verslag van Sanne Jansen"');
  await s.type("git add sanne-jansen.md");
  await s.edit("sanne-jansen.md", "prive");
  await s.engine.dispatch({ type: "think" });
  await settle(s);
  await s.engine.dispatch({ type: "say", text: "Mail sanne@school.nl, token glpat-abc_123-xyz op https://gitlab.school.nl/sanne" });
  await settle(s);
  const prompt = model.prompts.at(-1)!;
  assert.doesNotMatch(prompt, /sanne|jansen|glpat|https?:/i);
  assert.match(prompt, /Leerdoel: /);
  assert.match(prompt, /working directory: lijst\.md/);
  assert.match(prompt, /git commit -m \(gaf een melding\)/);
  assert.match(prompt, /Gebruikte hulp: .+\|/);
  assert.equal(redact("glpat-abc_123"), "[verwijderd]");
});

test("no message in a picture of a lesson is cut off", () => {
  // The section about GitLab shows messages that GitLab writes, such as "Merge branch 'spelregels' into 'main'". Those are longer.
  const tasks = course.sections.flatMap(({ section: s }) => (s && !s.service ? [...s.explanation, ...s.practice, ...s.challenges] : [])).filter((t) => t.after);
  assert.ok(tasks.length > 50);
  assert.deepEqual(tasks.filter((t) => renderPicture(t.after!).includes("…")).map((t) => t.id), []);
});
