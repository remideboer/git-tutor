import * as vscode from "vscode";
import { buildReport, type ModelOutcome, type Rounds, type Seen, type Situation } from "./core.ts";

const WORKSPACE_FILE = "copilot-test.code-workspace";
const STATE_KEY = "rounds";
const TIMEOUT_MS = 60_000;

const SAMPLE = `// Typ hieronder een nieuwe functie, bijvoorbeeld: function gemiddelde(
// Wacht daarna even. Verschijnt er grijze tekst achter je cursor?

function optellen(a, b) {
  return a + b;
}

`;

// The Language Model API has no system messages, so the rules go in a user message.
const PROMPT = `Je helpt een eerstejaarsstudent met Git. Stel precies één korte vraag, in eenvoudig Nederlands (niveau 2F).
Geef geen Git-commando en geen oplossing.
Taak: los een merge conflict op in README.md.
Leerdoel: de twee versies in een conflict herkennen.
Toestand: README.md bevat conflictmarkeringen. De merge is nog niet afgerond.
Eerdere poging: de student maakte een commit terwijl de markeringen nog in het bestand stonden.`;

export function activate(context: vscode.ExtensionContext): void {
  const root = vscode.Uri.joinPath(context.globalStorageUri, "copilot-test");
  const workspaceUri = vscode.Uri.joinPath(root, WORKSPACE_FILE);
  const inTestWorkspace = vscode.workspace.workspaceFile?.path.endsWith(`/${WORKSPACE_FILE}`) ?? false;

  context.subscriptions.push(
    vscode.commands.registerCommand("gitTutorPrototype.open", async () => {
      await createTestWorkspace(root, workspaceUri);
      await context.globalState.update(STATE_KEY, undefined);
      await vscode.commands.executeCommand("vscode.openFolder", workspaceUri, { forceNewWindow: true });
    }),
    vscode.commands.registerCommand("gitTutorPrototype.showPanel", () => {
      if (inTestWorkspace) return showPanel(context);
      return vscode.window.showInformationMessage("Voer eerst uit: Git Tutor prototype: Open testomgeving.");
    }),
  );
  if (inTestWorkspace) void showPanel(context);
}

async function createTestWorkspace(root: vscode.Uri, workspaceUri: vscode.Uri): Promise<void> {
  const folder = vscode.Uri.joinPath(root, "oefenmap");
  await vscode.workspace.fs.createDirectory(folder);
  const write = (uri: vscode.Uri, text: string) => vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));
  await write(vscode.Uri.joinPath(folder, "voorbeeld.js"), SAMPLE);
  await write(
    workspaceUri,
    JSON.stringify(
      { folders: [{ path: "oefenmap" }], settings: { "github.copilot.enable": { "*": false, javascript: false } } },
      null,
      2,
    ),
  );
}

async function setSuggestions(situation: Situation): Promise<void> {
  const enabled = situation === "on";
  await vscode.workspace
    .getConfiguration("github.copilot")
    .update("enable", { "*": enabled, javascript: enabled }, vscode.ConfigurationTarget.Workspace);
}

