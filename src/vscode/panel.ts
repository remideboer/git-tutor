import { randomBytes } from "node:crypto";
import * as vscode from "vscode";
import type { Look } from "../core/colours.ts";
import { T } from "../core/text.ts";
import { config } from "../subject/config.ts";

export type PanelMessage = { type: string; [key: string]: unknown };

/** One webview for every screen. It holds no logic and has no access to files outside the extension. */
export class LessonPanel implements vscode.Disposable {
  onMessage: (message: PanelMessage) => void = () => {};
  private panel: vscode.WebviewPanel | undefined;
  private latest = { html: "", announce: "" };
  /** A screen over the lesson, such as the choice of colours. The lesson goes on underneath. */
  private over: { html: string; announce: string } | undefined;
  private look: Look | undefined;
  private readonly extensionUri: vscode.Uri;

  constructor(extensionUri: vscode.Uri) { this.extensionUri = extensionUri; }

  show(html: string, announce = ""): void {
    this.latest = { html, announce };
    if (!this.panel) this.create();
    if (!this.over) this.send();
  }

  closeOver(): void {
    this.over = undefined;
    this.send();
  }

  showOver(html: string, announce = ""): void {
    this.over = { html, announce };
    if (!this.panel) this.create();
    this.send();
  }

  get isOver(): boolean { return !!this.over; }

  setLook(look: Look): void {
    this.look = look;
    if (this.panel) this.send();
  }

  private send(): void { void this.panel?.webview.postMessage({ ...(this.over ?? this.latest), look: this.look }); }

  reveal(): void {
    if (!this.panel) this.create();
    this.panel!.reveal(undefined, false);
  }

  /** Files open next to the lesson, so the task stays in view. */
  get otherColumn(): vscode.ViewColumn {
    return this.panel?.viewColumn === vscode.ViewColumn.Two ? vscode.ViewColumn.One : vscode.ViewColumn.Two;
  }

  dispose(): void { this.panel?.dispose(); }

  private create(): void {
    const roots = ["dist", "media"].map((f) => vscode.Uri.joinPath(this.extensionUri, f));
    // Beside the file the student edits, or alone in the window when nothing is open.
    const column = vscode.window.activeTextEditor ? vscode.ViewColumn.Beside : vscode.ViewColumn.One;
    const panel = vscode.window.createWebviewPanel(`${config.id}.lesson`, T.course, { viewColumn: column, preserveFocus: true },
      { enableScripts: true, localResourceRoots: roots, retainContextWhenHidden: true });
    panel.iconPath = vscode.Uri.joinPath(this.extensionUri, "media", "icon-colour.svg");
    this.panel = panel;
    panel.onDidDispose(() => { this.panel = undefined; this.over = undefined; });
    panel.webview.onDidReceiveMessage((message: PanelMessage) => {
      if (message.type === "ready") this.send();
      else this.onMessage(message);
    });
    const nonce = randomBytes(16).toString("hex");
    const uri = (...parts: string[]) => panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, ...parts));
    panel.webview.html = `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${panel.webview.cspSource}; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${uri("media", "style.css")}"><link rel="stylesheet" href="${uri("media", "subject.css")}"><title>${T.course}</title></head>
<body><main id="app"></main><div id="status" role="status" aria-live="polite"></div>
<script nonce="${nonce}" src="${uri("dist", "webview.js")}"></script></body></html>`;
  }
}
