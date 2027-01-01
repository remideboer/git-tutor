import type { SubjectConfig } from "../core/subject.ts";

export const config: SubjectConfig = {
  id: "gitTutor",
  name: "Git Tutor",
  marker: ".git-tutor-sandbox",
  workspaceFile: "leren-werken-met-git.code-workspace",
  workspaceSettings: {
    // The lesson shows the folder .git, which VS Code normally hides.
    "files.exclude": { "**/.git": false },
    "git.autofetch": false,
    // The lesson about conflicts shows the lines in the file itself.
    "git.mergeEditor": false,
    // Otherwise VS Code adds its own program for names and passwords to the terminal.
    "git.terminalAuthentication": false,
    "git.openRepositoryInParentFolders": "never",
  },
  programs: ["git"],
  knownWords: [
    "add", "branch", "checkout", "cherry-pick", "clone", "commit", "diff", "fetch", "help", "init", "log", "merge",
    "mv", "pull", "push", "rebase", "remote", "reset", "restore", "revert", "rm", "show", "stash", "status", "switch", "tag",
    ".", "-A", "-a", "-m", "-am",
  ],
  sameOptions: { "--cached": "--staged" },
  zones: [
    { id: "working", title: "working directory", label: "Working directory", setting: "workingDirectory", terms: ["working directory"] },
    { id: "staged", title: "staging area", label: "Staging area", setting: "stagingArea", terms: ["staging area"] },
    { id: "repository", title: "repository", label: "Repository en commits", setting: "repository", terms: ["repository", "remote", "commit", "commits"], shape: "chain" },
  ],
  avoidWords: ["tussenstation", "vastleggen", "committen", "stagen", "klaarzetgebied", "opslagplaats", "repositories"],
  notAPerson: ["Git"],
  outputExceptions: [/<file>\.\.\./g, /^Cloning into .*/gm],
};
