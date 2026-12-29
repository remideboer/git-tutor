import MarkdownIt from "markdown-it";
import type { Engine } from "./engine.ts";
import { toPicture } from "./git.ts";
import { describePicture, escapeHtml as e, renderPicture } from "./picture.ts";
import { goalFacts, goalStatus, levelOf } from "./progress.ts";
import { MAX_TURNS } from "./socratic.ts";
import { fill, T } from "./text.ts";
import type { Instruction, Picture, Place, Question, Task } from "./types.ts";

const markdown = new MarkdownIt({ html: false, linkify: false });
const inline = (text: string) => markdown.renderInline(text);

const button = (label: string, action: object, kind: "primary" | "secondary" = "secondary", id = "") =>
  `<button type="button" class="${kind}"${id ? ` id="${id}"` : ""} data-action="${e(JSON.stringify(action))}">${e(label)}</button>`;
const box = (kind: string, title: string, body: string) => `<section class="box ${kind}"><h3>${e(title)}</h3>${body}</section>`;
const p = (text: string, kind = "") => `<p${kind ? ` class="${kind}"` : ""}>${inline(text)}</p>`;

function picture(title: string, value: Picture): string {
  return `<figure><figcaption>${e(title)}</figcaption>${renderPicture(value)}` +
    `<details><summary>${e(T.pictureAsText)}</summary>${describePicture(value).map((l) => `<p>${e(l)}</p>`).join("")}</details></figure>`;
}

function instruction(d: Instruction): string {
  return `<dl class="task"><dt>${T.what}</dt><dd>${inline(d.what)}</dd><dt>${T.where}</dt><dd>${inline(d.where)}</dd>` +
    `<dt>${T.after}</dt><dd>${inline(d.result)}</dd></dl><p class="row">` +
    (d.openFile ? button(fill(T.openFile, { file: d.openFile }), { type: "openFile", file: d.openFile }) : "") +
    (d.openExplorer ? button(T.openExplorer, { type: "explorer" }) : "") +
    `${button(T.openTerminal, { type: "terminal" })}</p>`;
}

function question(q: Question, engine: Engine, action: "answer" | "choice", locked = false): string {
  const f = engine.moment.feedback?.kind === action ? engine.moment.feedback : undefined;
  const options = q.options.map((option, i) => {
    const mark = f?.option === i ? (f.correct ? "✓ " : "↻ ") : "";
    return `<li><button type="button" class="option" id="${action}-${i}"${locked ? " disabled" : ""} data-action="${e(JSON.stringify({ type: action, option: i }))}">${mark}${inline(option.text)}</button></li>`;
  }).join("");
  return `<p class="question">${inline(fillRepository(q.text, engine))}</p><ol class="options">${options}</ol>`;
}

/** Lets a question refer to the student's own repository. */
function fillRepository(text: string, { state }: Engine): string {
  const latest = state?.commits[0];
  return fill(text, {
    message: latest?.message ?? "", files: latest?.files.join(" en ") ?? "", commits: state?.commits.length ?? 0,
    pending: state?.working.map((f) => f.path).join(" en ") ?? "",
  });
}

function feedback(engine: Engine, kind: "answer" | "choice" = "answer"): string {
  const f = engine.moment.feedback;
  if (f?.kind !== kind) return "";
  const title = f.correct ? T.right : T.notRight;
  const extra = f.correct ? "" : p(f.returns ? T.returnsLater : T.tryAnother);
  return box(f.correct ? "good" : "info", title, p(f.text) + extra);
}

function messages(engine: Engine): string {
  const { moment } = engine;
  const parts: string[] = [];
  if (moment.notice) parts.push(`<p class="notice">${inline(moment.notice)}</p>`);
  if (moment.changes.length) parts.push(box("info", T.changed, moment.changes.map((l) => `<p>${e(l)}</p>`).join("")));
  if (moment.error) {
    parts.push(box("info", T.gitMessage,
      p(`**${T.gitMeaning}** ${moment.error.meaning}`) + p(`**${T.gitFirstStep}:** ${moment.error.firstStep}`)));
  }
  if (moment.notYet) parts.push(box("info", T.notYet, p(moment.notYet)));
  return parts.join("");
}

