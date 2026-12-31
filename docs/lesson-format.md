# Lesson format

A teacher can edit everything in `lessons/` without programming. Run `npm run lint:content` after a change.
Problems are reported with the file and line number.

```
lessons/
  onderdelen.yaml            order of the sections; `preparation: true` puts a section before number 1
  00-terminal/               preparation: working with the terminal
    startcheck.yaml          start check, see below
  gedeeld/git-meldingen.yaml explanation of Git error messages
  gedeeld/kleuren.yaml       themes and colours
  gedeeld/badges.yaml        badges, the tasks that earn them, and the icon with its maker
  gedeeld/iconen/            icons from game-icons.net (CC BY 3.0); add the maker to LICENSE.md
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
| `setup` | Start state: `init`, `write`, `folder`, `stage` and `commit` steps, and those under "Remote" |
| `do` | `what`, `where`, `result` and optionally `openFile` or `openExplorer: true` for a button |
| `after` | Picture of the situation after the task (not used in a challenge) |
| `example` | The whole output of the command: a list of `text`, optionally with `shell`. It is shown after the instruction, above the part of the text that starts with `## Zo lees je` |
| `halfway` | Optional extra picture with a `title`, for a task with two commands |
| `check` | When the task is finished |
| `ask` | One question, for a step that leaves no trace in the repository. The right answer finishes the task. With a `check` too, both are needed. The `demo` steps may then hold only `explain` |
| `needs` | What the student does before the answer to `ask` counts, see "Every step is needed" |
| `note` | First part of a task with two parts: the student writes down names that the second part needs |
| `hide` | Files from `setup` whose names show as `?` in the picture until the task is done |
| `compare` | Optional picture of two versions of a file: `file`, `old` and `new` (lists of lines) and `newIn` (`working`, `staged` or `repository`) |
| `gitSays` | What Git prints after the command: `line` is the literal text, `meaning` explains it. Leave out `line` when Git prints nothing, or to explain another part of the same line |
| `diagnose` | Explanation for a situation that is not finished; the first match is shown |
| `help` | `question`, `look`, `hint`, `choice` (help steps 1 to 4) and `smallerStep` |
| `demo` | Help step 6: `command` (only `git`, `pwd`, `ls`, `cd` and `mkdir`) or `write`, each with `explain` |
| `followUp` | Similar exercise after the demo: per step a question, an instruction, a `check` (or `ask` with `needs`, or `note`) and a hint. `followUp.hide` works like `hide` |
| `questions` | Challenge only. May use `{files}`, `{message}`, `{commits}` and `{pending}` |

In `onderdeel.yaml`, `intro` explains the subject on the first screen. `picture: folders` draws a folder tree instead of the three Git boxes.
A picture is then `{ here: foto, tree: [foto/, foto/strand.md] }`. A folder ends with `/`. `here` is the folder of the terminal; `"."` is `oefenmap`.

Text after `## Meer weten` in a Markdown file becomes a collapsible part.

## Differences between terminals

Windows uses PowerShell, macOS zsh and Linux (and Git Bash) Bash. The extension detects the shell.

- `{teken}` becomes the sign after which the student types: `>`, `%` or `$`.
- `{wacht}` becomes the sign for a missing quotation mark: `>>`, `dquote>` or `>`.
- In Markdown, text between `::: powershell` (or `::: zsh bash`) and `:::` is shown only in those shells.
- Tell in one plain sentence where the name of a new command or option comes from, at its first use: "`cd` komt van *change directory*: ga naar een andere map."
  No separate heading. Only write an origin you have checked.
- Never say that nothing or no text appears. Say what the student does see and where, for example a new line below the command.
- Output first, then how to read it. Text from the heading `## Zo lees je` or `## Zo zie je` is shown after the instruction, below the `example`.
- In `gitSays`, `shell: [powershell]` limits a line to those shells.
- `{pad}` becomes the real path of the student's practice folder, as the terminal writes it. `{gitpad}` is the same path as Git writes it.
  Never shorten output with `...`: the student does not see that on the screen. Explain every part that you show.

