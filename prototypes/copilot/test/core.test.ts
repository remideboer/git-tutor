import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReport, conclude, containsGitCommand, type Round, type Seen, type Situation } from "../src/core.ts";

const round = (situation: Situation, seen: Seen, extra: Partial<Round> = {}): Round => ({
  situation,
  effective: { all: situation === "on", javascript: situation === "on" },
  aiFeaturesDisabled: false,
  outcome: { kind: "answer", model: "copilot/x", text: "Welke versie komt van jouw branch?" },
  suggestionsSeen: seen,
  ...extra,
});

test("recognises ready-made Git commands", () => {
  assert.ok(containsGitCommand("Typ `git commit -m x`"));
  assert.ok(containsGitCommand("Gebruik **git** `add` ."));
  assert.ok(containsGitCommand("git --no-pager log"));
  assert.ok(!containsGitCommand("Wat laat Git je zien in dit bestand?"));
});

test("confirms only with a baseline and a visible difference", () => {
  assert.match(conclude({ on: round("on", "yes"), off: round("off", "no") }), /weg in ronde B/);
  assert.match(conclude({ off: round("off", "no") }), /nog niet aangetoond/);
  assert.match(conclude({ on: round("on", "yes"), off: round("off", "yes") }), /niet genoeg/);
});

test("draws no conclusion when the setting was not applied", () => {
  const off = round("off", "no", { effective: { all: false, javascript: true } });
  assert.match(conclude({ on: round("on", "yes"), off }), /^Geen conclusie/);
});

test("separates a blocked model from an unavailable model", () => {
  const off = round("off", "no", { outcome: { kind: "no-model" } });
  assert.match(conclude({ on: round("on", "yes"), off }), /blokkeren/);
  assert.match(conclude({ on: round("on", "no", { outcome: { kind: "no-model" } }), off }), /^Geen conclusie/);
});

test("reports missing rounds", () => {
  assert.match(buildReport({}, ["VS Code"]), /Nog niet uitgevoerd/);
});

test("does not blame the setting for refused consent or used-up quota", () => {
  for (const code of ["NoPermissions", "Blocked", "Timeout"]) {
    const off = round("off", "no", { outcome: { kind: "error", code, message: "" } });
    assert.match(conclude({ on: round("on", "yes"), off }), /andere oorzaak/);
  }
});
