import MarkdownIt from "markdown-it";
import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import type { Engine } from "./engine.ts";
import { describeCompare, describePicture, escapeHtml as e, renderCompare, renderPicture } from "./picture.ts";
import { evaluate } from "./checks.ts";
import { allKnown, goalFacts, goalStatus, isKnown, levelOf } from "./progress.ts";
import { MAX_TURNS } from "./socratic.ts";
import { fill, listWords, T } from "./text.ts";
import type { Badge, Compare, Form, Instruction, Note, Picture, Place, Question, Review, Shell, State, Task } from "./types.ts";

// One new line in a lesson text is one new line on the screen, in the same paragraph.
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true });
/**
 * Puts every sentence of an instruction on its own line, in one paragraph. Steps in a row of sentences are hard to follow.
 * A sentence stays behind a question ("Zie je `:`? Druk dan op `q`."), because the two belong together.
 */
export const steps = (text: string) => text.split(/(`[^`]*`)/).map((part, i) => (i % 2 ? part : part.replace(/([.!]) +/g, "$1\n"))).join("").trim();
const TERMS: Record<string, string> = Object.fromEntries(config.zones.flatMap((z) => z.terms.map((word) => [word.toLowerCase(), z.id])));
/** Without terms this matches nothing. */
const TERM = Object.keys(TERMS).sort((a, b) => b.length - a.length).join("|") || "(?!)";
const COMMANDS = new RegExp(`<code>(?=(?:${[...config.programs, "cd", "mkdir"].join("|")}) |(?:pwd|ls|cd|mkdir|clear)</code>)`, "g");
const term = (word: string, tag: string) => `<${tag} class="term ${TERMS[word.toLowerCase()]}">${word}</${tag}>`;

/** A block in a lesson with the id of a box as its language draws that box, one item per line. The words after the id are the title. */
const fence = markdown.renderer.rules.fence!;
markdown.renderer.rules.fence = (tokens, i, options, env, self) => {
  const { info, content } = tokens[i]!, [id = "", ...title] = info.trim().split(/\s+/);
  return config.zones.some((z) => z.id === id) ? picture(title.join(" "), { boxes: { [id]: content.split("\n").filter((line) => line.trim()) } }) : fence(tokens, i, options, env, self);
};

/** Commands get their own look. A term in bold (its explanation) gets the colour of its box in the picture. */
const colour = (html: string) => html
  .replace(COMMANDS, '<code class="command">')
  .replace(new RegExp(`<strong>(${TERM})</strong>`, "gi"), (_, word: string) => term(word, "strong"));
/** Gives every term in a short text the colour of its box. Leaves tags and code alone. */
export const colourTerms = (html: string) => html.split(/(<code[^>]*>.*?<\/code>|<[^>]+>)/s)
  .map((part, i) => (i % 2 ? part : part.replace(new RegExp(`\\b(${TERM})\\b`, "gi"), (word) => term(word, "span")))).join("");
export const inline = (text: string) => colour(markdown.renderInline(text));

const button = (label: string, action: object, kind: "primary" | "secondary" = "secondary", id = "") =>
  `<button type="button" class="${kind}"${id ? ` id="${id}"` : ""} data-action="${e(JSON.stringify(action))}">${e(label)}</button>`;
const ICONS: Record<string, string> = { good: "✓", later: "↻", terminal: "&gt;_" };
export const box = (kind: string, title: string, body: string) =>
  `<section class="box ${kind}"><h3>${ICONS[kind] ? `<span class="icon" aria-hidden="true">${ICONS[kind]}</span> ` : ""}${e(title)}</h3>${body}</section>`;
export const p = (text: string, kind = "") => `<p${kind ? ` class="${kind}"` : ""}>${inline(text)}</p>`;

const figure = (title: string, svg: string, lines: string[]) => `<figure><figcaption>${inline(title)}</figcaption>${svg}` +
  `<details><summary>${e(T.pictureAsText)}</summary>${lines.map((l) => `<p>${e(l)}</p>`).join("")}</details></figure>`;
export const picture = (title: string, value: Picture) => figure(title, renderPicture(value), describePicture(value));
const comparison = (value: Compare) => figure(fill(T.compareTitle, { file: value.file }), renderCompare(value), describeCompare(value));

/** The icon says nothing new: the name of the badge and "Gekregen" are always there as text. */
const badgeIcon = (badge: Badge, earned = true) => `<svg class="badge-icon${earned ? "" : " open"}" viewBox="0 0 512 512" aria-hidden="true">${badge.svg}</svg>`;

/** The remarks stand in the lesson, close to the instruction that is about them. */
export const review = (remarks: Review["remarks"]) => box("info", T.review, p(T.reviewPlace, "quiet") + `<ul class="plain">${remarks.map((r) =>
  `<li><p><strong>${inline(fill(T.reviewAt, { file: r.file }))}</strong></p>${outputBlock(r.line)}${p(steps(r.text))}</li>`).join("")}</ul>`);

/** A page of the website with the names as they stand there. */
const formOf = ({ title, rows, button: send }: Form) => `<figure class="form"><figcaption>${inline(title)}</figcaption><dl>${rows.map(({ name, value, checked }) =>
  `<dt>${inline(name)}</dt><dd>${value !== undefined ? `<span class="field">${inline(value)}</span>` : `<span class="tick" aria-hidden="true">${checked ? "☑" : "☐"}</span> ${checked ? T.formOn : T.formOff}`}</dd>`).join("")}</dl>` +
  `${send ? `<p><span class="send">${inline(send)}</span></p>` : ""}</figure>`;

function reviewOf(engine: Engine, d: Instruction): string {
  if (!d.review) return "";
  const ready = !d.review.when || (engine.state && evaluate(d.review.when, engine.state, engine.run.baseline));
  return ready ? review(d.review.remarks) : p(d.review.waiting!, "quiet");
}

/** The address stands on the screen, so a student sees it when it is not the right one. */
function address(engine?: Engine): string {
  const { texts, current } = subject.service!, now = engine?.state && current(engine.state);
  return p(`**${texts.address}** ${now ? `\`${now}\`` : texts.noAddress}`) + `<p class="row">${changeAddress(engine)}</p>`;
}
function changeAddress(engine?: Engine): string {
  const { texts, current } = subject.service!;
  return button(engine?.state && current(engine.state) ? texts.changeAddress : texts.enterAddress, { type: "address" });
}

function instruction(d: Instruction, engine?: Engine): string {
  return `<dl class="task"><dt>${T.what}</dt><dd>${colourTerms(inline(steps(d.what)))}</dd><dt>${T.where}</dt><dd>${colourTerms(inline(steps(d.where)))}</dd>` +
    `<dt>${T.after}</dt><dd>${colourTerms(inline(steps(d.result)))}</dd></dl>${d.address ? address(engine) : ""}<p class="row">` +
    (d.openFile ? button(fill(T.openFile, { file: d.openFile }), { type: "openFile", file: d.openFile }) : "") +
    (d.page ? button(subject.service!.pages[d.page]!.button, { type: "page", page: d.page }) : "") +
    (d.connect ? button(subject.service!.texts.connect, { type: "connect" }) : "") +
    (d.openExplorer ? button(T.openExplorer, { type: "explorer" }) : "") +
    `${d.page && !/terminal/i.test(d.where) ? "" : button(T.openTerminal, { type: "terminal" })}</p>${d.form ? formOf(d.form) : ""}${engine ? reviewOf(engine, d) : ""}`;
}

function question(given: Question, engine: Engine, action: "answer" | "choice", locked = false): string {
  const q = action === "answer" && !locked ? engine.asked(given) : given;
  // After a right answer the next question is on the screen already. A sign there would give its answer away.
  const f = engine.moment.feedback?.kind === action && engine.moment.feedback.question === q ? engine.moment.feedback : undefined;
  const options = q.options.map((option, i) => {
    const mark = f?.option === i ? (f.correct ? "✓ " : "↻ ") : "";
    return `<li><button type="button" class="option" id="${q.of ? "reason" : action}-${i}"${locked ? " disabled" : ""} data-action="${e(JSON.stringify({ type: action, option: i }))}">${mark}${inline(option.text)}</button></li>`;
  }).join("");
  // The screen stays, but the options are replaced. A student without a mouse goes on at this text.
  const mark = action === "answer" ? ' tabindex="-1" data-continue' : "";
  const choice = q.of ? `<p class="question">${inline(fillOwn(q.of.question.text, engine))}</p><p><strong>${T.yourChoice}</strong> ${inline(q.of.option.text)}</p>` +
    (locked ? "" : `<p class="row">${button(T.reconsider, { type: "reconsider" }, "secondary", "reconsider")}</p>`) : "";
  return `${choice}<p class="question"${mark}>${inline(fillOwn(q.text, engine))}</p>${q.output ? `<pre><code>${e(q.output.trimEnd())}</code></pre>` : ""}<ol class="options">${options}</ol>`;
}

/** Lets a question refer to the student's own work. */
function fillOwn(text: string, { state, run }: Engine): string {
  return fill(text, {
    ...(state && subject.placeholders?.(state)),
    made: listWords((state?.folders ?? []).filter((f) => !run.before?.tree?.includes(`${f}/`)).map((f) => `\`${f.split("/").at(-1)}\``)),
  });
}

