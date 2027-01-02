import * as fs from "node:fs";
import * as path from "node:path";
import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Document } from "yaml";
import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import { checkNames } from "./checks.ts";
import { COLOUR_NAMES, isColour, type Theme } from "./colours.ts";
import { DEMO_COMMANDS, splitCommand } from "./sandbox.ts";
import type { Badge, Course, ErrorRule, QuizItem, Section, StartCheck, Task } from "./types.ts";

type Path = (string | number)[];

/** Git on Windows can write lesson files with other line endings. The lessons are the same in both forms. */
const readText = (file: string) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");

/** One content file, with messages that point to the file and line. */
class Source {
  readonly data: any;
  private readonly name: string;
  private readonly doc: Document;
  private readonly lines = new LineCounter();
  private readonly problems: string[];

  constructor(root: string, file: string, problems: string[]) {
    this.name = path.relative(root, file).replaceAll("\\", "/");
    this.problems = problems;
    let text = "";
    try { text = readText(file); } catch { problems.push(`${this.name}: file not found`); }
    this.doc = parseDocument(text, { lineCounter: this.lines });
    for (const error of this.doc.errors) {
      problems.push(`${this.name}:${this.lines.linePos(error.pos[0]).line}: ${error.message.split("\n")[0]}`);
    }
    this.data = this.doc.errors.length ? {} : (this.doc.toJS() ?? {});
  }

  fail(at: Path, message: string): void {
    let node: unknown;
    for (let n = at.length; n >= 0 && !node; n--) node = n ? this.doc.getIn(at.slice(0, n), true) : this.doc.contents;
    const range = isMap(node) || isSeq(node) || isScalar(node) ? node.range : undefined;
    const line = range ? this.lines.linePos(range[0]).line : 1;
    this.problems.push(`${this.name}:${line}: ${at.join(".") || "file"}: ${message}`);
  }

  get(at: Path): any {
    return at.reduce<any>((value, key) => value?.[key], this.data);
  }

  text(...at: Path): void {
    const value = this.get(at);
    if (typeof value !== "string" || !value.trim()) this.fail(at, "text is missing");
  }

  list(at: Path, min = 1): number[] {
    const value = this.get(at);
    if (!Array.isArray(value) || value.length < min) {
      this.fail(at, `needs a list with at least ${min} item(s)`);
      return [];
    }
    return value.map((_, i) => i);
  }
}

/** With `choice`, every option may hold reasons instead of being right or not. */
function validateQuestion(s: Source, at: Path, choice = false): void {
  s.text(...at, "text");
  const options = s.list([...at, "options"], 2);
  for (const i of options) {
    s.text(...at, "options", i, "text");
    s.text(...at, "options", i, "feedback");
  }
  if (choice && options.some((i) => s.get([...at, "options", i, "reasons"]))) {
    for (const i of options) {
      const own: Path = [...at, "options", i];
      if (!["more", "less"].includes(s.get([...own, "fit"]))) s.fail([...own, "fit"], 'use "more" or "less"');
      const reasons = s.list([...own, "reasons"], 2), fitting = reasons.filter((r) => s.get([...own, "reasons", r, "correct"]) === true).length;
      for (const r of reasons) for (const key of ["text", "feedback"]) s.text(...own, "reasons", r, key);
      if (!fitting || fitting === reasons.length) s.fail([...own, "reasons"], "needs a reason that fits the situation and one that does not");
    }
    if (!options.some((i) => s.get([...at, "options", i, "fit"]) === "more")) s.fail([...at, "options"], 'needs an option with "fit: more"');
    return;
  }
  const correct = options.filter((i) => s.get([...at, "options", i, "correct"]) === true).length;
  if (options.length && correct !== 1) s.fail([...at, "options"], `needs exactly 1 correct option, found ${correct}`);
}

function validateCheck(s: Source, at: Path): void {
  const value = s.get(at);
  const keys = value && typeof value === "object" ? Object.keys(value) : [];
  if (keys.length !== 1 || !checkNames().includes(keys[0]!)) {
    return s.fail(at, `unknown check "${keys.join(", ")}". Use one of: ${checkNames().join(", ")}`);
  }
  const key = keys[0]!;
  if (key === "all" || key === "any") for (const i of s.list([...at, key])) validateCheck(s, [...at, key, i]);
  if (key === "not") validateCheck(s, [...at, key]);
}

