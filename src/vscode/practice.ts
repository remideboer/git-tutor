import { existsSync, realpathSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import * as vscode from "vscode";
import { Engine, type Action } from "../core/engine.ts";
import { gitVariables } from "../core/git.ts";
import { announcement, renderScreen } from "../core/render.ts";
import type { ProgressStore } from "../core/progress.ts";
import type { Sandbox } from "../core/sandbox.ts";
import type { TutorModel } from "../core/socratic.ts";
import { TraceReader } from "../core/trace.ts";
import type { Course, Shell } from "../core/types.ts";
import type { LessonPanel } from "./panel.ts";

const POLL_MS = 400;
const FOLDERS_MS = 1500;
const TERMINAL_NAME = "Oefenmap";

/** Folders of this window that are the practice folder. It does not matter how the window was opened. */
export function openPracticeFolders(sandbox: Sandbox): Promise<string[]> {
  const folders = (vscode.workspace.workspaceFolders ?? []).filter((f) => f.uri.scheme === "file");
  return sandbox.practiceFolders(folders.map((f) => f.uri.fsPath));
}

/** The shell that VS Code uses by default. The lessons do not cover cmd, so the practice terminal then uses PowerShell. */
export function practiceShell(program: string | undefined): { shell: Shell; shellPath?: string } {
  const name = (program ?? "").split(/[\\/]/).at(-1)!.toLowerCase().replace(/\.exe$/, "");
  if (name === "pwsh" || name === "powershell") return { shell: "powershell" };
  if (name === "cmd") return { shell: "powershell", shellPath: "powershell.exe" };
  if (name === "zsh") return { shell: "zsh" };
  if (name) return { shell: "bash" };
  return { shell: process.platform === "win32" ? "powershell" : process.platform === "darwin" ? "zsh" : "bash" };
}

/** Connects the lesson engine to the terminal, the editor and the lesson panel in the practice window. */
export class Practice implements vscode.Disposable {
  engine: Engine | undefined;
  private terminal: vscode.Terminal | undefined;
  private reader = new TraceReader();
  private offset = 0;
  private polling = false;
  private rebuilding = false;
  private readonly subscriptions: vscode.Disposable[] = [];
  private readonly input: { course: Course; sandbox: Sandbox; store: ProgressStore; model: TutorModel; panel: LessonPanel; onProgress: () => void };

  constructor(input: Practice["input"]) {
    this.input = input;
    const { sandbox } = input;
    sandbox.beforeRebuild = async () => { await this.closePracticeFiles(); await this.freshTerminal(); };
    sandbox.afterRebuild = async () => { if (this.terminal && sandbox.startFolder !== ".") this.replaceTerminal(); };
    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(sandbox.env.practiceDir), "**"));
    let timer: NodeJS.Timeout | undefined;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void this.changed(), 250);
    };
    watcher.onDidChange(changed);
    watcher.onDidCreate(changed);
    watcher.onDidDelete(changed);
    const poll = setInterval(() => void this.readTrace(), POLL_MS);
    const look = setInterval(() => void this.lookAtFolders(), FOLDERS_MS);
    this.subscriptions.push(watcher, new vscode.Disposable(() => { clearInterval(poll); clearInterval(look); clearTimeout(timer); }),
      vscode.window.onDidCloseTerminal((t) => { if (t === this.terminal) { this.terminal = undefined; this.engine?.movedTo(undefined); } }),
      vscode.window.onDidChangeTerminalShellIntegration((e) => this.follow(e.terminal)),
      vscode.window.onDidEndTerminalShellExecution((e) => {
        this.follow(e.terminal);
        if (e.terminal === this.terminal && e.execution.commandLine.value.trim()) this.engine?.commandEnded();
      }));
  }

  async open(sectionId: string): Promise<void> {
    await this.input.sandbox.create();
    // The log holds typed commands. It is only needed while the window is open.
    await fs.rm(this.input.sandbox.traceFile, { force: true });
    this.offset = 0;
    this.reader = new TraceReader();
    const engine = new Engine({ course: this.input.course, sectionId, sandbox: this.input.sandbox, store: this.input.store, model: this.input.model });
    engine.shell = practiceShell(vscode.env.shell).shell;
    engine.onChange = () => { if (engine === this.engine) this.show(); };
    this.engine = engine;
    await engine.start();
    await vscode.commands.executeCommand("gitTutor.overview.focus");
    this.openTerminal(true);
  }

  show(): void {
    if (!this.engine) return;
    this.input.panel.show(renderScreen(this.engine), announcement(this.engine));
    this.input.onProgress();
  }

  async handle(message: Action | { type: "terminal" } | { type: "explorer" } | { type: "openFile"; file: string }): Promise<void> {
    if (message.type === "terminal") return this.openTerminal(false);
    if (message.type === "explorer") {
      await vscode.commands.executeCommand("workbench.view.explorer");
      return;
    }
    if (message.type === "openFile") {
      const file = vscode.Uri.file(this.input.sandbox.filePath(message.file));
      await vscode.window.showTextDocument(file, { viewColumn: this.input.panel.otherColumn, preview: false });
      return;
    }
    await this.engine?.dispatch(message);
  }

  dispose(): void {
    for (const s of this.subscriptions) s.dispose();
    void fs.rm(this.input.sandbox.traceFile, { force: true }).catch(() => {});
  }

  private async changed(): Promise<void> {
    if (this.rebuilding) return;
    await this.readTrace();
    await this.engine?.repositoryChanged();
  }

  private async lookAtFolders(): Promise<void> {
    if (this.engine?.section.picture !== "folders" || this.rebuilding) return;
    if (await this.engine.isBehind().catch(() => false)) await this.changed();
  }

  /** Shows in the picture where the terminal is, when VS Code knows it. Some computers block this; the lesson works without it. */
  private follow(terminal: vscode.Terminal): void {
    const cwd = terminal.shellIntegration?.cwd?.fsPath;
    if (terminal !== this.terminal || !cwd) return;
    const real = (folder: string) => { try { return realpathSync.native(folder); } catch { return folder; } };
    this.engine?.movedTo(path.relative(real(this.input.sandbox.env.practiceDir), real(cwd)).replaceAll("\\", "/") || ".");
  }

  /** A step always starts in the practice folder itself. Windows also refuses to delete a folder that a terminal is in. */
  private async freshTerminal(): Promise<void> {
    if (!this.terminal) return;
    const entries = await fs.readdir(this.input.sandbox.env.practiceDir, { withFileTypes: true });
    const moved = this.engine?.here !== undefined && this.engine.here !== ".";
    if (!moved && !entries.some((entry) => entry.isDirectory() && entry.name !== ".git")) return;
    // Not in the folder of the next step yet, because that folder is built again.
    this.replaceTerminal(this.input.sandbox.env.practiceDir);
  }

  /** The new terminal opens before the old one closes, so the panel stays where it is. */
  private replaceTerminal(folder?: string): void {
    const old = this.terminal;
    this.terminal = undefined;
    this.engine?.movedTo(undefined);
    this.openTerminal(true, folder);
    old?.dispose();
  }

  private openTerminal(preserveFocus: boolean, folder?: string): void {
    const { sandbox } = this.input;
    const start = path.join(sandbox.env.practiceDir, sandbox.startFolder);
    this.terminal ??= vscode.window.createTerminal({
      shellPath: practiceShell(vscode.env.shell).shellPath,
      name: TERMINAL_NAME,
      cwd: folder ?? (existsSync(start) ? start : sandbox.env.practiceDir),
      env: { ...gitVariables(sandbox.env), GIT_TRACE2_EVENT: sandbox.traceFile },
      isTransient: true,
    });
    this.terminal.show(preserveFocus);
  }

  /** Reads only the new part of Git's own log. */
  private async readTrace(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const file = await fs.open(this.input.sandbox.traceFile, "r").catch(() => undefined);
      if (!file) return;
      try {
        const { size } = await file.stat();
        if (size <= this.offset) return;
        const buffer = Buffer.alloc(size - this.offset);
        await file.read(buffer, 0, buffer.length, this.offset);
        const end = buffer.lastIndexOf(10) + 1; // whole lines only, so no character is cut in two
        if (end === 0) return;
        this.offset += end;
        const commands = this.reader.push(buffer.toString("utf8", 0, end));
        const looking = this.reader.takeLooking();
        if (commands.length || looking.length) await this.engine?.repositoryChanged(commands, looking);
      } finally {
        await file.close();
      }
    } finally {
      this.polling = false;
    }
  }

  /** An open editor would keep showing, or save back, the old text of a replaced file. */
  private async closePracticeFiles(): Promise<void> {
    this.rebuilding = true;
    try {
      const { sandbox } = this.input;
      const folders = [sandbox.env.practiceDir, ...await openPracticeFolders(sandbox)].map((f) => (f + path.sep).toLowerCase());
      const inside = (uri: vscode.Uri) => uri.scheme === "file" && folders.some((f) => uri.fsPath.toLowerCase().startsWith(f));
      const tabs = vscode.window.tabGroups.all.flatMap((g) => g.tabs)
        .filter((t) => t.input instanceof vscode.TabInputText && inside(t.input.uri));
      for (const tab of tabs.filter((t) => t.isDirty)) {
        await vscode.window.showTextDocument((tab.input as vscode.TabInputText).uri, { viewColumn: tab.group.viewColumn });
        await vscode.commands.executeCommand("workbench.action.files.revert");
      }
      const left = vscode.window.tabGroups.all.flatMap((g) => g.tabs)
        .filter((t) => t.input instanceof vscode.TabInputText && inside(t.input.uri));
      if (left.length) await vscode.window.tabGroups.close(left, true);
    } finally {
      this.rebuilding = false;
    }
  }
}

