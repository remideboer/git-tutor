import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as vscode from "vscode";
import type { Action } from "../core/engine.ts";
import { gitVersion } from "../core/git.ts";
import { loadCourse } from "../core/loader.ts";
import { loadProgress, tasksUntilOpen, type ProgressStore } from "../core/progress.ts";
import { PRACTICE_FOLDER, Sandbox } from "../core/sandbox.ts";
import { T } from "../core/text.ts";
import type { Progress } from "../core/types.ts";
import { CopilotModel } from "./copilot.ts";
import { Overview } from "./overview.ts";
import { LessonPanel } from "./panel.ts";
import { openPracticeFolders, Practice } from "./practice.ts";

const PROGRESS_KEY = "progress";
const WORKSPACE_FILE = "leren-werken-met-git.code-workspace";
const MINIMUM_GIT = [2, 23] as const;

/** Workspace settings live outside the repository, so they never show up in git status. */
const WORKSPACE = {
  folders: [{ path: PRACTICE_FOLDER }],
  settings: {
    "github.copilot.enable": { "*": false, plaintext: false, markdown: false, scminput: false },
    // The lesson shows the folder .git, which VS Code normally hides.
    "files.exclude": { "**/.git": false },
    "git.autofetch": false,
    "git.openRepositoryInParentFolders": "never",
    "workbench.startupEditor": "none",
    // Prevents a second terminal without the settings of the practice terminal.
    "terminal.integrated.hideOnStartup": "always",
    // Leaves room for the lesson. Copilot Chat stays available through its own button.
    "workbench.secondarySideBar.defaultVisibility": "hidden",
  },
};

