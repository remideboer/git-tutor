import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { runGit } from "../src/core/git.ts";
import { Sandbox } from "../src/core/sandbox.ts";
import { TraceReader } from "../src/core/trace.ts";
import { temporaryFolder } from "./helpers.ts";

const SETUP = [{ init: true as const }, { write: { path: "a.md", text: "a\n" } }, { stage: "a.md" }, { commit: "A" }];

/** Windows: the short 8.3 name, such as GIT-TU~1. Other systems: a link. */
function otherSpelling(folder: string): string {
  if (process.platform === "win32") return execFileSync("cmd", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: folder, encoding: "utf8" }).trim();
  const link = path.join(temporaryFolder(), "link");
  fs.symlinkSync(folder, link);
  return link;
}

test("refuses a folder that already holds other files", async () => {
  const root = temporaryFolder();
  fs.writeFileSync(path.join(root, "mine.txt"), "keep");
  await assert.rejects(new Sandbox(root).create());
  assert.deepEqual(fs.readdirSync(root), ["mine.txt"]);
});

test("refuses to build without the marker", async () => {
  const s = new Sandbox(path.join(temporaryFolder(), "s"));
  await s.create();
  await s.build(SETUP);
  fs.rmSync(path.join(s.root, ".git-tutor-sandbox"));
  await assert.rejects(s.build([]));
  assert.ok(fs.existsSync(path.join(s.env.practiceDir, "a.md")));
});

test("never touches another repository through a link", async () => {
  const s = new Sandbox(path.join(temporaryFolder(), "s"));
  await s.create();
  const other = temporaryFolder();
  fs.writeFileSync(path.join(other, "work.txt"), "keep");
  fs.rmSync(s.env.practiceDir, { recursive: true });
  fs.symlinkSync(other, s.env.practiceDir, "junction");
  await assert.rejects(s.build(SETUP));
  assert.deepEqual(fs.readdirSync(other), ["work.txt"]);
});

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

test("recognises the practice folder in every spelling, and no other folder", async () => {
  const base = temporaryFolder();
  const s = new Sandbox(path.join(base, "s"));
  const own = s.env.practiceDir;
  const is = async (...folders: string[]) => (await s.practiceFolders(folders)).length > 0;
  assert.equal(await is(own), true, "the folder does not exist yet");
  assert.equal(await is(path.join(base, "missing")), false);
  await s.create();
  await s.build([{ write: { path: "sub/a.md", text: "a" } }]);
  const link = path.join(temporaryFolder(), "link");
  fs.symlinkSync(own, link, "junction");
  const sameName = path.join(temporaryFolder(), path.basename(own));
  fs.mkdirSync(sameName);

  assert.equal(await is(own), true);
  assert.equal(await is(own + path.sep), true);
  assert.equal(await is(link), true, "link");
  assert.equal(await is(path.join(otherSpelling(base), "s", path.basename(own))), true, "other spelling");
  if (process.platform === "win32") assert.equal(await is(own.toUpperCase()), true, "case");
  assert.deepEqual(await s.practiceFolders([sameName, link]), [link], "one of several folders");
  assert.equal(await is(), false, "no open folder");
  for (const other of [s.root, path.join(own, "sub"), sameName, `${own}2`]) assert.equal(await is(other), false, other);
});

test("blocks paths outside the practice folder and programs other than git", async () => {
  const s = new Sandbox(path.join(temporaryFolder(), "s"));
  await s.create();
  await assert.rejects(s.build([{ write: { path: "../x.md", text: "" } }]));
  await assert.rejects(s.runDemoStep({ command: "rm -rf .", explain: "" }));
});

test("reads file names with spaces and accents", async () => {
  const s = new Sandbox(path.join(temporaryFolder(), "s"));
  await s.create();
  await s.build([...SETUP, { write: { path: "mijn idee\u00ebn.md", text: "x" } }]);
  assert.deepEqual((await s.read()).working, [{ path: "mijn idee\u00ebn.md", status: "new" }]);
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
