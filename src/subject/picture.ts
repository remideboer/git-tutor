// The three boxes of Git, with the remote as a fourth one.
import { escapeHtml, frame, MAX_ROWS, NARROW, shorten } from "../core/picture.ts";
import { fill, listWords, T } from "../core/text.ts";
import type { Picture } from "../core/types.ts";
import type { RepoState } from "./git.ts";
import { describeGitLab, describeGitLabChange, renderGitLab } from "./gitlab-picture.ts";
import { PROJECT } from "./gitlab.ts";
import { typeOf, writtenByGit } from "./messages.ts";
import { G } from "./text.ts";

const ZONES = ["working", "staged", "repository"] as const;

const withHashes = (messages: string[], hashes: string[] = []) => messages.map((c, i) => (hashes[i] ? `${hashes[i]} ${c}` : c)).join("; ");

/** The same information as the picture, for screen readers and for students who prefer text. */
export function describeZones(p: Picture): string[] {
  const names = (list: string[] | undefined) => (list?.length ? listWords(list) : T.picture.empty);
  if (p.gitlab) return describeGitLab(p);
  if (p.branches) {
    const name = (branch: string) => (p.hidden?.includes(branch) ? G.picture.altHiddenBranch : branch);
    return [
      fill(G.picture.altWorking, { files: names(p.working) }), fill(G.picture.altStaged, { files: names(p.staged) }),
      ...(p.conflicts?.length ? [fill(G.picture.altConflict, { files: names(p.conflicts) })] : []), ...(p.merging ? [G.picture.altMerging] : []),
      ...Object.entries(p.branches).map(([branch, commits]) => fill(G.picture.altBranch, { name: name(branch), commits: commits.join("; ") })),
      ...[...parentsOf(p)].filter(([, from]) => from.length > 1).map(([message, from]) => fill(G.picture.altMerge, { message, commits: listWords(from) })),
      ...(p.branch ? [fill(G.picture.altCurrent, { name: name(p.branch) })] : []),
    ].map((line) => line.replaceAll("\u200b", ""));
  }
  const remote = p.remote ? [fill(G.picture.altRemote, { commits: p.remote.length ? withHashes(p.remote, p.remoteHashes) : G.picture.emptyRepository })] : [];
  if (p.repository === false) return p.remote ? [G.picture.altNoClone, ...remote] : [fill(G.picture.altFiles, { files: names(p.working) }), G.picture.altNone];
  return [
    fill(G.picture.altWorking, { files: names(p.working) }),
    fill(G.picture.altStaged, { files: names(p.staged) }),
    p.commits?.length
      ? fill(G.picture.altCommits, { commits: withHashes(p.commits, p.hashes) })
      : `${fill(G.picture.altCommits, { commits: G.picture.emptyRepository })}`,
    ...(p.fetched?.length ? [fill(G.picture.altFetched, { commits: withHashes(p.fetched, p.fetchedHashes) })] : []), ...remote,
  ];
}

/** The width of a letter, a little more than the average, so a text never runs out of its box. */
export const CHAR = 7.4;

