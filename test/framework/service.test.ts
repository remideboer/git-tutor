// A section on a website, with a small website of its own. The subject tests its real service itself.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import * as fs from "node:fs";
import { registerHooks } from "node:module";
import * as path from "node:path";
import { test } from "node:test";
import { loadCourse } from "../../src/core/loader.ts";
import { renderScreen } from "../../src/core/render.ts";
import { Sandbox } from "../../src/core/sandbox.ts";
import type { Service } from "../../src/core/subject.ts";
import { T } from "../../src/core/text.ts";
import type { Section, Task } from "../../src/core/types.ts";
import { config } from "../../src/subject/config.ts";
import { subject } from "../../src/subject/index.ts";
import { listen } from "../../src/vscode/secret-server.ts";
import { temporaryFolder } from "../helpers.ts";
import { course, files, les, Student } from "./fixture.ts";

const HOME = "https://werk.voorbeeld.nl", TYPO = "https://wrek.voorbeeld.nl";
let here: string | undefined, problem: ReturnType<Service["problem"]>;
const service: Service = {
  setting: "site.address",
  address: (text) => (/^https:\/\/[a-z.]+$/.test(text.trim()) ? text.trim() : undefined),
  pages: { taken: { button: "Open de taken", url: (address) => `${address}/taken` } },
  current: () => here,
  problem: () => problem,
  unreachable: async (address) => address === TYPO,
  refuse: async ({ secret }) => (secret === "goed" ? undefined : "Dit token werkt nog niet."),
  answer: (request, { secret }) => (request.includes("werk.voorbeeld.nl") && secret ? `password=${secret}\n` : ""),
  texts: { connect: "Vul je token in", address: "Adres van de website:", noAddress: "nog leeg", enterAddress: "Vul het adres in", changeAddress: "Verander het adres", askAddress: "Adres", otherAddress: "Ander adres", checkAddress: "Klopt het adres?", exampleAddress: HOME, wrongAddress: "Dit is geen adres.", askSecret: "Token", problem: "Geen verbinding" },
};
// The course of the subject is loaded already, so this changes nothing for other tests.
subject.service = service;

const named = (task: Task): Task => JSON.parse(JSON.stringify(task).replaceAll("week1", "week1{ronde}"));
const mkdir = named(les.practice.find((t) => t.id === "oefenen-mkdir")!);
mkdir.do = {
  ...mkdir.do, page: "taken", form: { title: "Nieuwe taak", rows: [{ name: "Titel", value: "Week{nummer}" }, { name: "Klaar", checked: true }], button: "Maak" },
  review: { when: mkdir.check!, waiting: "De opmerkingen komen later.", remarks: [{ file: "les.md", line: "# Les", text: "Waarom staat dit hier?" }] },
};
mkdir.demo = [{ explain: "Zo ziet het eruit.", picture: { here: ".", tree: ["voorbeeldmap/"] } }];
const section: Section = { ...les, service: true, practice: [mkdir] };
const website = { ...course, sections: [course.sections[0]!, { ...course.sections[1]!, section }] };
const start = async () => { const s = await new Student({ course: website }).start(); await s.goTo("oefenen-mkdir"); return s; };

test("work on a website stays, so a task that is done again uses other names", async () => {
  const s = await start(), { engine } = s;
  assert.match(renderScreen(engine), /week1<.*Week<\/span>/s);
  await s.type("mkdir vakken/taal/week1");
  assert.equal(engine.run.mode, "done");
  await engine.dispatch({ type: "restore" });
  assert.equal(engine.moment.notice, T.restoredService);
  assert.equal(engine.run.mode, "do");
  assert.match(renderScreen(engine), /week1-2<.*Week 2<\/span>/s);
  await s.type("mkdir vakken/taal/week1");
  assert.equal(engine.run.mode, "do", "the old name does not count");
  await s.type("mkdir vakken/taal/week1-2");
  assert.equal(engine.run.mode, "done");
});

test("a page, a form and a review stand with the instruction", async () => {
  const s = await start(), before = renderScreen(s.engine);
  assert.ok(before.includes("Open de taken") && before.includes("Nieuwe taak") && before.includes(T.formOn));
  assert.ok(before.includes("De opmerkingen komen later.") && !before.includes("Waarom staat dit hier?"));
});

