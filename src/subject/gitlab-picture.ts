// The picture of the section about GitLab: the project on the computer, the token, and the project on GitLab.
import { escapeHtml, frame, MAX_ROWS, NARROW, shorten } from "../core/picture.ts";
import { fill, listWords, T } from "../core/text.ts";
import type { Picture, State } from "../core/types.ts";
import { G } from "./text.ts";

const W = G.picture;
type Website = NonNullable<Picture["gitlab"]>;
type GitLab = NonNullable<State["gitlab"]>;
/** The picture has room for a few branches. The current one must always be there, because the instructions are about it. */
const inOrder = <B extends { name: string }>(branches: B[], main: string | undefined, current: string | undefined): B[] => {
  const place = ({ name }: B) => (name === main ? 0 : name === current ? 1 : 2);
  return [...branches].sort((a, b) => place(a) - place(b));
};

/** Older branches, issues and merge requests get one line together. */
const MAX_ITEMS = 3;

export function gitLabPicture({ token, project, branches, issues, requests, problem, current }: GitLab): Pick<Picture, "gitlab" | "branch"> {
  const main = project?.main, missing = project ? undefined : problem ? "connection" as const : "project" as const;
  return {
    ...(current ? { branch: current } : {}),
    gitlab: {
      ...(token ? { token: token.scopes } : {}), ...(missing ? { missing } : {}),
      branches: inOrder(branches.map(({ name, message }) => ({ name, message })), main, current),
      issues: issues.map(({ title, number, open }) => ({ title, number, ...(open ? {} : { closed: true }) })),
      requests: requests.map(({ branch, number, state }) => ({ branch, number, state })),
    },
  };
}

/** A lesson names only what the task changes. The rest of the project differs per student. */
export function completeGitLab(after: Picture, now: Picture, before: Picture): Picture {
  const was = before.gitlab ?? {}, is = now.gitlab ?? {}, then = after.gitlab!;
  const merge = <I>(key: keyof I, old: I[] = [], changed: I[] = [], current: I[] = []): I[] => {
    const find = (list: I[], item: I) => list.find((o) => o[key] === item[key]);
    return [...changed.filter((c) => !find(old, c)).map((c) => ({ ...c, ...("number" in (find(current, c) ?? {}) ? { number: (find(current, c) as { number: number }).number } : {}) })),
      ...old.map((o) => ({ ...o, ...find(changed, o) }))];
  };
  const missing = then.branches ? undefined : then.token && was.missing === "connection" ? (is.missing === "connection" ? "project" : is.missing) : was.missing;
  return {
    repository: after.repository ?? before.repository, working: after.working ?? [], staged: after.staged ?? [], branch: after.branch ?? before.branch,
    commits: [...(after.commits ?? []), ...(before.commits ?? [])],
    gitlab: {
      token: then.token ?? was.token, ...(missing ? { missing } : {}),
      branches: inOrder(merge("name", was.branches, then.branches, is.branches).filter((b) => !b.gone), was.branches?.[0]?.name, after.branch ?? now.branch),
      issues: merge("title", was.issues, then.issues, is.issues), requests: merge("branch", was.requests, then.requests, is.requests),
    },
  };
}

const stateOf = (r: NonNullable<Website["requests"]>[number]) => W[r.state ?? "open"];
const numberOf = (sign: string, number: number | undefined) => (number === undefined ? W.fresh : `${sign}${number}`);

export function describeGitLab(p: Picture): string[] {
  const names = (list: string[] | undefined) => (list?.length ? listWords(list) : T.picture.empty);
  const site = p.gitlab!, list = (items: string[] | undefined) => (items?.length ? items.join("; ") : W.nothing);
  return [
    ...(p.repository ? [fill(W.altWorking, { files: names(p.working) }), fill(W.altStaged, { files: names(p.staged) }),
      fill(W.altCommits, { commits: p.commits?.length ? p.commits.join("; ") : W.emptyRepository }), ...(p.branch ? [fill(W.altCurrent, { name: p.branch })] : [])] : [W.altLocalNone]),
    site.token ? fill(W.altToken, { scopes: listWords(site.token) }) : W.altNoToken,
    ...(site.missing ? [site.missing === "connection" ? W.altNoConnection : W.altNoProject] : [
      fill(W.altGitLabBranches, { list: list(site.branches?.map((b) => `${b.name}, ${b.message}`)) }),
      fill(W.altIssues, { list: list(site.issues?.map((i) => `${numberOf("#", i.number)} ${i.title}, ${i.closed ? W.closed : W.open}`)) }),
      fill(W.altRequests, { list: list(site.requests?.map((r) => `${numberOf("!", r.number)} ${fill(W.into, { name: r.branch })}, ${stateOf(r)}`)) }),
    ]),
  ];
}