/** Files are always rectangles, commits always circles on a line. The boxes keep their order in every section. */
export function renderZones(p: Picture, narrow: boolean): string {
  if (p.gitlab) return renderGitLab(p, narrow);
  if (p.branches) return renderBranches(p, narrow);
  const gap = narrow ? 10 : 14, missing = p.repository === false;
  const working = p.working ?? [], staged = p.staged ?? [], fetched = p.fetched?.length ?? 0, history = [...(p.fetched ?? []), ...(p.commits ?? [])], lists = [working, staged, history];
  // With a hash in front of the message or with a long message, the last box needs more room.
  const hashed = p.hashes ? 68 : 0, longest = Math.max(0, ...history.map((m) => m.length)), room = longest > 18 ? 32 : p.remote || p.hashes ? 24 : 18;
  const width = (i: number) => narrow ? NARROW : 172 + (i === 2 ? (room - 18) * CHAR + hashed : 0);
  const rows = lists.map((l) => Math.max(1, Math.min(l.length, MAX_ROWS + 1)));
  const height = (i: number) => 48 + (narrow ? rows[i]! : Math.max(...rows)) * 32;
  const before = (i: number, size: (n: number) => number) => [0, 1, 2].slice(0, i).reduce((sum, n) => sum + size(n) + gap, 0);
  const x = (i: number) => 1 + (narrow ? 0 : before(i, width));
  const y = (i: number) => (narrow ? before(i, height) : 0);
  const zone = (i: number, name: string, off: boolean) =>
    `<rect class="zone ${off ? "off" : ZONES[i]}" x="${x(i)}" y="${y(i) + 1}" width="${width(i)}" height="${height(i) - 2}" rx="6"/>` +
    `<text class="zone-name${off ? "" : ` ${ZONES[i]}`}" x="${x(i) + 12}" y="${y(i) + 24}">${name}</text>`;
  const note = (i: number, text: string) => `<text class="quiet" x="${x(i) + 12}" y="${y(i) + 56}">${text}</text>`;
  const rest = (i: number, list: string[]) => list.length > MAX_ROWS
    ? `<text class="quiet" x="${x(i) + 12}" y="${y(i) + 56 + MAX_ROWS * 32}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "";
  const files = (i: number, list: string[]) => list.slice(0, MAX_ROWS).map((name, row) =>
    `<rect class="file ${ZONES[i]}" x="${x(i) + 12}" y="${y(i) + 38 + row * 32}" width="${width(i) - 24}" height="26" rx="3"/>` +
    `<text x="${x(i) + 22}" y="${y(i) + 56 + row * 32}">${escapeHtml(shorten(name, narrow ? 40 : 19))}</text>`).join("") + rest(i, list);
  // An open circle is a fetched commit: it is in the repository, but not in the files yet.
  const commits = (list: string[], open = fetched, left = x(2), top = y(2), max = narrow ? (p.hashes ? 30 : 39) : room, hashes = p.hashes && [...(p.fetchedHashes ?? []), ...p.hashes]) => {
    const shown = list.slice(0, MAX_ROWS);
    const line = shown.length > 1 ? `<path class="line repository" d="M${left + 22} ${top + 51}V${top + 51 + (shown.length - 1) * 32}"/>` : "";
    return line + shown.map((message, row) =>
      `<circle class="commit repository${row < open ? " fetched" : ""}" cx="${left + 22}" cy="${top + 51 + row * 32}" r="8"/>` +
      (hashes ? `<text class="hash" x="${left + 38}" y="${top + 56 + row * 32}">${escapeHtml(hashes[row] ?? "")}</text>` : "") +
      `<text x="${left + 38 + (hashes ? 68 : 0)}" y="${top + 56 + row * 32}">${escapeHtml(shorten(message, max))}</text>`).join("") +
      (list.length > MAX_ROWS ? `<text class="quiet" x="${left + 12}" y="${top + 56 + MAX_ROWS * 32}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "");
  };
  const right = x(narrow ? 0 : 2) + width(2), end = y(2) + height(2);
  // The remote is another repository in another place, so it has its own row and a double edge.
  const far = p.remote ?? [], farHeight = 48 + Math.max(1, Math.min(far.length, MAX_ROWS + 1)) * 32, farTop = end + 22;
  const farBox = p.remote ? `<rect class="zone repository" x="1" y="${farTop + 1}" width="${right - 1}" height="${farHeight - 2}" rx="6"/><rect class="zone repository edge" x="5" y="${farTop + 5}" width="${right - 9}" height="${farHeight - 10}" rx="4"/>` +
    `<text class="zone-name repository" x="16" y="${farTop + 26}">${G.picture.remote}</text>` +
    (far.length ? commits(far, 0, 4, farTop, narrow ? (p.remoteHashes ? 29 : 38) : 60, p.remoteHashes) : `<text class="quiet" x="16" y="${farTop + 56}">${G.picture.emptyRepository}</text>`) : "";
  const gone = missing && !!p.remote;
  return frame(narrow, right + 1, (p.remote ? farTop + farHeight : end) + 1, describeZones(p),
    zone(0, G.picture.working, gone) + zone(1, G.picture.staged, missing) + zone(2, G.picture.repository, missing) +
    (working.length ? files(0, working) : note(0, gone ? G.picture.none : T.picture.empty)) +
    (missing ? note(1, G.picture.none) + note(2, G.picture.none)
      : (staged.length ? files(1, staged) : note(1, T.picture.empty)) +
        (history.length ? commits(history) : note(2, G.picture.emptyRepository))) + farBox);
}

