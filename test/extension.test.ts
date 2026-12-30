// Starts the real extension with a small imitation of VS Code: which window shows what, and when a window opens.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import { registerHooks } from "node:module";
import * as path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { T } from "../src/core/text.ts";
import { temporaryFolder } from "./helpers.ts";

const uri = (fsPath: string) => ({ scheme: "file", fsPath, toString: () => pathToFileURL(fsPath).href });
const event = () => ({ dispose() {} });
class Disposable { dispose: () => void; constructor(run: () => void) { this.dispose = run; } }

const vscode: Record<string, any> = {
  Disposable, ViewColumn: { One: 1, Two: 2, Beside: -2 }, TabInputText: class {}, RelativePattern: class {}, ThemeIcon: class {}, TreeItem: class {},
  EventEmitter: class { event = event; fire() {} }, TreeItemCollapsibleState: { None: 0, Expanded: 2 },
  Uri: { file: uri, parse: (text: string) => text, joinPath: (base: { fsPath: string }, ...parts: string[]) => uri(path.join(base.fsPath, ...parts)) },
  LanguageModelChatMessage: {}, CancellationTokenSource: class {}, lm: {}, env: {}, window: {}, workspace: {}, commands: {}, ConfigurationTarget: { Global: 1 },
};
(globalThis as any).vscodeImitation = vscode;
registerHooks({
  resolve: (name, context, next) => name === "vscode"
    ? { url: `data:text/javascript,${encodeURIComponent(Object.keys(vscode).map((k) => `export const ${k} = globalThis.vscodeImitation.${k};`).join("\n"))}`, shortCircuit: true }
    : next(name, context),
});
const { activate } = await import("../src/vscode/extension.ts");
const { practiceShell } = await import("../src/vscode/practice.ts");

const { contributes } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../package.json"), "utf8"));
const VIEW = "gitTutor.overview";

const storage = () => path.join(temporaryFolder(), "storage");
const practiceFolder = (root: string) => path.join(root, "oefenomgeving", "oefenmap");

/** Opens a VS Code window with these folders and starts the extension. */
async function openWindow(root: string, folders: string[], options: { workspaceFile?: string; trusted?: boolean; saved?: Map<string, unknown> } = {}) {
  const saved = options.saved ?? new Map<string, unknown>();
  const seen = { html: "", opened: [] as unknown[][], ran: [] as string[], terminals: [] as any[], look: undefined as any, settings: {} as Record<string, unknown> };
  let configured: (e: object) => void = () => {};
  const keys: Record<string, unknown> = {};
  const view = { title: "", dispose() {} };
  let tree: { getChildren(): { label: string }[] } | undefined;
  const commands = new Map<string, (...args: any[]) => unknown>();
  let send: (message: object) => void = () => {};
  let trust: () => void = () => {};
  let moved: (e: object) => void = () => {};
  Object.assign(vscode.commands, {
    registerCommand: (id: string, run: () => unknown) => { commands.set(id, run); return event(); },
    executeCommand: async (id: string, ...args: unknown[]) => {
      seen.ran.push(id);
      if (id === "vscode.openFolder") seen.opened.push(args);
      if (id === "setContext") keys[args[0] as string] = args[1];
      if (id === `${VIEW}.focus`) assert.ok(tree, "the view exists before it gets focus");
    },
  });
  Object.assign(vscode.workspace, {
    workspaceFolders: folders.length ? folders.map((f) => ({ uri: uri(f) })) : undefined,
    workspaceFile: options.workspaceFile && uri(options.workspaceFile),
    isTrusted: options.trusted ?? true,
    getConfiguration: () => ({
      get: (key: string) => seen.settings[key],
      update: async (key: string, value: unknown) => {
        if (value === undefined) delete seen.settings[key]; else seen.settings[key] = value;
        configured({ affectsConfiguration: () => true });
      },
    }),
    onDidChangeConfiguration: (run: (e: object) => void) => { configured = run; return event(); },
    onDidGrantWorkspaceTrust: (run: () => void) => { trust = run; return event(); },
    onDidChangeWorkspaceFolders: event,
    createFileSystemWatcher: () => ({ onDidChange: event, onDidCreate: event, onDidDelete: event, dispose() {} }),
  });
  Object.assign(vscode.window, {
    createTreeView: (id: string, options: { treeDataProvider: any }) => {
      assert.equal(id, VIEW);
      assert.equal(keys["gitTutor.outside"], !keys["gitTutor.practice"], "both keys are set before the view gets its content");
      tree = options.treeDataProvider;
      return view;
    },
    tabGroups: { all: [] }, onDidCloseTerminal: event, onDidChangeTerminalShellIntegration: event,
    onDidEndTerminalShellExecution: (run: (e: object) => void) => { moved = run; return event(); },
    createTerminal: (terminal: object) => { const made = { ...terminal, closed: false, show() {}, dispose() { made.closed = true; } }; seen.terminals.push(made); return made; },
    createWebviewPanel: () => ({
      onDidDispose: event, reveal() {}, dispose() {},
      webview: {
        cspSource: "", asWebviewUri: String,
        postMessage: async (m: { html: string; look: object }) => { seen.html = m.html; seen.look = m.look; },
        onDidReceiveMessage: (run: (message: object) => void) => { send = run; return event(); },
      },
    }),
  });
  const context = {
    subscriptions: [] as { dispose(): void }[], extensionUri: uri(path.resolve(import.meta.dirname, "..")), globalStorageUri: uri(root),
    globalState: { get: (key: string) => saved.get(key), update: async (key: string, value: unknown) => { saved.set(key, structuredClone(value)); } },
  };
  await activate(context as any);
  return {
    seen, saved, keys, view,
    tree: () => tree!.getChildren().map((n) => n.label),
    run: (id: string, ...args: unknown[]) => commands.get(id)!(...args),
    click: (type: string, rest: object = {}) => send({ type, ...rest }),
    /** VS Code reports the folder of the newest terminal. */
    move: (folder: string) => { const terminal = seen.terminals.at(-1); terminal.shellIntegration = { cwd: uri(folder) }; moved({ terminal, execution: { commandLine: { value: "cd" } } }); },
    grantTrust: () => { vscode.workspace.isTrusted = true; trust(); },
    close: () => context.subscriptions.forEach((s) => s.dispose()),
  };
}

