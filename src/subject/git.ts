import { realpathSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { run, type RunResult } from "../core/run.ts";
import type { SandboxEnvironment } from "../core/sandbox.ts";
import type { BaseState, State } from "../core/types.ts";
import type { Commit, PendingFile, SubjectPicture } from "./types.ts";

type GitResult = RunResult;
export type RepoState = State;

const IDENTITY = { name: "Student", email: "student@example.invalid" };

/**
 * Settings for new repositories. A template works in every Git version and leaves the global config alone.
 * `pull.ff` gives every version the same short answer when a pull needs a merge. Merging is a later section.
 */
export const TEMPLATE_CONFIG = `[user]\n\tname = ${IDENTITY.name}\n\temail = ${IDENTITY.email}\n[commit]\n\tgpgsign = false\n[core]\n\tautocrlf = false\n\tsafecrlf = false\n[pull]\n\tff = only\n` +
  // Only the helper of this extension answers, so no other program saves the token or opens a window.
  `[credential]\n\thelper =\n\thelper = "!ELECTRON_RUN_AS_NODE=1 \\"$TUTOR_NODE\\" \\"$TUTOR_HELPER\\""\n`;

export const templateDir = (env: SandboxEnvironment) => path.join(env.root, "git-template");

/** Environment shared by the extension's own Git calls and the practice terminal. */
export function gitVariables(env: SandboxEnvironment): Record<string, string> {
  return {
    GIT_TEMPLATE_DIR: templateDir(env),
    // Git compares this with the real path. On Windows a short name such as REMI~1 would not match.
    GIT_CEILING_DIRECTORIES: realpathSync.native(path.dirname(env.practiceDir)),
    GIT_AUTHOR_NAME: IDENTITY.name,
    GIT_AUTHOR_EMAIL: IDENTITY.email,
    GIT_COMMITTER_NAME: IDENTITY.name,
    GIT_COMMITTER_EMAIL: IDENTITY.email,
    // A commit without -m stops at once with an error we can explain, instead of opening an editor.
    GIT_EDITOR: "false",
    // A merge without -m takes the message that Git itself makes, instead of opening an editor.
    GIT_MERGE_AUTOEDIT: "no",
    // No question for a name or password, in the terminal or in a window. An empty program also turns off the one of Git Bash.
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    // Prevents the long yellow notice that newer Git versions print after git init. Older versions ignore it.
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: "init.defaultBranch",
    GIT_CONFIG_VALUE_0: "main",
    LANGUAGE: "en",
    ...env.asking,
  };
}

export function runGit(env: SandboxEnvironment, args: string[], cwd = env.practiceDir, extra: Record<string, string> = {}): Promise<GitResult> {
  const inherited = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  return run("git", ["--no-optional-locks", "-c", "core.quotepath=off", ...args], { cwd, env: { ...inherited, ...gitVariables(env), ...extra } });
}

export async function gitVersion(): Promise<[number, number] | undefined> {
  const match = /(\d+)\.(\d+)/.exec((await run("git", ["--version"]).catch(() => undefined))?.stdout ?? "");
  return match ? [Number(match[1]), Number(match[2])] : undefined;
}

async function exists(target: string): Promise<boolean> {
  return fs.access(target).then(() => true, () => false);
}

function statusOf(letter: string): PendingFile["status"] {
  if (letter === "?" || letter === "A") return "new";
  return letter === "D" ? "deleted" : "changed";
}

/** The order of merged commits must not depend on the clock. */
const LOG = ["log", "--topo-order", "--format=%x1e%h%x1f%s%x1f", "--name-only", "--no-renames"];
/** With the parents. */
const BRANCH_LOG = ["log", "--topo-order", "--format=%x1e%h%x1f%s%x1f%p%x1f", "--name-only", "--no-renames"];

function parseLog({ code, stdout }: GitResult): Commit[] {
  if (code !== 0) return [];
  return stdout.split("\x1e").slice(1).map((record) => {
    const parts = record.split("\x1f"), [hash = "", message = ""] = parts, parents = parts.length > 3 ? parts[2]!.split(" ").filter(Boolean) : undefined;
    return { hash, message, files: parts.at(-1)!.split("\n").filter(Boolean).sort(), ...(parents ? { parents } : {}) };
  });
}

/** The files of the newest commit. `git` runs a command in one repository. */
async function filesOf(git: (args: string[]) => Promise<GitResult>, at = "HEAD"): Promise<Record<string, string>> {
  const tree = await git(["ls-tree", "-r", "-z", "--name-only", at]);
  if (tree.code !== 0) return {};
  return Object.fromEntries(await Promise.all(tree.stdout.split("\0").filter(Boolean)
    .map(async (file) => [file, (await git(["show", `${at}:${file}`])).stdout] as const)));
}

/** With a remote, the repository of the student is a folder in the practice folder with the same name. */
export async function readState(env: SandboxEnvironment, base: BaseState, remote?: { name: string; dir: string }, withBranches = false): Promise<RepoState> {
  if (!remote) {
    const state = await readRepository(env, base, env.practiceDir);
    return withBranches && state.repository ? { ...state, branches: await readBranches(env), merging: await exists(path.join(env.practiceDir, ".git", "MERGE_HEAD")) } : state;
  }
  const bare = (args: string[]) => runGit(env, [`--git-dir=${remote.dir}`, ...args]);
  const [state, log, files] = await Promise.all([readRepository(env, base, path.join(env.practiceDir, remote.name), true), bare(LOG), filesOf(bare)]);
  return { ...state, remote: { name: remote.name, commits: parseLog(log), files } };
}

export async function readRepository(env: SandboxEnvironment, base: BaseState, root: string, tracking = false): Promise<RepoState> {
  const state: RepoState = {
    ...base, repository: await exists(path.join(root, ".git", "HEAD")), working: [], staged: [], commits: [], headFiles: {}, fetched: [],
  };
  if (!state.repository) return state;

  const git = (args: string[]) => runGit(env, args, root);
  const [status, log, files, fetched] = await Promise.all([
    git(["status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"]), git(LOG), filesOf(git),
    tracking ? git([...LOG, "HEAD..@{upstream}"]) : undefined,
  ]);
  for (const item of status.stdout.split("\0").filter(Boolean)) {
    const [index = " ", work = " "] = item;
    const file = item.slice(3);
    // A file with a conflict is not ready for a commit, so it only stands in the working directory.
    if (/^(?:U.|.U|AA|DD)$/.test(index + work)) { state.working.push({ path: file, status: "conflict" }); continue; }
    if (index !== " " && index !== "?") state.staged.push({ path: file, status: statusOf(index) });
    if (work !== " ") state.working.push({ path: file, status: statusOf(work) });
  }
  state.commits = parseLog(log);
  state.headFiles = files;
  if (fetched) state.fetched = parseLog(fetched);
  return state;
}

async function readBranches(env: SandboxEnvironment): Promise<RepoState["branches"]> {
  const git = (args: string[]) => runGit(env, args);
  const [head, refs] = await Promise.all([git(["symbolic-ref", "--short", "-q", "HEAD"]), git(["for-each-ref", "--format=%(refname:short)", "refs/heads"])]);
  const names = refs.stdout.split("\n").filter(Boolean);
  const list = await Promise.all(names.map(async (name) => {
    const [log, files] = await Promise.all([git([...BRANCH_LOG, `refs/heads/${name}`, "--"]), filesOf(git, `refs/heads/${name}`)]);
    return { name, commits: parseLog(log), files };
  }));
  return { current: head.stdout.trim() || undefined, list: list.sort((a, b) => Number(isMain(b.name)) - Number(isMain(a.name))) };
}

/** The first branch of a repository. Its name depends on the version and the settings of Git. */
export const isMain = (name: string) => name === "main" || name === "master";

/** Every commit needs its own text in the picture. A second commit with the same message gets an invisible sign. */
export function branchPicture({ current, list }: NonNullable<RepoState["branches"]>): Pick<SubjectPicture, "branches" | "branch" | "parents"> {
  const texts = new Map<string, string>();
  const commits = list.flatMap((b) => b.commits);
  for (const { hash, message } of commits) {
    if (texts.has(hash)) continue;
    let text = message;
    while ([...texts.values()].includes(text)) text += "\u200b";
    texts.set(hash, text);
  }
  return { branches: Object.fromEntries(list.map((b) => [b.name, b.commits.map((c) => texts.get(c.hash)!)])), parents: Object.fromEntries(commits.map((c) => [texts.get(c.hash)!, (c.parents ?? []).map((p) => texts.get(p)!)])), ...(current ? { branch: current } : {}) };
}

/** Texts and demo commands can name a commit of the practice repository: {hash1} is the newest commit, {hash:Voeg plan toe} the one with that message. */
export const fillHashes = (text: string, state: RepoState | undefined): string =>
  text.replace(/\{hash(\d)\}/g, (all, n: string) => state?.commits[Number(n) - 1]?.hash ?? all)
    // A commit that has left the branch has no hash in the picture any more.
    .replace(/\{hash:([^}]+)\}/g, (all, message: string) => (state ? [...state.commits, ...state.fetched].find((c) => c.message === message)?.hash ?? "hash" : all));