/** On which commits every commit builds. A lesson writes this down only where it is not the next commit of the branch. */
function parentsOf({ branches = {}, parents = {} }: Picture): Map<string, string[]> {
  const all = new Map<string, string[]>();
  for (const commits of Object.values(branches)) commits.forEach((c, i) => { if (!all.has(c)) all.set(c, parents[c] ?? commits.slice(i + 1, i + 2)); });
  return all;
}

export const hasMerge = (...pictures: (Picture | undefined)[]) => pictures.some((p) => p && [...parentsOf(p).values()].some((from) => from.length > 1));

/** One row for every commit, newest first. A commit comes after all commits that build on it, with those of the first branch last. */
export function branchRows(p: Picture): { message: string; lane: number; names: string[] }[] {
  const all = Object.entries(p.branches ?? {}), parents = parentsOf(p), lanes = new Map<string, number>(), rows: string[] = [];
  let count = 0;
  // A lane follows the first parent. The commits that a merge brought in get their own lane, also when their branch is gone.
  const follow = (start: string | undefined) => {
    let own = false;
    for (let c = start; c !== undefined && !lanes.has(c); c = parents.get(c)?.[0]) { lanes.set(c, count); own = true; }
    if (own) count++;
  };
  for (const [, commits] of all) follow(commits[0]);
  for (const [, from] of parents) from.slice(1).forEach(follow);
  const waits = (c: string) => [...parents].some(([child, from]) => from.includes(c) && !rows.includes(child));
  while (rows.length < lanes.size) {
    const next = [...all.slice(1), ...all.slice(0, 1)].map(([, list]) => list.find((c) => !rows.includes(c) && !waits(c))).find((c) => c !== undefined);
    if (next === undefined) break;
    rows.push(next);
  }
  return rows.map((message) => ({ message, lane: lanes.get(message)!, names: all.filter(([, list]) => list[0] === message).map(([name]) => name) }));
}

