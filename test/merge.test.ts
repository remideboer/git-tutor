// Section 6: merging branches and deleting them.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Picture } from "../src/core/types.ts";
import { renderScreen } from "../src/core/render.ts";
import { describePicture, renderPicture } from "../src/core/picture.ts";
import { branchRows } from "../src/subject/picture.ts";
import { G } from "../src/subject/text.ts";
import { Student } from "./sections.ts";

const start = (options = {}) => new Student({ sectionId: "mergen", tracked: true, ...options }).start();

test("messages about merging and deleting are explained", async () => {
  const s = await start();
  const seen = async (task: string, ...lines: string[]) => { await s.goTo(task); for (const line of lines) await s.act(line); return s.engine.moment.error?.id; };
  assert.equal(await seen("uitleg-merge", "git merge tee"), "merge-onbekend");
  assert.equal(await seen("uitleg-merge", "git merge"), "merge-zonder-naam");
  assert.equal(await seen("uitleg-merge-commit", "git merge cake -m"), "merge-zonder-bericht");
  assert.equal(await seen("uitleg-merge-commit", "git merge cake -m feat: voeg cake samen"), "merge-zonder-aanhalingstekens");
  assert.equal(await seen("oefenen-opruimen", "git branch -d level"), "branch-niet-samengevoegd");
  assert.equal(await seen("oefenen-opruimen", "git branch -d main"), "huidige-branch-verwijderen");
  assert.equal(await seen("oefenen-opruimen", "git branch -d geluit"), "branch-verwijderen-onbekend");
  assert.equal(await seen("challenge-park", "git merge main"), "merge-met-wijziging");
  assert.equal(await seen("oefenen-zelfde-bestand", "write broodje.md: Naam: Zon\\nBrood: wit\\nKaas: oud\\nSaus: rood\\nPrijs: 9 euro\\n", 'git commit -am "Duur"', "git merge prijs"), "merge-conflict");
  assert.equal(s.engine.state!.merging, true);
});

test("the lesson says what a merge changed", async () => {
  const s = await start();
  await s.goTo("uitleg-merge");
  await s.type("git merge thee");
  assert.deepEqual(s.engine.moment.changes, ["De commit met het bericht feat: voeg thee toe hoort nu ook bij main."]);
  await s.goTo("uitleg-merge-commit");
  await s.type('git merge cake -m "feat: samen"');
  assert.deepEqual(s.engine.moment.changes, ["De commit met het bericht feat: voeg cake toe hoort nu ook bij main.", "Er is een nieuwe merge-commit met het bericht: feat: samen."]);
});

test("a merge without -m does not open an editor", async () => {
  const s = await start();
  await s.goTo("uitleg-merge-commit");
  await s.type("git merge cake");
  // Older versions of Git add "into main".
  assert.match(s.engine.state!.commits[0]!.message, /^Merge branch 'cake'/);
});

test("the picture shows a merge commit with lines to both commits, also when the branch is gone", () => {
  const list = ["M", "b1", "a1", "k"], parents = { M: ["a1", "b1"], b1: ["k"] };
  for (const branches of [{ main: list }, { main: list, b: ["b1", "k"] }] as Record<string, string[]>[]) {
    const picture: Picture = { working: [], staged: [], branch: "main", branches, parents };
    assert.deepEqual(branchRows(picture).map((r) => [r.message, r.lane]), [["M", 0], ["b1", 1], ["a1", 0], ["k", 0]]);
    assert.match(describePicture(picture).join(" "), /De commit M is een merge-commit\. Hij bouwt verder op twee commits: a1 en b1\./);
    assert.ok(renderPicture(picture).includes("M"));
  }
});

test("only a picture with a merge commit has the note about two lines", async () => {
  const s = await start(), noted = () => renderScreen(s.engine).includes(G.mergeNote);
  await s.goTo("oefenen-samenvoegen");
  assert.ok(!noted());
  await s.goTo("uitleg-merge-commit");
  assert.ok(noted());
});

test("after a squash merge the changes are staged, and the message about -d names -D", async () => {
  const s = await start();
  await s.goTo("uitleg-squash");
  await s.type("git merge --squash ijs");
  assert.deepEqual(s.engine.state!.staged.map((f) => f.path), ["ijs.md"]);
  assert.equal(s.engine.state!.commits.length, 1);
  await s.type('git commit -m "feat: ijs"');
  await s.act("git branch -d ijs");
  assert.equal(s.engine.moment.error?.id, "branch-niet-samengevoegd");
  assert.match(s.engine.moment.error!.firstStep, /`-D` alleen na een squash merge/);
});
