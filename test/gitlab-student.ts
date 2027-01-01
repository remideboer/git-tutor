// A student of the section about GitLab, with an imitated server.
import { randomBytes } from "node:crypto";
import { answerGit } from "../src/subject/gitlab.ts";
import { subject } from "../src/subject/index.ts";
import { listen } from "../src/vscode/secret-server.ts";
import { GitLabServer, type WebAction } from "./gitlab-server.ts";
import { Student } from "./helpers.ts";

const stops: (() => void)[] = [];
export const stopAll = () => stops.splice(0).forEach((stop) => stop());

/** Also works on the website. `web` lines: issue, mr, edit, merge, project, token. Behind `|` stands the description or the scopes. */
export class GitLabStudent extends Student {
  server!: GitLabServer;
  secret: string | undefined;

  constructor() { super({ sectionId: "gitlab", tracked: true }); }
  get connection() { return { address: this.server.address, secret: this.secret }; }

  override async start(): Promise<this> {
    this.server = await GitLabServer.start();
    await this.sandbox.create();
    this.sandbox.connection = async () => this.connection;
    const helper = await listen(this.sandbox.root, randomBytes(16).toString("hex"), async (request) => answerGit(request, this.connection));
    this.sandbox.env.asking = helper.variables;
    stops.push(() => { this.server.stop(); helper.stop(); });
    await this.engine.start();
    return this;
  }

  /** The button "Vul je token in". */
  async connect(secret: string): Promise<void> {
    const refused = await subject.service!.refuse({ address: this.server.address, secret });
    if (!refused) this.secret = secret;
    await this.engine.dispatch({ type: "connected", ...(refused ? { refused } : {}) });
  }

  override async act(line: string): Promise<void> {
    const [, kind, first = "", second] = /^web (\w+): ([^|]*?)(?: \| (.*))?$/.exec(line) ?? [];
    if (!kind) return super.act(line);
    const text = second === undefined ? undefined : subject.fill!(second, await this.sandbox.read());
    if (kind === "token") { await this.server.web({ token: first, ...(text ? { scopes: text.split(" ") } : {}) }); return this.connect(first); }
    const actions: Record<string, WebAction> = {
      issue: { issue: first }, mr: { request: first, description: text }, edit: { edit: first, description: text ?? "" }, merge: { merge: first },
      project: { project: first, ...(text === "public" ? { visibility: "public" } : {}), ...(text === "empty" ? { readme: false } : {}) },
    };
    await this.server.web(actions[kind]!);
    await this.engine.folderChanged();
  }
}
