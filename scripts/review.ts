// Writes one HTML page with all lesson content, for a teacher who reviews it. No progress is read or changed.
// The screens come from the lesson engine itself, in a temporary practice folder. Usage: npm run review [file]
import * as fs from "node:fs";
import * as path from "node:path";
import { COLOUR_NAMES } from "../src/core/colours.ts";
import { escapeHtml as e } from "../src/core/picture.ts";
import { box, explainOutput, inline, p, picture, renderScreen, review, steps } from "../src/core/render.ts";
import { fill, T } from "../src/core/text.ts";
import type { Instruction, Need, Question, Section, SetupStep, Shell, State, Task } from "../src/core/types.ts";
import { config } from "../src/subject/config.ts";
import { subject } from "../src/subject/index.ts";
import * as subjectTexts from "../src/subject/text.ts";
import { EMPTY_STATE, serviceStudent } from "../test/cases.ts";
import { course, problems, Student } from "../test/helpers.ts";

if (problems.length) throw new Error(problems.join("\n"));
const target = path.resolve(process.argv[2] ?? "review.html");
const { version, publisher, name } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../package.json"), "utf8"));
const own = `globalStorage/${publisher}.${name}/oefenomgeving/oefenmap`;
const FOLDER: Record<Shell | "tool", string> = {
  powershell: `C:\\Users\\student\\AppData\\Roaming\\Code\\User\\${own.replaceAll("/", "\\")}`,
  tool: `C:/Users/student/AppData/Roaming/Code/User/${own}`,
  zsh: `/Users/student/Library/Application Support/Code/User/${own}`,
  bash: `/home/student/.config/Code/User/${own}`,
};
const OTHER: [Shell, string][] = [["zsh", "macOS (zsh)"], ["bash", "Linux (Bash)"]];
const contents: string[] = [];

const more = (title: string, body: string) => `<details class="more"><summary>${e(title)}</summary><div>${body}</div></details>`;
const entry = (code: string, title: string, body: string) => {
  contents.push(`<li><a href="#${code}"><b>${code}</b> ${e(title)}</a></li>`);
  return `<article id="${code}"><h3 class="code"><b>${code}</b> ${e(title)}</h3>${body}</article>`;
};
const answers = (q: Question, withText = true): string => (withText ? `<p class="question">${inline(q.text)}</p>${q.output ? `<pre><code>${e(q.output.trimEnd())}</code></pre>` : ""}` : "") +
  `<ul class="answers">${q.options.map((o) => o.reasons ? `<li><span class="mark">${o.fit === "more" ? "past goed" : "kan ook"}</span><div>${inline(o.text)}${p(o.feedback, "quiet")}${answers({ text: "", options: o.reasons }, false)}</div></li>` : `<li><span class="mark">${o.correct ? "✓ goed" : "↻ nog niet"}</span><div>${inline(o.text)}${p(o.feedback, "quiet")}</div></li>`).join("")}</ul>`;
const instruction = (d: Instruction) => `<dl class="task"><dt>${T.what}</dt><dd>${inline(steps(d.what))}</dd><dt>${T.where}</dt><dd>${inline(steps(d.where))}</dd><dt>${T.after}</dt><dd>${inline(steps(d.result))}</dd></dl>`;
const list = (items: string[]) => `<ul>${items.map((i) => `<li>${inline(steps(i))}</li>`).join("")}</ul>`;

/** Only the middle of the screen. The buttons do nothing here, and an id may stand on the page only once. */
const screen = (student: Student) => {
  const html = renderScreen(student.engine), start = html.indexOf('<div class="screen"'), end = html.lastIndexOf("<nav");
  return `<div class="shown">${html.slice(start, end).replace(/ data-(?:action|screen)="[^"]*"/g, "").replace(/ id="[^"]*"/g, "").replaceAll("<button ", "<button disabled ")
    .replace(/<input /g, "<input disabled ").replace(/ for="[^"]*"/g, "").replace(/<(\/?)h1/g, "<$1h4").replace(/<(\/?)h2/g, "<$1h5")}</div>`;
};

const OWN = new Set(["made", ...Object.keys(subject.placeholders?.(EMPTY_STATE) ?? {})]);

const withoutImitation = (html: string) => (serviceStudent ? html.replace(...serviceStudent.address) : html);

/** Every text of the page, so signs and paths look as they do for a student with Windows. */
const finish = (html: string, state?: State) => withoutImitation(subject.fill?.(html, state) ?? html).replaceAll("{teken}", "&gt;").replaceAll("{wacht}", "&gt;&gt;").replaceAll("{pad}", () => FOLDER.powershell).replaceAll("{toolpad}", () => FOLDER.tool)
  // Values of the student's own work have no example here, so the page only says that they are filled in.
  .replace(/\{([a-z]+)\}/g, (sign, key: string) => (OWN.has(key) ? `[van de student: ${key}]` : sign));