/** From top to bottom: the computer, the token between the two, and GitLab. */
export function renderGitLab(p: Picture, narrow: boolean): string {
  const site = p.gitlab!, full = narrow ? NARROW : 530, gap = narrow ? 10 : 14, half = narrow ? full : (full - gap) / 2, step = 32, none = !p.repository;
  const size = (n: number, max = MAX_ROWS) => 48 + Math.max(1, Math.min(n, max + 1)) * step;
  const text = (x: number, y: number, value: string, kind = "", end = false) => `<text${kind ? ` class="${kind}"` : ""} x="${x}" y="${y}"${end ? ' text-anchor="end"' : ""}>${escapeHtml(value)}</text>`;
  const box = (kind: string, name: string, x: number, y: number, width: number, height: number, off = none) =>
    `<rect class="zone ${off ? "off" : kind}" x="${x}" y="${y + 1}" width="${width}" height="${height - 2}" rx="6"/>${text(x + 12, y + 24, name, `zone-name${off ? "" : ` ${kind}`}`)}`;
  const parts: string[] = [], lists = [p.working ?? [], p.staged ?? []];
  const high = narrow ? lists.map((l) => size(l.length)) : lists.map(() => size(Math.max(...lists.map((l) => l.length))));
  lists.forEach((list, i) => {
    const x = 1 + (narrow || !i ? 0 : half + gap), y = narrow && i ? high[0]! + gap : 0, kind = i ? "staged" : "working";
    parts.push(box(kind, W[kind], x, y, half, high[i]!));
    if (none || !list.length) parts.push(text(x + 12, y + 56, none ? W.none : T.picture.empty, "quiet"));
    else list.slice(0, MAX_ROWS).forEach((name, row) => parts.push(`<rect class="file ${kind}" x="${x + 12}" y="${y + 38 + row * step}" width="${half - 24}" height="26" rx="3"/>${text(x + 22, y + 56 + row * step, shorten(name, narrow ? 40 : 30))}`));
    if (!none && list.length > MAX_ROWS) parts.push(text(x + 12, y + 56 + MAX_ROWS * step, fill(T.picture.more, { n: list.length - MAX_ROWS }), "quiet"));
  });
  let y = (narrow ? high[0]! + gap + high[1]! : high[0]!) + gap;
  const commits = none ? [] : p.commits ?? [], shown = commits.slice(0, MAX_ROWS), height = size(commits.length);
  parts.push(box("repository", W.repository, 1, y, full, height));
  if (p.branch && !none) parts.push(text(full - 11, y + 24, fill(W.currentBranch, { name: shorten(p.branch, 20) }), "here", true));
  if (shown.length > 1) parts.push(`<path class="line repository" d="M23 ${y + 51}V${y + 51 + (shown.length - 1) * step}"/>`);
  shown.forEach((message, row) => parts.push(`<circle class="commit repository" cx="23" cy="${y + 51 + row * step}" r="8"/>${text(39, y + 56 + row * step, shorten(message, narrow ? 38 : 58))}`));
  if (!shown.length) parts.push(text(13, y + 56, none ? W.none : W.emptyRepository, "quiet"));
  if (commits.length > MAX_ROWS) parts.push(text(13, y + 56 + MAX_ROWS * step, fill(T.picture.more, { n: commits.length - MAX_ROWS }), "quiet"));
  y += height;

  // The token stands on the way between the computer and GitLab.
  const scopes = site.token ?? [], way = 20 + Math.max(1, scopes.length) * 22;
  if (scopes.length) parts.push(`<path class="arrow" d="M23 ${y + 7}V${y + way - 7}M16 ${y + 14}L23 ${y + 7}L30 ${y + 14}M16 ${y + way - 14}L23 ${y + way - 7}L30 ${y + way - 14}"/>`, text(42, y + 25, W.token), ...scopes.map((s, i) => text(92, y + 25 + i * 22, narrow ? s : W.scopes[s] ?? s)));
  else parts.push(text(13, y + 26, W.noToken, "quiet"));
  y += way;

  // The messages stand below each other, behind the longest name.
  const lineUp = 16 + Math.max(0, ...(site.branches ?? []).map((b) => shorten(b.name, narrow ? 15 : 20).length * 8 + 22)) + 24;
  const groups = site.missing ? [] : [
    { name: W.gitlabBranches, rows: (site.branches ?? []).map((b) => (at: number) => {
      const label = shorten(b.name, narrow ? 15 : 20), width = label.length * 8 + 22, left = lineUp;
      return `<rect class="branch-name round" x="16" y="${at - 18}" width="${width}" height="26" rx="13"/><text x="${16 + width / 2}" y="${at}" text-anchor="middle">${escapeHtml(label)}</text>` +
        `<circle class="commit repository" cx="${left}" cy="${at - 5}" r="8"/>${text(left + 16, at, shorten(b.message, Math.floor((full - 24 - left) / 7.4)))}`;
    }) },
    { name: W.issues, rows: (site.issues ?? []).map((i) => (at: number) => text(16, at, numberOf("#", i.number)) + text(66, at, shorten(i.title, narrow ? 24 : 42)) + text(full - 15, at, i.closed ? W.closed : W.open, i.closed ? "quiet" : "here", true)) },
    { name: W.requests, rows: (site.requests ?? []).map((r) => (at: number) => text(16, at, numberOf("!", r.number)) + text(66, at, shorten(fill(W.into, { name: r.branch }), narrow ? 22 : 42)) + text(full - 15, at, stateOf(r), r.state && r.state !== "open" ? "quiet" : "here", true)) },
  ];
  const inside: string[] = [];
  let at = y + 56;
  for (const { name, rows } of groups) {
    inside.push(text(16, at, name, "zone-name repository"));
    at += 28;
    if (!rows.length) inside.push(text(16, at, W.nothing, "quiet"));
    rows.slice(0, MAX_ITEMS).forEach((row, i) => inside.push(row(at + i * step)));
    at += Math.max(0, Math.min(rows.length, MAX_ITEMS) - 1) * step;
    if (rows.length > MAX_ITEMS) inside.push(text(16, at += 28, fill(T.picture.more, { n: rows.length - MAX_ITEMS }), "quiet"));
    at += 36;
  }
  if (site.missing) { inside.push(text(16, at, site.missing === "connection" ? W.noConnection : W.noProject, "quiet")); at += 36; }
  const deep = at - 16 - y;
  parts.push(`<rect class="zone repository" x="1" y="${y + 1}" width="${full}" height="${deep - 2}" rx="6"/><rect class="zone repository edge" x="5" y="${y + 5}" width="${full - 8}" height="${deep - 10}" rx="4"/>${text(16, y + 27, W.gitlab, "zone-name repository")}`, ...inside);
  return frame(narrow, full + 2, y + deep + 1, describeGitLab(p), parts.join(""));
}

