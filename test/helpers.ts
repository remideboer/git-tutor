import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Engine } from "../src/core/engine.ts";
import { run } from "../src/core/run.ts";
import { loadCourse } from "../src/core/loader.ts";
import type { ProgressStore } from "../src/core/progress.ts";
import { Sandbox, splitCommand } from "../src/core/sandbox.ts";
import type { TutorModel } from "../src/core/socratic.ts";
import { toCommand } from "../src/core/explain.ts";
import type { Course, Need, Progress, Question } from "../src/core/types.ts";
import { config } from "../src/subject/config.ts";
import { subject } from "../src/subject/index.ts";
import { reachState } from "./cases.ts";

export const lessons = path.resolve(import.meta.dirname, "../lessons");
export const { course, problems } = loadCourse(lessons);

/** Keeps progress as text, like VS Code does between sessions. */
export class MemoryStore implements ProgressStore {
  text: string | undefined;
  load(): Progress | undefined { return this.text ? JSON.parse(this.text) : undefined; }
  async save(progress: Progress): Promise<void> { this.text = JSON.stringify(progress); }
}

/** How a program starts without a shell. */
const launched = (program: string, { env }: Sandbox): [string, string[]] => {
  const [file = program, ...first] = subject.launch?.(program, env) ?? [];
  return [file, first];
};

export const temporaryFolder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "tutor-")));

/** A student who types commands in a terminal and edits files. */
export class Student {
  readonly sandbox: Sandbox;
  readonly store: MemoryStore;
  readonly engine: Engine;
  private reader = subject.log?.reader();
  private offset = 0;
  /** The folder of the imitated terminal, seen from the practice folder. */
  folder = ".";

  /** VS Code tells the folder of the terminal and when a command ends. */
  private readonly tracked: boolean;

  constructor(options: { tracked?: boolean; root?: string; store?: MemoryStore; model?: TutorModel; sectionId?: string; course?: Course } = {}) {
    this.sandbox = new Sandbox(options.root ?? path.join(temporaryFolder(), "sandbox"));
    // A new step opens a new terminal in the practice folder.
    this.sandbox.beforeRebuild = async () => { this.folder = "."; if (this.tracked) this.engine.movedTo("."); };
    this.sandbox.afterRebuild = async () => { this.folder = this.sandbox.startFolder; if (this.tracked) this.engine.movedTo(this.folder); };
    this.tracked = options.tracked ?? false;
    this.store = options.store ?? new MemoryStore();
    this.engine = new Engine({ course: options.course ?? course, sectionId: options.sectionId ?? "terminal", sandbox: this.sandbox, store: this.store, model: options.model });
  }

  async start(): Promise<this> {
    await this.sandbox.create();
    await this.engine.start();
    return this;
  }

  /** Runs a line as the terminal would. */
  async type(line: string): Promise<void> {
    await this.run(line);
    if (!this.tracked) return;
    this.engine.movedTo(this.folder);
    this.engine.commandEnded();
  }

  /** The real program. Its own log, or else its exit code and output, tells the lesson what happened. */
  private async run(line: string): Promise<void> {
    const text = subject.fill?.(line, this.engine.state) ?? line, [program, ...args] = splitCommand(text);
    const cwd = path.join(this.sandbox.env.practiceDir, this.folder);
    if (program === "cd" || program === "mkdir") {
      const target = path.join(cwd, args[0]!);
      if (program === "mkdir") fs.mkdirSync(target);
      else if (fs.statSync(target, { throwIfNoEntry: false })?.isDirectory()) this.folder = path.relative(this.sandbox.env.practiceDir, target).replaceAll("\\", "/") || ".";
      return this.engine.folderChanged();
    }
    if (program === "ls" || program === "pwd") return;
    // Not a call that waits for the program: a program can ask this process for a secret.
    const [file, first] = launched(program!, this.sandbox);
    const result = await run(file, [...first, ...args], { cwd, env: { ...process.env, ...subject.variables(this.sandbox.env), ...subject.log?.variables(this.sandbox.traceFile) } });
    const exit = result.code, output = exit ? result.stdout + result.stderr : "";
    if (!this.reader) {
      const command = toCommand(text, exit, output);
      return this.engine.folderChanged(command && [command], command && [command]);
    }
    const log = fs.existsSync(this.sandbox.traceFile) ? fs.readFileSync(this.sandbox.traceFile, "utf8") : "";
    const commands = this.reader.push(log.slice(this.offset));
    this.offset = log.length;
    await this.engine.folderChanged(commands, this.reader.takeLooking());
  }

  async edit(file: string, text: string): Promise<void> {
    fs.appendFileSync(this.sandbox.filePath(file), text);
    await this.engine.folderChanged();
  }

  async replace(file: string, text: string): Promise<void> {
    fs.writeFileSync(this.sandbox.filePath(file), text);
    await this.engine.folderChanged();
  }

  /** "edit file: text" adds a line, "write file: text" replaces everything (\\n is a new line), "right answer" and "wrong answer" answer a question, anything else is a command. */
  async act(line: string): Promise<void> {
    if (line === "right answer") return this.answerRight();
    if (line === "wrong answer") return this.answerWrong();
    if (line === "right note") return this.noteRight();
    if (line === "wrong note") return this.engine.dispatch({ type: "note", text: "iets anders" });
    const write = /^write (\S+): (.*)$/.exec(line);
    if (write) return this.replace(write[1]!, write[2]!.replaceAll("\\n", "\n"));
    const edit = /^edit (\S+): (.*)$/.exec(line);
    await (edit ? this.edit(edit[1]!, `${edit[2]}\n`) : this.type(line));
  }

