import type { RepoState } from "./git.ts";
import { fill, listWords, T } from "./text.ts";
import type { Compare, Picture } from "./types.ts";

export const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const MAX_ROWS = 4;
/** One fixed colour per box, in every section. The name in the box always says the same, so colour is never the only sign. */
const ZONES = ["working", "staged", "repository"] as const;
const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The same information as the picture, for screen readers and for students who prefer text. */
export function describePicture(p: Picture): string[] {
  if (p.tree) return describeTree(p);
  const names = (list: string[] | undefined) => (list?.length ? listWords(list) : T.picture.empty);
  if (p.branches) {
    const name = (branch: string) => (p.hidden?.includes(branch) ? T.picture.altHiddenBranch : branch);
    return [
      fill(T.picture.altWorking, { files: names(p.working) }), fill(T.picture.altStaged, { files: names(p.staged) }),
      ...Object.entries(p.branches).map(([branch, commits]) => fill(T.picture.altBranch, { name: name(branch), commits: commits.join("; ") })),
      ...(p.branch ? [fill(T.picture.altCurrent, { name: name(p.branch) })] : []),
    ].map((line) => line.replaceAll("\u200b", ""));
  }
  const remote = p.remote ? [fill(T.picture.altRemote, { commits: p.remote.length ? p.remote.join("; ") : T.picture.emptyRepository })] : [];
  if (p.repository === false) return p.remote ? [T.picture.altNoClone, ...remote] : [fill(T.picture.altFiles, { files: names(p.working) }), T.picture.altNone];
  return [
    fill(T.picture.altWorking, { files: names(p.working) }),
    fill(T.picture.altStaged, { files: names(p.staged) }),
    p.commits?.length
      ? fill(T.picture.altCommits, { commits: p.commits.map((c, i) => (p.hashes?.[i] ? `${p.hashes[i]} ${c}` : c)).join("; ") })
      : `${fill(T.picture.altCommits, { commits: T.picture.emptyRepository })}`,
    ...(p.fetched?.length ? [fill(T.picture.altFetched, { commits: p.fetched.join("; ") })] : []), ...remote,
  ];
}

/** Every picture exists in two shapes. The style sheet shows the narrow one in a narrow panel, so its text stays as large as the lesson. */
const shapes = (draw: (narrow: boolean) => string) => draw(false) + draw(true);
const frame = (narrow: boolean, width: number, height: number, lines: string[], body: string) =>
  `<svg class="picture ${narrow ? "narrow" : "wide"}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(lines.join(" "))}">${body}</svg>`;
const NARROW = 360;

/** Files are always rectangles, commits always circles on a line. The boxes keep their order in every section: next to each other, or below each other. */
export const renderPicture = (p: Picture): string => shapes((narrow) => (p.tree ? renderTree(p, narrow) : p.branches ? renderBranches(p, narrow) : renderZones(p, narrow)));