export function describeGitLabChange(before: GitLab, now: GitLab): string[] {
  const C = G.change, lines: string[] = [];
  if (!before.token && now.token && !now.problem) lines.push(C.connected);
  if (!before.project?.main && now.project?.main) return before.problem ? lines : [...lines, C.project];
  for (const b of now.branches) {
    const old = before.branches.find((o) => o.name === b.name);
    if (!old) lines.push(fill(C.branchPushed, { name: b.name })); else if (old.hash !== b.hash) lines.push(fill(C.branchMoved, { name: b.name }));
  }
  for (const b of before.branches) if (!now.branches.some((n) => n.name === b.name)) lines.push(fill(C.branchRemoved, { name: b.name }));
  for (const i of now.issues) {
    const old = before.issues.find((o) => o.number === i.number);
    if (!old) lines.push(fill(C.issue, { title: i.title })); else if (old.open && !i.open) lines.push(fill(C.issueClosed, { title: i.title }));
  }
  for (const r of now.requests) {
    const old = before.requests.find((o) => o.number === r.number);
    if (!old) lines.push(fill(C.request, { name: r.branch }));
    else if (old.state !== r.state && r.state === "merged") lines.push(fill(C.merged, { name: r.branch }));
    else if (r.closes.length > old.closes.length) lines.push(fill(C.linked, { name: r.branch }));
  }
  return lines;
}