const needed = (needs: Need[]) => {
  const first = needs.flatMap((n) => n.text ?? []);
  return first.length ? more("Melding als een stap is overgeslagen", list(first)) : "";
};

const differs = (task: Task) => /^:::/m.test(task.text ?? "") || [...(task.example ?? []), ...(task.explainOutput ?? [])].some((x) => x.shell);

async function startPicture(student: Student, setup: SetupStep[]): Promise<string> {
  await student.sandbox.build(setup);
  student.engine.state = await student.sandbox.read();
  return picture("Beginsituatie", student.engine.picture(student.engine.state, student.sandbox.startFolder));
}

async function taskEntry(student: Student, code: string, lesson: Task): Promise<string> {
  const { engine } = student, website = engine.section.service;
  for (const line of (website && serviceStudent?.before[lesson.id]) || []) await student.act(line);
  await student.goTo(lesson.id);
  // The task as the student sees it, with the names filled in.
  const task = engine.task!, { help, followUp } = task;
  const parts = [`<h4 class="part">Dit ziet de student</h4>${screen(student)}`];
  for (const [shell, name] of differs(task) ? OTHER : []) {
    engine.shell = shell;
    parts.push(more(`Hetzelfde scherm op ${name}`, screen(student)));
    engine.shell = "powershell";
  }
  if (task.note) {
    parts.push(more("Notitie: antwoord en melding", `<p>Goed is: ${e(task.note.answer.join(", "))}</p>${p(task.note.wrong)}${p(task.note.saved)}`));
    await student.satisfy(task.note.needs);
    await student.noteRight();
    if (engine.openNote) throw new Error(`${task.id}: the note was not accepted`);
    parts.push(`<h4 class="part">Deel 2, na de notitie</h4>${screen(student)}`);
  }
  if (task.ask) parts.push(more("Antwoorden met feedback", answers(task.ask, false)));
  if (task.do.review) parts.push(more("De opmerkingen van de review", review(task.do.review.remarks)));
  parts.push(needed([...(task.needs ?? []), ...(task.note?.needs ?? [])]));
  if (task.diagnose.length) parts.push(more("Meldingen bij Nog niet klaar", list(task.diagnose.map((d) => d.text))));
  parts.push(more("Hulpstappen 1 tot en met 4", [help.question, help.look, help.hint].map((text, i) => `<p><strong>${i + 1}. ${T.helpSteps[i]}</strong><br>${inline(steps(text))}</p>`).join("") +
    `<p><strong>4. ${T.helpSteps[3]}</strong></p>${answers(help.choice)}<p><strong>${T.smallerStep}</strong> (na twee pogingen)<br>${inline(steps(help.smallerStep))}</p>`));
  parts.push(more("Hulpstap 6: Doe het voor", `<ol>${task.demo.map((s) => `<li>${s.command ? `<pre><code>${e(s.command)}</code></pre>` : ""}${s.write ? `<p>${fill(T.demoWrite, { file: e(s.write.path) })}</p><pre><code>${e(s.write.text)}</code></pre>` : ""}${p(s.explain)}${s.picture ? picture(T.pictureAfter, s.picture) : ""}</li>`).join("")}</ol>`));
  const own = engine.state;
  const before = finish(parts.splice(0).join(""), own);
  parts.push(more(`Taak na het voordoen: ${followUp.title}`, `${website ? "" : await startPicture(student, followUp.setup)}${followUp.steps.map((s, i) => `<h5>Stap ${i + 1}</h5>${answers(s.question)}${instruction(s.do)}` +
    (s.note ? `${p(s.note.label)}<p>Goed is: ${e(s.note.answer.join(", "))}</p>${p(s.note.wrong)}${p(s.note.saved)}` : "") + (s.ask ? answers(s.ask) : "") + needed([...(s.needs ?? []), ...(s.note?.needs ?? [])]) + `<p><strong>${T.hint}:</strong> ${inline(steps(s.hint))}</p>`).join("")}`));
  const others = (task.explainOutput?.some((l) => l.shell) ? OTHER : []).map(([shell, name]) => {
    engine.shell = shell;
    return more(`De uitleg van de uitvoer op ${name}`, explainOutput(engine, task));
  }).join("");
  engine.shell = "powershell";
  const questions = task.questions.length ? `<h4 class="part">Vragen na de taak</h4>${task.questions.map((q) => answers(q)).join("")}` : "";
  const after = finish(parts.splice(0).join(""), engine.state);
  const last = finish(`<h4 class="part">Als het lukt</h4>${box("good", T.done, p(task.success))}${explainOutput(engine, task)}${others}${questions}`, own);
  return entry(code, task.title, before + after + last);
}