/** The literal output of Git with its meaning, so the terminal holds no surprises. */
function gitSays(task: Task): string {
  if (!task.gitSays) return "";
  const lines = task.gitSays.map((l) => `<li>${l.line ? `<pre><code>${e(l.line)}</code></pre>` : ""}${p(l.meaning)}</li>`).join("");
  const output = task.gitSays.some((l) => l.line);
  return box("info", T.gitSays, `${output ? "" : p(T.gitSaysNothing)}<ul class="plain">${lines}</ul>${output ? p(T.gitSaysNote, "quiet") : ""}`);
}

function badgeNews(engine: Engine): string {
  return engine.moment.badges.map((id) => {
    const badge = engine.course.badges.find((b) => b.id === id)!;
    return box("good", T.newBadge, p(`**${badge.title}**: ${badge.description}`));
  }).join("");
}

function helpBlock(engine: Engine): string {
  const { run, task } = engine;
  if (!task || run.mode !== "do" || engine.taskProgress?.done && run.prepared === undefined) return "";
  const { help } = task;
  const texts = [help.question, help.look, help.hint];
  const opened = Array.from({ length: run.helpShown }, (_, i) =>
    `<li><strong>${e(T.helpSteps[i]!)}</strong>${i < 3 ? p(texts[i]!) : question(help.choice, engine, "choice") + feedback(engine, "choice")}</li>`).join("");
  const smaller = engine.needsSmallerStep ? box("info", T.smallerStep, p(help.smallerStep)) : "";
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
  return box("info", T.stuck, p(T.stuckText) +
    `<div class="choices"><div>${button(T.think, { type: "think" })}${p(T.thinkText)}</div><div>${button(T.show, { type: "show" })}${p(T.showText)}</div></div>`);
}

function taskPictures(engine: Engine): string {
  const { run, task, state } = engine;
  if (!task || !state || run.prepared === undefined) return "";
  const now = picture(T.pictureNow, toPicture(state));
  const note = p(T.pictureNote, "quiet");
  if (run.mode === "done" || run.mode === "questions" || run.mode === "demo") {
    return (run.before && !(run.mode === "demo" && run.step === 0) ? picture(T.pictureBefore, run.before) : "") + now + note;
  }
  return now + (run.mode === "do" && task.after ? picture(T.pictureAfter, task.after) : "") + note;
}

