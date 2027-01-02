# What Git adds to the lesson format

The general part is `docs/lesson-format.md`.

Setup steps: `init: true`, `stage: a.md`, `commit: "Message"`, and those under "Remote".
Picture: `working`, `staged` and `commits` are lists, `repository: false` when there is no repository yet.
Questions of a challenge may use `{files}`, `{message}`, `{commits}` and `{pending}`.
In `compare`, `newIn` is `working`, `staged` or `repository`.
In `needs`, `ran` works for `status`, `diff`, `log`, `show` and `branch` without a name.

## History

- `picture: history` in `onderdeel.yaml` shows the hash of each commit in the picture.
- `{hash1}` is the hash of the newest commit in the practice folder, `{hash2}` the one before it. It works in every
  text, answer and `demo` command. Not in the terminal text of `explainOutput`: say there that the student's hash is different.
- A question can have an `output`: text from the terminal that belongs to the question. Not translated or checked for words.

- `{hash:Voeg plan toe}` is the hash of the commit with this message, also when its place changes. Use it where a student can remove commits.
  When the commit no longer belongs to the branch, the text shows the word `hash`.

## Remote

`picture: remote` in `onderdeel.yaml` adds a box for the remote. A fetched commit that is not in the files yet has an open circle.
The remote is a bare repository on the computer of the student: `server/<name>.git`, next to `oefenmap`. Nothing goes over the internet.

| `setup` step | Meaning |
|---|---|
| `remote: reis` | an empty remote. File names in the rest of the task are inside `oefenmap/reis` |
| `teammate: { write: { path, text }, commit }` | somebody else puts a commit on the remote |
| `clone: true` | clones the remote; the terminal then opens in `reis` |
| `fetch: true` | fetches in the clone |
| `terminal: "."` | the terminal opens in this folder instead |

`event: { when, steps }` runs `teammate` steps as soon as the check `when` is true, so the remote changes while the student works.
`after` can also hold `remote` and `fetched`, both lists of commit messages, newest first.
A pull that needs a merge stops with a message in every version of Git (`pull.ff=only`), because merging comes in a later section.

## Branches

`picture: branches` in `onderdeel.yaml` shows every branch in the repository box: one row for each commit, one lane for each branch, and an arrow at the current branch. Colour is extra: the names are always there.
The first branch of a practice repository is always `main`, also when the student has another default in Git.

| Setup step | Meaning |
|---|---|
| `branch: dieren` | makes the branch at the newest commit of the current branch and switches to it |
| `switch: main` | switches to a branch that exists |

`after` also holds `branch` (the current branch) and `branches` (for each name the commit messages, newest first, `main` first).
`hide` also takes names of branches. `{branch}` in a challenge question is the current branch.

| Check | True when |
|---|---|
| `branch: dieren` | this is the current branch |
| `branchExists: dieren` | the branch exists |
| `commitsOn: { branch, is }` or `{ branch, min }` | the number of commits that belong to the branch |
| `branchFileContains: { branch, path, text }` | the file in the newest commit of the branch contains the text |

`needs: [{ state: { branch: actie }, text }]`: the answer only counts when this is the current branch.
The model only gets names of branches that are in the lesson. A name that the student made up becomes `[andere branch]`.

## Merging

`picture: merge` in `onderdeel.yaml` is the same picture as `branches`, with another introduction.
A commit normally builds on the next one in the list of its branch. Where that is not true, `after` needs `parents`: for each message the commits it builds on, the one of the current branch first.
Write `parents` for a merge commit, and for the last commit of the branch that was merged: `{ Voeg samen: [Voeg hek toe, Voeg bloemen toe], Voeg bloemen toe: [Voeg tuin toe] }`.

| Setup step | Meaning |
|---|---|
| `merge: { branch, message }` | merges a branch into the current branch; `message` is only used when Git makes a merge commit |
| `merge: { branch, squash: true }` | a squash merge: the changes are in the staging area and the next step is `commit` |
| `delete: ijs` | deletes a branch, also when it is not merged |

| Check | True when |
|---|---|
| `merged: { branch, into }` | both branches exist and the newest commit of `branch` also belongs to `into` |
| `merging: true` | a merge has stopped halfway, because of a conflict |

After a branch is deleted, and after a squash merge, `merged` is false. Check the content then, with `branchFileContains`.

## Merge conflicts

