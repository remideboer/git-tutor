// The preparation about the terminal: start check, locks, texts per shell and the folder picture.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "node:test";
import { loadCourse } from "../../src/core/loader.ts";
import { describePicture, renderPicture } from "../../src/core/picture.ts";
import { allKnown, levelOf, loadProgress, tasksUntilOpen } from "../../src/core/progress.ts";
import { placeName, renderScreen, textFor } from "../../src/core/render.ts";
import { acceptQuestion, buildPrompt } from "../../src/core/socratic.ts";
import { T } from "../../src/core/text.ts";
import { course as realCourse, finished, MemoryStore } from "../helpers.ts";
import { course, files, les, Student, terminal } from "./fixture.ts";

const LES = 1;
const items = terminal.startCheck!.items;

async function atStartCheck(store?: MemoryStore): Promise<Student> {
  const s = await new Student({ sectionId: "terminal", store }).start();
  await s.engine.dispatch({ type: "next" });
  assert.equal(s.engine.run.place.phase, "check");
  return s;
}

async function answer(s: Student, right: boolean): Promise<void> {
  const { engine } = s;
  const item = engine.startItem!;
  if (item.check) {
    if (!right) return engine.dispatch({ type: "skipItem" });
    for (const line of ["cd project", "cd website", "mkdir css"]) await s.type(line);
  } else await engine.dispatch({ type: "answer", option: engine.startQuestion(item)!.options.findIndex((o) => !!o.correct === right) });
  await engine.dispatch({ type: "nextItem" });
}

const isOpen = (s: Student) => tasksUntilOpen(course, LES, s.engine.progress) === 0;

test("a student who knows the terminal opens section 1 with the start check alone", async () => {
  const s = await atStartCheck();
  assert.equal(isOpen(s), false);
  await s.engine.dispatch({ type: "startCheck" });
  for (const _ of items) await answer(s, true);
  assert.equal(allKnown(terminal, s.engine.own), true);
  assert.ok(isOpen(s) && s.engine.progress.opened.includes("les"));
  assert.ok(s.engine.progress.badges["eerste-map"]);
  assert.equal(levelOf(terminal, s.engine.own).level, 1);
  const html = renderScreen(s.engine);
  assert.match(html, /openSection&quot;,&quot;id&quot;:&quot;les/);
  assert.ok(html.includes(T.startPassed));

  // Doing the lessons anyway does not lock section 1 again.
  await s.engine.dispatch({ type: "learn" });
  assert.deepEqual(s.engine.run.place, { phase: "explain", index: 0 });
  assert.ok(isOpen(s));
  assert.equal(s.engine.places.filter((p) => p.phase === "explain").length, terminal.explanation.length);
});

test("a student who knows a part practises only the rest", async () => {
  const s = await atStartCheck();
  await s.engine.dispatch({ type: "startCheck" });
  for (const item of items) await answer(s, item.id !== "start-map"); // moving is also part of the last item
  assert.deepEqual(s.engine.own.known, ["plek", "kijken"]);
  assert.equal(isOpen(s), false);
  await s.engine.dispatch({ type: "next" });
  assert.equal(s.engine.task!.id, "uitleg-cd");
  assert.equal(placeName(s.engine), "Uitleg, stap 1 van 4");
  const seen: string[] = [];
  while (s.engine.run.place.phase !== "quiz") {
    seen.push(s.engine.task!.id);
    for (const step of s.engine.task!.demo) { await s.type(step.command!); if (s.engine.openNote) await s.noteRight(); }
    if (s.engine.task!.ask) await s.answerRight();
    assert.equal(s.engine.run.mode, "done");
    await s.engine.dispatch({ type: "next" });
  }
  assert.deepEqual(seen, ["uitleg-cd", "uitleg-tab", "uitleg-terug", "uitleg-mkdir", "oefenen-cd", "oefenen-terug", "oefenen-mkdir"]);
  assert.ok(isOpen(s));
});

