import * as fs from "node:fs";
import * as path from "node:path";
import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Document } from "yaml";
import { CHECK_NAMES } from "./checks.ts";
import { splitCommand } from "./sandbox.ts";
import type { Badge, Course, GitErrorRule, QuizItem, Section, Task } from "./types.ts";

type Path = (string | number)[];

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
    try { text = fs.readFileSync(file, "utf8"); } catch { problems.push(`${this.name}: file not found`); }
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

function validateQuestion(s: Source, at: Path): void {
  s.text(...at, "text");
  const options = s.list([...at, "options"], 2);
  for (const i of options) {
    s.text(...at, "options", i, "text");
    s.text(...at, "options", i, "feedback");
  }
  const correct = options.filter((i) => s.get([...at, "options", i, "correct"]) === true).length;
  if (options.length && correct !== 1) s.fail([...at, "options"], `needs exactly 1 correct option, found ${correct}`);
}

function validateCheck(s: Source, at: Path): void {
  const value = s.get(at);
  const keys = value && typeof value === "object" ? Object.keys(value) : [];
  if (keys.length !== 1 || !(CHECK_NAMES as readonly string[]).includes(keys[0]!)) {
    return s.fail(at, `unknown check "${keys.join(", ")}". Use one of: ${CHECK_NAMES.join(", ")}`);
  }
  const key = keys[0]!;
  if (key === "all" || key === "any") for (const i of s.list([...at, key])) validateCheck(s, [...at, key, i]);
  if (key === "not") validateCheck(s, [...at, key]);
}

function validateInstruction(s: Source, at: Path): void {
  for (const key of ["what", "where", "result"]) s.text(...at, key);
}

function validateSetup(s: Source, at: Path): void {
  for (const i of s.list(at)) {
    const key = Object.keys(s.get([...at, i]) ?? {})[0] ?? "";
    if (!["init", "write", "stage", "commit"].includes(key)) s.fail([...at, i], `unknown setup step "${key}"`);
  }
}

function loadTask(root: string, file: string, problems: string[], challenge = false): Task {
  const s = new Source(root, file, problems);
  for (const key of ["id", "title", "success"]) s.text(key);
  s.list(["learningGoals"]);
  validateSetup(s, ["setup"]);
  validateInstruction(s, ["do"]);
  const ask = s.get(["ask"]);
  if (ask) {
    validateQuestion(s, ["ask"]);
    if (s.get(["check"])) s.fail(["check"], "use check or ask, not both");
  } else validateCheck(s, ["check"]);
  if (s.get(["gitSays"]) !== undefined) for (const i of s.list(["gitSays"])) s.text("gitSays", i, "meaning");
  if (!challenge && !s.get(["after"])) s.fail(["after"], "a picture of the situation after the task is missing");
  for (const key of ["question", "look", "hint", "smallerStep"]) s.text("help", key);
  validateQuestion(s, ["help", "choice"]);
  for (const i of s.list(["demo"])) {
    s.text("demo", i, "explain");
    const command = s.get(["demo", i, "command"]);
    if (!command && !ask && !s.get(["demo", i, "write"])) s.fail(["demo", i], "needs a command or a write step");
    if (command && splitCommand(command)[0] !== "git") s.fail(["demo", i], "a demo may only run git");
  }
  s.text("followUp", "title");
  validateSetup(s, ["followUp", "setup"]);
  for (const i of s.list(["followUp", "steps"])) {
    const at: Path = ["followUp", "steps", i];
    validateQuestion(s, [...at, "question"]);
    validateInstruction(s, [...at, "do"]);
    validateCheck(s, [...at, "check"]);
    s.text(...at, "hint");
  }
  (s.get(["diagnose"]) ?? []).forEach((_: unknown, i: number) => {
    validateCheck(s, ["diagnose", i, "when"]);
    s.text("diagnose", i, "text");
  });
  if (challenge) for (const i of s.list(["questions"])) validateQuestion(s, ["questions", i]);
  const markdown = file.replace(/\.yaml$/, ".md");
  const text = fs.existsSync(markdown) ? fs.readFileSync(markdown, "utf8") : undefined;
  return { diagnose: [], questions: [], ...(ask ? { check: { all: [] } } : {}), ...s.data, ...(text ? { text } : {}) };
}

