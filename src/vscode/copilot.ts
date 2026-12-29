import * as vscode from "vscode";
import type { TutorModel } from "../core/socratic.ts";

const TIMEOUT_MS = 30_000;

/** Uses any available Copilot model. Every problem becomes an error, after which help step 6 starts. */
export class CopilotModel implements TutorModel {
  async ask(prompt: string): Promise<string> {
    const cancel = new vscode.CancellationTokenSource();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { cancel.cancel(); reject(new Error("Timeout")); }, TIMEOUT_MS);
    });
    try {
      return await Promise.race([this.request(prompt, cancel.token), timeout]);
    } finally {
      clearTimeout(timer);
      cancel.dispose();
    }
  }

  private async request(prompt: string, token: vscode.CancellationToken): Promise<string> {
    const [model] = await vscode.lm.selectChatModels({ vendor: "copilot" });
    if (!model) throw new Error("No model");
    const response = await model.sendRequest([vscode.LanguageModelChatMessage.User(prompt)],
      { justification: "Copilot stelt je korte vragen die je verder helpen." }, token);
    let text = "";
    for await (const part of response.text) text += part;
    if (!text.trim()) throw new Error("Empty reply");
    return text;
  }
}
