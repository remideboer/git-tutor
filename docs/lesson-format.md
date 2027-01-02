# Lesson format

A teacher can edit everything in `lessons/` without programming. Run `npm run lint:content` after a change.
Problems are reported with the file and line number. `00-terminal` is a complete example of every part.

```
lessons/
  onderdelen.yaml            order of the sections; `preparation: true` puts a section before number 1
  00-terminal/               preparation: working with the terminal (the same in every tutor)
    startcheck.yaml          start check, see below
  gedeeld/meldingen.yaml     explanation of error messages
  gedeeld/kleuren.yaml       themes and colours
  gedeeld/badges.yaml        badges, the tasks that earn them, and the icon with its maker
  gedeeld/iconen/            icons from game-icons.net (CC BY 3.0); add the maker to LICENSE.md
  01-<name>/
    onderdeel.yaml           goal, learning goals and order of the tasks
    uitleg/                  one concept per screen: text (.md) and small action (.yaml)
    oefenen/                 practice tasks
    challenge/               at least two situations, used in turn
    quiz.yaml                3 to 5 questions, each with at least 2 variants
```

A section without a `folder` in `onderdelen.yaml` shows as "Komt later". Setup steps, checks and picture fields that only this subject
has are in `src/subject/types.ts`; describe them for the teacher in `TUTOR.md`.

## Section

| Field in `onderdeel.yaml` | Meaning |
|---|---|
| `id`, `title`, `goal`, `duration` | Shown on the first screen. Never change an `id` after a release |
| `intro` | Explains the subject of the section on the first screen |
| `picture` | `folders` draws a folder tree. Another word is a kind of picture of the subject. Leave out for the normal boxes |
| `startCheck` | Optional, see "Start check" |
| `learningGoals` | `id`, `name`, `text` ("Je ...") and `exercise`: the practice task that is offered when a goal needs practice |
| `explanation`, `practice`, `challenges` | File names without extension, in order |
| `nextStep` | Shown after level 3 |
| `service` | `true` for a section on a website, see "A section on a website" |

Every learning goal needs a quiz question, a practice task and a place in every challenge.

## Task

| Field | Meaning |
|---|---|
| `id`, `title`, `learningGoals` | Keep the `id` when you move a task, because saved progress uses it |
| `newConcept` | The one new thing in this task |
| `setup` | Start state: `write: { path, text }`, `folder: a/b`, `terminal: a` (the terminal opens there), and the steps of the subject |
| `do` | `what`, `where`, `result` and optionally `openFile` or `openExplorer: true` for a button |
| `after` | Picture of the situation after the task (not used in a challenge) |
| `example` | The whole output of the command: a list of `text`, optionally with `shell`. Shown after the instruction, above the text from `## Zo lees je` |
| `halfway` | Optional extra picture with a `title`, for a task with two commands |
| `check` | When the task is finished |
| `ask` | One question, for a step that leaves no trace in the folder. The right answer finishes the task. With a `check` too, both are needed. The `demo` steps may then hold only `explain` |
| `needs`, `note`, `hide` | See "Every step is needed" |
| `event` | `{ when: <check>, steps: [...] }`: something that happens while the student works, such as the work of a teammate |
| `compare` | Optional picture of two versions of a file: `file`, `old` and `new` (lists of lines), optionally `oldIn`, `newIn` (zones), `oldTitle`, `newTitle` |
| `explainOutput` | What the program prints: `line` is the literal text, `meaning` explains it. Leave out `line` when there is no output, or to explain another part of the same line |
| `diagnose` | Explanation for a situation that is not finished; the first match is shown |
| `success` | What is reached. Only facts that are checked |
| `help` | `question`, `look`, `hint`, `choice` (help steps 1 to 4) and `smallerStep` |
| `demo` | Help step 6: `command` (a program of the subject, `pwd`, `ls`, `cd` or `mkdir`) or `write`, each with `explain`. Also the correct solution in the tests |
| `followUp` | Similar exercise after the demo with other files: per step a question, an instruction, a `check` (or `ask` with `needs`, or `note`) and a `hint` |
| `questions` | Challenge only: 3 questions about why. May use values such as `{files}` that the subject offers (`placeholders`) |

