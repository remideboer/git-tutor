import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Engine } from "../src/core/engine.ts";
import { gitVariables } from "../src/core/git.ts";
import { loadCourse } from "../src/core/loader.ts";
import type { ProgressStore } from "../src/core/progress.ts";
import { Sandbox, splitCommand } from "../src/core/sandbox.ts";
import type { TutorModel } from "../src/core/socratic.ts";
import { TraceReader } from "../src/core/trace.ts";
import type { Progress } from "../src/core/types.ts";

export const lessons = path.resolve(import.meta.dirname, "../lessons");
export const { course, problems } = loadCourse(lessons);
export const section = course.sections[0]!.section!;

/** Keeps progress as text, like VS Code does between sessions. */
export class MemoryStore implements ProgressStore {
  text: string | undefined;
  load(): Progress | undefined { return this.text ? JSON.parse(this.text) : undefined; }
  async save(progress: Progress): Promise<void> { this.text = JSON.stringify(progress); }
}

export const temporaryFolder = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "git-tutor-")));

/** A student who types commands in a terminal and edits files. */
export class Student {
  readonly sandbox: Sandbox;
  readonly store: MemoryStore;
  readonly engine: Engine;
  private reader = new TraceReader();
  private offset = 0;

  constructor(options: { root?: string; store?: MemoryStore; model?: TutorModel } = {}) {
    this.sandbox = new Sandbox(options.root ?? path.join(temporaryFolder(), "sandbox"));
    this.store = options.store ?? new MemoryStore();
    this.engine = new Engine({ course, sectionId: section.id, sandbox: this.sandbox, store: this.store, model: options.model });
  }

  async start(): Promise<this> {
    await this.sandbox.create();
    await this.engine.start();
    return this;
  }

  /** Runs a line as the terminal would: real Git, with Git's own log switched on. */
  async type(line: string): Promise<void> {
    const [program, ...args] = splitCommand(line);
    try {
      execFileSync(program!, args, {
        cwd: this.sandbox.env.practiceDir, stdio: "pipe",
        env: { ...process.env, ...gitVariables(this.sandbox.env), GIT_TRACE2_EVENT: this.sandbox.traceFile },
      });
    } catch { /* the message is in Git's log */ }
    const log = fs.existsSync(this.sandbox.traceFile) ? fs.readFileSync(this.sandbox.traceFile, "utf8") : "";
    const commands = this.reader.push(log.slice(this.offset));
    this.offset = log.length;
    await this.engine.repositoryChanged(commands);
  }

  async edit(file: string, text: string): Promise<void> {
    fs.appendFileSync(this.sandbox.filePath(file), text);
    await this.engine.repositoryChanged();
  }

  /** "edit file: text" changes a file, "right answer" and "wrong answer" answer a question, anything else is a command. */
  async act(line: string): Promise<void> {
    if (line === "right answer") return this.answerRight();
    if (line === "wrong answer") return this.answerWrong();
    const edit = /^edit (\S+): (.*)$/.exec(line);
    await (edit ? this.edit(edit[1]!, `${edit[2]}\n`) : this.type(line));
  }

  async goTo(taskId: string): Promise<void> {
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

  answerRight(): Promise<void> {
    const { engine } = this;
    const question = engine.run.place.phase === "quiz" ? engine.quizVariant(engine.quizItem!)
      : engine.run.mode === "questions" ? engine.task!.questions[engine.run.step]!
      : engine.run.mode === "do" ? engine.task!.ask! : engine.followUpStep!.question;
    return engine.dispatch({ type: "answer", option: question.options.findIndex((o) => o.correct) });
  }

  answerWrong(): Promise<void> {
    const { engine } = this;
    const question = engine.run.place.phase === "quiz" ? engine.quizVariant(engine.quizItem!)
      : engine.run.mode === "do" ? engine.task!.ask! : engine.followUpStep!.question;
    return engine.dispatch({ type: "answer", option: question.options.findIndex((o) => !o.correct) });
  }

  async getStuck(): Promise<void> {
    for (let i = 0; i < 4; i++) await this.engine.dispatch({ type: "help" });
    await this.engine.dispatch({ type: "check" });
  }
}
