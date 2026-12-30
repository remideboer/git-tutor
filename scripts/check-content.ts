// Checks the lesson content: structure, help steps and simple language rules.
// This finds likely problems. It does not prove that a text is at level 2F.
import * as fs from "node:fs";
import * as path from "node:path";
import { loadCourse } from "../src/core/loader.ts";
import { T } from "../src/core/text.ts";

const MAX_WORDS = 15;
const DIFFICULT = [
  "middels", "teneinde", "derhalve", "echter", "tevens", "indien", "reeds", "omtrent", "betreffende", "uitvoering geven",
  "implementeren", "initialiseren", "genereren", "functionaliteit", "parameter", "argument", "repositories", "directory's",
  "fout", "onvoldoende", "simpelweg", "uiteraard", "vanzelfsprekend",
];
/** Terms that would replace a fixed English term. */
const VARIANTS = ["werkmap", "tussenstation", "vastleggen", "committen", "stagen", "klaarzetgebied", "opslagplaats"];

/** An instruction names the folder, box or window. The student should never have to guess what is meant. */
const IMPLICIT: [RegExp, string][] = [
  [/\bdeze map\b/i, "name the folder"], [/\b(?:eerste|tweede|derde) vak\b/i, "name the box"], [/^In de (?:terminal|editor)\./, "say where it is on the screen"],
];

const root = path.resolve(import.meta.dirname, "../lessons");
const { problems } = loadCourse(root);
const texts: { where: string; text: string }[] = [];

function collect(value: unknown, where: string): void {
  if (typeof value === "string") texts.push({ where, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => collect(v, `${where}.${i}`));
  else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      if (!["setup", "check", "when", "state", "after", "id", "message", "command", "write", "openFile", "line", "shell", "tree", "here", "learningGoals", "light", "dark", "output", "old", "new", "file", "newIn", "icon", "author", "svg"].includes(key)) collect(v, `${where}.${key}`);
    }
  }
}

const { parse } = await import("yaml");
for (const file of fs.readdirSync(root, { recursive: true, encoding: "utf8" })) {
  const full = path.join(root, file);
  if (file.endsWith(".md")) texts.push({ where: file, text: fs.readFileSync(full, "utf8") });
  if (file.endsWith(".yaml")) collect(parse(fs.readFileSync(full, "utf8")), file);
}
collect(T, "src/core/text.ts");
const { contributes } = JSON.parse(fs.readFileSync(path.resolve(root, "../package.json"), "utf8"));
collect({ commands: contributes.commands.map((c: { title: string }) => c.title), views: contributes.views.gitTutor.map((v: { name: string }) => v.name),
  viewsWelcome: contributes.viewsWelcome.map((w: { contents: string }) => w.contents.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")) }, "package.json");

let sentences = 0, words = 0;
for (const { where, text } of texts) {
  const plain = text.replace(/`([^`]*)`/g, (_, code: string) => (/^[\w.-]+$/.test(code) ? code.replaceAll(".", "") : "code"))
    .replace(/^#+ .*$/gm, "").replace(/^- /gm, "").replace(/[*"]/g, "");
  for (const sentence of plain.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)) {
    const count = sentence.split(/\s+/).length;
    sentences++; words += count;
    if (count > MAX_WORDS) problems.push(`${where}: ${count} words: ${sentence}`);
  }
  for (const word of [...DIFFICULT, ...VARIANTS]) {
    if (new RegExp(`\\b${word}\\b`, "i").test(plain)) problems.push(`${where}: avoid "${word}": ${plain.trim().slice(0, 80)}`);
  }
}
for (const { where, text } of texts) {
  for (const [pattern, advice] of IMPLICIT) if (pattern.test(text)) problems.push(`${where}: ${advice}: ${text.trim().slice(0, 80)}`);
}
for (const problem of problems) console.error(problem);
console.log(`${texts.length} texts, ${sentences} sentences, ${(words / sentences).toFixed(1)} words per sentence, ${problems.length} problem(s).`);
process.exitCode = problems.length ? 1 : 0;
