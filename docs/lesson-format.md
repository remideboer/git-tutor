# Lesson format

A teacher can edit everything in `lessons/` without programming. Run `npm run lint:content` after a change.
Problems are reported with the file and line number.

```
lessons/
  onderdelen.yaml            order of the sections
  gedeeld/git-meldingen.yaml explanation of Git error messages
  gedeeld/badges.yaml        badges and the tasks that earn them
  01-basis/
    onderdeel.yaml           goal, learning goals and order of the tasks
    uitleg/                  one concept per screen: text (.md) and small action (.yaml)
    oefenen/                 practice tasks
    challenge/               at least two situations, used in turn
    quiz.yaml                3 to 5 questions, each with at least 2 variants
```

## Task

| Field | Meaning |
|---|---|
| `setup` | Start state: `init`, `write`, `stage` and `commit` steps |
| `do` | `what`, `where`, `result` and optionally `openFile` or `openExplorer: true` for a button |
| `after` | Picture of the situation after the task (not used in a challenge) |
| `check` | When the task is finished |
| `ask` | Instead of `check`, for a step that leaves no trace in the repository: one question. The right answer finishes the task. The `demo` steps may then hold only `explain` |
| `gitSays` | What Git prints after the command: `line` is the literal text, `meaning` explains it. Leave out `line` when Git prints nothing |
| `diagnose` | Explanation for a situation that is not finished; the first match is shown |
| `help` | `question`, `look`, `hint`, `choice` (help steps 1 to 4) and `smallerStep` |
| `demo` | Help step 6: `command` (only `git`) or `write`, each with `explain` |
| `followUp` | Similar exercise after the demo: per step a question, an instruction, a check and a hint |
| `questions` | Challenge only. May use `{files}`, `{message}`, `{commits}` and `{pending}` |

Text after `## Meer weten` in a Markdown file becomes a collapsible part.

## Checks

| Check | True when |
|---|---|
| `isRepository: true` | the folder is a repository |
| `newCommits: { is: 1 }` or `{ min: 1 }` | this many commits were made since the start of the task |
| `headCommitFiles: [a.md]` | the last commit holds exactly these files |
| `fileCommitted: a.md` | the file is in the last commit state and has no open changes |
| `fileStaged: a.md` | a change is in the staging area |
| `fileInWorkingDirectory: a.md` | a change is in the working directory |
| `filePending: a.md` | a change is in one of these two |
| `nothingStaged: true` | the staging area is empty |
| `fileInHead: a.md` | the file is part of the last commit state |
| `headFileContains: { path, text }` | the committed file contains the text |
| `workingFileContains: { path, text }` | the file in the folder contains the text |

Combine checks with `all`, `any` and `not`. A new kind of check needs a change in `src/core/checks.ts`.

In `uitleg/`, the steps form one story: each `setup` equals the end state of the previous step. A test checks this.
Keep the `id` of a task when you move it, because saved progress uses the `id`.

After adding a task, add an incorrect and an alternative solution to `test/exercises.test.ts`.
The demo is used as the correct solution.