Use only commands that work in all three. Do not use a sign, output or message of one shell without such a mark.

## Start check

`startCheck: startcheck` in `onderdeel.yaml` adds a check after the first screen. A student who already knows the subject can skip the section.

- `setup` is one start state for all items.
- An item is a question with at least two `variants`, or a task with `do`, `check`, `diagnose` and `success`.
- `learningGoals` names what the item shows. A goal is known when every item about it went well.
- All goals known: the next section opens. Some goals known: tasks about only those goals are skipped.
- A new round uses the next variant. A mistake has no negative result.

## Writing rule: leave nothing to guess

An instruction is complete only when the student does not have to fill in anything. This matters most for students
with autism. Name the folder (from `oefenmap` down), the file, the window and its place on the screen, and the box in
the picture. Not: "Maak `css` in `project/website`." But: "`css` komt in `website`. `website` staat in `project`.
`project` staat in `oefenmap`." If the student may choose something, such as a text, say so. The content check refuses
"deze map", "eerste vak" and a `where` that is only "In de terminal."

## Writing rule: one step on one line

Never put steps behind each other in one paragraph. Each step has its own line, in the same paragraph, with normal line spacing.

- In `what`, `where`, `result`, help steps, hints, `needs`, `diagnose` and `firstStep` the extension puts every sentence on its own line.
  Only a sentence after a question stays on the same line: "Zie je `:`? Druk dan op `q`."
- In a Markdown file, start a new line in the text for the next step. One new line is a line break, an empty line is a new paragraph.
  Use a numbered list when the order matters.
- Write short. Leave out a sentence that only repeats the previous step or announces the next one.

## Writing rule: every word is literally true

Some students, for example students with autism, read every word literally. Read each sentence that way and check that it is still true.

- A program, text or picture does not speak, know, want, wait or look. Not: "Wat zegt de terminal?" But: "Wat staat er in de terminal?"
- Use "kies" only when the options are visible on the screen. Otherwise use "bedenk", "typ" or "klik op". Not: "Kies zelf de tekst." But: "Bedenk zelf de tekst."
- Do not use figurative language. Not: "Je loopt door je mappen." But: "Je gaat naar een andere map."
- Translate the meaning of an English text, not each word.
- The folder of the terminal has one fixed name: "de huidige map". It is explained at `pwd` and again at the first task of section 1.
  Not: "De terminal is in `foto`", "Je bent in `foto`" or "werkmap". But: "De huidige map is nu `foto`."

The content check finds only the known words. Read the text yourself as well.

## Writing rule: keep a reference close

Repeat the sign, the name or the command in the sentence that explains it, also when it is already on the screen.
It can sound dull. But the further away the thing is, the more the student has to remember, and the easier it goes wrong.

- Bad: "De punt betekent: de huidige map." Good: "De punt in `.\` betekent: de huidige map."
- Bad: "Daarachter staat de naam." Good: "Achter `modified:` staat de naam."
- Bad: "Gebruik het commando uit stap 1." Good: "Gebruik `git status`."
- "Die", "dat" and "deze" point only to a thing in the same sentence or in the sentence directly before it.
- The word is "afbeelding". Do not write "tekening" or "plaatje"; the content check refuses them.
- "De afbeelding" is always the picture with that title: the situation of the student now. The extension puts it directly below the text
  of a finished step and directly above the button of an open one. The other pictures have titles without that word ("Voorbeeld", "Zo was het").
  Name the picture the first time a text mentions a box: "In het vak repository van de afbeelding staat ...".
- In a narrow panel the boxes stand below each other. Never write "left", "right" or "next to" about boxes; name the box.
- The feedback box repeats the answer of the student, and the question when that has left the screen.

## Writing rule: point at the sign

Applies to every student text in every section. Never state only the conclusion.
Point at the exact sign on the screen (word, character, number or place) and say what it means.
Pattern: "Je ziet X. Dat betekent Y."

- Bad: "Er zijn drie regels bij gekomen."
- Good: "`3 insertions(+)` betekent: er zijn drie regels bij gekomen. Dat zie je aan het plusteken `+`."