function renderZones(p: Picture, narrow: boolean): string {
  const gap = narrow ? 10 : 14, missing = p.repository === false;
  const working = p.working ?? [], staged = p.staged ?? [], fetched = p.fetched?.length ?? 0, history = [...(p.fetched ?? []), ...(p.commits ?? [])], lists = [working, staged, history];
  // With a hash in front of the message, the last box needs more room.
  const width = (i: number) => narrow ? NARROW : 172 + (i === 2 ? (p.hashes ? 84 : p.remote ? 48 : 0) : 0);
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
  const commits = (list: string[], open = fetched, left = x(2), top = y(2), max = narrow ? (p.hashes ? 30 : 39) : p.hashes ? 20 : p.remote ? 24 : 18) => {
    const shown = list.slice(0, MAX_ROWS);
    const line = shown.length > 1 ? `<path class="line repository" d="M${left + 22} ${top + 51}V${top + 51 + (shown.length - 1) * 32}"/>` : "";
    return line + shown.map((message, row) =>
      `<circle class="commit repository${row < open ? " fetched" : ""}" cx="${left + 22}" cy="${top + 51 + row * 32}" r="8"/>` +
      (p.hashes ? `<text class="hash" x="${left + 38}" y="${top + 56 + row * 32}">${escapeHtml(p.hashes[row] ?? "")}</text>` : "") +
      `<text x="${left + 38 + (p.hashes ? 68 : 0)}" y="${top + 56 + row * 32}">${escapeHtml(shorten(message, max))}</text>`).join("") +
      (list.length > MAX_ROWS ? `<text class="quiet" x="${left + 12}" y="${top + 56 + MAX_ROWS * 32}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "");
  };
  const right = x(narrow ? 0 : 2) + width(2), end = y(2) + height(2);
  // The remote is another repository in another place, so it has its own row and a double edge.
  const far = p.remote ?? [], farHeight = 48 + Math.max(1, Math.min(far.length, MAX_ROWS + 1)) * 32, farTop = end + 22;
  const farBox = p.remote ? `<rect class="zone repository" x="1" y="${farTop + 1}" width="${right - 1}" height="${farHeight - 2}" rx="6"/><rect class="zone repository edge" x="5" y="${farTop + 5}" width="${right - 9}" height="${farHeight - 10}" rx="4"/>` +
    `<text class="zone-name repository" x="16" y="${farTop + 26}">${T.picture.remote}</text>` +
    (far.length ? commits(far, 0, 4, farTop, narrow ? 38 : 60) : `<text class="quiet" x="16" y="${farTop + 56}">${T.picture.emptyRepository}</text>`) : "";
  const gone = missing && !!p.remote;
  return frame(narrow, right + 1, (p.remote ? farTop + farHeight : end) + 1, describePicture(p),
    zone(0, T.picture.working, gone) + zone(1, T.picture.staged, missing) + zone(2, T.picture.repository, missing) +
    (working.length ? files(0, working) : note(0, gone ? T.picture.none : T.picture.empty)) +
    (missing ? note(1, T.picture.none) + note(2, T.picture.none)
      : (staged.length ? files(1, staged) : note(1, T.picture.empty)) +
        (history.length ? commits(history) : note(2, T.picture.emptyRepository))) + farBox);
}

/** One row for every commit, newest first. A commit comes after all commits that build on it, with those of the first branch last. */
export function branchRows(branches: Record<string, string[]>): { message: string; lane: number; names: string[] }[] {
  const all = Object.entries(branches), lanes = new Map<string, number>();
  let count = 0;
  for (const [, commits] of all) {
    const own = commits.filter((c) => !lanes.has(c));
    for (const c of own) lanes.set(c, count);
    if (own.length) count++;
  }
  const rows: string[] = [], waits = (c: string) => all.some(([, list]) => { const at = list.indexOf(c); return at > 0 && !rows.includes(list[at - 1]!); });
  while (rows.length < lanes.size) {
    const next = [...all.slice(1), ...all.slice(0, 1)].map(([, list]) => list.find((c) => !rows.includes(c))).find((c) => c !== undefined && !waits(c));
    if (next === undefined) break;
    rows.push(next);
  }
  return rows.map((message) => ({ message, lane: lanes.get(message)!, names: all.filter(([, list]) => list[0] === message).map(([name]) => name) }));
}

/** The repository has its own row, with a line of commits for every branch. The name of a branch stands at its newest commit. */
function renderBranches(p: Picture, narrow: boolean): string {
  const gap = narrow ? 10 : 14, full = narrow ? NARROW : 530, half = narrow ? full : (full - gap) / 2, step = 32;
  const lists = [p.working ?? [], p.staged ?? []], size = (n: number) => 48 + Math.max(1, Math.min(n, MAX_ROWS + 1)) * step;
  const high = narrow ? lists.map((l) => size(l.length)) : lists.map(() => size(Math.max(...lists.map((l) => l.length))));
  const box = (kind: string, name: string, x: number, y: number, width: number, height: number) =>
    `<rect class="zone ${kind}" x="${x}" y="${y + 1}" width="${width}" height="${height - 2}" rx="6"/><text class="zone-name ${kind}" x="${x + 12}" y="${y + 24}">${name}</text>`;
  const files = lists.map((list, i) => {
    const x = 1 + (narrow || !i ? 0 : half + gap), y = narrow && i ? high[0]! + gap : 0, kind = ZONES[i]!;
    const items = list.slice(0, MAX_ROWS).map((name, row) => `<rect class="file ${kind}" x="${x + 12}" y="${y + 38 + row * step}" width="${half - 24}" height="26" rx="3"/><text x="${x + 22}" y="${y + 56 + row * step}">${escapeHtml(shorten(name, narrow ? 40 : 30))}</text>`).join("");
    const rest = list.length > MAX_ROWS ? `<text class="quiet" x="${x + 12}" y="${y + 56 + MAX_ROWS * step}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "";
    return box(kind, T.picture[kind as "working"], x, y, half, high[i]!) + (items || `<text class="quiet" x="${x + 12}" y="${y + 56}">${T.picture.empty}</text>`) + rest;
  }).join("");
  const top = narrow ? high[0]! + high[1]! + 2 * gap : high[0]! + gap, rows = branchRows(p.branches!), lane = 24;
  const left = 23, text = left + Math.max(0, ...rows.map((r) => r.lane)) * lane + 18, side = narrow ? text : Math.max(text + 160, 250);
  // In the narrow shape the names stand below the message, otherwise behind it. More names stand below each other.
  let line = 0;
  const places = rows.map((row) => { const at = line; line += narrow ? 1 + row.names.length : Math.max(1, row.names.length); return at; });
  const y = (i: number) => top + 51 + places[i]! * step, x = (i: number) => left + rows[i]!.lane * lane;
  const lines = Object.values(p.branches!).flatMap((commits) => commits.slice(1).map((older, n) => {
    const from = rows.findIndex((r) => r.message === commits[n]), to = rows.findIndex((r) => r.message === older);
    return x(from) === x(to) ? `M${x(from)} ${y(from)}V${y(to)}` : `M${x(from)} ${y(from)}V${y(to) - 26}L${x(to)} ${y(to)}`;
  }));
  const dots = rows.map((row, i) => {
    const names = row.names.map((name, n) => {
      const label = p.hidden?.includes(name) ? T.picture.hidden : shorten(name, 16), current = name === p.branch, width = label.length * 8 + 22, at = y(i) + (n + (narrow ? 1 : 0)) * step;
      return `<rect class="branch-name${current ? " here" : ""}" x="${side}" y="${at - 13}" width="${width}" height="26" rx="13"/><text${current ? ' class="here"' : ""} x="${side + width / 2}" y="${at + 5}" text-anchor="middle">${escapeHtml(label)}</text>` +
        (current ? `<path class="arrow" d="M${side + width + 30} ${at}H${side + width + 7}M${side + width + 14} ${at - 7}L${side + width + 7} ${at}L${side + width + 14} ${at + 7}"/><text class="here" x="${side + width + 37}" y="${at + 5}">${T.picture.current}</text>` : "");
    }).join("");
    return `<circle class="commit repository" cx="${x(i)}" cy="${y(i)}" r="8"/><text x="${text}" y="${y(i) + 5}">${escapeHtml(shorten(row.message.replaceAll("\u200b", ""), narrow ? 36 : 24))}</text>${names}`;
  }).join("");
  const height = 48 + Math.max(1, line) * step;
  return frame(narrow, full + 2, top + height + 1, describePicture(p), files + box("repository", T.picture.repository, 1, top, full, height) +
    `<path class="line repository" d="${[...new Set(lines)].join("")}"/>${dots || `<text class="quiet" x="13" y="${top + 56}">${T.picture.emptyRepository}</text>`}`);
}

