# Architecture

TypeScript with the official VS Code Extension API, bundled with esbuild. Types are checked separately with `tsc --noEmit`.
Lesson content is separate from code, so a teacher can edit lessons without programming.

| Part | Role | Owner |
|---|---|---|
| `src/core/` | lesson flow, checks, practice folder, progress, screens. No VS Code API | framework |
| `src/vscode/` | sidebar, lesson panel, terminal, Copilot | framework |
| `src/webview/` | the small script inside the lesson panel | framework |
| `src/subject/` | everything about this subject. The contract with explanation is `src/core/subject.ts` | tutor |
| `lessons/` | content; `00-terminal` belongs to the framework | tutor |
| `scripts/` | content check and review page | framework |
| `test/framework/`, `test/helpers.ts` | tests that hold for every subject | framework |
| `test/cases.ts` and other tests | solutions and tests of this subject | tutor |

Does the core miss something for this subject? Extend the contract, so every tutor can use it. Do not put the subject in the core.
`config.ts` and `text.ts` import only types, because the core reads them while it loads.

## Decisions that hold for every tutor

- **Practice folder.** It lives in the global storage of the extension: `oefenomgeving/oefenmap`. `Sandbox` is the only class that writes or deletes there.
  It first checks a marker file and the real path, so nothing else of the student can be changed. "Herstel oefenmap" builds the start state of the step again.
- **Practice window.** The folder opens in its own window through a `.code-workspace` file outside the practice folder. Every window with that folder is a
  practice window. Only one opens. Any other window shows a short text and a start button in the sidebar (`viewsWelcome`).
  The view itself has no `when`: VS Code can restore the sidebar before the extension starts, and it would stay empty.
- **Settings of the student** are never changed. The tool gets its settings through environment variables of the practice terminal.
- **Checks** look at the state, not at the typed command. A command without a trace, such as `ls`, is finished by a question about what the student sees.
- **What the student typed.** Best: a log that the tool writes itself (`Subject.log`). Otherwise the shell integration of VS Code. The lesson never
  depends on it, because the default policy of Windows PowerShell can block it. Without it, error messages are not explained and
  `needs` is not checked, but every task can be finished.
- **Terminal.** Each step opens a new terminal when needed, because Windows cannot delete a folder that a terminal is in.
  With `cmd` as default shell the practice terminal uses PowerShell. The suggestion list of the terminal is off, so the Tab key works as the lesson says.
- **No shell.** The extension runs programs with a list of arguments, never through a shell.
- **Copilot.** `vscode.lm` with any available model. Not a required dependency. `socratic.ts` builds the prompt without names, paths, addresses or tokens.
  A reply is shown only if it is one short question without a command; otherwise a prepared question replaces it.
- **Colours.** The panel script measures each colour on the real background and corrects it to 4.5:1 contrast (7:1 in high contrast).
  Themes: "Game 2" (default), "Game 1", "Rustig". No motion or sound. A colour setting has a `pattern` that allows an empty field;
  do not use `"format": "color-hex"`, because VS Code then rejects an empty field.
- **Progress** is in the `globalState` of the extension. A stored place follows the task id, not the position.
  `Subject.migrate` converts progress of older versions. Never change the id of the extension, a section or a task after a release.
- **Icons** come from https://game-icons.net (CC BY 3.0), are stored locally, contain only paths, and name their maker on the screen.
- **Files with Windows line endings** give the same lessons.

## Tokens and accounts

A subject with a service (such as GitLab) follows these rules:

- The server URL is a setting. Each student works in a project of their own. The student does the work in the web interface; the extension only reads the result.
- Start with an illustrated lesson about the token: what is it, which permissions, why, and an expiry date. Ask for the smallest scopes.
- Store a token only in VS Code SecretStorage. Never in settings, a remote URL, logs, lesson files or a Copilot prompt.
- An expired token or missing permission gives a concrete recovery step.
- Tests use an imitated API.

The framework holds the shared part: `service` in the contract (`src/core/subject.ts`), the address and the token (`src/vscode/service.ts`),
and a program in the practice terminal that asks for the token (`src/vscode/secret-server.ts`). The subject reads the API and describes the pages.
The program gets three variables through `sandbox.env.asking` and asks over a local socket, so the token is in no file, setting or variable.

Learned on Windows:

- Closing one direction of a named pipe closes the other one too. So a question ends with a sign, not with the end of the stream.
- A program can open a login window of its own. Turn that off in the variables of the practice terminal (for Git: an empty `GIT_ASKPASS`).
- Node can crash when a process ends right after a `fetch` (nodejs/node#56645). Wait half a second at the end of such a test.

## Tests

- Every exercise runs with the real programs: a correct solution (the `demo`), an incorrect and an alternative one, and the exercise after the demonstration.
- Example output in lessons is compared with real output where that is possible.
- The language model and external services are imitated. Tests also cover the order of help, progress after a restart, and old progress.
- Run tests in parts next to each other when they take long. `npm test -- --test-name-pattern="uitleg-"` runs a selection.
