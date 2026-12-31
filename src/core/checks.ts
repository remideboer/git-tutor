import type { RepoState } from "./git.ts";
import type { Check } from "./types.ts";

export const CHECK_NAMES = [
  "all", "any", "not", "isRepository", "newCommits", "headCommitFiles", "fileCommitted", "fileStaged",
  "filePending", "fileInWorkingDirectory", "nothingStaged", "fileInHead", "headFileContains", "workingFileContains", "folderExists",
  "hasRemote", "pushed", "fetched", "upToDate", "remoteFileContains",
  "branch", "branchExists", "commitsOn", "branchFileContains",
] as const;

const includes = (text: string | undefined, part: string) => (text ?? "").toLowerCase().includes(part.toLowerCase());

const within = ({ is, min }: { is?: number; min?: number }, count: number) => (is === undefined || count === is) && (min === undefined || count >= min);

/** Looks only at the state of the repository. How the student got there does not matter. */
export function evaluate(check: Check, state: RepoState, baseCommits: number): boolean {
  const has = (list: { path: string }[], file: string) => list.some((f) => f.path === file);
  if ("all" in check) return check.all.every((c) => evaluate(c, state, baseCommits));
  if ("any" in check) return check.any.some((c) => evaluate(c, state, baseCommits));
  if ("not" in check) return !evaluate(check.not, state, baseCommits);
  if ("isRepository" in check) return state.repository === check.isRepository;
  if ("newCommits" in check) return within(check.newCommits, state.commits.length - baseCommits);
  if ("headCommitFiles" in check) {
    return JSON.stringify(state.commits[0]?.files ?? []) === JSON.stringify([...check.headCommitFiles].sort());
  }
  if ("fileCommitted" in check) {
    const file = check.fileCommitted;
    return file in state.headFiles && !has(state.staged, file) && !has(state.working, file);
  }
  if ("fileStaged" in check) return has(state.staged, check.fileStaged);
  if ("filePending" in check) return has(state.staged, check.filePending) || has(state.working, check.filePending);
  if ("fileInWorkingDirectory" in check) return has(state.working, check.fileInWorkingDirectory);
  if ("nothingStaged" in check) return (state.staged.length === 0) === check.nothingStaged;
  if ("fileInHead" in check) return check.fileInHead in state.headFiles;
  if ("headFileContains" in check) return includes(state.headFiles[check.headFileContains.path], check.headFileContains.text);
  if ("workingFileContains" in check) {
    return includes(state.workingFiles[check.workingFileContains.path], check.workingFileContains.text);
  }
  if ("folderExists" in check) return state.folders.includes(check.folderExists);
  const { remote, commits, fetched } = state;
  const holds = (list: { hash: string }[], newest: { hash: string } | undefined) => !!newest && list.some((c) => c.hash === newest.hash);
  if ("hasRemote" in check) return !!remote === check.hasRemote;
  if ("pushed" in check) return holds(remote?.commits ?? [], commits[0]) === check.pushed;
  if ("fetched" in check) return holds([...fetched, ...commits], remote?.commits[0]) === check.fetched;
  if ("upToDate" in check) return holds(commits, remote?.commits[0]) === check.upToDate;
  if ("remoteFileContains" in check) return includes(remote?.files[check.remoteFileContains.path], check.remoteFileContains.text);
  const on = (name: string) => state.branches?.list.find((b) => b.name === name);
  if ("branch" in check) return state.branches?.current === check.branch;
  if ("branchExists" in check) return !!on(check.branchExists);
  if ("commitsOn" in check) return !!on(check.commitsOn.branch) && within(check.commitsOn, on(check.commitsOn.branch)!.commits.length);
  if ("branchFileContains" in check) return includes(on(check.branchFileContains.branch)?.files[check.branchFileContains.path], check.branchFileContains.text);
  return false;
}
