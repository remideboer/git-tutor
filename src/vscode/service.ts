// The address and the secret of the website of the subject. The secret is only in the SecretStorage of VS Code.
import { randomBytes } from "node:crypto";
import * as vscode from "vscode";
import type { Sandbox } from "../core/sandbox.ts";
import type { Connection, Service } from "../core/subject.ts";
import type { State } from "../core/types.ts";
import { config } from "../subject/config.ts";
import { listen } from "./secret-server.ts";

export class ServiceLink implements vscode.Disposable {
  private readonly service: Service;
  private readonly secrets: vscode.SecretStorage;
  private stop: () => void = () => {};

  constructor(service: Service, secrets: vscode.SecretStorage) { this.service = service; this.secrets = secrets; }

  private get address(): string | undefined {
    const text = vscode.workspace.getConfiguration(config.id).get<string>(this.service.setting);
    return text?.trim() ? this.service.address(text, true) : undefined;
  }
  /** Every address has its own secret, so a secret never goes to another server. */
  private key(address: string): string { return `${config.id}.secret:${address}`; }

  /** An arrow function, because the practice folder asks for it. */
  readonly connection = async (): Promise<Connection> => {
    const { address } = this;
    return { address, secret: address ? await this.secrets.get(this.key(address)) : undefined };
  };

  /** From here on, programs in the practice terminal can ask for the secret. */
  async start(sandbox: Sandbox): Promise<void> {
    sandbox.connection = this.connection;
    const server = await listen(sandbox.root, randomBytes(16).toString("hex"), async (request) => this.service.answer(request, await this.connection()));
    sandbox.env.asking = server.variables;
    this.stop = server.stop;
  }

  /** Asks for the address when there is none, or when nothing answers there. So a typing error can be corrected. */
  private async reach(): Promise<string | undefined> {
    const { address } = this, { texts } = this.service;
    if (!address) return this.askAddress(texts.askAddress);
    return (await this.service.unreachable(address)) ? this.askAddress(texts.checkAddress, address) : address;
  }

  private async askAddress(prompt: string, value?: string): Promise<string | undefined> {
    const { texts } = this.service;
    const text = await vscode.window.showInputBox({
      prompt, value, placeHolder: texts.exampleAddress, ignoreFocusOut: true,
      validateInput: (typed) => (!typed.trim() || this.service.address(typed, true) ? undefined : texts.wrongAddress),
    });
    const address = text?.trim() ? await this.locate(text.trim(), text.trim() === value) : undefined;
    if (address) await vscode.workspace.getConfiguration(config.id).update(this.service.setting, address, vscode.ConfigurationTarget.Global);
    return address;
  }

  /** A student often copies the address of some page. Only when the server itself is not the website, the folder in the address counts. */
  private async locate(text: string, keep: boolean): Promise<string | undefined> {
    const full = this.service.address(text, true), server = this.service.address(text, false);
    if (!full || !server || keep || full === server) return full;
    return (await this.service.unreachable(server)) && !(await this.service.unreachable(full)) ? full : server;
  }

  /** The student wants another address. Returns false when the box was closed without a text. */
  async changeAddress(): Promise<boolean> {
    const { texts } = this.service, { address } = this;
    const next = await this.askAddress(address ? texts.otherAddress : texts.askAddress, address);
    if (next && await this.service.unreachable(next)) await this.askAddress(texts.checkAddress, next);
    return !!next;
  }

  async open(page: string, state: State | undefined): Promise<void> {
    const address = await this.reach();
    const url = address && this.service.pages[page]?.url(address, state);
    if (url) await vscode.env.openExternal(vscode.Uri.parse(url, true));
  }

  /** Returns undefined when the student closed a box without a text. A refused secret is not saved. */
  async connect(): Promise<{ refused?: string } | undefined> {
    const address = await this.reach();
    if (!address) return undefined;
    const secret = (await vscode.window.showInputBox({ prompt: this.service.texts.askSecret, password: true, ignoreFocusOut: true }))?.trim();
    if (!secret) return undefined;
    const refused = await this.service.refuse({ address, secret });
    if (refused) return { refused };
    await this.secrets.store(this.key(address), secret);
    return {};
  }

  dispose(): void { this.stop(); }
}
