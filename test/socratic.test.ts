import assert from "node:assert/strict";
import { test } from "node:test";
import { renderScreen } from "../src/core/render.ts";
import { acceptQuestion, redact, type TutorModel } from "../src/core/socratic.ts";
import { T } from "../src/core/text.ts";
import { Student } from "./helpers.ts";

class FakeModel implements TutorModel {
  prompts: string[] = [];
  reply: () => Promise<string> = async () => "Waar staat je bestand nu?";
  ask(prompt: string): Promise<string> { this.prompts.push(prompt); return this.reply(); }
}

const settle = async (s: Student) => { await new Promise((r) => setTimeout(r, 20)); await s.engine.repositoryChanged(); };

async function stuckStudent(model?: FakeModel): Promise<Student> {
  const s = await new Student({ model }).start();
  await s.goTo("oefenen-klaarzetten");
  await s.getStuck();
  return s;
}

test("the model is called only when stuck and after the click", async () => {
  const model = new FakeModel();
  const s = await new Student({ model }).start();
  await s.goTo("oefenen-klaarzetten");
  await s.engine.dispatch({ type: "think" });
  await s.getStuck();
  assert.equal(model.prompts.length, 0);
  await s.engine.dispatch({ type: "think" });
  await settle(s);
  assert.equal(model.prompts.length, 1);
  assert.match(renderScreen(s.engine), /Waar staat je bestand nu\?/);
  assert.ok(renderScreen(s.engine).includes(T.show), "the demonstration stays available");
});

test("the dialogue ends after five turns with the demonstration", async () => {
  const model = new FakeModel();
  const s = await stuckStudent(model);
  await s.engine.dispatch({ type: "think" });
  for (let i = 0; i < 5; i++) {
    await settle(s);
    await s.engine.dispatch({ type: "say", text: "Ik weet het nog niet" });
  }
  await settle(s);
  assert.equal(model.prompts.length, 5);
  assert.equal(s.engine.run.mode, "demo");
  assert.equal(s.engine.moment.notice, T.dialogueEnded);
});

test("the dialogue ends as soon as the task succeeds, and a late reply is ignored", async () => {
  const model = new FakeModel();
  let answer: (text: string) => void = () => {};
  model.reply = () => new Promise((resolve) => { answer = resolve; });
  const s = await stuckStudent(model);
  await s.engine.dispatch({ type: "think" });
  await s.type("git add lijst.md");
  await s.type('git commit -m "Oplader"');
  assert.equal(s.engine.run.mode, "done");
  answer("Te laat?");
  await settle(s);
  assert.equal(s.engine.run.dialogue, undefined);
  assert.equal(s.engine.run.mode, "done");
});

test("without Copilot the demonstration starts with a calm explanation", async () => {
  const model = new FakeModel();
  model.reply = async () => { throw new Error("Quota exceeded"); };
  for (const m of [undefined, model]) {
    const s = await stuckStudent(m);
    await s.engine.dispatch({ type: "think" });
    await settle(s);
    assert.equal(s.engine.run.mode, "demo");
    assert.equal(s.engine.moment.notice, T.copilotUnavailable);
  }
});

test("a reply with a command, no question or two questions is replaced", async () => {
  assert.equal(acceptQuestion("Typ `git add lijst.md`. Lukt dat?"), undefined);
  assert.equal(acceptQuestion("Probeer het nog eens."), undefined);
  assert.equal(acceptQuestion("Wat zie je? En waarom?"), undefined);
  assert.equal(acceptQuestion("**Wat** zie je?"), "Wat zie je?");
  const model = new FakeModel();
  model.reply = async () => "Gebruik git commit -m \"x\", snap je?";
  const s = await stuckStudent(model);
  await s.engine.dispatch({ type: "think" });
  await settle(s);
  assert.equal(s.engine.run.dialogue![0]!.question, s.engine.task!.help.question);
});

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