/** Where the two versions are, in words. */
const places = (c: Compare): [string, string] => c.newIn === "repository" ? [T.picture.compareBefore, T.picture.compareAfter]
  : [T.picture.compareCommit, c.newIn === "staged" ? T.picture.compareStaged : T.picture.compareWorking];

export function describeCompare(c: Compare): string[] {
  const [was, is] = places(c), text = (list: string[]) => list.filter(Boolean).join("; ");
  const gone = c.old.filter((l) => !c.new.includes(l)), added = c.new.filter((l) => !c.old.includes(l));
  return [fill(T.picture.altOld, { place: was, lines: text(c.old) }), fill(T.picture.altNew, { place: is, lines: text(c.new) }),
    ...gone.map((l) => fill(T.picture.altGone, { lines: l })), ...added.map((l) => fill(T.picture.altAdded, { lines: l }))];
}

/** Two versions of a file: next to each other, or below each other. A line that differs has a sign and an edge, as in the output of `git diff`. */
export const renderCompare = (c: Compare): string => shapes((narrow) => compareShape(c, narrow));

function compareShape(c: Compare, narrow: boolean): string {
  const width = narrow ? NARROW : 262, gap = 40, row = 28, rows = Math.max(c.old.length, c.new.length), height = 46 + rows * row, [was, is] = places(c);
  const side = (lines: string[], others: string[], x: number, top: number, zone: string, name: string, sign: string) =>
    `<rect class="zone ${zone}" x="${x}" y="${top + 1}" width="${width}" height="${height - 2}" rx="6"/><text class="zone-name ${zone}" x="${x + 12}" y="${top + 24}">${name}</text>` +
    lines.map((line, i) => {
      const y = top + 38 + i * row, differs = !others.includes(line);
      return (differs ? `<rect class="file ${zone}" x="${x + 10}" y="${y}" width="${width - 20}" height="24" rx="3"/><text class="sign" x="${x + 19}" y="${y + 17}">${sign}</text>` : "") +
        `<text class="code" x="${x + 36}" y="${y + 17}">${escapeHtml(shorten(line, narrow ? 38 : 26))}</text>`;
    }).join("");
  const middle = height / 2, left = width + 9, right = width + gap - 7, centre = width / 2, end = height + gap - 7;
  const arrow = narrow ? `M${centre} ${height + 7}V${end}M${centre - 7} ${end - 8}L${centre} ${end}L${centre + 7} ${end - 8}`
    : `M${left} ${middle}H${right}M${right - 8} ${middle - 7}L${right} ${middle}L${right - 8} ${middle + 7}`;
  return frame(narrow, narrow ? width + 2 : 2 * width + gap + 2, narrow ? 2 * height + gap : height, describeCompare(c),
    side(c.old, c.new, 1, 0, "repository", was, "-") + side(c.new, c.old, narrow ? 1 : 1 + width + gap, narrow ? height + gap : 0, c.newIn, is, "+") +
    `<path class="arrow" d="${arrow}"/>`);
}

