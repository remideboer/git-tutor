// Checks the lesson content: structure, help steps and simple language rules.
// This finds likely problems. It does not prove that a text is at level 2F.
import * as fs from "node:fs";
import * as path from "node:path";
import { loadCourse } from "../src/core/loader.ts";
import { T } from "../src/core/text.ts";
import { config } from "../src/subject/config.ts";
import * as own from "../src/subject/text.ts";

const MAX_WORDS = 15;
const DIFFICULT = [
  "middels", "teneinde", "derhalve", "echter", "tevens", "indien", "reeds", "omtrent", "betreffende", "uitvoering geven",
  "implementeren", "initialiseren", "genereren", "functionaliteit", "parameter", "argument", "directory's",
  "fout", "onvoldoende", "simpelweg", "uiteraard", "vanzelfsprekend",
];
/** Words that would replace a fixed term. */
const VARIANTS = ["tekening", "plaatje", "werkmap", ...config.avoidWords];
const PROGRAMS = [...config.programs, "pwd", "ls", "cd", "mkdir"].join("|"), THINGS = [...config.notAPerson, "terminal", "commando", "computer", "afbeelding"].join("|");

/** An instruction names the folder, box or window. The student should never have to guess what is meant. */
const IMPLICIT: [RegExp, string][] = [
  [/\bgeen tekst\b/i, "say what the student does see, and where"], [/\bdeze map\b/i, "name the folder"], [/\b(?:eerste|tweede|derde) vak\b/i, "name the box"], [/^In de (?:terminal|editor)\./, "say where it is on the screen"],
];

/** Some students take every word literally. A program does not speak, know or want, and "kies" needs visible options. */
const FIGURATIVE: [RegExp, string][] = [
  [/\b(?:zegt|vertelt)\b/i, "a text, program or picture does not speak: say what is written and where"],
  [new RegExp(`\\b(?:${THINGS}) (?:weet|wil|denkt|vraagt|kent|kende|wacht|ziet|antwoordt|houdt|merkt|volgt|kijkt|koos|kiest)\\b`, "i"), "a program is not a person: say what it does or shows"],
  [new RegExp(`\\b(?:weet|wist|vraag aan|antwoord van) (?:de )?(?:${THINGS})\\b`, "i"), "a program is not a person: say what it does or shows"],
  [/\bkies zelf\b/i, "\"kies\" needs visible options: use \"bedenk\""],
  [/\b(?:door (?:je )?mappen lopen|erheen|(?<!pijl )omhoog)\b/i, "say to which folder the student goes"],
  [/\b(?:je|ik) (?:\w+ )?(?:bent|ben|was) (?:\w+ )?in\b|\b(?:ben|was) (?:je|ik)\b[^.?!]*\bin\b|\bwaarin (?:je|ik) (?:nu )?(?:bent|ben|was)\b|\bwaar je bent\b|\bin welke map (?:je|ik|ben|is de terminal)\b|\bterminal (?:is|gaat|staat) (?:\w+ )?(?:in|naar)\b|\bje bent hier\b|\bwerkmap\b/i, "use the fixed term \"de huidige map\""],
];

/** A sentence names the sign or the command itself. "De punt betekent" makes the student search the page for the point. */
const FAR: [RegExp, string][] = [
  [/(?:^|[.:?!]\s+|- )(?:De|Het|Die|Dat|Deze|Dit) (?:twee |drie )?(?:dubbele )?(?:punt(?:en|jes)?|streepjes?|letters?|haakjes?|tekens?) (?:en de `[^`]+` )?(?:betekent|betekenen|staat|staan)\b/, "name the text that holds the sign: \"De punt in `.git` betekent\""],
  [/(?:^|[.:?!]\s+|- )(?:Hieronder|Daaronder|Daarachter|Daarvoor|Daarboven) (?:staat|staan)\b/, "name the line or the word: \"Achter `modified:` staat\""],
  [/\b(?:uit|in|van) stap \d|\b(?:het|je|dat) (?:eerste|tweede|derde) commando\b|\bcommando uit het voorbeeld\b/i, "name the command itself, not its place in another part"],
];

const root = path.resolve(import.meta.dirname, "../lessons");
const { problems, course } = loadCourse(root);

// The first time a command or option is the new concept, the text tells where its name comes from.
// The name of a program of the subject is explained in the introduction.
const named = new Set(config.programs);
for (const task of course.sections.flatMap(({ section: s }) => (s ? [...s.explanation, ...s.practice] : []))) {
  for (const [, code] of (task.newConcept ?? "").matchAll(new RegExp(`\`((?:${PROGRAMS})\\b[^\`]*)\``, "g"))) {
    for (const word of code!.split(" ").filter((w) => /^(?:--?)?[a-z]+$/.test(w) && !named.has(w))) {
      named.add(word);
      const told = new RegExp(`\`${word}\` (?:komt van|is Engels voor|betekent)|\\*\\*${word}\\*\\*`).test((task.text ?? "").split("## Meer weten")[0]!);
      if (!told) problems.push(`${task.id}: tell in the text where the name \`${word}\` comes from`);
    }
  }
}
const texts: { where: string; text: string }[] = [];

function collect(value: unknown, where: string): void {
  if (typeof value === "string") texts.push({ where, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => collect(v, `${where}.${i}`));
  else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      if (!["setup", "check", "when", "state", "after", "id", "message", "program", "verb", "command", "write", "openFile", "terminal", "line", "shell", "tree", "here", "hide", "folder", "visited", "ran", "answer", "learningGoals", "light", "dark", "output", "example", "old", "new", "file", "oldIn", "newIn", "icon", "author", "svg"].includes(key)) collect(v, `${where}.${key}`);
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
collect(Object.values(own), "src/subject/text.ts");
const { contributes } = JSON.parse(fs.readFileSync(path.resolve(root, "../package.json"), "utf8"));
collect({ commands: contributes.commands.map((c: { title: string }) => c.title), views: contributes.views[config.id].map((v: { name: string }) => v.name),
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
  for (const [pattern, advice] of [...IMPLICIT, ...FIGURATIVE, ...FAR]) if (pattern.test(text)) problems.push(`${where}: ${advice}: ${text.trim().slice(0, 80)}`);
}
// Example output is exactly what the student sees. Some tools write "..." themselves.
for (const task of course.sections.flatMap(({ section: s }) => (s ? [...s.explanation, ...s.practice, ...s.challenges] : []))) {
  for (const line of [...(task.explainOutput ?? []).map((l) => l.line ?? ""), ...(task.example ?? []).map((x) => x.text)]) {
    if (config.outputExceptions.reduce((text, own) => text.replace(own, ""), line).includes("...")) problems.push(`${task.id}: no "..." in example output: ${line}`);
  }
}
for (const problem of problems) console.error(problem);
console.log(`${texts.length} texts, ${sentences} sentences, ${(words / sentences).toFixed(1)} words per sentence, ${problems.length} problem(s).`);
process.exitCode = problems.length ? 1 : 0;
