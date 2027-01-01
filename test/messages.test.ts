// Section 4: the message of a commit has a type and a clear description.
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderScreen } from "../src/core/render.ts";
import { tasksUntilOpen } from "../src/core/progress.ts";
import { messageForm, typeOf, writtenByGit } from "../src/subject/messages.ts";
import { course } from "./helpers.ts";
import { Student } from "./sections.ts";

const at = async (task: string, sectionId = "berichten") => { const s = await new Student({ sectionId }).start(); await s.goTo(task); return s; };

test("the form of a message follows Conventional Commits", () => {
  const forms = {
    good: ["feat: voeg plan toe", "fix(menu): x", "feat!: x", "docs(a b)!: x", "Fix: x", "chore: x", "feat:  x"],
    otherType: ["feature: voeg plan toe", "nieuw: x"],
    noColon: ["feat voeg plan toe", "fix", "feat(menu) x", "feat x: y"],
    noSpace: ["feat:voeg plan toe", "feat : voeg plan toe", "feat:", "docs :x"],
    noType: ["voeg plan toe", "features zijn leuk", ": x", "fixed knop", "", "voeg toe: feat"],
  };
  for (const [form, messages] of Object.entries(forms)) for (const m of messages) assert.equal(messageForm(m), m === "voeg toe: feat" ? "noType" : form, m);
  assert.deepEqual(["FEAT: x", "feature: x", "x"].map(typeOf), ["feat", undefined, undefined]);
  assert.deepEqual(["Merge branch 'a'", 'Revert "feat: x"', "Merge de lijsten"].map(writtenByGit), [true, true, false]);
});

test("each mistake in the form gets its own explanation", async () => {
  const s = await at("uitleg-feat"), seen = new Set<string>();
  for (const message of ["voeg plattegrond toe", "feature: voeg toe", "feat voeg toe", "feat:voeg toe", "docs: voeg toe"]) {
    await s.goTo("uitleg-feat");
    await s.type(`git commit -m "${message}"`);
    assert.equal(s.engine.taskProgress!.done, false, message);
    await s.engine.dispatch({ type: "check" });
    const text = s.engine.moment.notYet;
    assert.ok(text, message);
    seen.add(text);
  }
  assert.equal(seen.size, 5);
});

test("a message without quotation marks gets the known explanation", async () => {
  const s = await at("uitleg-feat");
  await s.type("git commit -m feat: voeg plattegrond toe");
  assert.match(renderScreen(s.engine), /aanhalingstekens/);
});

test("later sections accept a message without a type, and show the form once more", async () => {
  const s = await at("uitleg-commit-op-branch", "branches");
  await s.act("edit regels.md: Bij regen: pak een kaart.");
  await s.type('git commit -am "Regen"');
  assert.equal(s.engine.taskProgress!.done, true);
  assert.ok(s.engine.moment.changes!.some((c) => c.includes("Het bericht Regen heeft nog niet de vorm")));
  await s.goTo("uitleg-commit-op-branch");
  await s.act("edit regels.md: Bij regen: pak een kaart.");
  await s.type('git commit -am "feat: voeg regen toe"');
  assert.ok(!s.engine.moment.changes!.some((c) => c.includes("de vorm")));
});

test("before this section nothing is said about the form", async () => {
  const s = await at("oefenen-wijzigen", "basis");
  await s.act("edit notities.md: x");
  await s.type('git commit -am "Les 2"');
  assert.ok(!s.engine.moment.changes!.some((c) => c.includes("de vorm")));
});

test("a student who had already started with branches keeps that section open", async () => {
  const index = course.sections.findIndex((s) => s.id === "branches"), s = await new Student({ sectionId: "remote" }).start();
  const progress = structuredClone(s.engine.progress);
  assert.ok(tasksUntilOpen(course, index, progress) > 0);
  progress.opened = ["branches"];
  assert.equal(tasksUntilOpen(course, index, progress), 0);
});
