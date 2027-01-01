# Git Tutor

VS Code extension that teaches first-year HBO-ICT students Git and GitLab by doing.
Student-facing text is Dutch (level 2F). Code and technical documentation are English.

Status: the preparation (De terminal) and sections 1 to 10 (Basis, Geschiedenis bekijken, Werken met een remote, Duidelijke berichten bij commits, Branches, Mergen, Merge conflicten oplossen, Wijzigingen herstellen, GitLab, Branchingstrategieën) are complete and ready
for a test with students. Badge icons: https://game-icons.net, CC BY 3.0, see `lessons/gedeeld/iconen/LICENSE.md`.
Approved design (Dutch): https://claude.ai/artifact/TkAcmY8iuUWW2kH31TtccR

## Commands

| Command | Result |
|---|---|
| `npm install` | Installs the development packages |
| `npm run lint:content` | Checks lesson structure, help steps and simple language rules |
| `npm run review` | Writes `review.html`: every screen, help step, question and message on one page, for a review of the content |
| `npm test` | Tests every exercise with real Git, plus help, dialogue and progress |
| `npm run package` | Runs all checks and builds the `.vsix` file |

Requires Node 22.18 or newer. Students need Git 2.23 or newer.

This tutor runs on the tutor framework (`tutor-framework`, next to this folder). `TUTOR.md` describes the subject, `docs/` the rules for every
tutor. The files in `framework.lock.json` are shared: bring a change in them back with `node tools/sync.mjs pull ../git-tutor` in that folder.

## Structure

- `lessons/`: all lesson content. See `docs/lesson-format.md` and, for what is special about Git, `src/subject/lesson-format.md`.
- `src/subject/`: everything about Git: checks, setup steps, state, log, pictures, texts.
- `src/core/`: lesson flow, checks, practice folder, progress and screens. No VS Code API.
- `src/vscode/`: sidebar, lesson panel, terminal, Copilot and the connection with GitLab.
- `src/webview/`: the small script inside the lesson panel.
- `test/`: automated tests. The language model is mocked. `test/cases.ts` holds the solutions of every task, `test/framework/` is shared.
- `prototypes/copilot/`: showed that `vscode.lm` works with `github.copilot.enable` off.

## Design decisions

- **Practice folder.** It lives in the global storage of the extension and is opened through a
  `.code-workspace` file outside the repository. `Sandbox` is the only class that writes or deletes there.
  It first checks a marker file and the real path, so no other repository can be changed.
- **Practice window.** Every window that has the practice folder open is a practice window, also without the
  `.code-workspace` file. The lesson starts there and no other window opens. Any other window shows only a
  short text and a start button in the sidebar (`viewsWelcome` in `package.json`), no lessons or progress. Without that file the workspace
  settings, such as `github.copilot.enable` off and a visible `.git` folder, do not apply. The extension does not write them elsewhere.
- **Checks.** Only the state of the repository decides whether a task is finished. A command that leaves no trace,
  such as `ls` or `cd`, is finished by a question about what the student sees.
- **Terminal section.** The start check opens Basis at once. The lesson never depends on shell integration, because the
  default policy of Windows PowerShell can block it. When it works, the picture follows the folder of the terminal.
  Each step opens a new terminal, because Windows cannot delete a folder that a terminal is in. With `cmd` as default
  shell, the practice terminal uses PowerShell.
- **Git log.** The practice terminal sets `GIT_TRACE2_EVENT`. The extension uses that log to explain error
  messages. It stays local, is deleted when a lesson opens or the window closes, and is not part of progress.
- **Student settings.** The global Git configuration is never changed. Identity comes from environment
  variables and a repository template.
- **GitLab.** The setting `gitTutor.gitlab.address` holds the address. The token is in SecretStorage, with one token per address.
  The extension sends only GET requests. Git asks for the token through a credential helper in the practice repository. That helper reaches the
  extension over a local socket with a random name, and gets an answer only for the address of the setting. The token is never on disk.
  Work on GitLab cannot be put back, so a practice task that is done again uses other names.
- **Copilot.** `socratic.ts` builds the prompt without commit messages, names that are not from the lesson, addresses or
  tokens. A reply is shown only if it is one short question without a Git command.
- **Colours.** The values are in `lessons/gedeeld/kleuren.yaml`, not in the style sheet. A student chooses a theme or own
  colours in the screen "Uiterlijk" or in the VS Code settings `gitTutor.*`; both use the same settings. The panel script
  measures each colour on the real background and makes it lighter or darker until it has 4.5:1 contrast (7:1 in high contrast).
  The themes "Game 1" and "Game 2" live in `media/style.css` under `data-look="game"` and `data-look="game-2"`. They have no
  motion or sound. "Game 2" is the default. There orange means "active", so the working directory is pink.
- **Progress.** Stored in the `globalState` of the extension and kept across sessions.
  `loadProgress` converts progress of older versions. A stored place follows the task id, not the position.
