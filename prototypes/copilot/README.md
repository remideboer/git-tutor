# Git Tutor: Copilot prototype

Answers one question: does `vscode.lm` stay available when inline suggestions
are disabled through `github.copilot.enable`?

The extension opens a separate test workspace and compares two situations:
suggestions on (baseline) and suggestions off. In each situation it calls the
model once, after a click. The report contains no file paths, names or tokens.

`npm install`, then `npm run package` type-checks, tests, bundles and packages.