function feedback(engine: Engine, kind: "answer" | "choice" = "answer"): string {
  const f = engine.moment.feedback;
  if (f?.kind !== kind) return "";
  const { of } = f.question;
  const extra = f.correct ? (of ? p(`**${T.fit[of.option.fit!]}** ${of.option.feedback}`) : "") : p(f.returns ? T.returnsLater : of ? T.tryReason : T.tryAnother);
  // After a good answer the lesson continues, so the question itself can be gone from the screen.
  const gone = f.correct && kind === "answer" && !engine.moment.answered;
  return box(f.correct ? "good" : "later", verdict(f), repeated(engine, gone) + p(f.text) + extra);
}

const verdict = (f: { correct: boolean; question: Question }) => f.question.of ? (f.correct ? T.reasonFits : T.reasonNot) : f.correct ? T.right : T.notRight;

/** Repeats the answer above the feedback, because words like "deze regel" must have their meaning close by. */
function repeated(engine: Engine, withQuestion: boolean): string {
  const { question: q, option } = engine.moment.feedback!;
  return (withQuestion ? `<p><strong>${T.yourQuestion}</strong> ${inline(fillOwn((q.of?.question ?? q).text, engine))}</p>` : "") +
    (q.of && withQuestion ? `<p><strong>${T.yourChoice}</strong> ${inline(q.of.option.text)}</p>` : "") +
    `<p><strong>${q.of ? T.yourReason : T.yourAnswer}</strong> ${inline(q.options[option]!.text)}</p>`;
}