/** The repository has its own row, with a line of commits for every branch. The name of a branch stands at its newest commit. */
function renderBranches(p: Picture, narrow: boolean): string {
  const rows = branchRows(p), lane = 24, left = 23, text = left + Math.max(0, ...rows.map((r) => r.lane)) * lane + 18;
  // Behind the message: the names, and at the current branch also an arrow with a text.
  const labelOf = (name: string) => p.hidden?.includes(name) ? T.picture.hidden : shorten(name, 16), widthOf = (name: string) => labelOf(name).length * 8 + 22;
  const room = Math.min(34, Math.max(21, ...rows.map((r) => r.message.length))), side = narrow ? text : Math.max(text + room * CHAR + 8, 250);
  const gap = narrow ? 10 : 14, full = narrow ? NARROW : Math.max(530, side + Math.max(0, ...rows.flatMap((r) => r.names.map(widthOf))) + 140), half = narrow ? full : (full - gap) / 2, step = 32;
  const lists = [p.working ?? [], p.staged ?? []], size = (n: number) => 48 + Math.max(1, Math.min(n, MAX_ROWS + 1)) * step;
  const high = narrow ? lists.map((l) => size(l.length)) : lists.map(() => size(Math.max(...lists.map((l) => l.length))));
  const box = (kind: string, name: string, x: number, y: number, width: number, height: number) =>
    `<rect class="zone ${kind}" x="${x}" y="${y + 1}" width="${width}" height="${height - 2}" rx="6"/><text class="zone-name ${kind}" x="${x + 12}" y="${y + 24}">${name}</text>`;
  const files = lists.map((list, i) => {
    const x = 1 + (narrow || !i ? 0 : half + gap), y = narrow && i ? high[0]! + gap : 0, kind = ZONES[i]!;
    const items = list.slice(0, MAX_ROWS).map((name, row) => `<rect class="file ${kind}" x="${x + 12}" y="${y + 38 + row * step}" width="${half - 24}" height="26" rx="3"/><text x="${x + 22}" y="${y + 56 + row * step}">${escapeHtml(shorten(name, i || !p.conflicts?.includes(name) ? (narrow ? 40 : 30) : 20))}${!i && p.conflicts?.includes(name) ? ` <tspan class="here">${G.picture.conflict}</tspan>` : ""}</text>`).join("");
    const rest = list.length > MAX_ROWS ? `<text class="quiet" x="${x + 12}" y="${y + 56 + MAX_ROWS * step}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "";
    return box(kind, G.picture[kind as "working"], x, y, half, high[i]!) + (items || `<text class="quiet" x="${x + 12}" y="${y + 56}">${T.picture.empty}</text>`) + rest;
  }).join("");
  const top = narrow ? high[0]! + high[1]! + 2 * gap : high[0]! + gap;
  // In the narrow shape the names stand below the message, otherwise behind it. More names stand below each other.
  let line = 0;
  const places = rows.map((row) => { const at = line; line += narrow ? 1 + row.names.length : Math.max(1, row.names.length); return at; });
  const y = (i: number) => top + 51 + places[i]! * step, x = (i: number) => left + rows[i]!.lane * lane;
  const lines = [...parentsOf(p)].flatMap(([message, older]) => older.map((parent) => {
    const from = rows.findIndex((r) => r.message === message), to = rows.findIndex((r) => r.message === parent);
    if (x(from) === x(to)) return `M${x(from)} ${y(from)}V${y(to)}`;
    // The line stays in the lane of the outer commit, so it never runs through a circle of another branch.
    return x(from) > x(to) ? `M${x(from)} ${y(from)}V${y(to) - 26}L${x(to)} ${y(to)}` : `M${x(from)} ${y(from)}L${x(to)} ${y(from) + 26}V${y(to)}`;
  }));
  const dots = rows.map((row, i) => {
    const names = row.names.map((name, n) => {
      const label = labelOf(name), current = name === p.branch, width = widthOf(name), at = y(i) + (n + (narrow ? 1 : 0)) * step;
      return `<rect class="branch-name round${current ? " here" : ""}" x="${side}" y="${at - 13}" width="${width}" height="26" rx="13"/><text${current ? ' class="here"' : ""} x="${side + width / 2}" y="${at + 5}" text-anchor="middle">${escapeHtml(label)}</text>` +
        (current ? `<path class="arrow" d="M${side + width + 30} ${at}H${side + width + 7}M${side + width + 14} ${at - 7}L${side + width + 7} ${at}L${side + width + 14} ${at + 7}"/><text class="here" x="${side + width + 37}" y="${at + 5}">${G.picture.current}</text>` : "");
    }).join("");
    return `<circle class="commit repository" cx="${x(i)}" cy="${y(i)}" r="8"/><text x="${text}" y="${y(i) + 5}">${escapeHtml(shorten(row.message.replaceAll("\u200b", ""), narrow ? 36 : room))}</text>${names}`;
  }).join("");
  const height = 48 + Math.max(1, line) * step;
  return frame(narrow, full + 2, top + height + 1, describeZones(p), files + box("repository", G.picture.repository, 1, top, full, height) + (p.merging ? `<text class="quiet" x="${full - 11}" y="${top + 24}" text-anchor="end">${G.picture.merging}</text>` : "") +
    `<path class="line repository" d="${[...new Set(lines)].join("")}"/>${dots || `<text class="quiet" x="13" y="${top + 56}">${G.picture.emptyRepository}</text>`}`);
}

/** Says in words what the last action changed. */
export function describeGitChange(before: RepoState, now: RepoState, lines: string[]): string[] {
  const paths = (list: { path: string }[]) => list.map((f) => f.path);
  if (now.gitlab && before.gitlab) lines.push(...describeGitLabChange(before.gitlab, now.gitlab));
  const { remote } = now, had = new Set([...before.fetched, ...(before.remote?.commits ?? [])].map((c) => c.hash));
  const own = new Set([...before.commits, ...now.commits].map((c) => c.hash));
  const arrived = (remote?.commits ?? []).filter((c) => !had.has(c.hash)).reverse();
  const elsewhere = arrived.map((c) => fill(own.has(c.hash) ? G.change.pushed : G.change.teammate, { message: c.message }));
  if (now.repository && !before.repository) return [...lines, remote || now.gitlab ? fill(G.change.cloned, { name: remote?.name ?? PROJECT }) : G.change.repository, ...elsewhere];
  if (!now.repository || !before.repository) return lines;
  const earlier = before.branches?.list ?? [], has = now.branches?.list ?? [], missing = (a: typeof has, b: typeof has) => a.filter((x) => !b.some((o) => o.name === x.name));
  lines.push(...missing(has, earlier).map((b) => fill(G.change.branchNew, { name: b.name })), ...missing(earlier, has).map((b) => fill(G.change.branchGone, { name: b.name })));
  if (now.branches?.current && now.branches.current !== before.branches?.current) lines.push(fill(G.change.branch, { name: now.branches.current }));
  // After switching, the commits of the other branch are not new.
  const known = new Set([...before.commits, ...earlier.flatMap((b) => b.commits)].map((c) => c.hash));
  const fresh = now.commits.filter((c) => !known.has(c.hash));
  const branch = now.branches?.current, parents = (hash: string) => now.branches?.list.flatMap((b) => b.commits).find((c) => c.hash === hash)?.parents ?? [];
  // A merge brings commits to the current branch that another branch already had.
  if (branch && branch === before.branches?.current) {
    const joined = now.commits.filter((c) => known.has(c.hash) && !before.commits.some((b) => b.hash === c.hash));
    for (const c of joined.reverse()) lines.push(fill(G.change.joined, { message: c.message, branch }));
  }
  // `git reset` moves the branch back. After switching, the other commits still belong to their own branch.
  const gone = before.commits.filter((c) => !now.commits.some((n) => n.hash === c.hash)), still = new Set((now.branches?.list ?? []).flatMap((b) => b.commits).map((c) => c.hash));
  if (branch === before.branches?.current) for (const c of gone) if (!still.has(c.hash)) lines.push(fill(G.change.gone, { message: c.message }));
  for (const c of fresh.reverse()) lines.push(parents(c.hash).length > 1 ? fill(G.change.merge, { message: c.message }) : fill(remote?.commits.some((r) => r.hash === c.hash) && !elsewhere.length ? G.change.pulled : G.change.commit, { message: c.message, files: listWords(c.files) }));
  // From section 4 on the commits of a lesson have a type. This is only a reminder: the task is right without it.
  const typed = [...before.commits, ...earlier.flatMap((b) => b.commits)].some((c) => typeOf(c.message));
  if (typed) for (const c of fresh) if (!typeOf(c.message) && !writtenByGit(c.message)) lines.push(fill(G.change.untyped, { message: c.message }));
  const conflicts = (state: RepoState) => paths(state.working.filter((f) => f.status === "conflict"));
  const clash = conflicts(now).filter((f) => !conflicts(before).includes(f)), solved = conflicts(before).filter((f) => !conflicts(now).includes(f));
  if (clash.length) lines.push(fill(G.change.conflict, { files: listWords(clash) }));
  if (before.merging && !now.merging && !fresh.length) lines.push(G.change.stopped);
  else if (solved.length && now.merging) lines.push(fill(G.change.solved, { files: listWords(solved) }));
  const added = paths(now.staged).filter((f) => !paths(before.staged).includes(f));
  if (added.length) lines.push(fill(G.change.staged, { files: listWords(added) }));
  const edited = paths(now.working).filter((f) => !paths(before.working).includes(f) && !clash.includes(f));
  if (edited.length) lines.push(...edited.map((f) => fill(G.change.working, { files: f })));
  const removed = paths(before.staged).filter((f) => !paths(now.staged).includes(f));
  const brought = now.fetched.filter((c) => !before.fetched.some((b) => b.hash === c.hash));
  lines.push(...brought.reverse().map((c) => fill(G.change.fetched, { message: c.message })), ...elsewhere);
  if (removed.length && !fresh.length) lines.push(...removed.map((f) => fill(G.change.unstaged, { files: f })));
  const cleaned = paths(before.working).filter((f) => ![...paths(now.working), ...paths(now.staged)].includes(f));
  if (cleaned.length && !fresh.length && !before.merging) lines.push(...cleaned.map((f) => fill(G.change.cleaned, { files: f })));
  return lines;
}