function loadSection(root: string, folder: string, problems: string[]): Section {
  const dir = path.join(root, folder);
  const s = new Source(root, path.join(dir, "onderdeel.yaml"), problems);
  for (const key of ["id", "title", "goal", "duration", "nextStep"]) s.text(key);
  const load = (key: string, sub: string, challenge = false) =>
    s.list([key]).map((i) => loadTask(root, path.join(dir, sub, `${s.get([key, i])}.yaml`), problems, challenge));
  const section: Section = {
    ...s.data,
    explanation: load("explanation", "uitleg"),
    practice: load("practice", "oefenen"),
    challenges: load("challenges", "challenge", true),
    quiz: [],
  };
  const quiz = new Source(root, path.join(dir, "quiz.yaml"), problems);
  const items = quiz.list(["questions"], 3);
  if (items.length > 5) quiz.fail(["questions"], "use 3 to 5 questions");
  for (const i of items) {
    quiz.text("questions", i, "id");
    for (const v of quiz.list(["questions", i, "variants"], 2)) validateQuestion(quiz, ["questions", i, "variants", v]);
  }
  section.quiz = (quiz.data.questions ?? []) as QuizItem[];

  const goals = new Set((section.learningGoals ?? []).map((g) => g.id));
  const tasks = [...section.explanation, ...section.practice, ...section.challenges];
  const ids = [...tasks.map((t) => t.id), ...section.quiz.map((q) => q.id)];
  for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) problems.push(`${folder}: id "${id}" is used twice`);
  const used = [...tasks.flatMap((t) => t.learningGoals ?? []), ...section.quiz.map((q) => q.learningGoal)];
  for (const goal of new Set(used)) if (!goals.has(goal)) problems.push(`${folder}: unknown learning goal "${goal}"`);
  (section.learningGoals ?? []).forEach((goal, i) => {
    s.text("learningGoals", i, "name");
    s.text("learningGoals", i, "text");
    if (!section.quiz.some((q) => q.learningGoal === goal.id)) s.fail(["learningGoals", i], "has no quiz question");
    if (!section.practice.some((t) => t.id === goal.exercise)) s.fail(["learningGoals", i], "exercise is not a practice task");
    for (const c of section.challenges) if (!c.learningGoals?.includes(goal.id)) s.fail(["learningGoals", i], `is not part of challenge ${c.id}`);
  });
  return section;
}

/** Loads all lessons. Problems name the file and line, so a teacher can fix them without programming. */
export function loadCourse(root: string): { course: Course; problems: string[] } {
  const problems: string[] = [];
  const index = new Source(root, path.join(root, "onderdelen.yaml"), problems);
  const sections = index.list(["sections"]).map((i) => {
    index.text("sections", i, "title");
    const { folder, ...entry } = index.get(["sections", i]);
    return { number: i + 1, ...entry, ...(folder ? { section: { ...loadSection(root, folder, problems), number: i + 1 } } : {}) };
  });
  const errors = new Source(root, path.join(root, "gedeeld", "git-meldingen.yaml"), problems);
  for (const i of errors.list(["errors"])) for (const key of ["id", "meaning", "firstStep"]) errors.text("errors", i, key);
  const badges = new Source(root, path.join(root, "gedeeld", "badges.yaml"), problems);
  for (const i of badges.list(["badges"])) for (const key of ["id", "title", "description"]) badges.text("badges", i, key);
  return {
    course: { sections, errors: (errors.data.errors ?? []) as GitErrorRule[], badges: (badges.data.badges ?? []) as Badge[] },
    problems,
  };
}