test("the start check has no penalty: no attempts, a calm text and a new variant in the next round", async () => {
  const s = await atStartCheck();
  await s.engine.dispatch({ type: "startCheck" });
  const first = s.engine.startQuestion(items[0]!);
  await s.engine.dispatch({ type: "answer", option: first!.options.findIndex((o) => !o.correct) });
  assert.ok(renderScreen(s.engine).includes(T.startLater));
  await s.engine.dispatch({ type: "nextItem" });
  for (const _ of items.slice(1)) await s.engine.dispatch({ type: "skipItem" });
  assert.deepEqual([s.engine.own.known, s.engine.own.tasks], [[], {}]);
  assert.ok(renderScreen(s.engine).includes(T.startNone));
  await s.engine.dispatch({ type: "startCheck" });
  assert.notEqual(s.engine.startQuestion(items[0]!), first);
});

test("the folder task of the start check points to the place of the folder", async () => {
  const s = await atStartCheck();
  await s.engine.dispatch({ type: "startCheck" });
  for (const _ of items.slice(1)) await answer(s, true);
  await s.type("mkdir css");
  await s.engine.dispatch({ type: "check" });
  assert.match(s.engine.moment.notYet!, /niet in `website`/);
  await s.engine.dispatch({ type: "restore" });
  assert.equal(s.engine.state!.folders.includes("css"), false);
});

test("a running start check survives a restart", async () => {
  const s = await atStartCheck();
  await s.engine.dispatch({ type: "startCheck" });
  await answer(s, true);
  const later = await new Student({ sectionId: "terminal", store: s.store, root: s.sandbox.root }).start();
  assert.equal(later.engine.startItem!.id, items[1]!.id);
  assert.ok(later.engine.state!.folders.includes("foto"));
});

test("a student who already worked in section 1 keeps it open", () => {
  const store = new MemoryStore();
  const section = { tasks: {}, quiz: {}, challengeRuns: 0, challengeAchieved: false };
  store.text = JSON.stringify({ version: 2, sections: { les: section }, badges: {}, opened: [], current: "les" });
  assert.equal(tasksUntilOpen(course, LES, loadProgress(store)), 0);
});

test("switching between sections prepares the step again, with its own files", async () => {
  const first = await new Student().start();
  await first.engine.dispatch({ type: "next" });
  const { store, sandbox: { root } } = first, files = Object.keys(first.engine.state!.workingFiles);
  const other = await new Student({ sectionId: "terminal", store, root }).start();
  await other.goTo("uitleg-tab");
  assert.notDeepEqual(Object.keys(other.engine.state!.workingFiles), files);
  const back = await new Student({ store, root }).start();
  assert.equal(back.engine.section, les);
  assert.deepEqual(Object.keys(back.engine.state!.workingFiles), files);
});

test("the texts fit the terminal of the student", async () => {
  const s = await new Student({ sectionId: "terminal" }).start();
  const show = async (id: string, shell: "powershell" | "zsh" | "bash") => {
    await s.goTo(id);
    s.engine.shell = shell;
    const before = renderScreen(s.engine);
    for (const step of s.engine.task!.demo) { await s.type(step.command!); if (s.engine.openNote) await s.noteRight(); }
    if (s.engine.task!.ask) await s.answerRight();
    return before + renderScreen(s.engine);
  };
  for (const [shell, sign] of [["powershell", "&gt;"], ["zsh", "%"], ["bash", "$"]] as const) {
    const all = (await Promise.resolve(terminal.explanation.map((t) => t.id)).then(async (ids) => { let html = ""; for (const id of ids) html += await show(id, shell); return html; }));
    assert.ok(all.includes(`<code>${sign}</code>`), shell);
    assert.doesNotMatch(all, /\{teken\}|\{wacht\}|:::/);
    assert.equal(all.includes("d-----"), shell === "powershell", shell);
    assert.equal(all.includes("Cannot find path"), shell === "powershell", shell);
    assert.equal(all.includes("no such file or directory"), shell !== "powershell", shell);
  }
  assert.equal(textFor("zsh", "a\n::: powershell\nb\n:::\n::: zsh bash\nc\n:::\nd"), "a\nc\nd");
});

test("lesson files with Windows line endings give the same lessons", (t) => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-"));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const copy = path.join(temporary, "lessons");
  fs.cpSync(files, copy, { recursive: true });
  for (const file of fs.readdirSync(copy, { recursive: true, encoding: "utf8" }).filter((f) => /\.(?:md|yaml|svg)$/.test(f))) {
    const full = path.join(copy, file);
    fs.writeFileSync(full, fs.readFileSync(full, "utf8").replace(/\r?\n/g, "\r\n"));
  }
  assert.deepEqual(loadCourse(copy), loadCourse(files));
});

