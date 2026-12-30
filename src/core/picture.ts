import type { RepoState } from "./git.ts";
import { fill, listWords, T } from "./text.ts";
import type { Picture } from "./types.ts";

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
  if (p.repository === false) return [fill(T.picture.altFiles, { files: names(p.working) }), T.picture.altNone];
  return [
    fill(T.picture.altWorking, { files: names(p.working) }),
    fill(T.picture.altStaged, { files: names(p.staged) }),
    p.commits?.length
      ? fill(T.picture.altCommits, { commits: p.commits.join("; ") })
      : `${fill(T.picture.altCommits, { commits: T.picture.emptyRepository })}`,
  ];
}

/** Files are always rectangles, commits always circles on a line. Boxes keep their place in every section. */
export function renderPicture(p: Picture): string {
  if (p.tree) return renderTree(p);
  const width = 172, gap = 14;
  const rows = Math.max(1, ...[p.working, p.staged, p.commits].map((l) => Math.min(l?.length ?? 0, MAX_ROWS + 1)));
  const height = 48 + rows * 32;
  const x = (i: number) => 1 + i * (width + gap);
  const missing = p.repository === false;
  const zone = (i: number, name: string, off: boolean) =>
    `<rect class="zone ${off ? "off" : ZONES[i]}" x="${x(i)}" y="1" width="${width}" height="${height - 2}" rx="6"/>` +
    `<text class="zone-name${off ? "" : ` ${ZONES[i]}`}" x="${x(i) + 12}" y="24">${name}</text>`;
  const note = (i: number, text: string) => `<text class="quiet" x="${x(i) + 12}" y="56">${text}</text>`;
  const rest = (i: number, list: string[]) => list.length > MAX_ROWS
    ? `<text class="quiet" x="${x(i) + 12}" y="${56 + MAX_ROWS * 32}">${fill(T.picture.more, { n: list.length - MAX_ROWS })}</text>` : "";
  const files = (i: number, list: string[]) => list.slice(0, MAX_ROWS).map((name, row) =>
    `<rect class="file ${ZONES[i]}" x="${x(i) + 12}" y="${38 + row * 32}" width="${width - 24}" height="26" rx="3"/>` +
    `<text x="${x(i) + 22}" y="${56 + row * 32}">${escapeHtml(shorten(name, 19))}</text>`).join("") + rest(i, list);
  const commits = (list: string[]) => {
    const shown = list.slice(0, MAX_ROWS);
    const line = shown.length > 1 ? `<path class="line repository" d="M${x(2) + 22} 51V${51 + (shown.length - 1) * 32}"/>` : "";
    return line + shown.map((message, row) =>
      `<circle class="commit repository" cx="${x(2) + 22}" cy="${51 + row * 32}" r="8"/>` +
      `<text x="${x(2) + 38}" y="${56 + row * 32}">${escapeHtml(shorten(message, 18))}</text>`).join("") + rest(2, list);
  };
  const working = p.working ?? [], staged = p.staged ?? [], history = p.commits ?? [];
  return `<svg class="picture" viewBox="0 0 ${3 * width + 2 * gap + 2} ${height + 1}" role="img" aria-label="${escapeHtml(describePicture(p).join(" "))}">` +
    zone(0, T.picture.working, false) + zone(1, T.picture.staged, missing) + zone(2, T.picture.repository, missing) +
    (working.length ? files(0, working) : note(0, T.picture.empty)) +
    (missing ? note(1, T.picture.none) + note(2, T.picture.none)
      : (staged.length ? files(1, staged) : note(1, T.picture.empty)) +
        (history.length ? commits(history) : note(2, T.picture.emptyRepository))) +
    "</svg>";
}

const ROOT = "oefenmap";
const nameOf = (item: string) => item.replace(/\/$/, "").split("/").at(-1)!;
const depthOf = (item: string) => item.replace(/\/$/, "").split("/").length;
/** The folder with the marker, or undefined when it is unknown or outside the practice folder. */
const folderHere = (p: Picture) => p.here === "." ? "" : p.tree!.find((item) => item === `${p.here}/`);

function describeTree(p: Picture): string[] {
  const lines = ["", ...p.tree!.filter((item) => item.endsWith("/"))].map((folder) => {
    const inside = p.tree!.filter((item) => item !== folder && item.startsWith(folder) && depthOf(item) === (folder ? depthOf(folder) : 0) + 1)
      .map((item) => (item.endsWith("/") ? fill(T.picture.folderName, { name: nameOf(item) }) : nameOf(item)));
    const name = folder ? nameOf(folder) : ROOT;
    return inside.length ? fill(T.picture.altFolder, { folder: name, files: listWords(inside) }) : fill(T.picture.altEmptyFolder, { folder: name });
  });
  const here = folderHere(p);
  return here === undefined ? lines : [...lines, fill(T.picture.altHere, { folder: here ? nameOf(here) : ROOT })];
}

/** Folders have a tab on top, files are plain rectangles as in the other picture. The arrow with text shows where the terminal is. */
function renderTree(p: Picture): string {
  const row = 34, indent = 34, width = 190, here = folderHere(p);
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
    return `${line}${shape}<text${at ? ' class="here"' : ""} x="${left + 12}" y="${y + 6}">${escapeHtml(shorten(item ? nameOf(item) : ROOT, 22))}</text>${marker}`;
  }).join("");
  return `<svg class="picture" viewBox="0 0 530 ${items.length * row + 8}" role="img" aria-label="${escapeHtml(describePicture(p).join(" "))}">${body}</svg>`;
}

/** Says in words what the last action changed. */
export function describeChange(before: RepoState, now: RepoState): string[] {
  const lines: string[] = [];
  const paths = (list: { path: string }[]) => list.map((f) => f.path);
  const created = now.folders.filter((f) => !before.folders.includes(f)), gone = before.folders.filter((f) => !now.folders.includes(f));
  if (created.length) lines.push(fill(T.change.folder, { files: listWords(created) }));
  if (gone.length) lines.push(fill(T.change.folderGone, { files: listWords(gone) }));
  if (now.repository && !before.repository) return [...lines, T.change.repository];
  if (!now.repository || !before.repository) return lines;
  const known = new Set(before.commits.map((c) => c.hash));
  const fresh = now.commits.filter((c) => !known.has(c.hash));
  for (const c of fresh.reverse()) lines.push(fill(T.change.commit, { message: c.message, files: listWords(c.files) }));
  const added = paths(now.staged).filter((f) => !paths(before.staged).includes(f));
  if (added.length) lines.push(fill(T.change.staged, { files: listWords(added) }));
  const edited = paths(now.working).filter((f) => !paths(before.working).includes(f));
  if (edited.length) lines.push(...edited.map((f) => fill(T.change.working, { files: f })));
  const removed = paths(before.staged).filter((f) => !paths(now.staged).includes(f));
  if (removed.length && !fresh.length) lines.push(...removed.map((f) => fill(T.change.unstaged, { files: f })));
  return lines;
}