const ROOT = "oefenmap";
const nameOf = (item: string) => item.replace(/\/$/, "").split("/").at(-1)!;
const depthOf = (item: string) => item.replace(/\/$/, "").split("/").length;
/** The folder with the marker, or undefined when it is unknown or outside the practice folder. */
const folderHere = (p: Picture) => p.here === "." ? "" : p.tree!.find((item) => item === `${p.here}/`);

function describeTree(p: Picture): string[] {
  const lines = ["", ...p.tree!.filter((item) => item.endsWith("/"))].map((folder) => {
    const inside = p.tree!.filter((item) => item !== folder && item.startsWith(folder) && depthOf(item) === (folder ? depthOf(folder) : 0) + 1)
      .map((item) => (item.endsWith("/") ? fill(T.picture.folderName, { name: nameOf(item) }) : p.hidden?.includes(item) ? T.picture.altHidden : nameOf(item)));
    const name = folder ? nameOf(folder) : ROOT;
    return inside.length ? fill(T.picture.altFolder, { folder: name, files: listWords(inside) }) : fill(T.picture.altEmptyFolder, { folder: name });
  });
  const here = folderHere(p);
  return here === undefined ? lines : [...lines, fill(T.picture.altHere, { folder: here ? nameOf(here) : ROOT })];
}