test("no lesson text uses an unknown shell or a loose marker", () => {
  for (const task of realCourse.sections.flatMap((s) => s.section ?? []).flatMap((s) => [...s.explanation, ...s.practice, ...s.challenges])) {
    for (const line of (task.text ?? "").split("\n").filter((l) => l.startsWith(":::"))) assert.match(line, /^:::( (powershell|zsh|bash)+)*$/);
    for (const line of task.explainOutput ?? []) for (const shell of line.shell ?? []) assert.ok(["powershell", "zsh", "bash"].includes(shell));
  }
});

test("the real terminal of this computer prints the signs that the lesson explains", async () => {
  const s = await new Student({ sectionId: "terminal" }).start();
  await s.goTo("uitleg-ls");
  const windows = process.platform === "win32";
  const run = (line: string) => execFileSync(windows ? "powershell.exe" : "bash", windows ? ["-NoProfile", "-Command", line] : ["-c", line], { cwd: s.sandbox.env.practiceDir, encoding: "utf8" });
  assert.match(run("pwd").trimEnd(), /[\\/]oefenmap$/);
  const list = run("ls");
  if (windows) {
    // PowerShell fills the line after the last column with spaces, and the date depends on the computer.
    assert.match(run("pwd"), /^Path\s*\r?\n----\s*\r?\n/m);
    const header = terminal.explanation.find((t) => t.id === "uitleg-ls")!.explainOutput!.find((l) => l.line?.startsWith("Mode"))!.line!;
    assert.deepEqual(list.split(/\r?\n/).filter((l) => /^(?:Mode|----) /.test(l)).map((l) => l.trim().split(/ +/)), header.split("\n").map((l) => l.split(/ +/)));
    assert.match(list, /\s7 plan\.md\s*$/m, "the size in the example is right");
    assert.match(list, /^d\S*\s.*\sfoto\s*$/m);
    assert.match(list, /^-\S*\s.*\splan\.md\s*$/m);
    assert.match(run("mkdir video"), /^d\S*\s.*\svideo\s*$/m);
  } else {
    assert.deepEqual(list.trim().split(/\s+/), ["foto", "plan.md"]);
    assert.equal(run("mkdir video"), "");
  }
  assert.match(run("cd foto; pwd").trimEnd(), /[\\/]foto$/);
  assert.match(run("cd foto; cd ..; pwd").trimEnd(), /[\\/]oefenmap$/);
});

test("the picture shows each folder with its content and where the student is, also as text", () => {
  const tree = { tree: ["foto/", "foto/strand.md", "leeg/", "plan.md"], here: "foto" };
  assert.deepEqual(describePicture(tree), [
    "In oefenmap staat: de map foto, de map leeg en plan.md.", "In foto staat: strand.md.", "De map leeg is leeg.", "De huidige map is foto.",
  ]);
  const svg = renderPicture(tree);
  assert.equal(svg.match(/class="folder here"/g)?.length, 2, "one in the wide and one in the narrow shape");
  assert.ok(svg.includes(`>${T.picture.here}<`), "the marker has a text, not only a colour");
  assert.equal(renderPicture({ tree: tree.tree }).includes("class=\"arrow\""), false, "no marker when the place is unknown");
});

test("the dialogue about the terminal gets lesson names only and gives no command", async () => {
  assert.equal(acceptQuestion("Wat gebeurt er als je cd foto typt?"), undefined);
  assert.equal(acceptQuestion("Kun je mkdir gebruiken?"), undefined);
  assert.equal(acceptQuestion("In welke map ben je nu?"), "In welke map ben je nu?");
  const s = await new Student({ sectionId: "terminal" }).start();
  await s.goTo("oefenen-mkdir");
  await s.type("mkdir sanne-jansen");
  const prompt = buildPrompt({ section: terminal, task: s.engine.task!, state: s.engine.state!, commands: [], helpShown: 4, turns: [] });
  assert.doesNotMatch(prompt, /sanne/);
  assert.match(prompt, /met de terminal/);
  assert.match(prompt, /Mappen in de oefenmap: \[ander bestand\], vakken, vakken\/taal\./);
});