function taskScreen(engine: Engine): string {
  const { run, task, moment } = engine;
  if (!task) return "";
  const [text = "", more] = (task.text ?? "").split(/^## Meer weten\s*$/m);
  const explanation = markdown.render(text) + (more ? `<details><summary>${T.moreHeading}</summary>${markdown.render(more)}</details>` : "");
  const concept = task.newConcept ? `<p class="concept">${inline(fill(T.newConcept, { concept: task.newConcept }))}</p>` : "";
  const intro = run.place.phase === "challenge" ? p(T.challengeIntro) : "";
  const title = `<h1 id="title" tabindex="-1">${e(run.mode === "followUp" ? task.followUp.title : task.title)}</h1>`;
  const seen = messages(engine);

  if (run.mode === "demo") {
    const step = task.demo[run.step - 1];
    const shown = step
      ? `<p class="quiet">${fill(T.stepOf, { n: run.step, total: task.demo.length })}</p>` +
        (step.command ? `<pre><code>${e(step.command)}</code></pre>` : "") +
        (step.write ? `<p>${fill(T.demoWrite, { file: e(step.write.path) })}</p><pre><code>${e(step.write.text)}</code></pre>` : "") + p(step.explain)
      : p(T.demoIntro);
    const label = run.step === 0 ? T.demoStart : run.step < task.demo.length ? T.demoNext : T.demoToFollowUp;
    return `${title}<h2>${T.demoHeading}</h2>${shown}${seen}${step ? taskPictures(engine) : ""}<p class="row">${button(label, { type: "demoNext" }, "primary", "demo")}</p>`;
  }
  if (run.mode === "followUp") {
    const step = engine.followUpStep!;
    const f = run.questionAnswered
      ? `${feedback(engine)}<h2>${T.followUpDo}</h2>${instruction(step.do)}${seen}${taskPictures(engine)}<p class="row">${button(T.check, { type: "check" }, "primary", "check")}</p>` +
        (engine.needsSmallerStep ? box("info", T.hint, p(step.hint)) + `<p class="row">${button(T.demoAgain, { type: "show" })}</p>` : "")
      : `${seen}${question(step.question, engine, "answer")}${feedback(engine)}${p(T.answerFirst, "quiet")}${taskPictures(engine)}`;
    return `${title}<p class="quiet">${fill(T.stepOf, { n: run.step + 1, total: task.followUp.steps.length })}</p>${f}`;
  }
  if (run.mode === "questions") {
    return `${title}${box("good", T.done, p(task.success))}${taskPictures(engine)}<h2>${T.challengeQuestions}</h2>` +
      `<p class="quiet">${fill(T.questionOf, { n: run.step + 1, total: task.questions.length })}</p>` +
      `${question(task.questions[run.step]!, engine, "answer")}${feedback(engine)}`;
  }
  if (run.mode === "done") {
    const challenge = run.place.phase === "challenge"
      ? p(run.helpUsed < 4 ? T.challengeAchieved : T.challengeWithHelp) + (run.helpUsed < 4 ? "" : button(T.challengeNew, { type: "newChallenge" })) : "";
    return `${title}${feedback(engine)}${box("good", T.done, p(task.success) + (moment.approach ? p(moment.approach) : "") + challenge)}` +
      `${badgeNews(engine)}${gitSays(task)}${seen}${taskPictures(engine)}`;
  }
  if (engine.taskProgress?.done && run.prepared === undefined) {
    return `${title}${explanation}${gitSays(task)}${p(T.doneBefore)}<p class="row">${button(T.again, { type: "again" })}</p>`;
  }
  const ask = task.ask ? question(task.ask, engine, "answer") + feedback(engine) : "";
  return `${title}${concept}${intro}${explanation}${instruction(task.do)}${ask}${seen}${taskPictures(engine)}` +
    `<p class="row">${task.ask ? "" : button(T.check, { type: "check" }, "primary", "check")}` +
    `${run.place.phase === "challenge" ? button(T.challengeLater, { type: "goto", phase: "result" }) : ""}</p>${helpBlock(engine)}`;
}

function goalScreen(engine: Engine): string {
  const { section } = engine;
  const total = section.explanation.length + section.practice.length + 2;
  const example: Picture = { repository: true, working: ["plan.md"], staged: ["plan.md"], commits: ["Voeg plan toe"] };
  return `<h1 id="title" tabindex="-1">${e(section.title)}</h1>${p(T.goalGit)}<h2>${T.goalHeading}</h2>${p(section.goal)}` +
    `<ul>${section.learningGoals.map((g) => `<li>${inline(g.text)}</li>`).join("")}</ul>` +
    p(T.goalNewWords) + p(fill(T.goalSteps, { total, duration: section.duration })) + p(T.goalPause) +
    `<h2>${T.goalPicture}</h2>${renderPicture(example)}${p(T.goalPictureText)}` +
    `<h2>${T.goalLevels}</h2><ul>${Object.values(T.levelParts).map((l) => `<li>${l}</li>`).join("")}</ul>`;
}

function quizScreen(engine: Engine): string {
  const { section, own, moment } = engine;
  const right = section.quiz.filter((q) => own.quiz[q.id]?.correct).length;
  const title = `<h1 id="title" tabindex="-1">${T.phases.quiz}</h1><p class="quiet">${fill(T.quizCount, { n: right, total: section.quiz.length })}</p>`;
  if (moment.answered) {
    return `${title}${question(moment.answered.question, engine, "answer", true)}${feedback(engine)}` +
      `<p class="row">${button(T.next, { type: "goto", phase: "quiz" }, "primary", "continue")}</p>`;
  }
  const item = engine.quizItem;
  if (!item) return `${title}${box("good", T.done, p(T.quizDone))}`;
  return `${title}${p(T.quizIntro)}${question(engine.quizVariant(item), engine, "answer")}`;
}

function resultScreen(engine: Engine): string {
  const { section, own, course, progress } = engine;
  const level = levelOf(section, own);
  const parts = (["practised", "explained", "independent"] as const).map((k) => `<li>${level[k] ? "✓" : "○"} ${T.levelParts[k]}</li>`).join("");
  const goals = section.learningGoals.map((g) => {
    const status = goalStatus(section, g.id, own);
    const facts = goalFacts(section, g.id, own);
    const exercise = section.practice.find((t) => t.id === g.exercise)!;
    const index = section.practice.indexOf(exercise);
    return `<li><strong>${e(g.name)}: ${T.statusIcon[status]} ${T.status[status]}</strong><br>${inline(g.text)}<br>` +
      `<span class="quiet">${fill(T.quizCount, { n: facts.quizCorrect, total: facts.quizTotal })}</span>` +
      (status === "underControl" ? "" : `<br>${button(fill(T.resultPractise, { task: exercise.title }), { type: "goto", phase: "practice", index })}`) + "</li>";
  }).join("");
  const done = section.practice.filter((t) => own.tasks[t.id]?.done);
  const facts = [
    fill(T.factNoHelp, { n: done.filter((t) => own.tasks[t.id]!.lastHelp === 0).length, total: section.practice.length }),
    fill(T.factAttempts, { n: Object.values(own.tasks).reduce((sum, t) => sum + t.attempts, 0) }),
    fill(T.factQuiz, { n: section.quiz.filter((q) => own.quiz[q.id]?.correct).length, total: section.quiz.length }),
  ];
  const next = !level.practised ? p(T.nextPractice) + button(T.toPractice, { type: "goto", phase: "practice" }, "primary")
    : !level.explained ? p(T.nextQuiz) + button(T.toQuiz, { type: "goto", phase: "quiz" }, "primary")
    : !level.independent ? p(T.nextChallenge) + button(T.toChallenge, { type: "newChallenge" }, "primary")
    : p(section.nextStep) + button(T.challengeNew, { type: "newChallenge" });
  const badges = course.badges.map((b) =>
    `<li>${progress.badges[b.id] ? "✓" : "○"} <strong>${e(b.title)}</strong> (${progress.badges[b.id] ? T.badgeEarned : T.badgeOpen})<br>${inline(b.description)}</li>`).join("");
  return `<h1 id="title" tabindex="-1">${T.resultHeading}</h1><h2>${T.resultNext}</h2>${next}` +
    `<h2>${fill(T.levelLine, { level: level.level })}</h2><ul class="plain">${parts}</ul>` +
    `<h2>${T.resultGoals}</h2><ul class="plain goals">${goals}</ul>` +
    `<h2>${T.resultFacts}</h2><ul>${facts.map((f) => `<li>${f}</li>`).join("")}</ul><h2>${T.badges}</h2><ul class="plain">${badges}</ul>`;
}

export function placeName(engine: Engine, place: Place = engine.run.place): string {
  const { section } = engine;
  const steps = place.phase === "explain" ? section.explanation.length : place.phase === "practice" ? section.practice.length : 0;
  const name = T.phases[place.phase];
  return "index" in place ? `${name}, ${fill(T.stepOf, { n: place.index + 1, total: steps }).toLowerCase()}` : name;
}

/** The whole lesson screen. Every screen has the same places for progress, restore, content and navigation. */
export function renderScreen(engine: Engine): string {
  const { run, moment } = engine;
  const phases = (Object.keys(T.phases) as (keyof typeof T.phases)[]).map((phase) =>
    `<li${phase === run.place.phase ? ' aria-current="step"' : ""}>${T.phases[phase]}</li>`).join("");
  const welcome = moment.welcome
    ? box("info", T.welcomeBack, p(fill(T.welcomeBackText, { place: placeName(engine) }))) : "";
  const body = run.place.phase === "goal" ? goalScreen(engine) : run.place.phase === "quiz" ? quizScreen(engine)
    : run.place.phase === "result" ? resultScreen(engine) : taskScreen(engine);
  const first = run.place.phase === "goal";
  return `<header><div><p class="where">${e(engine.section.title)} · ${e(placeName(engine))}</p><ol class="phases">${phases}</ol></div>` +
    `<div class="restore">${button(T.restore, { type: "restore" }, "secondary", "restore")}<p class="quiet">${T.safe}</p></div></header>` +
    `${welcome}<div class="screen" data-screen="${e(`${JSON.stringify(run.place)} ${run.mode} ${run.mode === "do" ? "" : run.step}`)}">${body}</div>` +
    `<nav aria-label="Stappen">${first ? "" : button(T.previous, { type: "previous" }, "secondary", "previous")}` +
    `${engine.canGoOn ? button(first ? T.begin : T.next, { type: "next" }, "primary", "next") : ""}</nav>`;
}

/** Text for the live region: only what is new. */
export function announcement(engine: Engine): string {
  const { moment, run, task } = engine;
  const f = moment.feedback;
  return [
    moment.notice, ...moment.changes, moment.error && `${T.gitMessage}. ${moment.error.meaning}`, moment.notYet,
    f && `${f.correct ? T.right : T.notRight} ${f.text}`,
    run.mode === "done" && task ? `${T.done}. ${task.success}` : "",
    moment.thinking ? T.dialogueBusy : run.dialogue?.at(-1)?.question,
  ].filter(Boolean).join(" ").replace(/`/g, "");
}
