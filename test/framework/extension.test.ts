// Starts the real extension with a small imitation of VS Code: which window shows what, and when a window opens.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import { registerHooks } from "node:module";
import * as path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { T } from "../../src/core/text.ts";
import { config } from "../../src/subject/config.ts";
import { subject } from "../../src/subject/index.ts";
import { temporaryFolder } from "../helpers.ts";
import { files, filesCourse as course } from "./fixture.ts";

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
const { activate } = await import("../../src/vscode/extension.ts");
const { practiceShell } = await import("../../src/vscode/practice.ts");

const { contributes } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../package.json"), "utf8"));
const ID = config.id, VIEW = `${ID}.overview`;

const [ZONE, OTHER = ZONE] = config.zones;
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
  let moved: (e: object) => void = () => {}, started: (e: object) => void = () => {};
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
      assert.equal(keys[`${ID}.outside`], !keys[`${ID}.practice`], "both keys are set before the view gets its content");
      tree = options.treeDataProvider;
      return view;
    },
    tabGroups: { all: [] }, onDidChangeWindowState: event, onDidCloseTerminal: event, onDidChangeTerminalShellIntegration: event,
    onDidStartTerminalShellExecution: (run: (e: object) => void) => { started = run; return event(); },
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
    subscriptions: [] as { dispose(): void }[], extensionUri: uri(path.dirname(files)), globalStorageUri: uri(root),
    secrets: { get: async () => undefined, store: async () => {} },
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
    /** VS Code reports a command, what it prints and how it ends. */
    command: (value: string, output: string[], exitCode: number) => {
      const execution = { commandLine: { value }, async *read() { yield* output; } }, terminal = seen.terminals.at(-1);
      started({ terminal, execution });
      moved({ terminal, execution, exitCode });
    },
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
  await w.run(`${ID}.open`);
  assert.ok(w.seen.html.includes(T.start.button));
  w.click("openWindow");
  await until(() => w.seen.opened.length > 0, "a window opens");
  assert.equal(w.seen.opened.length, 1);
  assert.match(String(w.seen.opened[0]![0]), /\.code-workspace$/);
  assert.deepEqual(w.seen.opened[0]![1], { forceNewWindow: true });
  assert.equal(w.seen.terminals.length, 0);
  w.close();
});

for (const [how, file] of [["the folder itself", undefined], ["the .code-workspace file", config.workspaceFile]] as const) {
  test(`the lesson starts in the practice window, opened through ${how}`, async () => {
    const root = storage();
    const folder = practiceFolder(root);
    fs.mkdirSync(root, { recursive: true });
    const options = file ? { workspaceFile: path.join(root, "oefenomgeving", file) } : {};
    const w = await openWindow(root, [folder], options);
    assert.ok(w.seen.html.includes(T.goalHeading), "the lesson is visible at once");
    assert.deepEqual([w.keys[`${ID}.practice`], w.keys[`${ID}.outside`]], [true, false]);
    assert.equal(w.view.title, contributes.views[ID][0].name);
    const numbers = w.tree().filter((label) => /^\d\. /.test(label));
    assert.deepEqual(numbers, course.sections.filter((e) => e.number).map((e) => `${e.number}. ${e.title}`), "all sections");
    assert.equal(w.tree()[1], "Start: De terminal", "the preparation comes first and does not change the numbers");
    assert.ok(w.tree().includes(T.badges));
    await w.run(`${ID}.openWindow`);
    assert.ok(w.seen.html.includes(T.goalHeading), "the sidebar command shows the lesson");
    assert.equal(w.seen.terminals[0].cwd, folder);
    await w.run(`${ID}.open`);
    assert.equal(w.seen.html.includes(T.start.button), false);
    w.click("openWindow"); // a button from an old screen
    w.click("next");
    w.click("learn");
    await until(() => fs.existsSync(path.join(folder, "plan.md")), "the first step is prepared");
    fs.rmSync(path.join(folder, "plan.md"));
    await w.run(`${ID}.restore`);
    assert.ok(fs.existsSync(path.join(folder, "plan.md")), "restore works");
    assert.deepEqual(w.seen.opened, [], "no other window");
    assert.deepEqual(fs.readdirSync(folder), ["foto", "plan.md"], "no settings in the practice folder");
    w.close();

    const later = await openWindow(root, [folder], { ...options, saved: w.saved });
    assert.ok(later.seen.html.includes(T.welcomeBack), "progress is kept");
    later.close();
  });
}