  async goTo(taskId: string): Promise<void> {
    const { section } = this.engine;
    for (const [phase, list] of [["explain", section.explanation], ["practice", section.practice]] as const) {
      const index = list.findIndex((t) => t.id === taskId);
      if (index >= 0) this.engine.own.run = { ...this.engine.run, place: { phase, index } };
    }
    const challenge = section.challenges.findIndex((t) => t.id === taskId);
    if (challenge >= 0) {
      this.engine.own.challengeRuns = challenge;
      this.engine.own.run = { ...this.engine.run, place: { phase: "challenge" } };
    }
    await this.engine.dispatch({ type: "again" });
  }

  noteRight(): Promise<void> {
    return this.engine.dispatch({ type: "note", text: this.engine.openNote!.answer.join(" en ") });
  }

  /** Does what an answer needs, in the way the lesson describes. */
  async satisfy(needs: Need[] = []): Promise<void> {
    const go = (to: string) => this.type(`cd ${path.posix.relative(this.folder, to) || "."}`);
    for (const need of needs) {
      if (need.visited) await go(need.visited);
      if (need.folder) await go(need.folder);
      for (let i = 0; i < (need.commands ?? 0); i++) await this.type("ls");
      if (need.state) await reachState(this, need.state);
      if (need.ran) {
        const command = need.ran[0]!.replace(/ !\S+/, ""), full = config.programs.includes(command.split(" ")[0]!) ? command : `${config.programs[0]} ${command}`;
        // The instruction can name more, such as the file that the program needs.
        await this.type(this.engine.instruction?.what.match(/`[^`]+`/g)?.map((c) => c.slice(1, -1)).find((c) => c.startsWith(`${full} `)) ?? full);
      }
    }
  }

  private get followUpQuestion() {
    const step = this.engine.followUpStep!;
    return step.ask && this.engine.run.questionAnswered ? step.ask : step.question;
  }

  answerRight(): Promise<void> {
    const { engine } = this;
    const question = engine.run.place.phase === "quiz" ? engine.quizVariant(engine.quizItem!)
      : engine.run.mode === "questions" ? engine.task!.questions[engine.run.step]!
      : engine.run.mode === "do" ? engine.task!.ask! : this.followUpQuestion;
    return this.answer(question, true);
  }

  answerWrong(): Promise<void> {
    const { engine } = this;
    const question = engine.run.place.phase === "quiz" ? engine.quizVariant(engine.quizItem!)
      : engine.run.mode === "do" ? engine.task!.ask! : this.followUpQuestion;
    return this.answer(question, false);
  }

  /** A choice has two parts: the option that fits best, and then a reason. */
  private async answer(question: Question, right: boolean): Promise<void> {
    const { engine } = this, pick = (q: Question) => engine.dispatch({ type: "answer", option: q.options.findIndex((o) => !!o.correct === right) });
    if (!question.options[0]!.reasons) return pick(question);
    if (engine.asked(question) === question) await engine.dispatch({ type: "answer", option: question.options.findIndex((o) => o.fit === "more") });
    const reasons = engine.asked(question);
    if (reasons !== question) await pick(reasons);
  }

  async getStuck(): Promise<void> {
    for (let i = 0; i < 4; i++) await this.engine.dispatch({ type: "help" });
    await this.engine.dispatch({ type: "check" });
  }
}

/** What a program of the subject prints in the folder of the terminal, as the student sees it: output and messages in one text. */
export function realOutput(s: Student, command: string): string {
  const [program, ...args] = splitCommand(subject.fill?.(command, s.engine.state) ?? command);
  const [start, first] = launched(program!, s.sandbox);
  const file = path.join(s.sandbox.root, "output.txt"), out = fs.openSync(file, "w");
  try {
    execFileSync(start, [...first, ...args], { cwd: path.join(s.sandbox.env.practiceDir, s.folder), stdio: ["ignore", out, out], env: { ...process.env, ...subject.variables(s.sandbox.env) } });
  } catch (error) {
    // A lesson may also show a command that fails, but not a program that is missing.
    if ((error as { status?: number | null }).status == null) throw error;
  } finally { fs.closeSync(out); }
  return fs.readFileSync(file, "utf8");
}

/** Per task id: actions that do not finish the task, and another way that does. `Student.act` explains the notation. */
export type Cases = Record<string, { incorrect: string[]; alternative: string[] }>;

export const finished = (s: Student) => s.engine.run.mode === "done" || s.engine.run.mode === "questions";

/** Does the demonstration of a task as a student: every command, every file, and the right answers. */
export async function finishTask(s: Student): Promise<void> {
  const task = s.engine.task!;
  for (const step of task.demo) {
    if (step.command) await s.type(step.command);
    else if (step.write) { await s.sandbox.runDemoStep(step); await s.engine.folderChanged(); }
    if (s.engine.openNote) await s.noteRight();
  }
  if (task.ask) await s.answerRight();
}