function messages(engine: Engine): string {
  const { moment } = engine;
  const parts: string[] = [];
  if (moment.notice) parts.push(`<p class="notice">${inline(moment.notice)}</p>`);
  if (moment.changes.length) parts.push(box("info", T.changed, moment.changes.map((l) => `<p>${colourTerms(e(l))}</p>`).join("")));
  if (moment.error) {
    parts.push(box("terminal", T.toolMessage,
      p(`**${T.toolMeaning}** ${moment.error.meaning}`) + p(`**${T.toolFirstStep}:** ${steps(moment.error.firstStep)}`)));
  }
  return parts.join("");
}

/** A lost connection stands above the instruction, because nothing can be checked without it. The steps up to the first connection have their own text. */
function connection(engine: Engine): string {
  const { section, run, state, task } = engine;
  const first = section.explanation.findIndex((t) => t.do.connect), { place } = run;
  if (!section.service || !state || !task || task.do.connect || (place.phase === "explain" && place.index <= first)) return "";
  const problem = subject.service!.problem(state);
  return problem ? box("later", subject.service!.texts.problem, p(problem.text) + p(steps(problem.firstStep)) +
    `<p class="row">${button(subject.service!.texts.connect, { type: "connect" })}${changeAddress(engine)}</p>`) : "";
}

/** Stands directly below the question or the note. */
const needed = ({ moment }: Engine) => moment.need ? box("later", T.needFirst, p(steps(moment.need))) : moment.noteWrong ? box("later", T.noteWrong, p(steps(moment.noteWrong))) : "";

const noteForm = (note: Note) => `<form id="note"><label for="note-text">${inline(note.label)}</label>` +
  `<input type="text" id="note-text" maxlength="200" autocomplete="off" spellcheck="false"><button type="submit" class="primary" id="save-note">${T.noteSave}</button></form>`;

const savedNotes = ({ run }: Engine) => run.notes?.length ? box("info", T.noteHeading, run.notes.map((n) => p(n)).join("")) : "";

/** Stands between the picture and the button, so the student sees it after the click. */
const notYet = ({ moment }: Engine) => (moment.notYet ? box("later", T.notYet, p(steps(moment.notYet))) : "");

const outputBlock = (text: string) => `<pre${/\{(?:tool)?pad\}/.test(text) ? ' class="path"' : ""}><code>${e(text)}</code></pre>`;

function example({ shell }: Engine, task: Task): string {
  const text = task.example?.find((x) => !x.shell || x.shell.includes(shell))?.text.trimEnd();
  if (!text) return "";
  // The real path or hash of the student needs no remark that names and numbers can be different.
  return p(T.example) + outputBlock(text) + (/\d/.test(text.replace(/\{\w+\}/g, "")) ? p(T.outputNote, "quiet") : "");
}

/** The literal output with its meaning, so the terminal holds no surprises. */
export function explainOutput({ shell }: Engine, task: Task): string {
  const said = task.explainOutput?.filter((l) => !l.shell || l.shell.includes(shell));
  if (!said?.length) return "";
  const lines = said.map((l) => `<li>${l.line ? outputBlock(l.line) : ""}${p(l.meaning)}</li>`).join("");
  const output = said.some((l) => l.line);
  // The real path of the student needs no remark that names can be different.
  const exact = said.some((l) => /\{(?:tool)?pad\}/.test(l.line ?? "")) && !said.some((l) => /\d/.test(l.line ?? ""));
  const body = `${output ? "" : p(T.outputNothing)}<ul class="plain">${lines}</ul>${output && !exact ? p(T.outputNote, "quiet") : ""}`;
  // The student has already seen this output, so the explanation of each line is extra.
  return box("terminal", T.output, task.example && output ? `<details><summary>${T.eachLine}</summary>${body}</details>` : body);
}

function badgeNews(engine: Engine): string {
  return engine.moment.badges.map((id) => {
    const badge = engine.course.badges.find((b) => b.id === id)!;
    return box("good", T.newBadge, `<div class="badge">${badgeIcon(badge)}${p(`**${badge.title}**: ${badge.description}`)}</div>`);
  }).join("");
}

