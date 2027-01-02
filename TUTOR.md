# The subject of this tutor: Git and GitLab

`CLAUDE.md` and `docs/` hold for every tutor and come from the tutor framework. This page holds only what is about Git and GitLab.

## Goal

- Subject: Git and GitLab.
- Afterwards a student can perform the operations independently, and explain what each step does and why it is needed.
- Prior knowledge: none, except the preparation about the terminal.

## Learning path

Each operation gets its own section. A section builds only on earlier sections.

| Section | Content | Status |
|---|---|---|
| 0. De terminal | pwd, ls, cd, mkdir, Tab; with a start check | ready |
| 1. Basis | repository, working directory, staging area, commit; starts with `git init` | ready |
| 2. Geschiedenis bekijken | status, log, diff, show | ready |
| 3. Werken met een remote | clone, push, fetch, pull | ready |
| 4. Duidelijke berichten bij commits | Conventional Commits: form, `feat`, `fix`, `docs`, one type per commit | ready |
| 5. Branches | making branches and switching | ready |
| 6. Mergen | fast-forward, merge commit, changes in the same file, deleting a branch, squash merge and when to use it | ready |
| 7. Merge conflicten oplossen | how a conflict starts, reading, solving, stopping a merge | ready |
| 8. Wijzigingen herstellen | restore, revert, reset (soft, mixed, hard) and when to choose which | ready |
| 9. GitLab | access token, issue, merge request, review | ready; tested with an imitated GitLab, not yet with the real server |
| 10. Branchingstrategieën | everything on `main`, one branch per task, working with `develop`, choosing with a reason | ready |
| 11. Final assignment | the complete workflow | to do |

## Practice environment

- Git 2.23 or newer, on Windows (most students), macOS and Linux.
- The practice repository is `oefenmap` in the global storage of the extension. "Herstel oefenmap" builds the start of the task again.
- The remote of sections 1 to 8 is a local bare repository, `server/<name>.git`, next to `oefenmap`. A teammate is imitated.
- The log of Git itself (`GIT_TRACE2_EVENT`) tells which command ran and what went wrong. It stays local and is deleted when the lesson closes.
- Never touch another repository of the student, above all with `reset --hard` and force push. Never change the global Git settings.
- What Git adds to the lesson format (setup steps, checks, pictures): `src/subject/lesson-format.md`.

## Zones

| Id | Name in the picture | Meaning |
|---|---|---|
| `working` | working directory | files with a change |
| `staged` | staging area | changes for the next commit |
| `repository` | repository | commits as circles; the remote has a double edge, a fetched commit is open, the arrow points at the current branch |

## Fixed terms

- English terms stay English: `commit`, `branch`, repository, working directory, staging area, remote.
- "huidige map" for the folder of the terminal, "huidige branch" for the current branch.
- The first branch of a practice repository is always `main`.
- Words to avoid are in `avoidWords` of `src/subject/config.ts`.

## GitLab (sections 9 and 11)

- Our own GitLab server. Students have an account there. The URL is a setting. Each student has an own practice project.
- Students make the merge request themselves in the web interface. The extension only reads through the API whether the result is right.
- Section 9 starts with an illustrated lesson about a personal access token: what it is, which permissions and why.
- Scopes `read_api` and `write_repository`, with an expiry date. The token is only in the SecretStorage of VS Code: never in settings,
  a remote URL, logs, lesson files or a prompt. When it has expired or lacks permissions, give a concrete recovery step.
- The tests use an imitated GitLab (`test/gitlab-server.ts`): the API and a real Git server over http.
- The review is prepared: the remarks are in the lesson, so nobody has to wait for somebody else.
- The student makes an empty private project `git-oefenen` on the website. A teacher has nothing to prepare when students can make projects.
- When the server does not allow that, the lesson says so and names what to ask. The teacher then makes the project `git-oefenen` in a group: private, with a README,
  and the student as Maintainer. Use a group or subgroup for each student, because the name must be exactly this. The extension finds it there.
- A teacher can fill in the address for everybody with the setting `gitTutor.gitlab.address`. Without it the student fills it in on the first screen.
  The address is on the screen of each task about the token, with a button to change it.
- Git gets the token through a helper in the practice terminal, which asks the extension over a local socket. Git does not store it.
## Commit messages

- From section 4 on every commit in a lesson follows Conventional Commits, `type: beschrijving`, with a Dutch description in small letters.
- `feat`: visitors see something new or different. `fix`: something was not right and is corrected. `docs`: only text about the project.
- A merge with `-m` has a type too. Messages that Git or GitLab writes (`Merge branch ...`, `Revert "..."`, `Initial commit`) stay as they are.
- Only section 4 requires a type. Later sections accept every message; the screen then shows the form once more (`change.untyped`).
- In YAML a message with `: ` needs quotation marks: `commit: "feat: voeg plan toe"`.

## Branching strategies

- Three strategies, with fixed names: "Alles op `main`" (on the internet: trunk-based development, in its simplest form), "Eén branch per taak" (GitHub Flow)
  and "Werken met `develop`" (the basis of Git Flow). The English names are only under "Meer weten".
- No strategy is always the best. A choice counts when the reason fits the team, also when another strategy fits better.
- A reason that does not fit contradicts a fact in the text about the team. The feedback repeats that fact.
- A repair on `main` also goes to `develop`, because the mistake is still there. Do not write that the mistake comes back: Git keeps the repair when it merges.
- The exercises are local. On GitLab a team merges with a merge request, see section 9.

## Decisions and status

- 0.14.0: section 10 about branching strategies is new. The final assignment is now section 11.

- 0.13.0: section 4 about commit messages is new, so Branches to GitLab are now sections 5 to 9. Saved progress uses ids and stays the same.

- 0.7.1: Git Tutor runs on the tutor framework. The lessons, the settings (`gitTutor.*`) and the saved progress stay the same.
  Also fixed: after a right answer in a challenge, the next question already showed a sign at one of the options.
- 0.7.0: branches with `git switch`; `git checkout` only as background. No remote in that section.
- 0.6.0: a pull that needs a merge stops with a message (`pull.ff=only`), because merging comes later.
- 0.4.0: "Game 2" is the default theme. Orange means "active" there, so the working directory is pink.
- Approved design (Dutch): https://claude.ai/artifact/TkAcmY8iuUWW2kH31TtccR
- `prototypes/copilot/` showed that `vscode.lm` works with `github.copilot.enable` off.
