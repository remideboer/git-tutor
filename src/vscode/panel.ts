import { randomBytes } from "node:crypto";
import * as vscode from "vscode";
import { T } from "../core/text.ts";

export type PanelMessage = { type: string; [key: string]: unknown };

/** One webview for every screen. It holds no logic and has no access to files outside the extension. */
export class LessonPanel implements vscode.Disposable {
  onMessage: (message: PanelMessage) => void = () => {};
  private panel: vscode.WebviewPanel | undefined;
  private latest = { html: "", announce: "" };
  private readonly extensionUri: vscode.Uri;

  constructor(extensionUri: vscode.Uri) { this.extensionUri = extensionUri; }

  show(html: string, announce = ""): void {
    this.latest = { html, announce };
    if (!this.panel) this.create();
    void this.panel!.webview.postMessage(this.latest);
  }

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
    const panel = vscode.window.createWebviewPanel("gitTutor.lesson", T.course, { viewColumn: column, preserveFocus: true },
      { enableScripts: true, localResourceRoots: roots, retainContextWhenHidden: true });
    this.panel = panel;
    panel.onDidDispose(() => { this.panel = undefined; });
    panel.webview.onDidReceiveMessage((message: PanelMessage) => {
      if (message.type === "ready") void panel.webview.postMessage(this.latest);
      else this.onMessage(message);
    });
    const nonce = randomBytes(16).toString("hex");
    const uri = (...parts: string[]) => panel.webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, ...parts));
    panel.webview.html = `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${panel.webview.cspSource}; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${uri("media", "style.css")}"><title>${T.course}</title></head>
<body><main id="app"></main><div id="status" role="status" aria-live="polite"></div>
<script nonce="${nonce}" src="${uri("dist", "webview.js")}"></script></body></html>`;
  }
}
