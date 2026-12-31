// Section 3: a remote on the student's own computer, and a teammate who also puts commits on it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { gitVariables } from "../src/core/git.ts";
import { describePicture, renderPicture } from "../src/core/picture.ts";
import { renderScreen, steps } from "../src/core/render.ts";
import { splitCommand } from "../src/core/sandbox.ts";
import { T } from "../src/core/text.ts";
import { remote, Student } from "./helpers.ts";

const start = (options = {}) => new Student({ sectionId: "remote", tracked: true, ...options }).start();

test("the explained lines are really printed by Git", async () => {
  const s = await start();
  // Hashes, sizes, times and the branch name differ. Git on Windows can write the same folder with another drive letter.
  const same = (text: string) => text.replaceAll("{gitpad}", s.engine.folderPath("git")).replace(/\b[0-9a-f]{7,40}\b|\b(?:main|master)\b/g, "*").replace(/\s+/g, " ").trim().toLowerCase();
  for (const task of [...remote.explanation, ...remote.practice].filter((t) => t.example)) {
    await s.goTo(task.id);
    let folder = s.sandbox.startFolder;
    const outputs: string[] = [];
    for (const step of task.demo) {
      const [program, ...args] = splitCommand(step.command!);
      if (program === "cd") { folder = args[0]!; continue; }
      const log = path.join(s.sandbox.root, "output.txt"), out = fs.openSync(log, "w");
      execFileSync(program!, args, { cwd: path.join(s.sandbox.env.practiceDir, folder), stdio: ["ignore", out, out], env: { ...process.env, ...gitVariables(s.sandbox.env) } });
      fs.closeSync(out);
      outputs.push(fs.readFileSync(log, "utf8"));
    }
    const real = outputs.join("\n").split("\n").map(same);
    // The lines about sending and counting appear only in a real terminal and differ per version.
    const shown = task.example![0]!.text.trimEnd().split("\n").filter((l) => !/objects|Delta|^Total|: Total/.test(l));
    for (const line of [...shown, ...(task.gitSays ?? []).flatMap((l) => l.line ?? [])]) assert.ok(real.includes(same(line)), `${task.id}: ${line}\n${real.join("\n")}`);
  }
});

test("a teammate puts a commit on the remote after the clone, only once", async () => {
  const s = await start();
  await s.goTo("challenge-festival");
  assert.equal(s.engine.state!.remote!.commits.length, 1);
  await s.type("git clone ../server/festival.git");
  assert.deepEqual(s.engine.now.remote, ["Voeg zaterdag toe", "Voeg vrijdag toe"]);
  assert.deepEqual(s.engine.now.commits, ["Voeg vrijdag toe"]);
  assert.ok(s.engine.moment.changes.some((l) => l.includes("Voeg zaterdag toe")));
  await s.type("cd festival");
  await s.type("git pull");
  await s.type("git status");
  assert.equal(s.engine.state!.remote!.commits.length, 2);
  await s.engine.dispatch({ type: "restore" });
  assert.equal(s.engine.state!.remote!.commits.length, 1);
  assert.equal(s.engine.state!.repository, false);
});

test("messages about the remote are explained", async () => {
  const s = await start();
  const seen = async (task: string, ...lines: string[]) => { await s.goTo(task); for (const line of lines) await s.act(line); return s.engine.moment.error?.id; };
  assert.equal(await seen("uitleg-clone", "git clone ../server/ries.git"), "clone-pad");
  assert.equal(await seen("uitleg-origin", "git clone ../server/reis.git"), "clone-bestaat-al");
  assert.equal(await seen("uitleg-origin", "git status"), "geen-repository-in-map");
  assert.equal(await seen("oefenen-eerst-pull", "edit taken.md: x", 'git commit -am "x"', "git push"), "push-geweigerd");
  assert.equal(await seen("oefenen-eerst-pull", "edit taken.md: x", 'git commit -am "x"', "git pull"), "pull-gestopt");
  assert.equal(await seen("oefenen-eerst-pull", "edit taken.md: x", "git pull"), "pull-gestopt");
});

test("the picture shows a fetched commit in another shape, and says it in words", async () => {
  const s = await start();
  await s.goTo("uitleg-fetch");
  await s.type("git fetch");
  assert.equal(renderPicture(s.engine.now).match(/class="commit repository fetched"/g)?.length, 2, "once in each shape of the picture");
  assert.match(describePicture(s.engine.now).join(" "), /Opgehaald, maar nog niet in je bestanden: Verander reis\./);
  assert.ok(renderScreen(s.engine).includes("Een open cirkel is een opgehaalde commit."));
  assert.doesNotMatch(renderScreen(s.engine), /\{gitpad\}/);
});

test("after a restart the lesson still knows the clone", async () => {
  const s = await start();
  await s.goTo("oefenen-push");
  await s.type("git status");
  await s.noteRight();
  const again = await start({ root: s.sandbox.root, store: s.store });
  assert.equal(again.sandbox.startFolder, "sport");
  assert.equal(again.engine.state!.commits.length, 3);
  again.folder = "sport";
  await again.type("git push");
  assert.equal(again.engine.run.mode, "done");
});

test("every instruction has one step on each line, in one paragraph", async () => {
  assert.equal(steps("Typ `git add a.md b. c`. Typ `x`. Zie je `:`? Druk op `q`. Klaar."), "Typ `git add a.md b. c`.\nTyp `x`.\nZie je `:`? Druk op `q`.\nKlaar.");
  const s = await start();
  await s.goTo("uitleg-origin");
  assert.match(renderScreen(s.engine), new RegExp(`<dt>${T.what}</dt><dd>Typ [^\\n]*<br>\\nTyp [^\\n]*<br>\\nBeantwoord de vraag\\.</dd>`));
});