/** Folders have a tab on top, files are plain rectangles as in the other picture. The arrow with text points at the current folder. */
function renderTree(p: Picture, narrow: boolean): string {
  const row = 34, indent = narrow ? 24 : 34, width = narrow ? 150 : 190, here = folderHere(p);
  const items = ["", ...p.tree!];
  const x = (item: string) => 2 + (item ? depthOf(item) : 0) * indent;
  const middle = (i: number) => 24 + i * row;
  const body = items.map((item, i) => {
    const folder = item === "" || item.endsWith("/"), left = x(item), y = middle(i), at = folder && item === here;
    const parent = items.indexOf(item.replace(/[^/]+\/?$/, ""));
    const line = item === "" ? "" : `<path class="branch" d="M${left - indent + 14} ${middle(parent) + 13}V${y}H${left}"/>`;
    const shape = folder
      ? `<path class="folder${at ? " here" : ""}" d="M${left} ${y + 13}V${y - 17}H${left + 34}L${left + 40} ${y - 11}H${left + width}V${y + 13}Z"/>`
      : `<rect class="file plain" x="${left}" y="${y - 12}" width="${width}" height="25" rx="3"/>`;
    const marker = at ? `<path class="arrow" d="M${left + width + 34} ${y + 1}H${left + width + 8}M${left + width + 15} ${y - 6}L${left + width + 8} ${y + 1}L${left + width + 15} ${y + 8}"/>` +
      `<text class="here" x="${left + width + 42}" y="${y + 6}">${T.picture.here}</text>` : "";
    return `${line}${shape}<text${at ? ' class="here"' : ""} x="${left + 12}" y="${y + 6}">${escapeHtml(shorten(p.hidden?.includes(item) ? T.picture.hidden : item ? nameOf(item) : ROOT, narrow ? 17 : 22))}</text>${marker}`;
  }).join("");
  return frame(narrow, narrow ? NARROW : 530, items.length * row + 8, describePicture(p), body);
}

/** Says in words what the last action changed. */
export function describeChange(before: RepoState, now: RepoState): string[] {
  const lines: string[] = [];
  const paths = (list: { path: string }[]) => list.map((f) => f.path);
  const created = now.folders.filter((f) => !before.folders.includes(f)), gone = before.folders.filter((f) => !now.folders.includes(f));
  if (created.length) lines.push(fill(T.change.folder, { files: listWords(created) }));
  if (gone.length) lines.push(fill(T.change.folderGone, { files: listWords(gone) }));
  const { remote } = now, had = new Set([...before.fetched, ...(before.remote?.commits ?? [])].map((c) => c.hash));
  const own = new Set([...before.commits, ...now.commits].map((c) => c.hash));
  const arrived = (remote?.commits ?? []).filter((c) => !had.has(c.hash)).reverse();
  const elsewhere = arrived.map((c) => fill(own.has(c.hash) ? T.change.pushed : T.change.teammate, { message: c.message }));
  if (now.repository && !before.repository) return [...lines, remote ? fill(T.change.cloned, { name: remote.name }) : T.change.repository, ...elsewhere];
  if (!now.repository || !before.repository) return lines;
  const earlier = before.branches?.list ?? [], has = now.branches?.list ?? [], missing = (a: typeof has, b: typeof has) => a.filter((x) => !b.some((o) => o.name === x.name));
  lines.push(...missing(has, earlier).map((b) => fill(T.change.branchNew, { name: b.name })), ...missing(earlier, has).map((b) => fill(T.change.branchGone, { name: b.name })));
  if (now.branches?.current && now.branches.current !== before.branches?.current) lines.push(fill(T.change.branch, { name: now.branches.current }));
  // After switching, the commits of the other branch are not new.
  const known = new Set([...before.commits, ...earlier.flatMap((b) => b.commits)].map((c) => c.hash));
  const fresh = now.commits.filter((c) => !known.has(c.hash));
  for (const c of fresh.reverse()) lines.push(fill(remote?.commits.some((r) => r.hash === c.hash) && !elsewhere.length ? T.change.pulled : T.change.commit, { message: c.message, files: listWords(c.files) }));
  const added = paths(now.staged).filter((f) => !paths(before.staged).includes(f));
  if (added.length) lines.push(fill(T.change.staged, { files: listWords(added) }));
  const edited = paths(now.working).filter((f) => !paths(before.working).includes(f));
  if (edited.length) lines.push(...edited.map((f) => fill(T.change.working, { files: f })));
  const removed = paths(before.staged).filter((f) => !paths(now.staged).includes(f));
  const brought = now.fetched.filter((c) => !before.fetched.some((b) => b.hash === c.hash));
  lines.push(...brought.reverse().map((c) => fill(T.change.fetched, { message: c.message })), ...elsewhere);
  if (removed.length && !fresh.length) lines.push(...removed.map((f) => fill(T.change.unstaged, { files: f })));
  return lines;
}