Explain a sign fully the first time. After that, only name it briefly.
In `gitSays`, use one `meaning` per sign. A `meaning` without `line` continues the line above it.
Check with real Git output which signs a student can see, also when the student does something slightly different.

## History

- `picture: history` in `onderdeel.yaml` shows the hash of each commit in the picture.
- `{hash1}` is the hash of the newest commit in the practice folder, `{hash2}` the one before it. It works in every
  text, answer and `demo` command. Not in the terminal text of `gitSays`: say there that the student's hash is different.
- A question can have an `output`: text from the terminal that belongs to the question. Not translated or checked for words.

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

`needs` also takes `{ branch: actie, text }`: the answer only counts when this is the current branch.
The model only gets names of branches that are in the lesson. A name that the student made up becomes `[andere branch]`.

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
| `folderExists: a/b` | the folder exists |
| `hasRemote: true` | the task has a remote |
| `pushed: true` | the newest commit of the student is on the remote |
| `fetched: true` | the newest commit of the remote is in the repository |
| `upToDate: true` | the newest commit of the remote is also in the files. After `git clone` too |
| `remoteFileContains: { path, text }` | the file on the remote contains the text |

Combine checks with `all`, `any` and `not`. A new kind of check needs a change in `src/core/checks.ts`.

In `uitleg/`, the steps form one story: each `setup` equals the end state of the previous step. A test checks this.
### Every step is needed

A student must not be able to leave out a step and still finish the task. Ask of every step: does the result need it? Make it needed, or remove it.

- Best: the end result needs the step, for example a file from both folders. Then `check` or `ask` is enough.
- `hide`: the picture does not give the answer away. The student has to look in the terminal.
- `note`: `label`, `answer` (names, any order), `wrong`, `saved` and optional `folder` and `needs`. In a task it also has its own `do`; the `do` and `ask` or `check` of the task are then part 2. The saved note stays on the screen, so nobody has to remember it. Only the text in `saved` is stored, not what the student typed.
- `needs`: a list. Each item holds one of the keys below, and a `text` that says what to do first (optional for `folder`).

| Key | Needed |
| --- | --- |
| `folder: rechts` | this is the current folder; `"."` is `oefenmap` |
| `visited: foto` | this was the current folder at some moment in this step |
| `commands: 1` | at least this many commands were run in this step |
| `git: ["show", "log -p"]` | one of these commands was run: only `status`, `diff`, `log` and `show`. Extra options are fine. `"diff !--staged"` is without that option. `fresh: true` means after the last change in the folder |

`folder`, `visited` and `commands` are skipped when VS Code cannot tell the folder of the terminal. So the task must also make sense without them. An answer that comes too early gets no "right" or "not right", only what to do first.

Never write in `success` or feedback what the student did, unless it is checked. Not: "Je ging eerst terug naar `oefenmap`." The student may have used `cd ../rechts`, and that is right too.

Keep the `id` of a task when you move it, because saved progress uses the `id`.

After adding a task, add an incorrect and an alternative solution to `test/exercises.test.ts`.
The demo is used as the correct solution.

## Colour

The colours have one fixed meaning in every section. Change the values in `gedeeld/kleuren.yaml`, for a light and a dark
VS Code theme. The first theme in that file is the default. The table shows the default theme, "Game 2". A colour that is hard to read is made lighter or darker automatically.
A student can choose other colours too, so never write the name of a colour in a lesson.
A new theme also needs its `id` in `package.json`, under `gitTutor.theme`, in the same order.

| Colour | Meaning |
|---|---|
| Pink | working directory |
| Blue | staging area |
| Purple | repository and commits |
| Green | done |
| Lime lines, orange plate | what the student does now |

In the theme "Rustig" (id `standaard`) and in "Game 1" the working directory is orange. "Rustig" uses the accent of the VS Code theme for what
the student does now.

- Write a term in bold where it is explained, for example `**staging area**`. It then gets the colour of its box in the picture.
- In "Wat", "Waar" and "Daarna" the terms get their colour automatically.
- Never refer to a colour alone. Not: "Kijk in het blauwe vak." But: "Kijk in het tweede vak, de staging area."
