// Git commands of the extension itself, always inside its own folder.
import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { Sandbox } from "../core/sandbox.ts";
import { runGit } from "./git.ts";
import { readGitLab } from "./gitlab.ts";

/** The remotes of the exercises. They stand next to the practice folder, so a clone needs a path. */
export const SERVER_FOLDER = "server";
/** Where the commits of the imagined teammate are made. */
export const TEAMMATE_FOLDER = "teamgenoot";
const TEAMMATE = { GIT_AUTHOR_NAME: "Teamgenoot", GIT_AUTHOR_EMAIL: "teamgenoot@example.invalid", GIT_COMMITTER_NAME: "Teamgenoot", GIT_COMMITTER_EMAIL: "teamgenoot@example.invalid" };

export const remoteDir = (box: Sandbox) => path.join(box.root, SERVER_FOLDER, `${box.filesFolder}.git`);

/** A merge that stops because of a conflict also counts as done. */
export async function git(box: Sandbox, args: string[], cwd?: string): Promise<void> {
  const creates = ["init", "clone"].includes(args[0]!), folder = cwd ?? (creates ? box.env.practiceDir : box.workFolder);
  // Never let Git walk up to a repository outside the practice folder.
  if (!creates) await fs.access(path.join(folder, ".git"));
  await succeed(box, args, folder);
}

/** A copy of the student's own project on GitLab. Gives `false` when the rest of the setup is not needed or not possible. */
export async function cloneProject(box: Sandbox, branch?: string): Promise<void | false> {
  const { project } = await readGitLab(box), works = (args: string[]) => git(box, args).then(() => true, () => false);
  // Without a connection the lesson says what to do. The folder then stays empty.
  if (!project?.main || !await works(["clone", "-q", project.clone])) { box.startFolder = "."; return false; }
  return branch && await works(["checkout", "-q", branch]) ? false : undefined;
}

/** Commits straight into the bare repository, from a folder that the student does not use. */
export async function addTeammateCommit(box: Sandbox, { path: file, text }: { path: string; text: string }, message: string): Promise<void> {
  const folder = path.join(box.root, TEAMMATE_FOLDER), target = path.resolve(folder, file);
  if (!target.startsWith(folder + path.sep)) throw new Error(`Path outside the folder: ${file}`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, text);
  const place = [`--git-dir=${remoteDir(box)}`, `--work-tree=${folder}`];
  // The student can have pushed in the meantime. Starting from the newest commit keeps that work.
  await runGit(box.env, [...place, "read-tree", "HEAD"], folder);
  await succeed(box, [...place, "add", "--", file], folder, TEAMMATE);
  await succeed(box, [...place, "commit", "-q", "-m", message], folder, TEAMMATE);
}

async function succeed(box: Sandbox, args: string[], cwd: string, extra?: Record<string, string>): Promise<void> {
  const result = await runGit(box.env, args, cwd, extra);
  if (result.code === 1 && args[0] === "merge" && /^CONFLICT/m.test(result.stdout)) return;
  if (result.code !== 0) throw new Error(`git ${args.find((a) => !a.startsWith("--"))} failed: ${result.stderr.trim()}`);
}