async function sectionPart(section: Section): Promise<string> {
  const student = section.service ? await serviceStudent!.start() : new Student({ sectionId: section.id }), { engine } = student, n = section.number;
  engine.shell = "powershell";
  engine.folderPath = (by) => FOLDER[by];
  if (!section.service) await student.start();
  contents.push(`<li class="group"><a href="#s${n}">${n}. ${e(section.title)}</a></li>`);
  const parts = [entry(`${n}.D`, T.phases.goal, screen(student))];
  if (section.startCheck) {
    engine.own.run = { ...engine.run, place: { phase: "check" } };
    parts.push(entry(`${n}.S`, T.phases.check, screen(student) + await startPicture(student, section.startCheck.setup) + section.startCheck.items.map((item, i) => `<h5>Vraag ${i + 1}</h5>` +
      (item.variants ?? []).map((q) => answers(q)).join("") + (item.do ? instruction(item.do) : "") + (item.diagnose ? list(item.diagnose.map((d) => d.text)) : "") + (item.success ? box("good", T.done, p(item.success)) : "")).join("")));
  }
  for (const [letter, tasks] of [["U", section.explanation], ["O", section.practice]] as const) {
    for (const [i, task] of tasks.entries()) parts.push(await taskEntry(student, `${n}.${letter}${i + 1}`, task));
  }
  for (const [i, item] of section.quiz.entries()) {
    const goal = section.learningGoals.find((g) => g.id === item.learningGoal)!;
    parts.push(entry(`${n}.Q${i + 1}`, `${T.phases.quiz}, vraag ${i + 1}`, `<p class="quiet">Leerdoel: ${e(goal.name)}</p>` + item.variants.map((q, v) => `<h5>Variant ${v + 1}</h5>${answers(q)}`).join("")));
  }
  for (const [i, task] of section.challenges.entries()) parts.push(await taskEntry(student, `${n}.C${i + 1}`, task));
  engine.own.run = { ...engine.run, place: { phase: "result" }, mode: "do" };
  parts.push(entry(`${n}.R`, `${T.phases.result}, zonder voortgang`, `${screen(student)}<p><strong>Tekst na level 3:</strong> ${inline(section.nextStep)}</p>`));
  fs.rmSync(path.dirname(student.sandbox.root), { recursive: true, force: true });
  return `<section class="part-of" id="s${n}"><h2>${n}. ${e(section.title)}</h2>${finish(parts.join(""), engine.state)}</section>`;
}

function sharedPart(): string {
  contents.push('<li class="group"><a href="#gedeeld">Voor alle secties</a></li>');
  const errors = course.errors.map((r) => `<li>${p(r.meaning)}<p><strong>${T.toolFirstStep}:</strong> ${inline(steps(r.firstStep))}</p></li>`).join("");
  const badges = course.badges.map((b) => `<li><strong>${e(b.title)}</strong><br>${inline(b.description)}</li>`).join("");
  const flat = (value: unknown): string[] => typeof value === "string" ? [value] : Object.values(value as object).flatMap(flat);
  return `<section class="part-of" id="gedeeld"><h2>Voor alle secties</h2>${finish(entry("G.M", "Uitleg bij meldingen", `<ul class="split">${errors}</ul>`) + entry("G.B", "Badges", `<ul class="split">${badges}</ul>`) +
    entry("G.T", "Vaste teksten van de schermen", `<p>Tussen accolades staat een woord dat de extensie invult, zoals <code>{file}</code>.</p><ul>${[...new Set(flat([T, Object.values(subjectTexts)]))].map((t) => `<li>${inline(t)}</li>`).join("")}</ul>`))}</section>`;
}