async function until(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 200 && !done(); i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(done(), what);
}

test("any other window shows the start screen, and the button opens the practice window", async () => {
  const root = storage();
  const w = await openWindow(root, [temporaryFolder()]);
  assert.equal(w.seen.html, "", "nothing appears by itself");
  await w.run("gitTutor.open");
  assert.ok(w.seen.html.includes(T.start.button));
  w.click("openWindow");
  await until(() => w.seen.opened.length > 0, "a window opens");
  assert.equal(w.seen.opened.length, 1);
  assert.match(String(w.seen.opened[0]![0]), /\.code-workspace$/);
  assert.deepEqual(w.seen.opened[0]![1], { forceNewWindow: true });
  assert.equal(w.seen.terminals.length, 0);
  w.close();
});

for (const [how, file] of [["the folder itself", undefined], ["the .code-workspace file", "leren-werken-met-git.code-workspace"]] as const) {
  test(`the lesson starts in the practice window, opened through ${how}`, async () => {
    const root = storage();
    const folder = practiceFolder(root);
    fs.mkdirSync(root, { recursive: true });
    const options = file ? { workspaceFile: path.join(root, "oefenomgeving", file) } : {};
    const w = await openWindow(root, [folder], options);
    assert.ok(w.seen.html.includes(T.goalHeading), "the lesson is visible at once");
    assert.deepEqual([w.keys["gitTutor.practice"], w.keys["gitTutor.outside"]], [true, false]);
    assert.equal(w.view.title, contributes.views.gitTutor[0].name);
    const numbers = w.tree().filter((label) => /^\d\. /.test(label));
    assert.deepEqual([numbers.length, numbers[0], numbers[8]], [9, "1. Basis", "9. Eindopdracht"], "all sections");
    assert.equal(w.tree()[1], "Start: De terminal", "the preparation comes first and does not change the numbers");
    assert.ok(w.tree().includes(T.badges));
    await w.run("gitTutor.openWindow");
    assert.ok(w.seen.html.includes(T.goalHeading), "the sidebar command shows the lesson");
    assert.equal(w.seen.terminals[0].cwd, folder);
    await w.run("gitTutor.open");
    assert.equal(w.seen.html.includes(T.start.button), false);
    w.click("openWindow"); // a button from an old screen
    w.click("next");
    w.click("learn");
    await until(() => fs.existsSync(path.join(folder, "plan.md")), "the first step is prepared");
    fs.rmSync(path.join(folder, "plan.md"));
    await w.run("gitTutor.restore");
    assert.ok(fs.existsSync(path.join(folder, "plan.md")), "restore works");
    assert.deepEqual(w.seen.opened, [], "no other window");
    assert.deepEqual(fs.readdirSync(folder), ["foto", "plan.md"], "no settings in the practice folder");
    w.close();

    const later = await openWindow(root, [folder], { ...options, saved: w.saved });
    assert.ok(later.seen.html.includes(T.welcomeBack), "progress is kept");
    later.close();
  });
}