function validateInstruction(s: Source, at: Path): void {
  for (const key of ["what", "where", "result"]) s.text(...at, key);
  const { page, review } = s.get(at) ?? {}, pages = Object.keys(subject.service?.pages ?? {});
  if (page !== undefined && !pages.includes(page)) s.fail([...at, "page"], `use one of: ${pages.join(", ")}`);
  for (const key of ["connect", "address"]) if (s.get([...at, key]) && !subject.service) s.fail([...at, key], "the subject has no service");
  if (s.get([...at, "form"])) {
    s.text(...at, "form", "title");
    for (const i of s.list([...at, "form", "rows"])) s.text(...at, "form", "rows", i, "name");
  }
  if (!review) return;
  if (review.when) { validateCheck(s, [...at, "review", "when"]); s.text(...at, "review", "waiting"); }
  for (const i of s.list([...at, "review", "remarks"])) for (const key of ["file", "line", "text"]) s.text(...at, "review", "remarks", i, key);
}

function validateNeeds(s: Source, at: Path): void {
  if (s.get(at) === undefined) return;
  for (const i of s.list(at)) {
    const need = s.get([...at, i]) ?? {}, kinds = ["folder", "visited", "commands", "ran", "state"].filter((k) => k in need);
    if (kinds.length !== 1) s.fail([...at, i], "needs exactly one of: folder, visited, commands, ran, state");
    if (kinds[0] !== "folder") s.text(...at, i, "text");
    if (kinds[0] === "ran") s.list([...at, i, "ran"]);
    if (kinds[0] === "state") validateCheck(s, [...at, i, "state"]);
  }
}

function validateNote(s: Source, at: Path, followUp = false): void {
  if (s.get(at) === undefined) return;
  if (!followUp) validateInstruction(s, [...at, "do"]);
  for (const key of ["label", "wrong", "saved"]) s.text(...at, key);
  s.list([...at, "answer"]);
  validateNeeds(s, [...at, "needs"]);
}

/** A hidden name must belong to a file in the practice folder or to another name of the subject, or the picture would still show it. */
function validateHide(s: Source, at: Path): void {
  const steps = s.get([...at, "setup"]) ?? [];
  const names = [...steps.map((step: any) => step?.write?.path), ...(subject.names?.(steps) ?? [])];
  (s.get([...at, "hide"]) ?? []).forEach((file: string, i: number) => {
    if (!names.includes(file)) s.fail([...at, "hide", i], `"${file}" is not a name in setup`);
  });
}

function validateSetup(s: Source, at: Path): void {
  for (const i of s.list(at)) {
    const key = Object.keys(s.get([...at, i]) ?? {})[0] ?? "";
    if (!["write", "folder", "terminal", ...Object.keys(subject.steps)].includes(key)) s.fail([...at, i], `unknown setup step "${key}"`);
  }
}

