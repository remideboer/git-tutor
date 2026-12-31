// The parts of a lesson that only this subject has. Only types.
export interface PendingFile { path: string; status: "new" | "changed" | "deleted" | "conflict" }
/** `parents` is only known in the sections about branches. A commit of a merge has two. */
export interface Commit { hash: string; message: string; files: string[]; parents?: string[] }
export interface Branch { name: string; commits: Commit[]; files: Record<string, string> }

export interface SubjectState {
  repository: boolean;
  working: PendingFile[];
  staged: PendingFile[];
  commits: Commit[];
  headFiles: Record<string, string>;
  /** Commits that `git fetch` brought in, but that are not in the files yet. */
  fetched: Commit[];
  remote?: { name: string; commits: Commit[]; files: Record<string, string> };
  /** Read only in the section about branches. `current` is undefined when no branch is current. */
  branches?: { current: string | undefined; list: Branch[] };
  /** A merge has stopped halfway. */
  merging?: boolean;
}

export type SubjectCheck =
  | { isRepository: boolean }
  | { newCommits: { is?: number; min?: number } }
  /** A commit with exactly this message belongs to the current branch. */
  | { hasCommit: string }
  | { headCommitFiles: string[] }
  | { fileCommitted: string }
  | { fileStaged: string }
  | { filePending: string }
  | { fileInWorkingDirectory: string }
  | { nothingStaged: boolean }
  | { fileInHead: string }
  | { headFileContains: { path: string; text: string } }
  /** The next four need a remote. "Pushed": the newest own commit is there. "Up to date": the newest commit of the remote is in the own files. */
  | { hasRemote: boolean }
  | { pushed: boolean }
  | { fetched: boolean }
  | { upToDate: boolean }
  | { remoteFileContains: { path: string; text: string } }
  /** The next four are for the section about branches. `branch` is the current branch. */
  | { branch: string }
  | { branchExists: string }
  /** All commits of a branch, also those from before the task. */
  | { commitsOn: { branch: string; is?: number; min?: number } }
  | { branchFileContains: { branch: string; path: string; text: string } }
  /** The newest commit of `branch` also belongs to `into`. Both branches must exist. */
  | { merged: { branch: string; into: string } }
  | { merging: boolean }
  /** Git could not merge this file, and it has not been added since. */
  | { conflict: string };

export type SubjectStep =
  | { init: true }
  | { stage: string }
  | { commit: string }
  /** An empty bare repository `server/<name>.git`. From here on, file names are inside the folder `<name>` in the practice folder. */
  | { remote: string }
  /** Somebody else puts a commit on the remote. */
  | { teammate: { write: { path: string; text: string }; commit: string } }
  /** Clones the remote. The terminal then opens in the clone. */
  | { clone: true }
  /** Fetches in the clone, without changing the files. */
  | { fetch: true }
  /** Makes a branch at the current commit and switches to it. */
  | { branch: string }
  | { switch: string }
  /** Merges a branch into the current branch. The message is only used when Git makes a commit. With `conflict` the merge must stop halfway. */
  | { merge: { branch: string; message?: string; conflict?: true } };

export interface SubjectPicture {
  repository?: boolean;
  working?: string[];
  staged?: string[];
  commits?: string[];
  /** Commits on the remote. Only the section about remotes shows this box. */
  remote?: string[];
  /** Commits that are in the repository after `git fetch`, but not in the files yet. */
  fetched?: string[];
  /** The commits of every branch, newest first. Only the section about branches shows them. */
  branches?: Record<string, string[]>;
  /** The commits on which a commit builds. Without a line here that is the next commit of the branch. */
  parents?: Record<string, string[]>;
  /** The files in the working directory with a conflict. */
  conflicts?: string[];
  /** A merge has stopped halfway. */
  merging?: boolean;
  /** The current branch. */
  branch?: string;
  /** The short hash of every commit in the picture. Only the sections about history and undoing show them. */
  hashes?: string[];
  /** The same for the commits in `fetched` and `remote`. */
  fetchedHashes?: string[];
  remoteHashes?: string[];
}