async function askModel(context: vscode.ExtensionContext): Promise<ModelOutcome> {
  const source = new vscode.CancellationTokenSource();
  const timer = setTimeout(() => source.cancel(), TIMEOUT_MS);
  try {
    const models = await vscode.lm.selectChatModels({ vendor: "copilot" });
    const model = models.find((m) => context.languageModelAccessInformation.canSendRequest(m) !== false) ?? models[0];
    if (!model) return { kind: "no-model" };
    const response = await model.sendRequest(
      [vscode.LanguageModelChatMessage.User(PROMPT)],
      { justification: "Git Tutor test of de hulp \"Samen verder denken\" werkt." },
      source.token,
    );
    let text = "";
    for await (const part of response.text) text += part;
    if (source.token.isCancellationRequested) {
      return { kind: "error", code: "Timeout", message: "Geen volledig antwoord binnen 60 seconden." };
    }
    return text.trim()
      ? { kind: "answer", model: `${model.vendor}/${model.family}`, text }
      : { kind: "error", code: "Empty", message: "Het model gaf een leeg antwoord." };
  } catch (error) {
    if (source.token.isCancellationRequested) {
      return { kind: "error", code: "Timeout", message: "Geen antwoord binnen 60 seconden." };
    }
    const code = error instanceof vscode.LanguageModelError ? error.code : "Error";
    return { kind: "error", code, message: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
    source.dispose();
  }
}

function environment(): string[] {
  const has = (id: string) => (vscode.extensions.getExtension(id) ? "aanwezig" : "niet gevonden");
  return [
    `VS Code ${vscode.version} op ${process.platform}`,
    `GitHub.copilot: ${has("GitHub.copilot")}, GitHub.copilot-chat: ${has("GitHub.copilot-chat")}`,
  ];
}

let panel: vscode.WebviewPanel | undefined;

async function showPanel(context: vscode.ExtensionContext): Promise<void> {
  if (panel) return panel.reveal();
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (folder) {
    await vscode.window.showTextDocument(vscode.Uri.joinPath(folder.uri, "voorbeeld.js"), {
      viewColumn: vscode.ViewColumn.One,
      preview: false,
    });
  }
  const created = vscode.window.createWebviewPanel(
    "gitTutorPrototype",
    "Copilot-prototype",
    { viewColumn: vscode.ViewColumn.Two, preserveFocus: true },
    { enableScripts: true, localResourceRoots: [], retainContextWhenHidden: true },
  );
  panel = created;
  created.onDidDispose(() => (panel = undefined), undefined, context.subscriptions);

  let rounds: Rounds = context.globalState.get<Rounds>(STATE_KEY) ?? {};
  const publish = async (status: string) => {
    await context.globalState.update(STATE_KEY, rounds);
    await created.webview.postMessage({ status, report: buildReport(rounds, environment()) });
  };

  created.webview.onDidReceiveMessage(
    async (message: { type: string; situation?: Situation; seen?: Seen }) => {
      const situation: Situation = message.situation === "on" ? "on" : "off";
      if (message.type === "ready") {
        await publish("Klaar om te beginnen.");
      } else if (message.type === "run") {
        await created.webview.postMessage({ status: "Bezig. VS Code kan om toestemming vragen voor Copilot." });
        let outcome: ModelOutcome;
        try {
          await setSuggestions(situation);
          outcome = await askModel(context);
        } catch (error) {
          outcome = { kind: "error", code: "Setting", message: error instanceof Error ? error.message : String(error) };
        }
        const enable = vscode.workspace.getConfiguration("github.copilot").get<Record<string, unknown>>("enable");
        rounds = {
          ...rounds,
          [situation]: {
            situation,
            effective: { all: enable?.["*"], javascript: enable?.["javascript"] },
            aiFeaturesDisabled: vscode.workspace.getConfiguration("chat").get("disableAIFeatures"),
            outcome,
            suggestionsSeen: "unknown",
          },
        };
        await publish("Het model is getest. Typ nu in voorbeeld.js en vul in of je grijze suggesties ziet.");
      } else if (message.type === "seen") {
        const round = rounds[situation];
        if (!round) return publish("Klik eerst op de testknop van deze ronde.");
        rounds = { ...rounds, [situation]: { ...round, suggestionsSeen: message.seen ?? "unknown" } };
        await publish("Je antwoord is opgeslagen.");
      } else if (message.type === "copy") {
        await vscode.env.clipboard.writeText(buildReport(rounds, environment()));
        await created.webview.postMessage({ status: "Het resultaat staat op je klembord." });
      }
    },
    undefined,
    context.subscriptions,
  );
  created.webview.html = html();
}

function html(): string {
  const nonce = Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  const round = (id: Situation, title: string) => `
<h2>${title}</h2>
<p><button data-type="run" data-situation="${id}">Test het model</button></p>
<p>Typ daarna in <code>voorbeeld.js</code>. Zie je grijze suggesties?
<button class="secondary" data-type="seen" data-situation="${id}" data-seen="yes">Ja</button>
<button class="secondary" data-type="seen" data-situation="${id}" data-seen="no">Nee</button></p>`;
  return `<!DOCTYPE html>
<html lang="nl"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>Copilot-prototype</title>
<style nonce="${nonce}">
body { max-width: 42rem; padding: 0 1.25rem 2rem; line-height: 1.5; }
button { font: inherit; padding: .35rem .8rem; border: 1px solid var(--vscode-button-border, transparent); color: var(--vscode-button-foreground); background: var(--vscode-button-background); cursor: pointer; }
button.secondary { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
button:focus-visible { outline: 2px solid var(--vscode-focusBorder); outline-offset: 2px; }
pre { white-space: pre-wrap; padding: 1rem; background: var(--vscode-textCodeBlock-background); }
</style></head><body>
<h1>Werkt Copilot-hulp zonder suggesties?</h1>
<p>Voer eerst ronde A uit en daarna ronde B. Elke ronde stuurt één korte testvraag naar Copilot.</p>
<p role="status" id="status"></p>
${round("on", "Ronde A: suggesties aan")}
${round("off", "Ronde B: suggesties uit")}
<h2>Resultaat</h2>
<p><button data-type="copy">Kopieer resultaat</button></p>
<pre id="report"></pre>
<script nonce="${nonce}">
const api = acquireVsCodeApi();
const buttons = [...document.querySelectorAll("button")];
for (const button of buttons) button.addEventListener("click", () => {
  if (button.dataset.type === "run") buttons.forEach((b) => { b.disabled = true; });
  api.postMessage({ ...button.dataset });
});
window.addEventListener("message", ({ data }) => {
  document.getElementById("status").textContent = data.status;
  if (data.report !== undefined) {
    document.getElementById("report").textContent = data.report;
    buttons.forEach((b) => { b.disabled = false; });
  }
});
api.postMessage({ type: "ready" });
</script></body></html>`;
}