function loadTask(root: string, file: string, problems: string[], challenge = false, service = false): Task {
  const s = new Source(root, file, problems);
  for (const key of ["id", "title", "success"]) s.text(key);
  s.list(["learningGoals"]);
  validateSetup(s, ["setup"]);
  if (s.get(["event"])) { validateCheck(s, ["event", "when"]); validateSetup(s, ["event", "steps"]); }
  validateInstruction(s, ["do"]);
  const ask = s.get(["ask"]);
  if (ask) validateQuestion(s, ["ask"], true);
  if (!ask || s.get(["check"])) validateCheck(s, ["check"]);
  if (s.get(["compare"])) {
    s.text("compare", "file");
    for (const side of ["old", "new"]) s.list(["compare", side]);
    for (const key of ["oldIn", "newIn"]) {
      const zone = s.get(["compare", key]);
      if (zone !== undefined && !config.zones.some((z) => z.id === zone)) s.fail(["compare", key], `use one of: ${config.zones.map((z) => z.id).join(", ")}`);
    }
  }
  if (s.get(["explainOutput"]) !== undefined) for (const i of s.list(["explainOutput"])) s.text("explainOutput", i, "meaning");
  if (s.get(["example"]) !== undefined) for (const i of s.list(["example"])) s.text("example", i, "text");
  if (!challenge && !s.get(["after"])) s.fail(["after"], "a picture of the situation after the task is missing");
  if (s.get(["halfway"])) s.text("halfway", "title");
  for (const key of ["question", "look", "hint", "smallerStep"]) s.text("help", key);
  validateQuestion(s, ["help", "choice"]);
  for (const i of s.list(["demo"])) {
    s.text("demo", i, "explain");
    const command = s.get(["demo", i, "command"]);
    if (!command && !ask && !s.get(["demo", i, "write"]) && !s.get(["demo", i, "picture"])) s.fail(["demo", i], "needs a command or a write step");
    if (service && !s.get(["demo", i, "picture"])) s.fail(["demo", i], "needs a picture, because a demonstration does not change the website");
    if (command && !DEMO_COMMANDS.includes(splitCommand(command)[0]!)) s.fail(["demo", i], `a demo may only run: ${DEMO_COMMANDS.join(", ")}`);
  }
  validateNeeds(s, ["needs"]);
  validateNote(s, ["note"]);
  validateHide(s, []);
  validateHide(s, ["followUp"]);
  s.text("followUp", "title");
  validateSetup(s, ["followUp", "setup"]);
  for (const i of s.list(["followUp", "steps"])) {
    const at: Path = ["followUp", "steps", i];
    validateQuestion(s, [...at, "question"]);
    validateInstruction(s, [...at, "do"]);
    validateNeeds(s, [...at, "needs"]);
    validateNote(s, [...at, "note"], true);
    if (s.get([...at, "ask"])) validateQuestion(s, [...at, "ask"], true);
    else if (!s.get([...at, "note"])) validateCheck(s, [...at, "check"]);
    s.text(...at, "hint");
  }
  (s.get(["diagnose"]) ?? []).forEach((_: unknown, i: number) => {
    validateCheck(s, ["diagnose", i, "when"]);
    s.text("diagnose", i, "text");
  });
  if (challenge) for (const i of s.list(["questions"])) validateQuestion(s, ["questions", i], true);
  const markdown = file.replace(/\.yaml$/, ".md");
  const text = fs.existsSync(markdown) ? readText(markdown) : undefined;
  return { diagnose: [], questions: [], ...(ask ? { check: { all: [] } } : {}), ...s.data, ...(text ? { text } : {}) };
}

function loadStartCheck(root: string, file: string, problems: string[]): StartCheck {
  const s = new Source(root, file, problems);
  validateSetup(s, ["setup"]);
  for (const i of s.list(["items"])) {
    s.text("items", i, "id");
    s.list(["items", i, "learningGoals"]);
    if (s.get(["items", i, "variants"])) {
      for (const v of s.list(["items", i, "variants"], 2)) validateQuestion(s, ["items", i, "variants", v]);
      continue;
    }
    validateInstruction(s, ["items", i, "do"]);
    validateCheck(s, ["items", i, "check"]);
    s.text("items", i, "success");
    for (const d of s.list(["items", i, "diagnose"])) {
      validateCheck(s, ["items", i, "diagnose", d, "when"]);
      s.text("items", i, "diagnose", d, "text");
    }
  }
  return s.data as StartCheck;
}