test("the origin of a name is a plain sentence, and the output comes before the explanation of it", async () => {
  const s = await new Student({ sectionId: "terminal" }).start();
  s.engine.shell = "powershell";
  await s.goTo("uitleg-ls");
  const html = renderScreen(s.engine);
  assert.match(html, /<code class="command">ls<\/code> komt van <em>list<\/em>: lijst\./);
  const order = ["komt van", `<dt>${T.what}</dt>`, "Zo lees je de lijst</h2>", T.example, "LastWriteTime", "Elke regel is", "class=\"question\""].map((x) => html.indexOf(x));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.ok(!order.includes(-1), String(order));
  await s.answerRight();
  assert.ok(renderScreen(s.engine).includes(`<details><summary>${T.eachLine}</summary>`), "not twice in full");
});

test("the example shows the real path of the student, and the model never gets it", async () => {
  const s = await new Student({ sectionId: "terminal" }).start();
  await s.goTo("uitleg-pwd");
  await s.answerRight();
  s.engine.shell = process.platform === "win32" ? "powershell" : "bash";
  const html = renderScreen(s.engine);
  const folder = s.engine.folderPath(s.engine.shell);
  assert.ok(html.includes(`<pre class="path"><code>${folder}</code></pre>`), html);
  assert.equal(folder.toLowerCase(), s.sandbox.env.practiceDir.toLowerCase());
  assert.doesNotMatch(html, /\{(?:tool)?pad\}/);
  assert.ok(!html.includes(T.outputNote), "the path is exact");
  assert.ok(!JSON.stringify(buildPrompt({ section: terminal, task: s.engine.task!, state: s.engine.state!, commands: [], helpShown: 4, turns: [] })).includes(folder));
});

describe("a step that was not done", () => {
  const at = async (sectionId: string, id: string, tracked: boolean) => {
    const s = await new Student({ sectionId, tracked }).start();
    await s.goTo(id);
    return s;
  };

  test("the lesson works when VS Code cannot tell the folder of the terminal", async () => {
    const s = await at("terminal", "oefenen-terug", false);
    await s.answerRight();
    assert.equal(finished(s), false, "the question comes after the note");
    await s.noteRight();
    await s.answerRight();
    assert.equal(finished(s), true);
  });

  test("the note accepts any order and form, and keeps only the text of the lesson", async () => {
    for (const text of ["stoel.md, lamp.md", "Lamp en Stoel", " lamp.md\tSTOEL.md ", "`lamp.md` `stoel.md`"]) {
      const s = await at("terminal", "oefenen-terug", true);
      await s.type("cd links");
      await s.engine.dispatch({ type: "note", text: "lamp.md en Kim" });
      assert.ok(s.engine.moment.noteWrong);
      await s.engine.dispatch({ type: "note", text });
      assert.equal(s.engine.openNote, undefined, text);
      assert.doesNotMatch(s.store.text!, /Kim|STOEL/);
    }
  });

  test("the picture hides the names until the student has found them", async () => {
    const s = await at("terminal", "oefenen-terug", true);
    const names = () => { const html = renderScreen(s.engine).split("<figure>").slice(1).join(""); return ["stoel.md", "kast.md"].map((n) => html.includes(n)); };
    assert.deepEqual(names(), [false, false]);
    assert.ok(!renderScreen(s.engine).includes(T.pictureAfter), "the end of part 2 is not the end of part 1");
    await s.type("cd links");
    await s.noteRight();
    assert.deepEqual(names(), [true, false], "the note shows the names in links");
    assert.match(renderScreen(s.engine), /Jouw notitie/);
    await s.type("cd ../rechts");
    await s.answerRight();
    assert.deepEqual(names(), [true, true]);
  });

  test("the request to do a step first goes away after the student moves", async () => {
    const s = await at("terminal", "oefenen-cd", true);
    await s.answerRight();
    assert.match(s.engine.moment.need!, /`oefenmap`.*`school`/);
    await s.type("cd school");
    assert.equal(s.engine.moment.need, undefined);
  });
});