test("the practice window shows .git and refreshes an older workspace file, and nothing else", async () => {
  const root = storage();
  const outside = await openWindow(root, []);
  await outside.run("gitTutor.openWindow");
  outside.close();
  const home = path.join(root, "oefenomgeving");
  const file = path.join(home, "leren-werken-met-git.code-workspace");
  const current = fs.readFileSync(file, "utf8");
  assert.equal(JSON.parse(current).settings["files.exclude"]["**/.git"], false);
  const old = JSON.parse(current);
  delete old.settings["files.exclude"];
  fs.writeFileSync(file, JSON.stringify(old, null, 2));
  const other = path.join(home, "other.code-workspace");
  fs.writeFileSync(other, "{}");

  const elsewhere = await openWindow(root, [temporaryFolder()]);
  assert.notEqual(fs.readFileSync(file, "utf8"), current, "only the practice window changes the file");
  elsewhere.close();
  const w = await openWindow(root, [practiceFolder(root)], { workspaceFile: file });
  assert.equal(fs.readFileSync(file, "utf8"), current);
  assert.equal(fs.readFileSync(other, "utf8"), "{}");
  w.click("explorer");
  await until(() => w.seen.ran.includes("workbench.view.explorer"), "the button opens the Explorer");
  w.close();
  fs.rmSync(file);
  const folder = await openWindow(root, [practiceFolder(root)]);
  assert.equal(fs.existsSync(file), false, "a window without the file does not create it");
  folder.close();
});

test("the sidebar of any other window has only a text and a button, without lessons or progress", async () => {
  const root = storage();
  const first = await openWindow(root, [practiceFolder(root)]);
  first.close();
  for (const folders of [[temporaryFolder()], []]) {
    const w = await openWindow(root, folders, { saved: first.saved });
    assert.deepEqual([w.keys["gitTutor.practice"], w.keys["gitTutor.outside"]], [false, true]);
    assert.deepEqual(w.tree(), [], "an empty tree shows the welcome text");
    assert.equal(w.view.title, T.tree.start);
    assert.notEqual(w.view.title, contributes.views.gitTutor[0].name);
    await w.run("gitTutor.openWindow");
    assert.equal(w.seen.opened.length, 1, "the button opens the practice window directly");
    assert.match(String(w.seen.opened[0]![0]), /\.code-workspace$/);
    assert.equal(w.seen.html, "", "without a start screen in between");
    w.close();
  }
});

test("the sidebar always has a view, also when VS Code restores it before the extension starts", () => {
  assert.deepEqual(contributes.views.gitTutor.map((v: { id: string }) => v.id), [VIEW]);
  assert.equal("when" in contributes.views.gitTutor[0], false, "a condition would leave the sidebar empty");
  assert.equal(contributes.viewsWelcome.length, 1);
  assert.equal(contributes.viewsWelcome[0].when, "gitTutor.outside");
});

test("the sidebar text has the same button and trust text as the start screen", () => {
  const [welcome] = contributes.viewsWelcome;
  assert.equal(welcome.view, VIEW);
  assert.ok(welcome.contents.includes(`\n[${T.start.button}](command:gitTutor.openWindow)\n`), "on its own line, so it becomes a button");
  assert.ok(welcome.contents.includes(T.start.trust));
  assert.ok(contributes.commands.some((c: { command: string }) => c.command === "gitTutor.openWindow"));
});

test("the sidebar button gives the same Git message as the start screen", async () => {
  const w = await openWindow(storage(), []);
  const saved = Object.entries(process.env).filter(([key]) => key.toLowerCase() === "path");
  try {
    for (const [key] of saved) process.env[key] = "";
    await w.run("gitTutor.openWindow");
  } finally {
    for (const [key, value] of saved) process.env[key] = value;
  }
  assert.ok(w.seen.html.includes(T.start.gitMissing));
  assert.deepEqual(w.seen.opened, []);
  w.close();
});