test("a demonstration shows a picture and changes nothing", async () => {
  const s = await start(), { engine } = s, kept = path.join(s.sandbox.env.practiceDir, "eigen.md");
  await s.getStuck();
  fs.writeFileSync(kept, "x");
  await engine.dispatch({ type: "show" });
  assert.ok(renderScreen(engine).includes(T.demoIntroService.split(". ")[0]!));
  await engine.dispatch({ type: "demoNext" });
  assert.match(renderScreen(engine), /voorbeeldmap/);
  assert.ok(fs.existsSync(kept));
});

test("a lost connection gives the first step above the instruction", async () => {
  const s = await start();
  problem = { text: "Je token is verlopen.", firstStep: "Maak een nieuw token." };
  try {
    const html = renderScreen(s.engine);
    assert.ok(html.indexOf("Je token is verlopen.") > 0 && html.indexOf("Je token is verlopen.") < html.indexOf(`<dt>${T.what}`));
  } finally { problem = undefined; }
  await s.engine.dispatch({ type: "connected", refused: "Dit token werkt nog niet." });
  assert.match(renderScreen(s.engine), /Dit token werkt nog niet\./);
});

test("the address in use stands with the instruction, with a button to change it", async () => {
  mkdir.do.address = true;
  try {
    const s = await start(), empty = renderScreen(s.engine);
    assert.ok(empty.includes("nog leeg") && empty.includes("Vul het adres in") && !empty.includes("Verander het adres"));
    here = HOME;
    const filled = renderScreen(s.engine);
    assert.ok(filled.includes(HOME) && filled.includes("Verander het adres") && !filled.includes("nog leeg"));
  } finally { delete mkdir.do.address; here = undefined; }
});

test("the loader refuses an unknown page and a demonstration without a picture", () => {
  const root = path.join(temporaryFolder(), "lessons");
  fs.cpSync(files, root, { recursive: true });
  const at = path.join(root, "00-terminal", "onderdeel.yaml"), task = path.join(root, "00-terminal", "oefenen");
  fs.appendFileSync(at, "\nservice: true\n");
  const file = fs.readdirSync(task).map((f) => path.join(task, f)).find((f) => f.endsWith(".yaml") && fs.readFileSync(f, "utf8").includes("id: oefenen-mkdir"))!;
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/^do:\r?$/m, "do:\n  page: weg"));
  const found = loadCourse(root).problems.join("\n");
  assert.match(found, /use one of: taken/);
  assert.match(found, /needs a picture/);
  subject.service = undefined;
  try {
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("  page: weg", "  address: true"));
    assert.match(loadCourse(root).problems.join("\n"), /do\.address.*the subject has no service/);
  } finally { subject.service = service; }
});

/** Asks as a program in the practice terminal does. */
const ask = (variables: Record<string, string>, question: string) => new Promise<string>((resolve, reject) => {
  const child = execFile(variables.TUTOR_NODE!, [variables.TUTOR_HELPER!, "get"], { env: { ...process.env, ...variables } }, (error, out) => (error ? reject(error) : resolve(out)));
  child.stdin!.end(question);
});

test("a program in the terminal gets the secret only through the extension", async (t) => {
  const root = temporaryFolder();
  const server = await listen(root, "0123456789abcdef0123456789abcdef", async (request) => service.answer(request, { address: HOME, secret: "goed" }));
  t.after(() => server.stop());
  assert.equal(await ask(server.variables, "host=werk.voorbeeld.nl\n"), "password=goed\n");
  assert.equal(await ask(server.variables, "host=ergens.anders.nl\n"), "");
  assert.equal(await ask({ ...server.variables, TUTOR_PIPE: `${server.variables.TUTOR_PIPE}-weg` }, "host=werk.voorbeeld.nl\n"), "", "without the extension the program gets no answer and does not wait");
  assert.ok(!JSON.stringify(server.variables).includes("goed") && !fs.readFileSync(server.variables.TUTOR_HELPER!, "utf8").includes("goed"));
});