function loadSection(root: string, folder: string, problems: string[]): Section {
  const dir = path.join(root, folder);
  const s = new Source(root, path.join(dir, "onderdeel.yaml"), problems);
  for (const key of ["id", "title", "goal", "duration", "intro", "nextStep"]) s.text(key);
  const load = (key: string, sub: string, challenge = false) =>
    s.list([key]).map((i) => loadTask(root, path.join(dir, sub, `${s.get([key, i])}.yaml`), problems, challenge, s.data.service === true));
  const section: Section = {
    ...s.data,
    explanation: load("explanation", "uitleg"),
    practice: load("practice", "oefenen"),
    challenges: load("challenges", "challenge", true),
    quiz: [],
  };
  if (s.data.service && !subject.service) s.fail(["service"], "the subject has no service");
  const quiz = new Source(root, path.join(dir, "quiz.yaml"), problems);
  const items = quiz.list(["questions"], 3);
  if (items.length > 5) quiz.fail(["questions"], "use 3 to 5 questions");
  for (const i of items) {
    quiz.text("questions", i, "id");
    for (const v of quiz.list(["questions", i, "variants"], 2)) validateQuestion(quiz, ["questions", i, "variants", v], true);
  }
  section.quiz = (quiz.data.questions ?? []) as QuizItem[];

  if (s.data.startCheck) section.startCheck = loadStartCheck(root, path.join(dir, `${s.data.startCheck}.yaml`), problems);
  const start = section.startCheck?.items ?? [];

  const goals = new Set((section.learningGoals ?? []).map((g) => g.id));
  const tasks = [...section.explanation, ...section.practice, ...section.challenges];
  const ids = [...tasks.map((t) => t.id), ...section.quiz.map((q) => q.id), ...start.map((i) => i.id)];
  for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) problems.push(`${folder}: id "${id}" is used twice`);
  const used = [...tasks.flatMap((t) => t.learningGoals ?? []), ...section.quiz.map((q) => q.learningGoal), ...start.flatMap((i) => i.learningGoals ?? [])];
  for (const goal of new Set(used)) if (!goals.has(goal)) problems.push(`${folder}: unknown learning goal "${goal}"`);
  (section.learningGoals ?? []).forEach((goal, i) => {
    s.text("learningGoals", i, "name");
    s.text("learningGoals", i, "text");
    if (!section.quiz.some((q) => q.learningGoal === goal.id)) s.fail(["learningGoals", i], "has no quiz question");
    if (!section.practice.some((t) => t.id === goal.exercise)) s.fail(["learningGoals", i], "exercise is not a practice task");
    if (start.length && !start.some((item) => item.learningGoals?.includes(goal.id))) s.fail(["learningGoals", i], "is not part of the start check");
    for (const c of section.challenges) if (!c.learningGoals?.includes(goal.id)) s.fail(["learningGoals", i], `is not part of challenge ${c.id}`);
  });
  return section;
}

/** The shapes of an icon. Only paths are allowed, so an icon can never bring a script or a link into the lesson. */
function loadIcon(file: string): string | undefined {
  const text = fs.existsSync(file) ? readText(file) : "";
  return /^<svg xmlns="[^"]+" viewBox="0 0 512 512">((?:<path d="[\w\s.,-]+"\/>)+)<\/svg>\s*$/.exec(text)?.[1];
}

/** Loads all lessons. Problems name the file and line, so a teacher can fix them without programming. */
export function loadCourse(root: string): { course: Course; problems: string[] } {
  const problems: string[] = [];
  const index = new Source(root, path.join(root, "onderdelen.yaml"), problems);
  let count = 0;
  const sections = index.list(["sections"]).map((i) => {
    index.text("sections", i, "title");
    const { folder, ...entry } = index.get(["sections", i]);
    // A preparation comes before section 1 and does not change the numbers of the other sections.
    const number = entry.preparation ? 0 : ++count;
    if (!folder) return { ...entry, number };
    const section = loadSection(root, folder, problems);
    if (section.id !== entry.id) index.fail(["sections", i], `the id is "${entry.id}", but ${folder}/onderdeel.yaml has the id "${section.id}"`);
    return { ...entry, number, section: { ...section, number } };
  });
  const errors = new Source(root, path.join(root, "gedeeld", "meldingen.yaml"), problems);
  for (const i of errors.list(["errors"])) for (const key of ["id", "meaning", "firstStep"]) errors.text("errors", i, key);
  const badges = new Source(root, path.join(root, "gedeeld", "badges.yaml"), problems);
  for (const i of badges.list(["badges"])) {
    for (const key of ["id", "title", "description", "icon", "author"]) badges.text("badges", i, key);
    const svg = loadIcon(path.join(root, "gedeeld", "iconen", `${badges.get(["badges", i, "icon"])}.svg`));
    if (svg) badges.data.badges[i].svg = svg;
    else badges.fail(["badges", i, "icon"], "needs a file in gedeeld/iconen with only paths");
  }
  const colours = new Source(root, path.join(root, "gedeeld", "kleuren.yaml"), problems);
  for (const i of colours.list(["themes"])) {
    for (const key of ["id", "title", "description"]) colours.text("themes", i, key);
    for (const kind of ["light", "dark"]) for (const name of COLOUR_NAMES) {
      const at: Path = ["themes", i, kind, name];
      if (!isColour(colours.get(at))) colours.fail(at, `"${name}" needs a colour such as "#a34a00"`);
    }
  }
  return {
    course: { sections, errors: (errors.data.errors ?? []) as ErrorRule[], badges: (badges.data.badges ?? []) as Badge[], themes: (colours.data.themes ?? []) as Theme[] },
    problems,
  };
}