test("a practice folder that is not trusted asks for trust first, also when opened as a folder", async () => {
  const root = storage();
  const w = await openWindow(root, [practiceFolder(root)], { trusted: false });
  assert.ok(w.seen.html.includes(T.start.trustButton));
  assert.equal(w.seen.terminals.length, 0);
  w.click("openWindow");
  w.grantTrust();
  await until(() => w.seen.html.includes(T.goalHeading), "the lesson starts after trust");
  assert.deepEqual(w.seen.opened, []);
  w.close();
});

test("a step starts in a new terminal when the old one can be in another folder, and the picture follows the student", async () => {
  const root = storage();
  const folder = practiceFolder(root);
  const w = await openWindow(root, [folder]);
  w.click("next");
  w.click("learn");
  await until(() => fs.existsSync(path.join(folder, "foto")), "the first step is prepared");
  assert.equal(w.seen.terminals.length, 1, "nobody can be in another folder yet");
  w.move(path.join(folder, "foto"));
  await until(() => w.seen.html.includes("De huidige map is foto"), "the picture shows the folder of the terminal");
  w.move(path.dirname(folder));
  await until(() => w.seen.html.includes("De huidige map staat nu niet in"), "outside the practice folder");
  await w.run("gitTutor.restore");
  assert.deepEqual(w.seen.terminals.map((t) => t.closed), [true, false], "the old terminal closes after the new one opens");
  assert.equal(w.seen.terminals[1].cwd, folder);
  assert.equal(w.seen.html.includes("De huidige map staat nu niet in"), false);
  w.close();
});

test("the start check opens Basis, and its button goes there", async () => {
  const root = storage();
  const w = await openWindow(root, [practiceFolder(root)]);
  assert.match(w.tree()[2]!, /^1\. Basis$/);
  w.click("openSection", { id: "basis" });
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(w.seen.html.includes("De terminal"), "Basis is still closed");
  w.close();
  const saved = structuredClone(w.saved.get("progress")) as any;
  saved.opened.push("basis");
  saved.sections.terminal.known = ["plek", "kijken", "lopen", "maken"];
  const later = await openWindow(root, [practiceFolder(root)], { saved: new Map([["progress", saved]]) });
  await later.run("gitTutor.openSection", "basis");
  assert.ok(later.seen.html.includes("versies van je werk"), "Basis is open");
  later.close();
});

test("the shell of the student decides which texts are shown", () => {
  for (const [program, shell] of [
    ["C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "powershell"], ["C:\\Program Files\\PowerShell\\7\\pwsh.exe", "powershell"],
    ["C:\\Program Files\\Git\\bin\\bash.exe", "bash"], ["/bin/zsh", "zsh"], ["/usr/bin/bash", "bash"], ["/usr/bin/fish", "bash"],
  ] as const) assert.deepEqual(practiceShell(program), { shell }, program);
  assert.deepEqual(practiceShell("C:\\Windows\\System32\\cmd.exe"), { shell: "powershell", shellPath: "powershell.exe" });
});

test("a student chooses a theme and colours, and the lesson stays where it was", async () => {
  const root = storage();
  const w = await openWindow(root, [practiceFolder(root)]);
  assert.equal(w.seen.look.theme.id, "game-2");
  await w.run("gitTutor.look");
  assert.ok(w.seen.html.includes(T.look.themes));
  w.click("theme", { id: "game" });
  w.click("colour", { name: "working", value: "#123456" });
  w.click("colour", { name: "staged", value: "red; }" });
  await until(() => w.seen.look.own.working === "#123456", "the colour is used at once");
  assert.equal(w.seen.look.theme.id, "game");
  assert.deepEqual(w.seen.settings, { theme: "game", "colors.workingDirectory": "#123456" }, "only a real colour is saved");
  w.click("resetColours");
  await until(() => !Object.keys(w.seen.look.own).length, "back to the theme");
  assert.ok(w.seen.html.includes(T.look.themes), "the screen stays open");
  w.click("theme", { id: "standaard" });
  await until(() => w.seen.look.theme.id === "standaard", "a chosen theme wins over the default");
  w.click("closeLook");
  assert.ok(w.seen.html.includes(T.goalHeading), "back to the lesson");
  w.close();
});