`picture: conflict` in `onderdeel.yaml` is again the picture with branches. A file with a conflict gets `(conflict)` behind its name, and the repository box says that merging is not ready.

| Setup step | Meaning |
|---|---|
| `merge: { branch, conflict: true }` | starts a merge that must stop with a conflict. Without `conflict` a conflict is a problem in the lesson |

| Check | True when |
|---|---|
| `conflict: a.md` | Git could not merge this file, and it has not been added since |

`after` can hold `conflicts: [a.md]` (also list the file in `working`) and `merging: true`.
A file can be added with the signs `<<<<<<<`, `=======` and `>>>>>>>` still in it. Always check that these are gone.

## Strategies

`picture: strategy` in `onderdeel.yaml` is the picture with branches, with another introduction. Use the checks of "Branches" and "Merging".

## Undoing

`picture: undo` in `onderdeel.yaml` shows the normal boxes with the hash of each commit, also on the remote. Only the introduction is different from `history`.

| Check | True when |
|---|---|
| `hasCommit: Voeg plan toe` | a commit with exactly this message belongs to the current branch |

`git revert` needs `--no-edit` in the practice terminal, because the editor is off. Without it Git stops with the change in the staging area.

## GitLab

`service: true` and `picture: gitlab` in `onderdeel.yaml`. See also "A section on a website" in `docs/lesson-format.md`.
The project of the student is always called `git-oefenen`. `{project}` is its address and `{issue:Schrijf de spelregels}` the number of that issue.

| Setup step | Meaning |
|---|---|
| `project: website` | Nothing on the computer |
| `project: clone` | A new clone, on `main` |
| `project: { branch: pauze }` | The same. When GitLab has this branch already, the clone goes to it and the other steps of the setup are skipped |

Without a connection the folder stays empty. It is filled as soon as the student gives a token.

| Check | True when |
|---|---|
| `connected: true` | there is a token that works, with exactly the scopes `read_api` and `write_repository` |
| `newToken: true` | it is another token than at the start of the task |
| `mayCreateProject: false` | there is no project yet, and GitLab answers that this account cannot make one |
| `project: true`, `projectPrivate: true` | the project is there and has a commit; it is private |
| `issue: { title, open }` | there is an issue with this title. Capitals and a full stop at the end make no difference |
| `onGitLab: pauze` | GitLab has this branch |
| `gitlabFile: { branch, path, text }` | the file on that branch contains the text |
| `mergeRequest: { branch, state, closes }` | there is a merge request to `main`; `state` is `open` or `merged`, `closes` is the title of the issue |
| `sameAsGitLab: main` | this is the current branch, with the same newest commit on GitLab |

`after: { gitlab: {...} }` holds only what is new or different: `token`, `missing`, `branches` (`name`, `message`, `gone`), `issues` (`title`, `closed`) and `requests` (`branch`, `state`).

## Commit messages

`picture: messages` in `onderdeel.yaml` shows the normal boxes, with an own introduction. From that section on, give every commit in a setup a type.

## Checks

| Check | True when |
|---|---|
| `isRepository: true` | the folder is a repository |
| `newCommits: { is: 1 }` or `{ min: 1 }` | this many commits were made since the start of the task |
| `typedCommit: { type: fix, files: [a.md] }` | a commit since the start of the task has a message such as `fix: herstel prijs`, with this type and exactly these files. Both parts are optional |
| `messageForm: noColon` | the newest commit since the start of the task has a message in this form: `good`, `noType`, `otherType` (an unknown word before `:`), `noColon` or `noSpace` |
| `headCommitFiles: [a.md]` | the last commit holds exactly these files |
| `fileCommitted: a.md` | the file is in the last commit state and has no open changes |
| `fileStaged: a.md` | a change is in the staging area |
| `fileInWorkingDirectory: a.md` | a change is in the working directory |
| `filePending: a.md` | a change is in one of these two |
| `nothingStaged: true` | the staging area is empty |
| `fileInHead: a.md` | the file is part of the last commit state |
| `headFileContains: { path, text }` | the committed file contains the text |
| `hasRemote: true` | the task has a remote |
| `pushed: true` | the newest commit of the student is on the remote |
| `fetched: true` | the newest commit of the remote is in the repository |
| `upToDate: true` | the newest commit of the remote is also in the files. After `git clone` too |
| `remoteFileContains: { path, text }` | the file on the remote contains the text |
