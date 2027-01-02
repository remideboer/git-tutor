// Reads the student's practice project on GitLab. Only GET requests: the student changes things on the website and with Git.
import type { Connection } from "../core/subject.ts";
import type { Sandbox } from "../core/sandbox.ts";
import type { GitLabState } from "./types.ts";

/** Every student makes a project with this name, so nobody has to fill in an address. */
export const PROJECT = "git-oefenen";
export const SCOPES = ["read_api", "write_repository"];
const TIMEOUT_MS = 10_000;
/** Large enough for a practice project. Older items are not needed. */
const PAGE = "per_page=100";

class Refused extends Error { readonly status: number; constructor(status: number) { super(`GitLab answered ${status}`); this.status = status; } }

/** The token goes only to the address that the student or teacher filled in. A redirect could lead elsewhere, so it is not followed. */
async function ask({ address, secret }: Connection, path: string, text = false): Promise<any> {
  const response = await fetch(`${address}/api/v4${path}`, { method: "GET", headers: { "PRIVATE-TOKEN": secret! }, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Refused(response.status);
  return text ? response.text() : response.json();
}

/** An address as `https://gitlab.school.nl`. Without https the token could be read on the way; only the own computer is an exception. */
export function toAddress(text: string, keepPath = false): string | undefined {
  let url: URL;
  try { url = new URL(/^\w+:\/\//.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return undefined; }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return undefined;
  if (!local && !url.hostname.includes(".")) return undefined;
  // Behind the folder of GitLab can stand a page, such as the one to sign in.
  return url.origin + (keepPath ? url.pathname.replace(/\/(?:-|users|projects|dashboard)(?:\/.*)?$/, "").replace(/\/+$/, "") : "");
}

const empty = (problem?: GitLabState["problem"]): GitLabState => ({ ...(problem ? { problem } : {}), issues: [], requests: [], branches: [] });
/** Words that close an issue when GitLab merges, such as `Closes #3`. */
export const closes = (description: string | null | undefined): number[] =>
  [...(description ?? "").matchAll(/\b(?:clos(?:e[sd]?|ing)|fix(?:e[sd]|ing)?|resolv(?:e[sd]?|ing)|implement(?:s|ed|ing)?):?\s+((?:#\d+(?:,\s*|\s+and\s+)?)+)/gi)]
    .flatMap((m) => [...m[1]!.matchAll(/#(\d+)/g)].map((n) => Number(n[1])));

interface Memory { of?: string; last?: GitLabState; files: Map<string, string>; trees: Map<string, Record<string, string>> }
const memories = new WeakMap<Sandbox, Memory>();

/** What is on GitLab now. Without a connection the last known situation stays visible, together with the problem. */
export async function readGitLab(box: Sandbox): Promise<GitLabState> {
  const connection = await box.connection();
  if (!connection?.address) return empty("noAddress");
  const { address } = connection;
  if (!connection.secret) return { ...empty("noToken"), address };
  let memory = memories.get(box);
  // Another server is another project.
  if (memory?.of !== connection.address) memories.set(box, memory = { of: connection.address, files: new Map(), trees: new Map() });
  try {
    return (memory!.last = { ...await read(connection, memory!), address });
  } catch (error) {
    return { ...(memory!.last ?? empty()), address, problem: error instanceof Refused && [401, 403].includes(error.status) ? "rejected" : "offline" };
  }
}

/** Says why a token cannot be used, before it is saved. */
export async function tokenProblem(connection: Connection): Promise<{ kind: "rejected" | "offline" | "scopes" | "extra"; scopes: string[] } | undefined> {
  try {
    const own = await ask(connection, "/personal_access_tokens/self"), scopes = own.scopes as string[];
    const missing = SCOPES.filter((s) => !scopes.includes(s)), extra = scopes.filter((s) => !SCOPES.includes(s));
    return missing.length ? { kind: "scopes", scopes: missing } : extra.length ? { kind: "extra", scopes: extra } : undefined;
  } catch (error) {
    return { kind: error instanceof Refused && [401, 403].includes(error.status) ? "rejected" : "offline", scopes: [] };
  }
}

async function read(connection: Connection, { files, trees }: Memory): Promise<GitLabState> {
  const get = (path: string) => ask(connection, path);
  const self = await get("/personal_access_tokens/self");
  const token = { id: Number(self.id), scopes: [...self.scopes as string[]].sort() };
  if (!SCOPES.every((s) => token.scopes.includes(s))) return { ...empty("scopes"), token };
  const find = async (filter: string) => (await get(`/projects?${filter}&search=${PROJECT}&${PAGE}`) as any[]).filter((p) => p.path === PROJECT);
  const own = await find("owned=true");
  // A teacher can make the project in a group, with the student as Maintainer (40). The project of another student stands under a user, so that does not count.
  const project = own.find((p) => p.namespace?.kind === "user") ?? own[0] ?? (await find("min_access_level=40")).find((p) => p.namespace?.kind === "group");
  if (!project) return { ...empty(), token, ...((await get("/user")).can_create_project === false ? { mayNotCreate: true as const } : {}) };
  const at = `/projects/${Number(project.id)}`, main = project.default_branch as string | null;
  const [issues, requests, branches] = await Promise.all([
    get(`${at}/issues?state=all&${PAGE}`), get(`${at}/merge_requests?state=all&${PAGE}`), main ? get(`${at}/repository/branches?${PAGE}`) : [],
  ]) as [any[], any[], any[]];
  // Only what is new is asked: a commit and the text of a file never change.
  const textOf = async (id: string, path: string, hash: string) => {
    if (!files.has(id)) files.set(id, await ask(connection, `${at}/repository/files/${encodeURIComponent(path)}/raw?ref=${hash}`, true));
    return files.get(id)!;
  };
  const filesAt = async (hash: string) => {
    if (!trees.has(hash)) {
      const tree = (await get(`${at}/repository/tree?ref=${hash}&${PAGE}`) as any[]).filter((f) => f.type === "blob");
      trees.set(hash, Object.fromEntries(await Promise.all(tree.map(async (f) => [f.path, await textOf(f.id, f.path, hash)] as const))));
    }
    return trees.get(hash)!;
  };
  return {
    token,
    project: { url: `${connection.address}/${project.path_with_namespace}`, clone: `${connection.address}/${project.path_with_namespace}.git`, private: project.visibility === "private", main: main ?? undefined },
    issues: issues.map((i) => ({ number: i.iid, title: i.title, open: i.state === "opened" })).sort((a, b) => b.number - a.number),
    requests: requests.map((r) => ({
      number: r.iid, branch: r.source_branch, into: r.target_branch, closes: closes(r.description),
      state: r.state === "merged" ? "merged" as const : r.state === "opened" || r.state === "locked" ? "open" as const : "closed" as const,
    })).sort((a, b) => b.number - a.number),
    branches: await Promise.all(branches.map(async (b) => ({ name: b.name, hash: b.commit.id, message: b.commit.title, files: await filesAt(b.commit.id) }))),
  };
}

/** Git asks for a user name and password. Only for our own GitLab the token is the answer, so Git never sends it elsewhere. */
export function answerGit(request: string, { address, secret }: Connection): string {
  const asked = Object.fromEntries(request.split("\n").map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
  const url = address ? new URL(address) : undefined;
  if (!url || `${asked.protocol}:` !== url.protocol || asked.host !== url.host) return "";
  // "quit" stops Git with a message that the lesson explains, instead of a window that asks for a name.
  return secret ? `username=oauth2\npassword=${secret}\n` : "quit=1\n";
}
