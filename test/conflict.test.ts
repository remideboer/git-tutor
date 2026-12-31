// Section 6: how a merge conflict starts, and how to solve or stop it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describePicture, renderPicture } from "../src/core/picture.ts";
import { buildPrompt } from "../src/core/socratic.ts";
import { conflicts, Student } from "./sections.ts";

const start = (options = {}) => new Student({ sectionId: "conflicten", tracked: true, ...options }).start();

test("messages during a merge are explained", async () => {
  const s = await start();
  const seen = async (task: string, ...lines: string[]) => { await s.goTo(task); for (const line of lines) await s.act(line); return s.engine.moment.error?.id; };
  assert.equal(await seen("uitleg-conflict", "git merge laat"), "merge-conflict");
  assert.equal(await seen("uitleg-conflict", "git merge --abort"), "niets-te-stoppen");
  assert.equal(await seen("uitleg-conflict-afmaken", 'git commit -m "Klaar"'), "commit-met-conflict");
  assert.equal(await seen("uitleg-conflict-afmaken", "git add feest.md", "git commit"), "commit-zonder-m");
  assert.equal(await seen("uitleg-conflict-afmaken", "git add feest.md", "git merge laat"), "merge-nog-niet-klaar");
  assert.equal(await seen("oefenen-merge-stoppen", "git merge folder"), "merge-al-bezig");
  assert.equal(await seen("oefenen-merge-stoppen", "git switch folder"), "wisselen-tijdens-merge");
  assert.equal(await seen("oefenen-merge-stoppen", "git checkout folder"), "checkout-tijdens-merge");
});

test("a conflict that the task asks for is not a failed attempt", async () => {
  const s = await start();
  await s.goTo("uitleg-conflict");
  await s.type("git merge laat");
  assert.equal(s.engine.run.failures, 0);
  await s.type("git merge laat");
  assert.equal(s.engine.run.failures, 1, "another message still counts");
});

test("the lesson says what happened with the conflict", async () => {
  const s = await start();
  await s.goTo("uitleg-conflict");
  await s.type("git merge laat");
  assert.deepEqual(s.engine.moment.changes, ["Er is een merge conflict in feest.md."]);
  await s.type("git merge --abort");
  assert.deepEqual(s.engine.moment.changes, ["De merge is gestopt."]);
  await s.goTo("uitleg-conflict-afmaken");
  await s.type("git add feest.md");
  assert.deepEqual(s.engine.moment.changes, ["feest.md heeft geen merge conflict meer.", "De wijziging in feest.md staat nu in de staging area."]);
  await s.type('git commit -m "Klaar"');
  assert.ok(s.engine.moment.changes.includes("Er is een nieuwe merge-commit met het bericht: Klaar."));
});

test("adding a file with the signs in it is noticed", async () => {
  const s = await start();
  await s.goTo("oefenen-knoppen");
  await s.type("git add logo.md");
  await s.engine.dispatch({ type: "check" });
  assert.match(s.engine.moment.notYet!, /staat klaar, maar in het bestand staan nog tekens/);
});

test("the picture marks the file and the merge, in words too", () => {
  const picture = { working: ["a.md", "b.md"], conflicts: ["b.md"], merging: true, staged: [], branch: "main", branches: { main: ["m", "k"], x: ["x", "k"] } };
  assert.equal(renderPicture(picture).match(/\(conflict\)<\/tspan>/g)?.length, 2, "once in each shape of the picture");
  assert.match(describePicture(picture).join(" "), /Er is een merge conflict in b\.md\. Het samenvoegen is nog niet klaar\./);
  assert.doesNotMatch(describePicture({ ...picture, conflicts: [], merging: false }).join(" "), /conflict|nog niet klaar/);
});

test("the model hears about the conflict, but not the text of the file", async () => {
  const s = await start();
  await s.goTo("oefenen-knoppen");
  const prompt = buildPrompt({ section: conflicts, task: s.engine.task!, state: s.engine.state!, commands: [], helpShown: 0, turns: [] });
  assert.match(prompt, /Er is een merge bezig\. Bestanden met een conflict: logo\.md\./);
  assert.doesNotMatch(prompt, /<<<<<<< HEAD\n/);
});
