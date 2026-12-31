import { realpath } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { readState, runGit, TEMPLATE_CONFIG, type GitEnvironment, type RepoState } from "./git.ts";
import type { DemoStep, SetupStep } from "./types.ts";

const MARKER = ".git-tutor-sandbox";
const MARKER_TEXT = "Made by the Git Tutor extension. Do not store your own files here.\n";
export const PRACTICE_FOLDER = "oefenmap";
/** The remotes of the exercises. They stand next to the practice folder, so a clone needs a path. */
export const SERVER_FOLDER = "server";
/** Where the commits of the imagined teammate are made. */
const TEAMMATE_FOLDER = "teamgenoot";
const TEAMMATE = { GIT_AUTHOR_NAME: "Teamgenoot", GIT_AUTHOR_EMAIL: "teamgenoot@example.invalid", GIT_COMMITTER_NAME: "Teamgenoot", GIT_COMMITTER_EMAIL: "teamgenoot@example.invalid" };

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
  /** Called when the start state is ready. */
  afterRebuild: () => Promise<void> = async () => {};
  /** The folder in which the terminal of this step opens, seen from the practice folder. */
  startFolder = ".";
  /** The name of the remote of this step, which is also the name of the clone. */
  remote: string | undefined;
  /** The section is about branches, so all of them are read. */
  withBranches = false;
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
    this.follow(steps);
    await this.beforeRebuild();
    this.demoFolder = this.startFolder;
    for (const name of await fs.readdir(this.env.practiceDir)) {
      await fs.rm(path.join(this.env.practiceDir, name), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
    for (const folder of [SERVER_FOLDER, TEAMMATE_FOLDER]) {
      await fs.rm(path.join(this.root, folder), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    }
    await this.apply(steps);
    await this.afterRebuild();
  }

  /** Reads from the setup which remote the step has and where its terminal opens. Changes nothing in the folder. */
  follow(steps: SetupStep[]): void {
    this.remote = undefined;
    this.startFolder = ".";
    for (const step of steps) {
      if ("remote" in step) this.remote = step.remote;
      if ("clone" in step) this.startFolder = this.remote!;
      if ("terminal" in step) this.startFolder = step.terminal;
    }
  }

  async apply(steps: SetupStep[]): Promise<void> {
    await this.assertOwned();
    for (const step of steps) {
      if ("terminal" in step) continue;
      if ("init" in step) {
        await this.git(["init", "-q"]);
        // Older versions of Git always start with "master". The lessons about branches name the first branch.
        await this.git(["symbolic-ref", "HEAD", "refs/heads/main"]);
      } else if ("branch" in step) await this.git(["checkout", "-q", "-b", step.branch]);
      else if ("switch" in step) await this.git(["checkout", "-q", step.switch]);
      else if ("remote" in step) await this.git(["init", "-q", "--bare", `../${SERVER_FOLDER}/${step.remote}.git`]);
      else if ("clone" in step) await this.git(["clone", "-q", `../${SERVER_FOLDER}/${this.remote}.git`]);
      else if ("fetch" in step) await this.git(["fetch", "-q"]);
      else if ("teammate" in step) await this.teammate(step.teammate.write, step.teammate.commit);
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
      if (program === "git") return this.git(args, path.join(this.env.practiceDir, this.demoFolder));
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

  /** The folder with the files of this step: the clone, or else the practice folder. */
  get workFolder(): string { return path.join(this.env.practiceDir, this.remote ?? "."); }

  filePath(relative: string): string {
    return this.inside(path.join(this.remote ?? ".", relative));
  }

  private inside(relative: string): string {
    const target = path.resolve(this.env.practiceDir, relative);
    if (!target.startsWith(this.env.practiceDir + path.sep)) throw new Error(`Path outside the practice folder: ${relative}`);
    return target;
  }

  read(): Promise<RepoState> {
    return readState(this.env, this.remote ? { name: this.remote, dir: this.remoteDir } : undefined, this.withBranches);
  }

  private async write(relative: string, text: string): Promise<void> {
    const target = this.filePath(relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text);
  }

  private get remoteDir(): string { return path.join(this.root, SERVER_FOLDER, `${this.remote}.git`); }

  /** Commits straight into the bare repository, from a folder that the student does not use. */
  private async teammate({ path: file, text }: { path: string; text: string }, message: string): Promise<void> {
    const folder = path.join(this.root, TEAMMATE_FOLDER), target = path.resolve(folder, file);
    if (!target.startsWith(folder + path.sep)) throw new Error(`Path outside the folder: ${file}`);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text);
    const place = [`--git-dir=${this.remoteDir}`, `--work-tree=${folder}`];
    // The student can have pushed in the meantime. Starting from the newest commit keeps that work.
    await runGit(this.env, [...place, "read-tree", "HEAD"], folder);
    await this.succeed([...place, "add", "--", file], folder, TEAMMATE);
    await this.succeed([...place, "commit", "-q", "-m", message], folder, TEAMMATE);
  }

  private async git(args: string[], cwd?: string): Promise<void> {
    const creates = ["init", "clone"].includes(args[0]!), folder = cwd ?? (creates ? this.env.practiceDir : this.workFolder);
    // Never let Git walk up to a repository outside the practice folder.
    if (!creates) await fs.access(path.join(folder, ".git"));
    await this.succeed(args, folder);
  }

  private async succeed(args: string[], cwd: string, extra?: Record<string, string>): Promise<void> {
    const result = await runGit(this.env, args, cwd, extra);
    if (result.code !== 0) throw new Error(`git ${args.find((a) => !a.startsWith("--"))} failed: ${result.stderr.trim()}`);
  }
}
