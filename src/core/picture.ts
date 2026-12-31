import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import type { Zone } from "./subject.ts";
import { fill, listWords, T } from "./text.ts";
import type { Compare, Picture, State } from "./types.ts";

export const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export const MAX_ROWS = 4;
export const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The same information as the picture, for screen readers and for students who prefer text. */
export const describePicture = (p: Picture): string[] =>
  p.tree ? describeTree(p) : p.boxes ? describeBoxes(p) : subject.picture.describe!(p);

/** Every picture exists in two shapes. The style sheet shows the narrow one in a narrow panel, so its text stays as large as the lesson. */
const shapes = (draw: (narrow: boolean) => string) => draw(false) + draw(true);
export const frame = (narrow: boolean, width: number, height: number, lines: string[], body: string) =>
  `<svg class="picture ${narrow ? "narrow" : "wide"}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(lines.join(" "))}">${body}</svg>`;
export const NARROW = 360;

export const renderPicture = (p: Picture): string =>
  shapes((narrow) => (p.tree ? renderTree(p, narrow) : p.boxes ? renderBoxes(p, narrow) : subject.picture.draw!(p, narrow)));

/** The boxes of a picture, in the fixed order of the zones. */
const zonesOf = (p: Picture): Zone[] => config.zones.filter((z) => z.id in p.boxes! || p.missing?.includes(z.id));

const describeBoxes = (p: Picture): string[] => zonesOf(p).map((z) => {
  const items = p.boxes![z.id] ?? [];
  return p.missing?.includes(z.id) ? fill(T.picture.altMissing, { box: z.title }) : fill(T.picture.altBox, { box: z.title, items: items.length ? listWords(items) : T.picture.empty });
});

/** One fixed colour per box, in every section, and always the name in the box. The boxes stand next to each other, or below each other in a narrow panel. */
function renderBoxes(p: Picture, narrow: boolean): string {
  const zones = zonesOf(p), gap = narrow ? 10 : 14, width = narrow ? NARROW : 200;
  const rows = zones.map((z) => Math.max(1, Math.min(p.boxes![z.id]?.length ?? 0, MAX_ROWS + 1)));
  const heights = rows.map((r) => 48 + (narrow ? r : Math.max(...rows)) * 32);
  let next = 0;
  const body = zones.map((z, i) => {
    const x = 1 + (narrow ? 0 : i * (width + gap)), y = narrow ? next : 0, off = p.missing?.includes(z.id), items = p.boxes![z.id] ?? [], shown = items.slice(0, MAX_ROWS);
    next += heights[i]! + gap;
    const chain = z.shape === "chain", left = x + (chain ? 38 : 22);
    const line = chain && shown.length > 1 ? `<path class="line ${z.id}" d="M${x + 22} ${y + 51}V${y + 51 + (shown.length - 1) * 32}"/>` : "";
    return `<rect class="zone ${off ? "off" : z.id}" x="${x}" y="${y + 1}" width="${width}" height="${heights[i]! - 2}" rx="6"/>` +
      `<text class="zone-name${off ? "" : ` ${z.id}`}" x="${x + 12}" y="${y + 24}">${escapeHtml(z.title)}</text>${line}` +
      (shown.length && !off ? "" : `<text class="quiet" x="${x + 12}" y="${y + 56}">${off ? T.picture.missing : T.picture.empty}</text>`) +
      (off ? [] : shown).map((item, row) => (chain ? `<circle class="commit ${z.id}" cx="${x + 22}" cy="${y + 51 + row * 32}" r="8"/>`
        : `<rect class="file ${z.id}" x="${x + 12}" y="${y + 38 + row * 32}" width="${width - 24}" height="26" rx="3"/>`) +
        `<text x="${left}" y="${y + 56 + row * 32}">${escapeHtml(shorten(item, narrow ? 38 : chain ? 20 : 22))}</text>`).join("") +
      (items.length > MAX_ROWS && !off ? `<text class="quiet" x="${x + 12}" y="${y + 56 + MAX_ROWS * 32}">${fill(T.picture.more, { n: items.length - MAX_ROWS })}</text>` : "");
  }).join("");
  return frame(narrow, narrow ? width + 2 : zones.length * (width + gap) - gap + 2, narrow ? next - gap : Math.max(...heights), describePicture(p), body);
}

/** Where the two versions are, in words, and the colour of each. */
const places = (c: Compare) => subject.comparePlaces?.(c) ??
  [{ title: c.oldTitle ?? T.picture.compareBefore, zone: c.oldIn ?? config.zones[0]!.id }, { title: c.newTitle ?? T.picture.compareAfter, zone: c.newIn ?? config.zones[0]!.id }];

export function describeCompare(c: Compare): string[] {
  const [was, is] = places(c), text = (list: string[]) => list.filter(Boolean).join("; ");
  const gone = c.old.filter((l) => !c.new.includes(l)), added = c.new.filter((l) => !c.old.includes(l));
  return [fill(T.picture.altOld, { place: was!.title, lines: text(c.old) }), fill(T.picture.altNew, { place: is!.title, lines: text(c.new) }),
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
    side(c.old, c.new, 1, 0, was!.zone, was!.title, "-") + side(c.new, c.old, narrow ? 1 : 1 + width + gap, narrow ? height + gap : 0, is!.zone, is!.title, "+") +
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

/** Folders have a tab on top, files are plain rectangles. The arrow with text points at the current folder. */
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
export function describeChange(before: State, now: State): string[] {
  const lines: string[] = [];
  const created = now.folders.filter((f) => !before.folders.includes(f)), gone = before.folders.filter((f) => !now.folders.includes(f));
  if (created.length) lines.push(fill(T.change.folder, { files: listWords(created) }));
  if (gone.length) lines.push(fill(T.change.folderGone, { files: listWords(gone) }));
  if (subject.describeChange) return subject.describeChange(before, now, lines);
  const had = before.workingFiles, has = now.workingFiles;
  for (const file of Object.keys(has)) if (had[file] !== has[file]) lines.push(fill(file in had ? T.change.fileChanged : T.change.file, { file }));
  for (const file of Object.keys(had)) if (!(file in has)) lines.push(fill(T.change.fileGone, { file }));
  return lines;
}