function helpBlock(engine: Engine): string {
  const { run, task } = engine;
  if (!task || run.mode !== "do" || engine.taskProgress?.done && run.prepared === undefined) return "";
  const { help } = task;
  const texts = [help.question, help.look, help.hint];
  const opened = Array.from({ length: run.helpShown }, (_, i) =>
    `<li><strong>${e(T.helpSteps[i]!)}</strong>${i < 3 ? p(steps(texts[i]!)) : question(help.choice, engine, "choice") + feedback(engine, "choice")}</li>`).join("");
  const smaller = engine.needsSmallerStep ? box("info", T.smallerStep, p(steps(help.smallerStep))) : "";
  const more = run.helpShown < 4
    ? button(fill(T.helpOpen, { n: run.helpShown + 1 }), { type: "help" }, "secondary", "help")
    : run.stuck || run.dialogue ? "" : p(T.helpAllOpen);
  return `${smaller}<section class="help"><h3>${T.help}</h3>${p(T.helpFree, "quiet")}<ol>${opened}</ol>${more}</section>` + stuckBlock(engine);
}

function stuckBlock(engine: Engine): string {
  const { run, moment } = engine;
  if (run.dialogue) {
    const turns = run.dialogue.map((t, i) =>
      `<li><strong>${fill(T.dialogueQuestion, { n: i + 1 })}</strong><p>${e(t.question)}</p>` +
      (t.answer !== undefined ? `<p><strong>${T.dialogueYou}:</strong> ${e(t.answer)}</p>` : "") + "</li>").join("");
    const open = !moment.thinking && run.dialogue.length <= MAX_TURNS && run.dialogue.at(-1)?.answer === undefined && run.dialogue.length > 0;
    const form = open
      ? `<form id="dialogue"><label for="reply">${T.dialogueAnswer}</label><textarea id="reply" rows="2" maxlength="500"></textarea>` +
        `${p(T.dialoguePrivacy, "quiet")}<button type="submit" class="primary">${T.dialogueSend}</button></form>`
      : p(T.dialogueBusy);
    return `<section class="box info"><h3>${T.dialogue}</h3><ol class="turns">${turns}</ol>${form}<p class="row">` +
      `${button(T.dialogueStop, { type: "stopThinking" })}${button(T.show, { type: "show" })}</p></section>`;
  }
  if (!run.stuck) return "";
  return box("info", T.stuck, p(steps(T.stuckText)) +
    `<div class="choices"><div>${button(T.think, { type: "think" })}${p(T.thinkText)}</div><div>${button(T.show, { type: "show" })}${p(T.showText)}</div></div>`);
}

/**
 * On every screen exactly one picture is titled "De afbeelding": the situation of the student now. Texts call it "de afbeelding".
 * It stands directly below the text of a finished step, and directly above the button of an open one.
 */
function taskPictures(engine: Engine, notYet = ""): string {
  const { run, task, state } = engine;
  if (!task || !state || run.prepared === undefined) return "";
  const { now: current, hidden } = engine;
  const after = task.after && (subject.picture.complete?.(task.after, current, run.before) ?? task.after);
  const veiled = (value: Picture): Picture => (hidden.length ? { ...value, hidden } : value);
  const now = picture(T.pictureNow, veiled(current));
  const note = current.tree
    ? (current.here?.startsWith("..") ? `<p class="notice">${inline(T.outside)}</p>` : "") + p(steps(T.treeNote), "quiet") + (hidden.length ? p(T.treeHidden, "quiet") : "") + (current.here ? "" : p(T.treePrompt, "quiet"))
    : p(steps(subject.picture.notes(veiled(current), after)), "quiet");
  const finished = run.mode === "done" || run.mode === "questions" || run.mode === "demo";
  const halfway = task.halfway && (run.mode === "do" || run.mode === "done")
    ? picture(fill(finished ? T.pictureHalfwayPast : T.pictureHalfway, { moment: task.halfway.title }), veiled(task.halfway)) : "";
  // A step that only shows something needs no second, identical picture.
  const content = (v?: Picture) => JSON.stringify(v?.tree ? [v.tree, v.here] : v && subject.picture.key ? subject.picture.key(v) : [v?.boxes, v?.missing ?? []]);
  const same = after && !halfway && content(after) === content(run.before);
  if (same && (run.mode === "do" || run.mode === "done")) return now + p(current.tree ? T.pictureSame : subject.picture.same(current)) + note + notYet;
  // The questions of a challenge are about the picture above them, so no other picture stands in between.
  if (finished) {
    const before = run.before && run.mode !== "questions" && !(run.mode === "demo" && run.step === 0) ? picture(T.pictureBefore, run.before) : "";
    return now + note + before + halfway;
  }
  return (run.mode === "do" && after && !engine.openNote ? halfway + picture(T.pictureAfter, veiled(after)) : "") + now + note + notYet;
}

/** Keeps the parts between "::: powershell" and ":::" only for the named shells. */
export const textFor = (shell: Shell, text: string) =>
  text.replace(/^::: *([a-z ]+)\n([\s\S]*?)^:::[ \t]*\n?/gm, (_, shells: string, part: string) => (shells.trim().split(/ +/).includes(shell) ? part : ""));

