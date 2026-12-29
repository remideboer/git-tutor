# Git Tutor

VS Code extension that teaches first-year HBO-ICT students Git and GitLab by doing.
Student-facing text is Dutch (level 2F). Code and technical documentation are English.

Status: section 1 (Basis) is complete and ready for a test with students.
Approved design (Dutch): https://claude.ai/artifact/TkAcmY8iuUWW2kH31TtccR

## Commands

| Command | Result |
|---|---|
| `npm install` | Installs the development packages |
| `npm run lint:content` | Checks lesson structure, help steps and simple language rules |
| `npm test` | Tests every exercise with real Git, plus help, dialogue and progress |
| `npm run package` | Runs all checks and builds the `.vsix` file |

Requires Node 22.18 or newer. Students need Git 2.23 or newer.

## Structure

- `lessons/`: all lesson content. See `docs/lesson-format.md`.
- `src/core/`: lesson flow, checks, practice folder, progress and screens. No VS Code API.
- `src/vscode/`: sidebar, lesson panel, terminal and Copilot.
- `src/webview/`: the small script inside the lesson panel.
- `test/`: automated tests. The language model is mocked.
- `prototypes/copilot/`: showed that `vscode.lm` works with `github.copilot.enable` off.

## Design decisions

- **Practice folder.** It lives in the global storage of the extension and is opened through a
  `.code-workspace` file outside the repository. `Sandbox` is the only class that writes or deletes there.
  It first checks a marker file and the real path, so no other repository can be changed.
- **Practice window.** Every window that has the practice folder open is a practice window, also without the
  `.code-workspace` file. The lesson starts there and no other window opens. Any other window shows only a
  short text and a start button in the sidebar (`viewsWelcome` in `package.json`), no lessons or progress. Without that file the workspace
  settings, such as `github.copilot.enable` off and a visible `.git` folder, do not apply. The extension does not write them elsewhere.
- **Checks.** Only the state of the repository decides whether a task is finished.
- **Git log.** The practice terminal sets `GIT_TRACE2_EVENT`. The extension uses that log to explain error
  messages. It stays local, is deleted when a lesson opens or the window closes, and is not part of progress.
- **Student settings.** The global Git configuration is never changed. Identity comes from environment
  variables and a repository template.
- **Copilot.** `socratic.ts` builds the prompt without commit messages, unknown file names, addresses or
  tokens. A reply is shown only if it is one short question without a Git command.
- **Progress.** Stored in the `globalState` of the extension and kept across sessions.
  `loadProgress` converts progress of older versions. A stored place follows the task id, not the position.