/** Brings our own workspace file, made by an older version, up to date. A window without that file stays as it is. */
async function refreshWorkspaceFile(file: string): Promise<void> {
  const wanted = JSON.stringify(WORKSPACE, null, 2);
  const found = await fs.readFile(file, "utf8").catch(() => undefined);
  if (found !== undefined && found !== wanted) {
    await fs.writeFile(file, wanted).catch((error) => console.error("Git Tutor:", error));
  }
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const { course, problems } = loadCourse(vscode.Uri.joinPath(context.extensionUri, "lessons").fsPath);
  if (problems.length) {
    const log = vscode.window.createOutputChannel("Git Tutor");
    problems.forEach((p) => log.appendLine(p));
    context.subscriptions.push(log);
  }
  const store: ProgressStore = {
    load: () => context.globalState.get<Progress>(PROGRESS_KEY),
    save: async (progress) => { await context.globalState.update(PROGRESS_KEY, progress); },
  };
  const sandbox = new Sandbox(vscode.Uri.joinPath(context.globalStorageUri, "oefenomgeving").fsPath);
  const workspaceFile = vscode.Uri.file(path.join(sandbox.root, WORKSPACE_FILE));
  const inPractice = async () => (await openPracticeFolders(sandbox)).length > 0;

  const panel = new LessonPanel(context.extensionUri);
  const overview = new Overview(course, store, await inPractice());
  if (overview.inPractice) await refreshWorkspaceFile(workspaceFile.fsPath);
  const setContexts = async (): Promise<void> => {
    await vscode.commands.executeCommand("setContext", "gitTutor.practice", overview.inPractice);
    await vscode.commands.executeCommand("setContext", "gitTutor.outside", !overview.inPractice);
  };
  // Before the view gets its content, so the sidebar never shows the wrong text. The view itself has no "when":
  // VS Code can restore the sidebar before this code runs, and would then find nothing to show.
  await setContexts();
  const view = vscode.window.createTreeView("gitTutor.overview", { treeDataProvider: overview });
  const setTitle = () => { view.title = overview.inPractice ? T.tree.progress : T.tree.start; };
  setTitle();
  context.subscriptions.push(panel, view);

  let practice: Practice | undefined;
  let sectionId = store.load()?.current ?? course.sections[0]!.id;

  const button = (label: string, type: string) => `<p class="row"><button type="button" class="primary" data-action='{"type":"${type}"}'>${label}</button></p>`;
  const message = (heading: string, lines: string[], label: string, action: string) =>
    panel.show(`<h1 id="title" tabindex="-1">${heading}</h1>${lines.map((l) => `<p>${l}</p>`).join("")}${button(label, action)}`, heading);

  const gitReady = async (): Promise<boolean> => {
    const version = await gitVersion();
    const ready = !!version && (version[0] > MINIMUM_GIT[0] || (version[0] === MINIMUM_GIT[0] && version[1] >= MINIMUM_GIT[1]));
    if (!ready) message(version ? T.start.gitOld : T.start.gitMissing, [T.start.gitText], T.start.gitButton, "website");
    return ready;
  };

  const openLesson = async (): Promise<void> => {
    if (!(await inPractice())) {
      message(T.start.heading, [T.start.intro, T.start.window, T.start.trust, T.safe], T.start.button, "openWindow");
      return;
    }
    if (!vscode.workspace.isTrusted) {
      message(T.start.trustHeading, [T.start.trustText], T.start.trustButton, "trust");
      return;
    }
    if (!(await gitReady())) return;
    if (!practice) {
      practice = new Practice({ course, sandbox, store, model: new CopilotModel(), panel, onProgress: () => overview.refresh() });
      context.subscriptions.push(practice);
    }
    try {
      if (practice.engine?.section.id === sectionId) practice.show();
      else await practice.open(sectionId);
    } catch (error) {
      console.error("Git Tutor:", error);
      message(T.start.problem, [T.start.problemText], T.start.retry, "retry");
    }
  };

  /** Returns true when the practice window opens, false when this window shows a lesson or a message. */
  const openWindow = async (): Promise<boolean> => {
    if (await inPractice()) { await openLesson(); return false; }
    if (!(await gitReady())) return false;
    try {
      await sandbox.create();
      await fs.writeFile(workspaceFile.fsPath, JSON.stringify(WORKSPACE, null, 2));
    } catch (error) {
      console.error("Git Tutor:", error);
      message(T.start.problem, [T.start.problemText], T.start.retry, "openWindow");
      return false;
    }
    panel.dispose();
    await vscode.commands.executeCommand("vscode.openFolder", workspaceFile, { forceNewWindow: true });
    return true;
  };

  /** In a practice window the lesson starts at once, without a start screen. */
  const enter = async (): Promise<void> => {
    const here = await inPractice();
    if (here !== overview.inPractice) {
      overview.inPractice = here;
      await setContexts();
      setTitle();
      overview.refresh();
    }
    if (here) await openLesson();
  };

  panel.onMessage = (m) => {
    const work = m.type === "openWindow" ? openWindow()
      : m.type === "trust" ? vscode.commands.executeCommand("workbench.trust.manage")
      : m.type === "website" ? vscode.env.openExternal(vscode.Uri.parse("https://git-scm.com/downloads"))
      : m.type === "retry" ? openLesson()
      : practice?.handle(m as unknown as Action);
    Promise.resolve(work).catch((error) => {
      console.error("Git Tutor:", error);
      message(T.start.problem, [T.start.problemText], T.start.retry, "retry");
    });
  };

  context.subscriptions.push(
    vscode.commands.registerCommand("gitTutor.open", async () => { await openLesson(); panel.reveal(); }),
    vscode.commands.registerCommand("gitTutor.openWindow", async () => { if (!(await openWindow())) panel.reveal(); }),
    vscode.commands.registerCommand("gitTutor.openSection", async (id: string) => {
      const index = course.sections.findIndex((s) => s.id === id);
      if (!course.sections[index]?.section || tasksUntilOpen(course, index, loadProgress(store)) > 0) return;
      sectionId = id;
      await openLesson();
      panel.reveal();
    }),
    vscode.commands.registerCommand("gitTutor.restore", () => practice?.handle({ type: "restore" })),
    vscode.workspace.onDidGrantWorkspaceTrust(() => void enter()),
    vscode.workspace.onDidChangeWorkspaceFolders(() => void enter()),
  );
  await enter();
}