const body: string[] = [];
for (const { section } of course.sections) if (section) body.push(await sectionPart(section));
await serviceStudent?.stop();
body.push(sharedPart());
const theme = course.themes[0]!;
const colours = (mode: "light" | "dark") => COLOUR_NAMES.map((n) => `--${n}:${theme[mode][n]}`).join(";");
const VARS = {
  light: "--page:#fff;--vscode-foreground:#1f2328;--vscode-descriptionForeground:#57606a;--vscode-focusBorder:#0b5cad;--vscode-widget-border:#c8ced6;--vscode-textCodeBlock-background:#f0f2f5;--vscode-textBlockQuote-background:#f6f8fa;--vscode-button-foreground:#fff;--vscode-button-background:#0b5cad;--vscode-button-secondaryForeground:#1f2328;--vscode-button-secondaryBackground:#e4e8ed;--vscode-input-background:#fff;--vscode-input-foreground:#1f2328",
  dark: "--page:#1b1d21;--vscode-foreground:#e3e6ea;--vscode-descriptionForeground:#a9b1bb;--vscode-focusBorder:#6cb0f5;--vscode-widget-border:#444b55;--vscode-textCodeBlock-background:#2a2e34;--vscode-textBlockQuote-background:#23272d;--vscode-button-foreground:#10151b;--vscode-button-background:#6cb0f5;--vscode-button-secondaryForeground:#e3e6ea;--vscode-button-secondaryBackground:#383e47;--vscode-input-background:#23272d;--vscode-input-foreground:#e3e6ea",
};
// The look of the lesson panel, without the game themes: those need the script of the panel.
const lessonStyle = fs.readFileSync(path.resolve(import.meta.dirname, "../media/style.css"), "utf8").split("/* Theme \"Game 1\"")[0]!;
const style = `${lessonStyle}
${fs.readFileSync(path.resolve(import.meta.dirname, "../media/subject.css"), "utf8")}
:root{${VARS.light};${colours("light")};--vscode-editor-background:var(--page);--vscode-font-family:system-ui,sans-serif;--vscode-editor-font-family:ui-monospace,Consolas,monospace;--vscode-font-size:16px}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${VARS.dark};${colours("dark")}}}
:root[data-theme="dark"]{${VARS.dark};${colours("dark")}}
body{padding:0;color:var(--vscode-foreground)}
.layout{display:grid;grid-template-columns:19rem minmax(0,1fr);gap:2.5rem;max-width:76rem;margin:0 auto;padding:0 1.5rem 4rem}
.index{position:sticky;top:0;max-height:100vh;overflow:auto;box-sizing:border-box;padding:1.5rem 0;font-size:.9em}
.index ul{padding:0;margin:0;list-style:none}.index a{display:block;padding:.2rem .3rem;color:inherit;text-decoration:none}.index a:hover{text-decoration:underline}
.index .group{margin-top:1rem;font-weight:700}.index b,.code b{color:var(--vscode-focusBorder);font-family:var(--vscode-editor-font-family)}
.part-of>h2{font-size:1.7em;margin:3.5rem 0 0}article{padding:1.5rem 0;border-bottom:1px solid var(--vscode-widget-border);scroll-margin-top:.5rem}
.code{font-size:1.25em;margin-bottom:1rem}.part{margin:1.5rem 0 .5rem}h5{font-size:1.05em;margin:1.4rem 0 .4rem}
.shown{padding:.2rem 1.25rem 1rem;border:1px solid var(--vscode-widget-border);border-radius:6px}.shown h4{font-size:1.45em;margin:1rem 0 .6rem}.shown button:disabled,.shown input:disabled{cursor:default}
.more{margin:.4rem 0}.more>summary{font-weight:600}.more>div{padding:.2rem 0 .8rem 1.1rem}
.answers{padding:0;list-style:none}.answers li{display:grid;grid-template-columns:6rem 1fr;gap:.75rem;margin:.6rem 0}.answers p{margin:.15rem 0}.mark{color:var(--vscode-descriptionForeground)}.split>li{margin:1rem 0}
@media (max-width:860px){.layout{display:block;padding:0 1rem 3rem}.index{position:static;max-height:none}.shown{padding:.2rem .8rem .8rem}}`;
const intro = `<h1>${e(T.course)}: alle inhoud</h1><p>Versie ${e(version)}. Elk scherm heeft een code, zoals <code>3.U4</code>. Noem die code bij je opmerking.</p>
<p>D = doel, S = startcheck, U = uitleg, O = oefenen, Q = quiz, C = challenge, R = resultaat. De schermen staan zoals op Windows met PowerShell. Knoppen in de schermen werken hier niet.</p>
<p class="row"><button type="button" class="secondary" id="toggle">Klap alles open</button></p>`;
fs.writeFileSync(target, `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(config.name)}: alle lesinhoud</title><meta name="claude:search" content="Alle inhoud van de lessen ${e(T.course)} op één pagina: uitleg, oefentaken, hulpstappen, quizvragen, challenges en meldingen. Bedoeld om de lesinhoud te reviewen. Elk scherm heeft een code."><style>${style}</style></head>
<body><div class="layout"><nav class="index" aria-label="Inhoud" style="display:block;border:0;margin:0"><ul>${contents.join("")}</ul></nav><main>${intro}${body.join("")}</main></div>
<script>const b=document.getElementById("toggle");let open=false;b.onclick=()=>{open=!open;document.querySelectorAll("details").forEach(d=>d.open=open);b.textContent=open?"Klap alles dicht":"Klap alles open"};</script></body></html>`);
console.log(`${target}: ${contents.length} entries.`);