test("the practice window refreshes an older workspace file, and nothing else", async () => {
  const root = storage();
  const outside = await openWindow(root, []);
  await outside.run(`${ID}.openWindow`);
  outside.close();
  const home = path.join(root, "oefenomgeving");
  const file = path.join(home, config.workspaceFile);
  const current = fs.readFileSync(file, "utf8");
  const old = JSON.parse(current);
  delete old.settings["github.copilot.enable"];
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
    assert.deepEqual([w.keys[`${ID}.practice`], w.keys[`${ID}.outside`]], [false, true]);
    assert.deepEqual(w.tree(), [], "an empty tree shows the welcome text");
    assert.equal(w.view.title, T.tree.start);
    assert.notEqual(w.view.title, contributes.views[ID][0].name);
    await w.run(`${ID}.openWindow`);
    assert.equal(w.seen.opened.length, 1, "the button opens the practice window directly");
    assert.match(String(w.seen.opened[0]![0]), /\.code-workspace$/);
    assert.equal(w.seen.html, "", "without a start screen in between");
    w.close();
  }
});

test("the sidebar always has a view, also when VS Code restores it before the extension starts", () => {
  assert.deepEqual(contributes.views[ID].map((v: { id: string }) => v.id), [VIEW]);
  assert.equal("when" in contributes.views[ID][0], false, "a condition would leave the sidebar empty");
  assert.equal(contributes.viewsWelcome.length, 1);
  assert.equal(contributes.viewsWelcome[0].when, `${ID}.outside`);
});

test("the sidebar text has the same button and trust text as the start screen", () => {
  const [welcome] = contributes.viewsWelcome;
  assert.equal(welcome.view, VIEW);
  assert.ok(welcome.contents.includes(`\n[${T.start.button}](command:${ID}.openWindow)\n`), "on its own line, so it becomes a button");
  assert.ok(welcome.contents.includes(T.start.trust));
  assert.ok(contributes.commands.some((c: { command: string }) => c.command === `${ID}.openWindow`));
});

test("the sidebar button gives the same message about a missing tool as the start screen", { skip: !subject.tool }, async () => {
  const w = await openWindow(storage(), []);
  const saved = Object.entries(process.env).filter(([key]) => key.toLowerCase() === "path");
  try {
    for (const [key] of saved) process.env[key] = "";
    await w.run(`${ID}.openWindow`);
  } finally {
    for (const [key, value] of saved) process.env[key] = value;
  }
  assert.ok(w.seen.html.includes(T.start.toolMissing));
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

test("two requests at the same moment open one lesson with one terminal", async () => {
  const root = storage();
  const w = await openWindow(root, [practiceFolder(root)], { trusted: false });
  w.grantTrust();
  await Promise.all([w.run(`${ID}.open`), w.run(`${ID}.open`)]);
  await until(() => w.seen.html.includes(T.goalHeading), "the lesson starts");
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(w.seen.terminals.length, 1);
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
  await w.run(`${ID}.restore`);
  assert.deepEqual(w.seen.terminals.map((t) => t.closed), [true, false], "the old terminal closes after the new one opens");
  assert.equal(w.seen.terminals[1].cwd, folder);
  assert.equal(w.seen.html.includes("De huidige map staat nu niet in"), false);
  w.close();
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
  await w.run(`${ID}.look`);
  assert.ok(w.seen.html.includes(T.look.themes));
  w.click("theme", { id: "game" });
  w.click("colour", { name: ZONE!.id, value: "#123456" });
  w.click("colour", { name: OTHER!.id, value: "red; }" });
  await until(() => w.seen.look.own[ZONE!.id] === "#123456", "the colour is used at once");
  assert.equal(w.seen.look.theme.id, "game");
  assert.deepEqual(w.seen.settings, { theme: "game", [`colors.${ZONE!.setting}`]: "#123456" }, "only a real colour is saved");
  w.click("resetColours");
  await until(() => !Object.keys(w.seen.look.own).length, "back to the theme");
  assert.ok(w.seen.html.includes(T.look.themes), "the screen stays open");
  w.click("theme", { id: "standaard" });
  await until(() => w.seen.look.theme.id === "standaard", "a chosen theme wins over the default");
  w.click("closeLook");
  assert.ok(w.seen.html.includes(T.goalHeading), "back to the lesson");
  w.close();
});

test("without a log of the tool itself, the shell integration of VS Code brings the error message to the lesson", { skip: !!subject.log }, async () => {
  const added = !config.programs.length;
  if (added) config.programs.push("node");
  const [program] = config.programs;
  const root = storage(), lesson = await openWindow(root, [practiceFolder(root)]);
  try {
    lesson.click("next");
    lesson.click("learn");
    await until(() => lesson.seen.html.includes(T.what), "the first step is prepared");
    lesson.command("onbekend iets", ["Error: x"], 1);
    lesson.command(`${program} iets`, ["\u001b[31mzomaar een ", "melding\u001b[0m"], 1);
    await until(() => lesson.seen.html.includes(T.toolFirstStep), "the message is explained");
    lesson.command(`${program} iets`, ["klaar"], 0);
    await until(() => !lesson.seen.html.includes(T.toolFirstStep), "a command that works clears the message");
  } finally {
    lesson.close();
    if (added) config.programs.pop();
  }
});
