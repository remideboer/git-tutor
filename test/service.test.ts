// The address and the token in VS Code, with a small imitation of VS Code and an imitated GitLab.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as path from "node:path";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { Sandbox } from "../src/core/sandbox.ts";
import { subject } from "../src/subject/index.ts";
import { G } from "../src/subject/text.ts";
import { GitLabServer } from "./gitlab-server.ts";
import { temporaryFolder } from "./helpers.ts";

const seen = { settings: {} as Record<string, string>, secrets: new Map<string, string>(), opened: [] as string[], asked: [] as any[], typed: [] as (string | undefined)[] };
(globalThis as any).vscodeService = {
  workspace: { getConfiguration: () => ({ get: (key: string) => seen.settings[key], update: async (key: string, value: string) => { seen.settings[key] = value; } }) },
  window: { showInputBox: async (options: object) => { seen.asked.push(options); return seen.typed.shift(); } },
  env: { openExternal: async (uri: string) => { seen.opened.push(uri); } }, Uri: { parse: (text: string) => text }, ConfigurationTarget: { Global: 1 },
};
registerHooks({
  resolve: (name, context, next) => name === "vscode"
    ? { url: `data:text/javascript,${encodeURIComponent(["workspace", "window", "env", "Uri", "ConfigurationTarget"].map((k) => `export const ${k} = globalThis.vscodeService.${k};`).join("\n"))}`, shortCircuit: true }
    : next(name, context),
});
const { ServiceLink } = await import("../src/vscode/service.ts");

test("the token is asked in a hidden box, checked first and saved only in the secret storage", async (t) => {
  const server = await GitLabServer.start();
  const sandbox = new Sandbox(path.join(temporaryFolder(), "sandbox"));
  await sandbox.create();
  const secrets = { get: async (key: string) => seen.secrets.get(key), store: async (key: string, value: string) => { seen.secrets.set(key, value); } };
  const link = new ServiceLink(subject.service!, secrets as any);
  // On Windows Node can crash when a process ends right after a fetch (nodejs/node#56645).
  t.after(async () => { link.dispose(); server.stop(); await wait(500); });
  await link.start(sandbox);
  await server.web({ token: "glpat-goed" });

  seen.typed = [undefined];
  assert.equal(await link.connect(), undefined, "a closed box changes nothing");
  assert.deepEqual(seen.settings, {});

  seen.typed = [server.address, "glpat-anders"];
  assert.deepEqual(await link.connect(), { refused: G.service.refused.rejected });
  assert.deepEqual(seen.settings, { [subject.service!.setting]: server.address });
  assert.equal(seen.secrets.size, 0);

  seen.typed = [" glpat-goed "];
  assert.deepEqual(await link.connect(), {});
  assert.deepEqual([...seen.secrets], [[`gitTutor.secret:${server.address}`, "glpat-goed"]]);
  assert.equal(seen.asked.at(-1).password, true);
  assert.ok(!JSON.stringify([seen.settings, sandbox.env, seen.opened]).includes("glpat-"));

  // A typing error in the address: the box comes back with the address in it.
  seen.settings[subject.service!.setting] = "http://127.0.0.1:1";
  seen.typed = [server.address];
  await link.open("tokens", undefined);
  assert.deepEqual([seen.asked.at(-1).value, seen.asked.at(-1).prompt], ["http://127.0.0.1:1", G.service.checkAddress]);
  assert.equal(seen.settings[subject.service!.setting], server.address);
  assert.ok(seen.opened[0]!.startsWith(`${server.address}/-/user_settings/personal_access_tokens`));
  seen.settings[subject.service!.setting] = "https://gitlab.andere-school.nl";
  assert.equal((await link.connection()).secret, undefined, "a token never goes to another address");

  // The button to change the address: the box holds the address of now, and comes back when there is no GitLab.
  seen.typed = [undefined];
  assert.equal(await link.changeAddress(), false);
  assert.deepEqual([seen.asked.at(-1).value, seen.asked.at(-1).prompt], ["https://gitlab.andere-school.nl", G.service.otherAddress]);
  seen.typed = ["http://127.0.0.1:1", `${server.address}/groep/project`];
  assert.equal(await link.changeAddress(), true);
  assert.equal(seen.asked.at(-1).prompt, G.service.checkAddress);
  assert.equal(seen.settings[subject.service!.setting], server.address);
  assert.equal((await link.connection()).secret, "glpat-goed");
  const validate = seen.asked[0].validateInput;
  assert.equal(validate("http://gitlab.school.nl"), G.service.wrongAddress);
  assert.equal(validate("https://gitlab.school.nl"), undefined);
});
