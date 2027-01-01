// Section 8: taking back a change with restore, revert and reset.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describePicture, renderPicture } from "../src/core/picture.ts";
import { renderScreen } from "../src/core/render.ts";
import { fillHashes } from "../src/subject/git.ts";
import { Student, undoing } from "./sections.ts";

const start = () => new Student({ sectionId: "herstellen", tracked: true }).start();

test("messages about undoing are explained", async () => {
  const s = await start();
  const seen = async (task: string, ...lines: string[]) => { await s.goTo(task); for (const line of lines) await s.act(line); return s.engine.moment.error?.id; };
  assert.equal(await seen("uitleg-restore", "git restore"), "restore-zonder-bestand");
  assert.equal(await seen("uitleg-restore", "git restore kampp.md"), "restore-onbekend");
  assert.equal(await seen("uitleg-revert", "git revert --no-edit 1234567"), "revert-onbekend");
  assert.equal(await seen("uitleg-revert", "git revert"), "revert-zonder-hash");
  assert.equal(await seen("oefenen-proef-weg", "git revert --no-edit {hash2}"), "revert-conflict");
  assert.equal(await seen("oefenen-niet-in-commit", "git revert --no-edit {hash1}"), "revert-met-wijziging");
  assert.equal(await seen("uitleg-reset-hard", "git reset --hard 1234567"), "hash-onbekend");
  assert.equal(await seen("uitleg-reset-hard", "git reset --hart {hash2}"), "optie-status");
  assert.equal(await seen("uitleg-reset-hard", "git reset --hard kamp.md"), "reset-met-bestand");
});

test("after a reset of a shared commit, git push is refused and git pull brings the commit back", async () => {
  const s = await start();
  await s.goTo("uitleg-gedeelde-commit");
  await s.type("git reset --hard {hash2}");
  assert.equal(s.engine.now.fetched?.length, 1, "the shared commit gets an open circle");
  await s.type("git push");
  assert.equal(s.engine.moment.error?.id, "push-geweigerd-na-reset");
  await s.type("git pull");
  assert.equal(s.engine.state!.commits[0]!.message, "feat: kies maandag");
});

test("the lesson says which commit left the branch and where the change went", async () => {
  const s = await start(), after = async (option: string) => { await s.goTo(`uitleg-reset-${option}`); await s.type(`git reset --${option} {hash2}`); return s.engine.moment.changes; };
  const gone = "De commit met het bericht feat: kies soep hoort niet meer bij je branch.";
  assert.deepEqual(await after("soft"), [gone, "De wijziging in kamp.md staat nu in de staging area."]);
  assert.deepEqual(await after("mixed"), [gone, "kamp.md heeft een wijziging in de working directory."]);
  assert.deepEqual(await after("hard"), [gone]);
  await s.goTo("uitleg-restore");
  await s.type("git restore kamp.md");
  assert.deepEqual(s.engine.moment.changes, ["kamp.md staat niet meer in de working directory."]);
});

test("a text names a commit by its message, also after other commits have gone", async () => {
  const s = await start();
  for (const task of [...undoing.explanation, ...undoing.practice, ...undoing.challenges]) {
    await s.goTo(task.id);
    assert.doesNotMatch(renderScreen(s.engine), /\{hash/, task.id);
  }
  await s.goTo("oefenen-proef-weg");
  const first = s.engine.state!.commits[2]!.hash;
  assert.equal(fillHashes("{hash:feat: voeg robot toe} {hash3}", s.engine.state), `${first} ${first}`);
  await s.type("git reset --hard {hash2}");
  assert.equal(fillHashes("{hash:feat: voeg robot toe}", s.engine.state), first);
  assert.equal(fillHashes("{hash:feat: probeer vleugels}", s.engine.state), "hash");
});

test("the picture shows the hash of commits on the remote too", () => {
  const picture = { working: [], staged: [], commits: ["a"], hashes: ["1111111"], fetched: ["b"], fetchedHashes: ["2222222"], remote: ["b", "a"], remoteHashes: ["2222222", "1111111"] };
  assert.equal(renderPicture(picture).match(/class="hash"[^>]*>2222222/g)?.length, 4, "in two boxes, in both shapes of the picture");
  assert.match(describePicture(picture).join(" "), /Op de remote, met de nieuwste commit eerst: 2222222 b; 1111111 a\./);
});
