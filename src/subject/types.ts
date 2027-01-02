// The parts of a lesson that only this subject has. Only types.
export interface PendingFile { path: string; status: "new" | "changed" | "deleted" | "conflict" }
/** `parents` is only known in the sections about branches. A commit of a merge has two. */
export interface Commit { hash: string; message: string; files: string[]; parents?: string[] }
export interface Branch { name: string; commits: Commit[]; files: Record<string, string> }

export interface GitLabState {
  problem?: "noAddress" | "noToken" | "rejected" | "scopes" | "offline";
  address?: string;
  token?: { id: number; scopes: string[] };
  /** GitLab answers that this account cannot make projects. Only asked while there is no project. */
  mayNotCreate?: true;
  project?: { url: string; clone: string; private: boolean; main: string | undefined };
  /** Newest first. */
  issues: { number: number; title: string; open: boolean }[];
  requests: { number: number; branch: string; into: string; closes: number[]; state: "open" | "merged" | "closed" }[];
  branches: { name: string; hash: string; message: string; files: Record<string, string> }[];
}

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
  /** Read only in the section about GitLab. `current` is the branch in the folder on the computer. */
  gitlab?: GitLabState & { current?: string; head?: string };
}

/** "type: description" is good. Each other value is a different thing to correct. */
export type MessageForm = "good" | "noType" | "otherType" | "noColon" | "noSpace";

export type SubjectCheck =
  | { isRepository: boolean }
  | { newCommits: { is?: number; min?: number } }
  /** A commit with exactly this message belongs to the current branch. */
  | { hasCommit: string }
  /** A commit since the start of the task with a message like "feat: voeg plan toe", with this type and exactly these files. */
  | { typedCommit: { type?: string; files?: string[] } }
  /** The form of the message of the newest commit, when that was made since the start of the task. */
  | { messageForm: MessageForm }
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
  | { conflict: string }
  /** The next ones read GitLab. There is a token with exactly the scopes of the lesson. */
  | { connected: boolean }
  /** Another token than at the start of the step. */
  | { newToken: boolean }
  /** The project exists and has a first commit. */
  | { project: boolean }
  | { projectPrivate: boolean }
  /** Whether this account can make a project on this server. True as long as GitLab does not say no. */
  | { mayCreateProject: boolean }
  | { issue: { title: string; open?: boolean } }
  | { onGitLab: string }
  | { gitlabFile: { branch: string; path: string; text: string } }
  | { mergeRequest: { branch: string; state?: "open" | "merged"; closes?: string } }
  /** This is the current branch, and its newest commit is the same on GitLab and on the computer. */
  | { sameAsGitLab: string };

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
  /**
   * The student's own project on GitLab. `website` changes nothing on the computer and `clone` makes a copy. Without a connection the folder stays empty.
   * `{ branch }` also goes to that branch when GitLab has it already. Then the other steps of the setup are not needed.
   */
  | { project: "website" | "clone" | { branch: string } }
  /** Merges a branch into the current branch. The message is only used when Git makes a commit. With `conflict` the merge must stop halfway. With `squash` the changes are only staged. */
  | { merge: { branch: string; message?: string; conflict?: true; squash?: true } }
  | { delete: string };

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
  /** Only the section about GitLab shows this box. In `after` a lesson names only what is new or different. */
  gitlab?: {
    /** The scopes of the token. */
    token?: string[];
    /** What is not there yet. */
    missing?: "connection" | "project";
    /** With the message of the newest commit. */
    branches?: { name: string; message: string; gone?: true }[];
    /** `number` is not known before the student makes it. */
    issues?: { title: string; number?: number; closed?: boolean }[];
    requests?: { branch: string; number?: number; state?: "open" | "merged" | "closed" }[];
  };
  /** The same for the commits in `fetched` and `remote`. */
  fetchedHashes?: string[];
  remoteHashes?: string[];
}
