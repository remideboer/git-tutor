import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { Engine } from "../src/core/engine.ts";
import { fillHashes, gitVariables } from "../src/core/git.ts";
import { loadCourse } from "../src/core/loader.ts";
import type { ProgressStore } from "../src/core/progress.ts";
import { Sandbox, splitCommand } from "../src/core/sandbox.ts";
import type { TutorModel } from "../src/core/socratic.ts";
import { TraceReader } from "../src/core/trace.ts";
import type { Need, Progress } from "../src/core/types.ts";

export const lessons = path.resolve(import.meta.dirname, "../lessons");
export const { course, problems } = loadCourse(lessons);
export const section = course.sections.find((s) => s.id === "basis")!.section!;
export const history = course.sections.find((s) => s.id === "geschiedenis")!.section!;
export const remote = course.sections.find((s) => s.id === "remote")!.section!;
export const branches = course.sections.find((s) => s.id === "branches")!.section!;
export const terminal = course.sections.find((s) => s.id === "terminal")!.section!;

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
  /** The folder of the imitated terminal, seen from the practice folder. */
  folder = ".";

  /** VS Code tells the folder of the terminal and when a command ends. */
  private readonly tracked: boolean;

  constructor(options: { tracked?: boolean; root?: string; store?: MemoryStore; model?: TutorModel; sectionId?: string } = {}) {
    this.sandbox = new Sandbox(options.root ?? path.join(temporaryFolder(), "sandbox"));
    // A new step opens a new terminal in the practice folder.
    this.sandbox.beforeRebuild = async () => { this.folder = "."; if (this.tracked) this.engine.movedTo("."); };
    this.sandbox.afterRebuild = async () => { this.folder = this.sandbox.startFolder; if (this.tracked) this.engine.movedTo(this.folder); };
    this.tracked = options.tracked ?? false;
    this.store = options.store ?? new MemoryStore();
    this.engine = new Engine({ course, sectionId: options.sectionId ?? section.id, sandbox: this.sandbox, store: this.store, model: options.model });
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

  /** Real Git, with Git's own log switched on. */
  private async run(line: string): Promise<void> {
    const [program, ...args] = splitCommand(fillHashes(line, this.engine.state));
    const cwd = path.join(this.sandbox.env.practiceDir, this.folder);
    if (program === "cd" || program === "mkdir") {
      const target = path.join(cwd, args[0]!);
      if (program === "mkdir") fs.mkdirSync(target);
      else if (fs.statSync(target, { throwIfNoEntry: false })?.isDirectory()) this.folder = path.relative(this.sandbox.env.practiceDir, target).replaceAll("\\", "/") || ".";
      return this.engine.repositoryChanged();
    }
    if (program === "ls" || program === "pwd") return;
    try {
      execFileSync(program!, args, {
        cwd, stdio: "pipe",
        env: { ...process.env, ...gitVariables(this.sandbox.env), GIT_TRACE2_EVENT: this.sandbox.traceFile },
      });
    } catch { /* the message is in Git's log */ }
    const log = fs.existsSync(this.sandbox.traceFile) ? fs.readFileSync(this.sandbox.traceFile, "utf8") : "";
    const commands = this.reader.push(log.slice(this.offset));
    this.offset = log.length;
    await this.engine.repositoryChanged(commands, this.reader.takeLooking());
  }

  async edit(file: string, text: string): Promise<void> {
    fs.appendFileSync(this.sandbox.filePath(file), text);
    await this.engine.repositoryChanged();
  }

  async replace(file: string, text: string): Promise<void> {
    fs.writeFileSync(this.sandbox.filePath(file), text);
    await this.engine.repositoryChanged();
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
      if (need.branch) await this.type(`git switch ${need.branch}`);
      if (need.git) await this.type(`git ${need.git[0]!.replace(/ !\S+/, "")}`);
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
    return engine.dispatch({ type: "answer", option: question.options.findIndex((o) => o.correct) });
  }

  answerWrong(): Promise<void> {
    const { engine } = this;
    const question = engine.run.place.phase === "quiz" ? engine.quizVariant(engine.quizItem!)
      : engine.run.mode === "do" ? engine.task!.ask! : this.followUpQuestion;
    return engine.dispatch({ type: "answer", option: question.options.findIndex((o) => !o.correct) });
  }

  async getStuck(): Promise<void> {
    for (let i = 0; i < 4; i++) await this.engine.dispatch({ type: "help" });
    await this.engine.dispatch({ type: "check" });
  }
}
