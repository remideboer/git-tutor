import { realpath } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import { readFolder } from "./folder.ts";
import type { Connection } from "./subject.ts";
import type { DemoStep, SetupStep, State } from "./types.ts";

const MARKER_TEXT = `Made by the ${config.name} extension. Do not store your own files here.\n`;
export const PRACTICE_FOLDER = "oefenmap";

/** The folders that the subject needs for its programs. */
export interface SandboxEnvironment {
  root: string;
  practiceDir: string;
  /** Lets a program ask the extension for the secret of the website. */
  asking?: Record<string, string>;
}

/** One spelling per folder: links and short Windows names are resolved. A missing folder keeps its own path. */
async function realFolder(folder: string): Promise<string> {
  const real = await new Promise<string>((resolve) => {
    realpath.native(folder, (error, found) => resolve(error ? path.resolve(folder) : found));
  });
  return process.platform === "win32" ? real.toLowerCase() : real;
}

export const DEMO_COMMANDS = [...config.programs, "pwd", "ls", "cd", "mkdir"];

/** Splits a demo command from the lesson content. Quotes group words; there is no shell. */
export function splitCommand(command: string): string[] {
  return [...command.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2] ?? "");
}

/**
 * The only place that writes to or deletes from the practice folder.
 * Every destructive step first proves that the folder belongs to the extension.
 */
export class Sandbox {
  readonly root: string;
  readonly env: SandboxEnvironment;
  /** The log that a tool writes itself, when the subject has one. */
  readonly traceFile: string;
  /** Lets the editor close open practice files before they are replaced. */
  beforeRebuild: () => Promise<void> = async () => {};
  /** The website and the secret of the student. */
  connection: () => Promise<Connection | undefined> = async () => undefined;
  /** Called when the start state is ready. */
  afterRebuild: () => Promise<void> = async () => {};
  /** The folder in which the terminal of this step opens, seen from the practice folder. */
  startFolder = ".";
  /** The folder that holds the files of this step, seen from the practice folder. File names in a lesson start here. */
  filesFolder = ".";
  /** The kind of picture of the section, so that a subject reads only what the section shows. */
  kind: string | undefined;
  /** Where a demonstration of terminal commands is, seen from the practice folder. */
  demoFolder = ".";

  constructor(root: string) {
    this.root = path.resolve(root);
    this.env = { root: this.root, practiceDir: path.join(this.root, PRACTICE_FOLDER) };
    this.traceFile = path.join(this.root, "trace.jsonl");
  }

  /** The given folders that are the practice folder itself, in any spelling. Parents and subfolders do not count. */
  async practiceFolders(folders: string[]): Promise<string[]> {
    const own = await realFolder(this.env.practiceDir);
    const real = await Promise.all(folders.map(realFolder));
    return folders.filter((_, i) => real[i] === own);
  }

  async create(): Promise<void> {
    await fs.mkdir(this.root, { recursive: true });
    const marker = path.join(this.root, config.marker);
    const present = await fs.readFile(marker, "utf8").then(() => true, () => false);
    if (!present) {
      if ((await fs.readdir(this.root)).length > 0) throw new Error(`Folder is not empty and has no marker: ${this.root}`);
      await fs.writeFile(marker, MARKER_TEXT);
    }
    await fs.mkdir(this.env.practiceDir, { recursive: true });
    await subject.create?.(this);
    await this.assertOwned();
  }

  /** Throws unless the real path is our own folder. Links to other places are refused. */
  async assertOwned(): Promise<void> {
    const marker = await fs.readFile(path.join(this.root, config.marker), "utf8").catch(() => undefined);
    if (marker !== MARKER_TEXT) throw new Error("The practice folder has no valid marker.");
    const link = await fs.lstat(this.env.practiceDir);
    const [realRoot, realPractice] = await Promise.all([fs.realpath(this.root), fs.realpath(this.env.practiceDir)]);
    if (link.isSymbolicLink() || path.dirname(realPractice) !== realRoot) {
      throw new Error("The practice folder points to another location.");
    }
  }

  /** Empties the folder but keeps the folder itself, because the terminal is open in it. */
  async build(steps: SetupStep[]): Promise<void> {
    await this.assertOwned();
    this.follow(steps);
    await this.beforeRebuild();
    this.demoFolder = this.startFolder;
    for (const name of await fs.readdir(this.env.practiceDir)) {
      await fs.rm(path.join(this.env.practiceDir, name), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
    for (const folder of subject.sideFolders ?? []) {
      await fs.rm(path.join(this.root, folder), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
    await this.apply(steps);
    await this.afterRebuild();
  }

  /** Reads from the setup where the files are and where the terminal opens. Changes nothing in the folder. */
  follow(steps: SetupStep[]): void {
    const { startFolder = ".", filesFolder = "." } = subject.follow?.(steps) ?? {};
    this.startFolder = startFolder;
    this.filesFolder = filesFolder;
    for (const step of steps) if ("terminal" in step) this.startFolder = step.terminal;
  }

  async apply(steps: SetupStep[]): Promise<void> {
    await this.assertOwned();
    for (const step of steps) {
      if ("terminal" in step) continue;
      if ("write" in step) await this.write(step.write.path, step.write.text);
      else if ("folder" in step) await fs.mkdir(this.filePath(step.folder), { recursive: true });
      else {
        const [name, value] = Object.entries(step)[0]!;
        if (await subject.steps[name]!(value, this) === false) return;
      }
    }
  }

  async runDemoStep(step: DemoStep): Promise<void> {
    await this.assertOwned();
    if (step.write) await this.write(step.write.path, step.write.text);
    if (step.command) {
      const [program, ...args] = splitCommand(step.command);
      if (subject.run[program!]) return subject.run[program!]!(args, path.join(this.env.practiceDir, this.demoFolder), this);
      if (!DEMO_COMMANDS.includes(program ?? "")) throw new Error(`A demo may not run: ${step.command}`);
      // No shell: `cd` and `mkdir` are imitated inside the practice folder, `ls` and `pwd` change nothing.
      const target = path.posix.join(this.demoFolder, args[0] ?? ".");
      if (program === "mkdir") await fs.mkdir(this.inside(target));
      if (program === "cd") {
        if (target !== ".") await fs.access(this.inside(target));
        this.demoFolder = target;
      }
    }
  }

  /** The folder with the files of this step. */
  get workFolder(): string { return path.join(this.env.practiceDir, this.filesFolder); }

  filePath(relative: string): string {
    return this.inside(path.join(this.filesFolder, relative));
  }

  private inside(relative: string): string {
    const target = path.resolve(this.env.practiceDir, relative);
    if (!target.startsWith(this.env.practiceDir + path.sep)) throw new Error(`Path outside the practice folder: ${relative}`);
    return target;
  }

  /** Also counts what the student does not see, such as `.git`. */
  async isEmpty(): Promise<boolean> {
    return (await fs.readdir(this.workFolder).catch(() => [])).length === 0;
  }

  async read(): Promise<State> {
    return subject.read(this, await readFolder(this.workFolder, subject.ignored));
  }

  private async write(relative: string, text: string): Promise<void> {
    const target = this.filePath(relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text);
  }
}
