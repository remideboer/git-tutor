import { realpath } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { readState, runGit, TEMPLATE_CONFIG, type GitEnvironment, type RepoState } from "./git.ts";
import type { DemoStep, SetupStep } from "./types.ts";

const MARKER = ".git-tutor-sandbox";
const MARKER_TEXT = "Made by the Git Tutor extension. Do not store your own files here.\n";
export const PRACTICE_FOLDER = "oefenmap";

/** One spelling per folder: links and short Windows names are resolved. A missing folder keeps its own path. */
async function realFolder(folder: string): Promise<string> {
  const real = await new Promise<string>((resolve) => {
    realpath.native(folder, (error, found) => resolve(error ? path.resolve(folder) : found));
  });
  return process.platform === "win32" ? real.toLowerCase() : real;
}

export const DEMO_COMMANDS = ["git", "pwd", "ls", "cd", "mkdir"];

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
  readonly env: GitEnvironment;
  readonly traceFile: string;
  /** Lets the editor close open practice files before they are replaced. */
  beforeRebuild: () => Promise<void> = async () => {};
  /** Where a demonstration of terminal commands is, seen from the practice folder. */
  demoFolder = ".";

  constructor(root: string) {
    this.root = path.resolve(root);
    this.env = { practiceDir: path.join(this.root, PRACTICE_FOLDER), templateDir: path.join(this.root, "git-template") };
    this.traceFile = path.join(this.root, "git-trace.jsonl");
  }

  /** The given folders that are the practice folder itself, in any spelling. Parents and subfolders do not count. */
  async practiceFolders(folders: string[]): Promise<string[]> {
    const own = await realFolder(this.env.practiceDir);
    const real = await Promise.all(folders.map(realFolder));
    return folders.filter((_, i) => real[i] === own);
  }

  async create(): Promise<void> {
    await fs.mkdir(this.root, { recursive: true });
    const marker = path.join(this.root, MARKER);
    const present = await fs.readFile(marker, "utf8").then(() => true, () => false);
    if (!present) {
      if ((await fs.readdir(this.root)).length > 0) throw new Error(`Folder is not empty and has no marker: ${this.root}`);
      await fs.writeFile(marker, MARKER_TEXT);
    }
    await fs.mkdir(this.env.practiceDir, { recursive: true });
    await fs.mkdir(this.env.templateDir, { recursive: true });
    await fs.writeFile(path.join(this.env.templateDir, "config"), TEMPLATE_CONFIG);
    await this.assertOwned();
  }

  /** Throws unless the real path is our own folder. Links to other places are refused. */
  async assertOwned(): Promise<void> {
    const marker = await fs.readFile(path.join(this.root, MARKER), "utf8").catch(() => undefined);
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
    await this.beforeRebuild();
    this.demoFolder = ".";
    for (const name of await fs.readdir(this.env.practiceDir)) {
      await fs.rm(path.join(this.env.practiceDir, name), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
    for (const step of steps) {
      if ("init" in step) await this.git(["init", "-q"]);
      else if ("write" in step) await this.write(step.write.path, step.write.text);
      else if ("folder" in step) await fs.mkdir(this.filePath(step.folder), { recursive: true });
      else if ("stage" in step) await this.git(["add", "--", step.stage]);
      else await this.git(["commit", "-q", "-m", step.commit]);
    }
  }

  async runDemoStep(step: DemoStep): Promise<void> {
    await this.assertOwned();
    if (step.write) await this.write(step.write.path, step.write.text);
    if (step.command) {
      const [program, ...args] = splitCommand(step.command);
      if (program === "git") return this.git(args);
      if (!DEMO_COMMANDS.includes(program ?? "")) throw new Error(`A demo may not run: ${step.command}`);
      // No shell: `cd` and `mkdir` are imitated inside the practice folder, `ls` and `pwd` change nothing.
      const target = path.posix.join(this.demoFolder, args[0] ?? ".");
      if (program === "mkdir") await fs.mkdir(this.filePath(target));
      if (program === "cd") {
        if (target !== ".") await fs.access(this.filePath(target));
        this.demoFolder = target;
      }
    }
  }

  filePath(relative: string): string {
    const target = path.resolve(this.env.practiceDir, relative);
    if (!target.startsWith(this.env.practiceDir + path.sep)) throw new Error(`Path outside the practice folder: ${relative}`);
    return target;
  }

  read(): Promise<RepoState> {
    return readState(this.env);
  }

  private async write(relative: string, text: string): Promise<void> {
    const target = this.filePath(relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text);
  }

  private async git(args: string[]): Promise<void> {
    // Never let Git walk up to a repository outside the practice folder.
    if (args[0] !== "init") await fs.access(path.join(this.env.practiceDir, ".git"));
    const result = await runGit(this.env, args);
    if (result.code !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr.trim()}`);
  }
}
