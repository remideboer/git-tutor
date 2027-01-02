// An imitated GitLab: the parts of the API that the extension reads, and a real Git server behind a token.
// It runs in its own process, because the tests start Git in a way that stops everything else in their process.
import { execFileSync, fork, spawn, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as os from "node:os";
import * as path from "node:path";

const OWNER = "student1";
const SCOPES = ["read_api", "write_repository"];

interface Issue { iid: number; title: string; state: "opened" | "closed" }
interface MergeRequest { iid: number; source_branch: string; target_branch: string; description: string; state: "opened" | "merged" | "closed" }

/** What a student does on the website. */
export type WebAction =
  | { token: string; scopes?: string[]; revoke?: string }
  | { project: string; visibility?: "private" | "internal" | "public"; readme?: boolean; group?: boolean }
  | { mayCreate: boolean }
  | { issue: string }
  | { request: string; description?: string }
  | { edit: string; description: string }
  | { merge: string; keepBranch?: boolean }
  | { down: boolean };

function serve(): void {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gitlab-"));
  const tokens = new Map<string, { id: number; scopes: string[]; active: boolean }>();
  const issues: Issue[] = [], requests: MergeRequest[] = [], log: string[] = [];
  let project: { path: string; visibility: string; owner: string } | undefined, mayCreate = true, down = false, count = 0, tokenId = 0;
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", HOME: root, GIT_AUTHOR_NAME: "GitLab", GIT_AUTHOR_EMAIL: "gitlab@example.invalid", GIT_COMMITTER_NAME: "GitLab", GIT_COMMITTER_EMAIL: "gitlab@example.invalid" };
  const git = (args: string[], cwd = root) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const bare = () => path.join(root, "repos", project!.owner, `${project!.path}.git`);
  const branches = () => git(["for-each-ref", "--format=%(refname:short)%09%(objectname)%09%(subject)", "refs/heads"], bare()).split("\n").filter(Boolean)
    .map((l) => { const [name, id, title] = l.split("\t"); return { name, commit: { id, title } }; });

  /** Works in a copy, as GitLab itself does. */
  const inCopy = (work: (copy: string) => void) => {
    const copy = fs.mkdtempSync(path.join(root, "copy-"));
    git(["clone", "-q", bare(), copy]);
    work(copy);
  };

  const act = (a: WebAction): void => {
    if ("down" in a) down = a.down;
    else if ("mayCreate" in a) mayCreate = a.mayCreate;
    else if ("token" in a) {
      if (a.revoke) tokens.get(a.revoke)!.active = false;
      tokens.set(a.token, { id: ++tokenId, scopes: a.scopes ?? SCOPES, active: true });
    } else if ("project" in a) {
      project = { path: a.project, visibility: a.visibility ?? "private", owner: a.group ? "klas" : OWNER };
      git(["init", "-q", "--bare", bare()]);
      git(["symbolic-ref", "HEAD", "refs/heads/main"], bare());
      if (a.readme === false) return;
      inCopy((copy) => {
        fs.writeFileSync(path.join(copy, "README.md"), `# ${a.project}\n`);
        git(["add", "."], copy);
        git(["commit", "-q", "-m", "Initial commit"], copy);
        git(["push", "-q", "origin", "HEAD:refs/heads/main"], copy);
      });
    } else if ("issue" in a) issues.push({ iid: issues.length + 1, title: a.issue, state: "opened" });
    else if ("request" in a) {
      if (!branches().some((b) => b.name === a.request)) throw new Error(`No branch ${a.request}`);
      requests.push({ iid: requests.length + 1, source_branch: a.request, target_branch: "main", description: a.description ?? "", state: "opened" });
    } else if ("edit" in a) requests.find((r) => r.source_branch === a.edit && r.state === "opened")!.description = a.description;
    else {
      const request = requests.find((r) => r.source_branch === a.merge && r.state === "opened")!;
      inCopy((copy) => {
        git(["merge", "-q", "--no-ff", "-m", `Merge branch '${a.merge}' into 'main'`, `origin/${a.merge}`], copy);
        git(["push", "-q", "origin", "HEAD:refs/heads/main"], copy);
        if (!a.keepBranch) git(["push", "-q", "origin", `:refs/heads/${a.merge}`], copy);
      });
      request.state = "merged";
      for (const [, n] of request.description.matchAll(/closes #(\d+)/gi)) { const issue = issues.find((i) => i.iid === Number(n)); if (issue) issue.state = "closed"; }
    }
  };

  const api = (url: URL, secret: string | undefined): [number, unknown] => {
    const token = tokens.get(secret ?? ""), at = url.pathname.replace("/api/v4", "");
    if (!token?.active) return [401, { message: "401 Unauthorized" }];
    if (at === "/personal_access_tokens/self") return [200, { id: token.id, name: "git-tutor", scopes: token.scopes, active: true, expires_at: "2030-01-01" }];
    if (!token.scopes.includes("read_api")) return [403, { error: "insufficient_scope" }];
    if (at === "/user") return [200, { id: 1, username: OWNER, name: "Sam Student", can_create_project: mayCreate }];
    // A project of a group is not owned by the student, who is a Maintainer there.
    if (at === "/projects") return [200, project && (project.owner === OWNER || !url.searchParams.has("owned")) ? [{ id: 7, path: project.path, path_with_namespace: `${project.owner}/${project.path}`, namespace: { kind: project.owner === OWNER ? "user" : "group" }, visibility: project.visibility, default_branch: branches().length ? "main" : null }] : []];
    if (at === "/projects/7/issues") return [200, issues];
    if (at === "/projects/7/merge_requests") return [200, requests];
    if (at === "/projects/7/repository/branches") return [200, branches()];
    const ref = url.searchParams.get("ref")!;
    if (at === "/projects/7/repository/tree") return [200, git(["ls-tree", ref], bare()).split("\n").filter(Boolean).map((l) => { const [info, file] = l.split("\t"); return { id: info!.split(" ")[2], path: file, type: "blob" }; })];
    const file = /^\/projects\/7\/repository\/files\/([^/]+)\/raw$/.exec(at);
    return file ? [200, git(["show", `${ref}:${decodeURIComponent(file[1]!)}`], bare())] : [404, { message: "404 Not Found" }];
  };

  const gitServer = (url: URL, request: http.IncomingMessage, response: http.ServerResponse): void => {
    const [, secret] = Buffer.from((request.headers.authorization ?? "").replace("Basic ", ""), "base64").toString().split(":");
    const token = tokens.get(secret ?? "");
    if (!token?.active || !token.scopes.includes("write_repository")) { response.writeHead(401, { "WWW-Authenticate": 'Basic realm="GitLab"' }).end("HTTP Basic: Access denied\n"); return; }
    const child = spawn("git", ["http-backend"], { env: { ...env, GIT_PROJECT_ROOT: path.join(root, "repos"), GIT_HTTP_EXPORT_ALL: "1", REMOTE_USER: OWNER, PATH_INFO: url.pathname, QUERY_STRING: url.search.slice(1),
      REQUEST_METHOD: request.method!, CONTENT_TYPE: request.headers["content-type"] ?? "", ...(request.headers["content-length"] ? { CONTENT_LENGTH: request.headers["content-length"] } : {}),
      ...(request.headers["content-encoding"] ? { HTTP_CONTENT_ENCODING: String(request.headers["content-encoding"]) } : {}) } });
    request.pipe(child.stdin);
    const parts: Buffer[] = [];
    child.stdout.on("data", (d: Buffer) => parts.push(d));
    child.on("close", () => {
      const all = Buffer.concat(parts), end = all.indexOf("\r\n\r\n");
      const headers = Object.fromEntries(all.toString("latin1", 0, end).split("\r\n").map((l) => l.split(": ") as [string, string]));
      const status = Number.parseInt(headers.Status ?? "200", 10);
      delete headers.Status;
      response.writeHead(status, headers).end(all.subarray(end + 4));
    });
  };

  const server = http.createServer((request, response) => {
    const url = new URL(request.url!, "http://localhost");
    if (down) { request.socket.destroy(); return; }
    count++;
    log.push(`${request.method} ${request.url}`);
    if (!url.pathname.startsWith("/api/")) return gitServer(url, request, response);
    try {
      const [status, body] = api(url, request.headers["private-token"] as string | undefined);
      response.writeHead(status, { "Content-Type": "application/json" }).end(typeof body === "string" ? body : JSON.stringify(body));
    } catch (error) { response.writeHead(500).end(String(error)); }
  });
  process.on("message", (message: { id: number; action?: WebAction }) => {
    let problem: string | undefined;
    try { if (message.action) act(message.action); } catch (error) { problem = String(error); }
    process.send!({ id: message.id, problem, log: log.splice(0), issues, requests, count });
  });
  process.on("disconnect", () => { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); process.exit(); });
  const port = Number(process.env.GITLAB_PORT ?? 0);
  server.listen(port, "127.0.0.1", () => process.send!({ id: 0, port: (server.address() as { port: number }).port }));
}

interface Answer { id: number; problem?: string; port?: number; log: string[]; issues: Issue[]; requests: MergeRequest[] }

export class GitLabServer {
  address = "";
  /** Everything that was asked, as `GET /api/v4/projects`. */
  readonly log: string[] = [];
  private readonly child: ChildProcess;
  private readonly waiting = new Map<number, (answer: Answer) => void>();
  private next = 1;

  private constructor() {
    this.child = fork(import.meta.filename, ["serve"], { stdio: "inherit" });
    this.child.on("message", (answer: Answer) => { this.waiting.get(answer.id)?.(answer); this.waiting.delete(answer.id); });
  }
  static async start(): Promise<GitLabServer> {
    const server = new GitLabServer();
    const { port } = await new Promise<Answer>((resolve) => server.waiting.set(0, resolve));
    server.address = `http://127.0.0.1:${port}`;
    return server;
  }
  async web(action?: WebAction): Promise<Answer> {
    const id = this.next++;
    const answer = await new Promise<Answer>((resolve) => { this.waiting.set(id, resolve); this.child.send({ id, action }); });
    this.log.push(...answer.log);
    if (answer.problem) throw new Error(answer.problem);
    return answer;
  }
  stop(): void { this.child.disconnect(); }
}

if (process.argv[2] === "serve") serve();