A question has a `text`, optionally an `output` (terminal text that belongs to it), and `options` with `text`, `feedback` and once `correct: true`.

A choice without right or wrong, such as a strategy, is a question in two parts. It can stand in `ask`, `questions` and the quiz.
Each option has `fit: more` or `fit: less`, its `feedback`, and `reasons`: at least two, each with `text` and `feedback`, and `correct: true` when the
reason fits the situation. The student picks an option and then a reason. The answer counts when the reason fits, also with `fit: less`. Only then the
screen shows how well the option fits. At least one option has `fit: more`. Let a reason that does not fit contradict a fact that the student can read.

Text after `## Meer weten` in a Markdown file can be opened by the student. In `uitleg/`, each `setup` equals the end state of the previous step.
A step that needs another start says in its text what was added, and stands in `freshStart` in `test/cases.ts`. A test checks this for every section.

## Pictures

- Boxes: `after: { boxes: { input: [lijst.md], output: [] } }`. The keys are the ids of the zones. `missing: [output]` marks a box that does not exist yet.
- Folder tree: `after: { here: foto, tree: [foto/, foto/strand.md] }`. A folder ends with `/`. `here` is the current folder; `"."` is `oefenmap`.
- A zone with `shape: cells` is memory as a row of cells. An item is `name: value (type)`, such as `score: 5 (int)`. The name points to its cell.
- A picture in the text of an explanation: a code block with the id of a zone as its language, the title behind it, and one item per line:
  ```` ```memory Het geheugen na deze regel ````. Explain the code first, and only then draw what the computer does with it.
- A subject can add fields for its own drawing.
- The student must be able to read every text in a picture. A long text in a box goes on below. Keep a name in a folder tree at 17 characters or less,
  and a line in `compare` at 26 or less. A test finds what is cut off. A drawing of your own needs room for the longest text.

## A section on a website

For a section with `service: true`. The subject describes the website in `service` (`src/core/subject.ts`): address, token, pages and what the extension reads.
The student does the work on the website. The extension only reads, so it cannot put back or demonstrate anything there.

| Field of `do` | Meaning |
|---|---|
| `page` | Button that opens a page of the website in the browser. The names are in `pages` of the subject |
| `connect: true` | Button that asks for the token, in a hidden box. Use it in the task where the student makes the token |
| `address: true` | Shows the address in use, with a button to change it. Use it in the first task and where the student connects |
| `form` | How the page is filled in: `title`, `rows` with `name` and `value` or `checked`, and the name of the `button` |
| `review` | Prepared remarks: `remarks` with `file`, `line` and `text`. With `when` (a check) they appear later; `waiting` says when |

- A `demo` step changes nothing: it shows `explain` and an example `picture`. Use other names there. The `followUp` is then the real task.
- Write `{ronde}` or `{nummer}` in the names of a practice task or challenge. Work on the website stays, so a second time needs other names.
  The first time both are empty. The second time `{ronde}` is `-2` (for a name without spaces) and `{nummer}` is ` 2` (at the end of a title).
- An explanation step has no button to do it again, because its result is already there.
- The tests of such a section need an imitated website. Write them in `test/`; the shared tests skip the section.
  `serviceStudent` in `test/cases.ts` gives the review page a student with that website.

## Checks

| Check | True when |
|---|---|
| `fileExists: a.md` | the file is there |
| `workingFileContains: { path, text }` | the file contains the text |
| `folderExists: a/b` | the folder exists |

Combine checks with `all`, `any` and `not`. Checks of the subject are in `checks` of `src/subject/index.ts`.
Check the result, not the command: several solutions can be right.

## Every step is needed

Ask of every step: can the student leave it out and still finish? Then make it needed, or remove it.

- Best: the end result needs the step, for example a file from both folders. Then `check` or `ask` is enough.
- `hide`: files (or other names that the subject offers, such as branches) from `setup` whose names show as `?` in the picture until the task is done. The student has to look in the terminal.
- `note`: `label`, `answer` (names, any order), `wrong`, `saved` and optional `folder` and `needs`. In a task it also has its own `do`; the `do` and
  `ask` or `check` of the task are then part 2. The saved note stays on the screen. Only the text in `saved` is stored, not what the student typed.
- `needs`: a list. Each item holds one of these keys, and a `text` that says what to do first (optional for `folder`).

| Key | Needed |
|---|---|
| `folder: rechts` | this is the current folder; `"."` is `oefenmap` |
| `visited: foto` | this was the current folder at some moment in this step |
| `commands: 1` | at least this many commands were run in this step |
| `ran: ["node --test"]` | one of these commands of the subject was run. The name of the first program may be left out. Extra options are fine. `"diff !--staged"` is without that option. `fresh: true` means after the last change in the folder |
| `state: { fileExists: a.md }` | this check is true now. Use it when the step leaves something behind: the answer then counts only after the step is really done |

`folder`, `visited` and `commands` are skipped when VS Code cannot tell the folder of the terminal, and `ran` too when the tool has no log
of its own. So the task must also make sense without them. An answer that comes too early gets no "right" or "not right", only what to do first.

## Differences between terminals

Windows uses PowerShell, macOS zsh and Linux (and Git Bash) Bash. The extension detects the shell.
Use only commands that work in all three. Do not use a sign, output or message of one shell without a mark.

- `{teken}` becomes the sign after which the student types: `>`, `%` or `$`. `{wacht}` becomes the sign for a missing quotation mark: `>>`, `dquote>` or `>`.
- In Markdown, text between `::: powershell` (or `::: zsh bash`) and `:::` is shown only in those shells. In `example` and `explainOutput`: `shell: [powershell]`.
- `{pad}` becomes the real path of the student's practice folder, as the terminal writes it. `{toolpad}` is the same path with `/`.

## Error messages

`gedeeld/meldingen.yaml` holds rules; the first match is shown and the last one matches every failure.
A rule may name `program`, `verb` (first word after the program), `message` (part of the literal text), `unknownVerb: true`, `noArguments: true`,
`minArguments: 3` (at least this many words after the verb, for a name with a space in it) and `state` (a check). `meaning` starts with the sign: "Je ziet `...`. Dat betekent: ...". `firstStep` is one thing to do now.
`expected: true` is for a message that a task asks for: the explanation is shown, but it does not count as a failed attempt.
Provoke every message with the real program, on the oldest version you support.

## Start check

`startCheck: startcheck` in `onderdeel.yaml` adds a check after the first screen. A student who already knows the subject can skip the section.

- `setup` is one start state for all items.
- An item is a question with at least two `variants`, or a task with `do`, `check`, `diagnose` and `success`.
- `learningGoals` names what the item shows. A goal is known when every item about it went well.
- All goals known: the next section opens. Some goals known: tasks about only those goals are skipped.
- A new round uses the next variant. A mistake has no negative result.

## Colour

Every zone has one colour with a fixed meaning in every section. Change the values in `gedeeld/kleuren.yaml`, for a light and a dark
VS Code theme. The first theme is the default. A colour that is hard to read is made lighter or darker automatically.
`good` is the colour of what is done. The theme "Game 2" uses orange for "active", so do not use orange for a zone there.
A new theme also needs its `id` in `package.json`, under `<id>.theme`, in the same order.

- Students can choose other colours, so never write the name of a colour in a lesson. Not: "Kijk in het blauwe vak." But name the box.
- Write a term in bold where it is explained, for example `**uitvoer**`. It then gets the colour of its box.
- In "Wat", "Waar" and "Daarna" the terms get their colour automatically.

After adding a task, add an incorrect and an alternative solution to `test/cases.ts`.
A test runs every demo with the real program and compares it with `example` and `explainOutput`. Say in `sameOutput` in that file what differs per computer.