function taskScreen(engine: Engine): string {
  const { run, task, moment } = engine;
  if (!task) return "";
  const [text = "", more] = textFor(engine.shell, task.text ?? "").split(/^## Meer weten\s*$/m);
  const details = more ? `<details><summary>${T.moreHeading}</summary>${colour(markdown.render(more))}</details>` : "";
  // First the student types the command and sees the output. How to read it comes after that.
  const [before = "", ...rest] = text.split(/^(?=## Zo (?:lees|zie) je)/m);
  const explanation = colour(markdown.render(before)) + (rest.length ? "" : details);
  const reading = rest.length ? colour(markdown.render(rest.join(""))).replace("</h2>", () => `</h2>${example(engine, task)}`) + details : "";
  const concept = task.newConcept ? `<p class="concept">${colourTerms(inline(fill(T.newConcept, { concept: task.newConcept })))}</p>` : "";
  const intro = run.place.phase === "challenge" ? p(T.challengeIntro) : "";
  const title = `<h1 id="title" tabindex="-1">${e(run.mode === "followUp" ? task.followUp.title : task.title)}</h1>`;
  const seen = messages(engine);

  if (run.mode === "demo") {
    const step = task.demo[run.step - 1];
    const shown = step
      ? `<p class="quiet">${fill(T.stepOf, { n: run.step, total: task.demo.length })}</p>` +
        (step.command ? `<pre><code>${e(step.command)}</code></pre>` : "") +
        (step.write ? `<p>${fill(T.demoWrite, { file: e(step.write.path) })}</p><pre><code>${e(step.write.text)}</code></pre>` : "") + p(step.explain)
      : p(steps(engine.section.service ? T.demoIntroService : T.demoIntro));
    const shows = !step ? "" : engine.section.service ? picture(T.pictureAfter, step.picture!) : taskPictures(engine);
    return `${title}<h2>${T.demoHeading}</h2>${shown}${shows}${seen}`;
  }
  if (run.mode === "followUp") {
    const step = engine.followUpStep!;
    const note = engine.openNote, asked = step.ask || note;
    const check = note ? noteForm(note) : step.ask ? question(step.ask, engine, "answer") : "";
    const f = run.questionAnswered
      ? `${asked ? "" : feedback(engine)}<h2>${T.followUpDo}</h2>${instruction(step.do, engine)}${savedNotes(engine)}${check}${needed(engine)}${asked ? feedback(engine) : ""}${connection(engine)}${seen}${taskPictures(engine, notYet(engine))}` +
        `${asked ? "" : `<p class="row">${button(T.check, { type: "check" }, "primary", "check")}</p>`}` +
        (engine.needsSmallerStep ? box("info", T.hint, p(steps(step.hint))) + `<p class="row">${button(T.demoAgain, { type: "show" })}</p>` : "")
      : `${seen}${savedNotes(engine)}${question(step.question, engine, "answer")}${feedback(engine)}${p(T.answerFirst, "quiet")}${taskPictures(engine)}`;
    return `${title}<p class="quiet">${fill(T.stepOf, { n: run.step + 1, total: task.followUp.steps.length })}</p>${f}`;
  }
  if (run.mode === "questions") {
    return `${title}${box("good", T.done, p(task.success))}${taskPictures(engine)}<h2>${engine.section.picture === "folders" ? T.challengeQuestionsFolders : T.challengeQuestions}</h2>` +
      `<p class="quiet">${fill(T.questionOf, { n: run.step + 1, total: task.questions.length })}</p>` +
      `${question(task.questions[run.step]!, engine, "answer")}${feedback(engine)}`;
  }
  if (run.mode === "done") {
    const challenge = run.place.phase === "challenge"
      ? p(run.helpUsed < 4 ? T.challengeAchieved : T.challengeWithHelp) + (run.helpUsed < 4 ? "" : button(T.challengeNew, { type: "newChallenge" })) : "";
    return `${title}${feedback(engine)}${box("good", T.done, p(task.success) + (moment.approach ? p(moment.approach) : "") + challenge)}` +
      `${taskPictures(engine)}${seen}${explainOutput(engine, task)}${badgeNews(engine)}`;
  }
  if (engine.taskProgress?.done && run.prepared === undefined) {
    return `${title}${explanation}${task.compare ? comparison(task.compare) : ""}${reading}${task.after && !engine.section.service ? picture(T.pictureDone, task.after) : ""}${explainOutput(engine, task)}${p(T.doneBefore)}${engine.canRepeat ? `<p class="row">${button(T.again, { type: "again" })}</p>` : ""}`;
  }
  const note = engine.openNote;
  const ask = (note ? noteForm(note) : task.ask ? question(task.ask, engine, "answer") + feedback(engine) : "") + needed(engine);
  const part = task.note ? `<p class="quiet">${fill(T.part, { n: note ? 1 : 2 })}</p>` : "";
  return `${title}${concept}${intro}${explanation}${task.compare ? comparison(task.compare) : ""}${part}${connection(engine)}${instruction(engine.instruction!, engine)}${savedNotes(engine)}${reading}${ask}${seen}${taskPictures(engine, notYet(engine))}` +
    `<p class="row">${task.ask || note ? "" : button(T.check, { type: "check" }, "primary", "check")}` +
    `${run.place.phase === "challenge" ? button(T.challengeLater, { type: "goto", phase: "result" }) : ""}</p>${helpBlock(engine)}`;
}

const LEVELS = ["practised", "explained", "independent"] as const;
const levelPart = (engine: Engine, part: (typeof LEVELS)[number]) =>
  part === "practised" && engine.section.startCheck ? T.practisedOrKnown : T.levelParts[part];

const toNextSection = (engine: Engine, kind: "primary" | "secondary") => {
  const next = engine.nextSection;
  return next ? `<p class="row">${button(fill(T.toSection, { title: next.title }), { type: "openSection", id: next.id }, kind, "next-section")}</p>` : "";
};

/** The start check: a choice, then the items one by one, then what the student already knows. */
function startCheckScreen(engine: Engine): string {
  const { section, own, moment, startItem, course } = engine;
  const items = section.startCheck!.items;
  const next = course.sections[course.sections.findIndex((s) => s.id === section.id) + 1]?.title ?? "";
  const heading = (text: string) => `<h1 id="title" tabindex="-1">${text}</h1>`;
  if (!own.check) {
    return `${heading(T.phases.check)}${p(fill(T.startIntro, { title: section.title }))}${p(fill(T.startWhat, { total: items.length, next }))}${p(T.startPart)}` +
      `<p class="row">${button(T.startBegin, { type: "startCheck" }, "primary", "start-check")}</p>` +
      `${p(fill(T.startNew, { title: section.title }))}<p class="row">${button(T.startLearn, { type: "learn" }, "secondary", "learn")}</p>`;
  }
  const item = moment.item?.item ?? startItem;
  if (item) {
    const shown = moment.item ? moment.item.question : engine.startQuestion(item);
    const count = `<p class="quiet">${fill(T.startCount, { n: items.indexOf(item) + 1, total: items.length })}</p>`;
    const work = shown ? question(shown, engine, "answer", !!moment.item) : instruction(item.do!);
    const answered = moment.item
      ? (shown ? startFeedback(engine) : box("good", T.done, p(item.success!))) + badgeNews(engine)
      : `${messages(engine)}<p class="row">${shown ? "" : button(T.check, { type: "check" }, "primary", "check")}` +
        `${button(T.startSkip, { type: "skipItem" }, "secondary", "skip")}</p>${p(T.startSkipText, "quiet")}`;
    return `${heading(T.phases.check)}${count}${work}${answered}`;
  }
  const known = section.learningGoals.filter((g) => own.known?.includes(g.id));
  const open = section.learningGoals.filter((g) => !known.includes(g));
  const list = (icon: string, title: string, goals: typeof known) => goals.length
    ? `<h2>${title}</h2><ul class="plain">${goals.map((g) => `<li>${icon} <strong>${e(g.name)}</strong><br>${inline(g.text)}</li>`).join("")}</ul>` : "";
  const again = button(T.startAgain, { type: "startCheck" }, "secondary", "start-check");
  const go = open.length
    ? `${p(known.length ? T.startSome : T.startNone)}<p class="row">${again}</p>`
    : box("good", T.startPassed, p(fill(T.startAll, { next }))) + toNextSection(engine, "primary") +
      `<p class="row">${button(T.startLearnAnyway, { type: "learn" })}${button(T.toQuiz, { type: "goto", phase: "quiz" })}</p>`;
  return `${heading(T.startDone)}${go}${list("✓", T.startKnown, known)}${list("○", T.startPractise, open)}`;
}

function startFeedback(engine: Engine): string {
  const f = engine.moment.feedback!;
  return box(f.correct ? "good" : "later", f.correct ? T.right : T.notRight, repeated(engine, true) + p(f.text) + (f.correct ? "" : p(T.startLater)));
}

function goalScreen(engine: Engine): string {
  const { section } = engine;
  const total = section.explanation.length + section.practice.length + 2;
  const { title, text, picture: example } = section.picture === "folders"
    ? { title: T.goalTree, text: T.goalTreeText, picture: { tree: ["foto/", "foto/strand.md", "plan.md"], here: "." } } : subject.picture.intro(section.picture);
  return `<h1 id="title" tabindex="-1">${e(section.title)}</h1>${p(section.intro)}<h2>${T.goalHeading}</h2>${p(section.goal)}` +
    `<ul>${section.learningGoals.map((g) => `<li>${inline(g.text)}</li>`).join("")}</ul>` +
    p(T.goalNewWords) + p(fill(T.goalSteps, { total, duration: section.duration })) + p(T.goalPause) +
    `<h2>${e(title)}</h2>${renderPicture(example)}<p>${colourTerms(inline(text))}</p>` +
    `<h2>${T.goalLevels}</h2><ul>${LEVELS.map((k) => `<li>${levelPart(engine, k)}</li>`).join("")}</ul>`;
}

function quizScreen(engine: Engine): string {
  const { section, own, moment } = engine;
  const right = section.quiz.filter((q) => own.quiz[q.id]?.correct).length;
  const title = `<h1 id="title" tabindex="-1">${T.phases.quiz}</h1><p class="quiet">${fill(T.quizCount, { n: right, total: section.quiz.length })}</p>`;
  if (moment.answered) {
    return `${title}${question(moment.answered.question, engine, "answer", true)}${feedback(engine)}`;
  }
  const item = engine.quizItem;
  if (!item) return `${title}${box("good", T.done, p(T.quizDone))}`;
  return `${title}${p(T.quizIntro)}${question(engine.quizVariant(item), engine, "answer")}`;
}

function resultScreen(engine: Engine): string {
  const { section, own, course, progress } = engine;
  const level = levelOf(section, own);
  const parts = LEVELS.map((k) => `<li>${level[k] ? "✓" : "○"} ${levelPart(engine, k)}</li>`).join("");
  const goals = section.learningGoals.map((g) => {
    const status = goalStatus(section, g.id, own);
    const facts = goalFacts(section, g.id, own);
    const exercise = section.practice.find((t) => t.id === g.exercise)!;
    const index = section.practice.indexOf(exercise);
    const known = status !== "underControl" && own.known?.includes(g.id);
    return `<li><strong>${e(g.name)}: ${known ? `✓ ${T.startKnown}` : `${T.statusIcon[status]} ${T.status[status]}`}</strong><br>${inline(g.text)}<br>` +
      `<span class="quiet">${fill(T.quizCount, { n: facts.quizCorrect, total: facts.quizTotal })}</span>` +
      (status === "underControl" ? "" : `<br>${button(fill(T.resultPractise, { task: exercise.title }), { type: "goto", phase: "practice", index })}`) + "</li>";
  }).join("");
  const done = section.practice.filter((t) => own.tasks[t.id]?.done);
  const facts = !done.length && allKnown(section, own) ? [T.startPassed] : [
    fill(T.factNoHelp, { n: done.filter((t) => own.tasks[t.id]!.lastHelp === 0).length, total: section.practice.length }),
    fill(T.factAttempts, { n: Object.values(own.tasks).reduce((sum, t) => sum + t.attempts, 0) }),
    fill(T.factQuiz, { n: section.quiz.filter((q) => own.quiz[q.id]?.correct).length, total: section.quiz.length }),
  ];
  const next = !level.practised ? p(T.nextPractice) + button(T.toPractice, { type: "goto", phase: "practice" }, "primary")
    : !level.explained ? p(T.nextQuiz) + button(T.toQuiz, { type: "goto", phase: "quiz" }, "primary")
    : !level.independent ? p(T.nextChallenge) + button(T.toChallenge, { type: "newChallenge" }, "primary")
    : p(section.nextStep) + toNextSection(engine, "primary") + button(T.challengeNew, { type: "newChallenge" });
  const badges = course.badges.map((b) =>
    `<li class="badge">${badgeIcon(b, !!progress.badges[b.id])}<div>${progress.badges[b.id] ? "✓" : "○"} <strong>${e(b.title)}</strong> (${progress.badges[b.id] ? T.badgeEarned : T.badgeOpen})<br>${inline(b.description)}</div></li>`).join("");
  const authors = [...new Set(course.badges.map((b) => b.author))].sort();
  return `<h1 id="title" tabindex="-1">${T.resultHeading}</h1><h2>${T.resultNext}</h2>${next}${level.practised && !(level.explained && level.independent) ? toNextSection(engine, "secondary") : ""}` +
    `<h2>${fill(T.levelLine, { level: level.level })}</h2><ul class="plain">${parts}</ul>` +
    `<h2>${T.resultGoals}</h2><ul class="plain goals">${goals}</ul>` +
    `<h2>${T.resultFacts}</h2><ul>${facts.map((f) => `<li>${f}</li>`).join("")}</ul><h2>${T.badges}</h2><ul class="plain">${badges}</ul>` +
    `<p class="quiet">${fill(T.iconCredit, { authors: listWords(authors) })} <a href="https://game-icons.net">game-icons.net</a>. ${T.iconLicence} <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.</p>`;
}

export function placeName(engine: Engine, place: Place = engine.run.place): string {
  const { section } = engine;
  // Steps that the student showed in the start check do not count.
  const steps = place.phase === "explain" ? section.explanation : place.phase === "practice" ? section.practice : [];
  const shown = steps.map((_, i) => i).filter((i) => !isKnown(steps[i]!, engine.own) || ("index" in place && i === place.index));
  const name = T.phases[place.phase];
  return "index" in place ? `${name}, ${fill(T.stepOf, { n: shown.indexOf(place.index) + 1, total: shown.length }).toLowerCase()}` : name;
}

const SIGN: Record<Shell, string> = { powershell: "&gt;", zsh: "%", bash: "$" };
/** What the terminal shows while a quotation mark is still missing. */
const WAITING: Record<Shell, string> = { powershell: "&gt;&gt;", zsh: "dquote&gt;", bash: "&gt;" };

/** Level, step and badges in one line. Only the theme "Game" shows it; the same facts are on the result screen. */
function hud({ section, own, course, progress, run, places }: Engine): string {
  const { level } = levelOf(section, own);
  const blocks = (n: number, total: number) => `<span class="blocks" aria-hidden="true">${"■".repeat(n)}${"□".repeat(total - n)}</span>`;
  const index = places.findIndex((place) => JSON.stringify(place) === JSON.stringify(run.place));
  const parts = [
    `${fill(T.levelLine, { level })} ${blocks(level, 3)}`,
    `${fill(T.hudScreen, { n: index + 1, total: places.length })} ${blocks(index + 1, places.length)}`,
    fill(T.hudBadges, { n: Object.keys(progress.badges).length, total: course.badges.length }),
  ];
  return `<div class="hud">${parts.map((part) => `<span>${part}</span>`).join("")}</div>`;
}

/** Fills in the signs of the student's own terminal. */
const forShell = (shell: Shell, html: string) => html.replaceAll("{teken}", () => SIGN[shell]).replaceAll("{wacht}", () => WAITING[shell]);

/** The one button that goes on. It is always at the bottom right, never inside the screen itself. */
function forward({ run, task, moment, canGoOn }: Engine): string {
  const { phase } = run.place;
  if (phase === "goal") return button(T.begin, { type: "next" }, "primary", "next");
  if (phase === "check" && moment.item) return button(T.next, { type: "nextItem" }, "primary", "continue");
  if (phase === "quiz" && moment.answered) return button(T.next, { type: "goto", phase: "quiz" }, "primary", "continue");
  if (task && run.mode === "demo") {
    const label = run.step === 0 ? T.demoStart : run.step < task.demo.length ? T.demoNext : T.demoToFollowUp;
    return button(label, { type: "demoNext" }, "primary", "demo");
  }
  return canGoOn ? button(T.next, { type: "next" }, "primary", "next") : "";
}

/** Signs of the subject, such as `{hash1}`. */
const fillOwnSigns = (text: string, state: State | undefined) => subject.fill?.(text, state) ?? text;

/** The whole lesson screen. Every screen has the same places for progress, restore, content and navigation. */
export function renderScreen(engine: Engine): string {
  const { run, moment } = engine;
  const phases = (Object.keys(T.phases) as (keyof typeof T.phases)[]).filter((phase) => phase !== "check" || engine.section.startCheck).map((phase) =>
    `<li${phase === run.place.phase ? ' aria-current="step"' : ""}>${T.phases[phase]}</li>`).join("");
  const welcome = moment.welcome
    ? box("info", T.welcomeBack, p(fill(T.welcomeBackText, { place: placeName(engine) }))) : "";
  const body = run.place.phase === "goal" ? goalScreen(engine) : run.place.phase === "check" ? startCheckScreen(engine) : run.place.phase === "quiz" ? quizScreen(engine)
    : run.place.phase === "result" ? resultScreen(engine) : taskScreen(engine);
  const first = run.place.phase === "goal";
  // Every item of the start check is a screen of its own.
  const item = run.place.phase === "check" ? moment.item?.item.id ?? engine.startItem?.id ?? String(!!engine.own.check) : "";
  const fillPaths = (html: string) => html.replaceAll("{pad}", () => e(engine.folderPath(engine.shell))).replaceAll("{toolpad}", () => e(engine.folderPath("tool")));
  return fillOwnSigns(fillPaths(forShell(engine.shell, `<header><div><p class="where">${e(engine.section.title)} · ${e(placeName(engine))}</p><ol class="phases">${phases}</ol>${hud(engine)}</div>` +
    `<div class="restore">${button(T.restore, { type: "restore" }, "secondary", "restore")}<p class="quiet">${T.safe}</p></div></header>` +
    `${welcome}<div class="screen" data-screen="${e(`${JSON.stringify(run.place)} ${run.mode} ${run.mode === "do" ? item + (run.notes?.length ?? "") : run.step}`)}">${body}</div>` +
    `<nav aria-label="Stappen">${first ? "" : button(T.previous, { type: "previous" }, "secondary", "previous")}` +
    `${forward(engine)}</nav>`)), engine.state);
}

/** Text for the live region: only what is new. */
export function announcement(engine: Engine): string {
  const { moment, run, task } = engine;
  const f = moment.feedback;
  return fillOwnSigns(forShell(engine.shell, [
    moment.notice, ...moment.changes, moment.error && `${T.toolMessage}. ${moment.error.meaning}`, moment.notYet, moment.need, moment.noteWrong,
    f && `${verdict(f)} ${f.question.of ? T.yourReason : T.yourAnswer} ${f.question.options[f.option]!.text}${/[.?!]$/.test(f.question.options[f.option]!.text) ? "" : "."} ${f.text}`,
    moment.item?.item.success, engine.startCheckDone && run.place.phase === "check" ? T.startDone : "",
    run.mode === "done" && task ? `${T.done}. ${task.success}` : "",
    moment.thinking ? T.dialogueBusy : run.dialogue?.at(-1)?.question,
  ].filter(Boolean).join(" ").replace(/`/g, "")).replaceAll("&gt;", ">"), engine.state);
}