const seen = { settings: {} as Record<string, string>, secrets: new Map<string, string>(), opened: [] as string[], asked: [] as any[], typed: [] as (string | undefined)[] };
(globalThis as any).vscodeLink = {
  workspace: { getConfiguration: () => ({ get: (key: string) => seen.settings[key], update: async (key: string, value: string) => { seen.settings[key] = value; } }) },
  window: { showInputBox: async (options: object) => { seen.asked.push(options); return seen.typed.shift(); } },
  env: { openExternal: async (uri: string) => { seen.opened.push(uri); } }, Uri: { parse: (text: string) => text }, ConfigurationTarget: { Global: 1 },
};
registerHooks({
  resolve: (name, context, next) => name === "vscode"
    ? { url: `data:text/javascript,${encodeURIComponent(["workspace", "window", "env", "Uri", "ConfigurationTarget"].map((k) => `export const ${k} = globalThis.vscodeLink.${k};`).join("\n"))}`, shortCircuit: true }
    : next(name, context),
});

test("the secret is asked in a hidden box, checked first and kept per address", async (t) => {
  const { ServiceLink } = await import("../../src/vscode/service.ts");
  const sandbox = new Sandbox(path.join(temporaryFolder(), "sandbox"));
  await sandbox.create();
  const link = new ServiceLink(service, { get: async (key: string) => seen.secrets.get(key), store: async (key: string, value: string) => { seen.secrets.set(key, value); } } as any);
  t.after(() => link.dispose());
  await link.start(sandbox);
  assert.ok(sandbox.env.asking);
  seen.typed = [undefined];
  assert.equal(await link.connect(), undefined, "a closed box changes nothing");
  seen.typed = [HOME, "anders"];
  assert.deepEqual(await link.connect(), { refused: "Dit token werkt nog niet." });
  assert.equal(seen.secrets.size, 0);
  seen.typed = [" goed "];
  assert.deepEqual(await link.connect(), {});
  assert.deepEqual([...seen.secrets], [[`${config.id}.secret:${HOME}`, "goed"]]);
  assert.equal(seen.asked.at(-1).password, true);
  assert.deepEqual(seen.settings, { [service.setting]: HOME }, "the secret is not in a setting");
  seen.settings[service.setting] = TYPO;
  assert.equal((await link.connection()).secret, undefined, "a secret never goes to another address");
  seen.typed = [HOME];
  await link.open("taken", undefined);
  assert.equal(seen.asked.at(-1).value, TYPO, "a typing error can be corrected");
  assert.deepEqual(seen.opened, [`${HOME}/taken`]);
});

test("the address can be changed, and the box comes back when nothing answers there", async (t) => {
  const { ServiceLink } = await import("../../src/vscode/service.ts");
  const link = new ServiceLink(service, { get: async () => undefined, store: async () => {} } as any);
  t.after(() => link.dispose());
  seen.settings[service.setting] = HOME;
  seen.typed = [undefined];
  assert.equal(await link.changeAddress(), false);
  assert.deepEqual([seen.asked.at(-1).prompt, seen.asked.at(-1).value], ["Ander adres", HOME]);
  seen.typed = [TYPO, "https://nieuw.voorbeeld.nl"];
  assert.equal(await link.changeAddress(), true);
  assert.equal(seen.asked.at(-1).prompt, "Klopt het adres?");
  assert.equal(seen.settings[service.setting], "https://nieuw.voorbeeld.nl");
});

test("the folder of a pasted page is left out, unless the website itself stands in that folder", async (t) => {
  const { ServiceLink } = await import("../../src/vscode/service.ts");
  const root = "https://school.voorbeeld.nl", inFolder = `${root}/site`;
  for (const [home, typed] of [[root, `${root}/taken`], [inFolder, inFolder]]) {
    const link = new ServiceLink({
      ...service, address: (text, whole) => (whole ? text : new URL(text).origin), unreachable: async (address) => address !== home,
    }, { get: async () => undefined, store: async () => {} } as any);
    t.after(() => link.dispose());
    seen.settings = {};
    seen.typed = [typed];
    assert.equal(await link.changeAddress(), true);
    assert.equal(seen.settings[service.setting], home);
  }
});
