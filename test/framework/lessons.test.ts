// Do the texts of the lessons match what the student really sees? For every section, with the real programs.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Section } from "../../src/core/types.ts";
import { config } from "../../src/subject/config.ts";
import { subject } from "../../src/subject/index.ts";
import { exceptions, sameOutput } from "../cases.ts";
import { terminalFreshStart } from "./terminal-cases.ts";
import { course, realOutput, Student } from "../helpers.ts";

const fresh = [...terminalFreshStart, ...exceptions.freshStart];
const lines = (text: string, s: Student) => text.trimEnd().split("\n")
  .map((line) => sameOutput((subject.fill?.(line, s.engine.state) ?? line).replaceAll("{toolpad}", s.engine.folderPath("tool")))).filter((line) => line !== undefined);

/** Everything that the student can see of the folder: the files, the folders and the picture. */
async function visible(s: Student, section: Section) {
  const state = await s.sandbox.read(), { workingFiles, folders } = state;
  if (section.picture === "folders") return { workingFiles, folders };
  const picture = subject.picture.of(state, section.picture);
  return { workingFiles, folders, picture: subject.picture.key?.(picture) ?? picture };
}

for (const { section } of course.sections) if (section && !section.service) describe(section.id, { concurrency: true }, () => {
  const start = () => new Student({ sectionId: section.id, tracked: true }).start();

  test("each explanation step starts in the end state of the previous step", async () => {
    const s = await start();
    for (const [i, task] of section.explanation.entries()) {
      const before = await visible(s, section);
      await s.sandbox.build(task.setup);
      if (i > 0 && !fresh.includes(task.id)) assert.deepEqual(await visible(s, section), before, task.id);
      const state = await s.sandbox.read();
      for (const step of task.demo) await s.sandbox.runDemoStep({ ...step, ...(step.command ? { command: subject.fill?.(step.command, state) ?? step.command } : {}) });
    }
  });

  // Output of the terminal itself differs per shell. The texts about it have a mark, and test/framework/terminal.test.ts checks them.
  const shown = [...section.explanation, ...section.practice].filter((t) => (t.example ?? t.explainOutput)?.some((x) => !x.shell) && t.demo.some((d) => config.programs.includes(d.command?.split(" ")[0] ?? "")));
  if (shown.length) test("the example and the explained lines are really printed", async () => {
    const s = await start();
    for (const task of shown) {
      await s.goTo(task.id);
      const outputs: string[] = [];
      for (const step of task.demo) {
        if (config.programs.includes(step.command?.split(" ")[0] ?? "")) outputs.push(realOutput(s, step.command!));
        else if (step.command) await s.type(step.command);
        else await s.sandbox.runDemoStep(step);
      }
      const real = outputs.map((text) => lines(text, s));
      for (const { text, shell } of task.example ?? []) if (!shell) assert.ok(real.some((r) => JSON.stringify(r) === JSON.stringify(lines(text, s))), `${task.id}: the example is not the whole output of one command\n${text}\nReal:\n${outputs.join("\n")}`);
      for (const { line, shell } of task.explainOutput ?? []) if (line && !shell) {
        for (const l of lines(line, s)) assert.ok(real.flat().some((r) => r.trim() === l.trim()), `${task.id}: ${line}\nReal:\n${outputs.join("\n")}`);
      }
    }
  });
});
