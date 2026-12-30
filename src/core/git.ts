import { execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { Picture } from "./types.ts";

export interface GitResult { code: number; stdout: string; stderr: string }

export interface PendingFile { path: string; status: "new" | "changed" | "deleted" }
export interface Commit { hash: string; message: string; files: string[] }

export interface RepoState {
  repository: boolean;
  working: PendingFile[];
  staged: PendingFile[];
  commits: Commit[];
  workingFiles: Record<string, string>;
  /** Every folder except .git, also an empty one. */
  folders: string[];
  headFiles: Record<string, string>;
}

export interface GitEnvironment { practiceDir: string; templateDir: string }

const IDENTITY = { name: "Student", email: "student@example.invalid" };

/** Settings for new repositories. A template works in every Git version and leaves the global config alone. */
export const TEMPLATE_CONFIG = `[user]\n\tname = ${IDENTITY.name}\n\temail = ${IDENTITY.email}\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n\tsafecrlf = false\n`;

/** Environment shared by the extension's own Git calls and the practice terminal. */
export function gitVariables(env: GitEnvironment): Record<string, string> {
  return {
    GIT_TEMPLATE_DIR: env.templateDir,
    // Git compares this with the real path. On Windows a short name such as REMI~1 would not match.
    GIT_CEILING_DIRECTORIES: realpathSync.native(path.dirname(env.practiceDir)),
    GIT_AUTHOR_NAME: IDENTITY.name,
    GIT_AUTHOR_EMAIL: IDENTITY.email,
    GIT_COMMITTER_NAME: IDENTITY.name,
    GIT_COMMITTER_EMAIL: IDENTITY.email,
    // A commit without -m stops at once with an error we can explain, instead of opening an editor.
    GIT_EDITOR: "false",
    GIT_TERMINAL_PROMPT: "0",
    // Prevents the long yellow notice that newer Git versions print after git init. Older versions ignore it.
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "init.defaultBranch",
    GIT_CONFIG_VALUE_0: "main",
    LANGUAGE: "en",
  };
}

export function runGit(env: GitEnvironment, args: string[]): Promise<GitResult> {
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      ["--no-optional-locks", "-c", "core.quotepath=off", ...args],
      { cwd: env.practiceDir, env: { ...inherited, ...gitVariables(env) }, windowsHide: true, timeout: 20_000 },
      (error, stdout, stderr) => {
        if (error && typeof error.code !== "number") return reject(error);
        resolve({ code: error ? Number(error.code) : 0, stdout, stderr });
      },
    );
  });
}

export async function gitVersion(): Promise<[number, number] | undefined> {
  return new Promise((resolve) => {
    execFile("git", ["--version"], { windowsHide: true }, (error, stdout) => {
      const match = /(\d+)\.(\d+)/.exec(stdout ?? "");
      resolve(error || !match ? undefined : [Number(match[1]), Number(match[2])]);
    });
  });
}

async function exists(target: string): Promise<boolean> {
  return fs.access(target).then(() => true, () => false);
}

async function readWorkingFiles(root: string, folders: string[], sub = ""): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await fs.readdir(path.join(root, sub), { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const relative = sub ? `${sub}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      folders.push(relative);
      Object.assign(files, await readWorkingFiles(root, folders, relative));
    }
    else if (entry.isFile()) files[relative] = await fs.readFile(path.join(root, relative), "utf8").catch(() => "");
  }
  return files;
}

function statusOf(letter: string): PendingFile["status"] {
  if (letter === "?" || letter === "A") return "new";
  return letter === "D" ? "deleted" : "changed";
}

export async function readState(env: GitEnvironment): Promise<RepoState> {
  const folders: string[] = [];
  const workingFiles = await readWorkingFiles(env.practiceDir, folders);
  const state: RepoState = {
    repository: await exists(path.join(env.practiceDir, ".git", "HEAD")),
    working: [], staged: [], commits: [], workingFiles, folders: folders.sort(), headFiles: {},
  };
  if (!state.repository) return state;

  const [status, log, tree] = await Promise.all([
    runGit(env, ["status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"]),
    runGit(env, ["log", "--format=%x1e%h%x1f%s%x1f", "--name-only", "--no-renames"]),
    runGit(env, ["ls-tree", "-r", "-z", "--name-only", "HEAD"]),
  ]);
  for (const item of status.stdout.split("\0").filter(Boolean)) {
    const [index = " ", work = " "] = item;
    const file = item.slice(3);
    if (index !== " " && index !== "?") state.staged.push({ path: file, status: statusOf(index) });
    if (work !== " ") state.working.push({ path: file, status: statusOf(work) });
  }
  if (log.code === 0) {
    for (const record of log.stdout.split("\x1e").slice(1)) {
      const [hash = "", message = "", files = ""] = record.split("\x1f");
      state.commits.push({ hash, message, files: files.split("\n").filter(Boolean).sort() });
    }
  }
  if (tree.code === 0) {
    await Promise.all(tree.stdout.split("\0").filter(Boolean).map(async (file) => {
      state.headFiles[file] = (await runGit(env, ["show", `HEAD:${file}`])).stdout;
    }));
  }
  return state;
}

export function toPicture(state: RepoState): Picture {
  return {
    repository: state.repository,
    working: state.repository ? state.working.map((f) => f.path) : Object.keys(state.workingFiles).sort(),
    staged: state.staged.map((f) => f.path),
    commits: state.commits.map((c) => c.message),
  };
}

/** Texts and demo commands can name a commit of the practice repository: {hash1} is the newest commit. */
export const fillHashes = (text: string, state: RepoState | undefined): string =>
  text.replace(/\{hash(\d)\}/g, (all, n: string) => state?.commits[Number(n) - 1]?.hash ?? all);

/** The folder tree. Every folder comes directly before its own content. */
export function toTree(state: RepoState, here?: string): Picture {
  const key = (item: string) => item.replaceAll("/", "\0");
  const tree = [...state.folders.map((f) => `${f}/`), ...Object.keys(state.workingFiles)].sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return { tree, ...(here === undefined ? {} : { here }) };
}
