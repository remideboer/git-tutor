// Logic without a dependency on the VS Code API, so it can be tested directly.

export type Situation = "on" | "off";
export type Seen = "yes" | "no" | "unknown";

export type ModelOutcome =
  | { kind: "answer"; model: string; text: string }
  | { kind: "no-model" }
  | { kind: "error"; code: string; message: string };

export interface Round {
  situation: Situation;
  /** Effective values of github.copilot.enable, read after switching. */
  effective: { all: unknown; javascript: unknown };
  aiFeaturesDisabled: unknown;
  outcome: ModelOutcome;
  suggestionsSeen: Seen;
}

export type Rounds = Partial<Record<Situation, Round>>;

const GIT_COMMAND =
  /\bgit\s+(?:-\S+\s+)*(?:add|branch|checkout|cherry-pick|clone|commit|diff|fetch|init|log|merge|pull|push|rebase|reset|restore|revert|rm|show|stash|status|switch|tag)\b/i;

/** The Socratic help step must never hand over a ready-made command. */
export function containsGitCommand(text: string): boolean {
  return GIT_COMMAND.test(text.replace(/[`*]/g, ""));
}

export function countQuestions(text: string): number {
  return (text.match(/\?/g) ?? []).length;
}

export function settingApplied(round: Round): boolean {
  const expected = round.situation === "on";
  return round.effective.javascript === expected && round.effective.all === expected;
}

/** Draws only the conclusion that the collected rounds support. */
export function conclude(rounds: Rounds): string {
  const { on, off } = rounds;
  if (!off) return "Nog geen conclusie: voer ronde B uit.";
  if (!settingApplied(off)) {
    return "Geen conclusie: de instelling staat niet echt uit in deze workspace.";
  }
  if (off.outcome.kind === "answer") {
    const lm = "vscode.lm werkt terwijl github.copilot.enable uit staat.";
    if (off.suggestionsSeen === "yes") {
      return `${lm} Maar er verschenen nog steeds suggesties. De instelling is dus niet genoeg.`;
    }
    if (off.suggestionsSeen === "no" && on?.suggestionsSeen === "yes") {
      return `${lm} De suggesties waren zichtbaar in ronde A en weg in ronde B.`;
    }
    return `${lm} Of de suggesties echt verdwijnen, is hiermee nog niet aangetoond.`;
  }
  // A refusal, used-up quota or timeout says nothing about the setting itself.
  const unavailable = off.outcome.kind === "no-model" || off.outcome.code === "NotFound";
  if (!unavailable) {
    return "Geen conclusie: de aanvraag in ronde B mislukte door een andere oorzaak. Bekijk de fout en probeer ronde B opnieuw.";
  }
  if (on?.outcome.kind === "answer") {
    return "vscode.lm werkte in ronde A, maar niet in ronde B. De instelling lijkt het model te blokkeren.";
  }
  return "Geen conclusie: het model werkte ook niet in ronde A, of ronde A ontbreekt.";
}

function describeOutcome(outcome: ModelOutcome): string[] {
  switch (outcome.kind) {
    case "answer":
      return [
        `- Model: ${outcome.model}`,
        `- Antwoord: ${outcome.text.replace(/\s+/g, " ").trim()}`,
        `- Bevat een Git-commando: ${containsGitCommand(outcome.text) ? "ja" : "nee"}`,
        `- Aantal vragen: ${countQuestions(outcome.text)}`,
      ];
    case "no-model":
      return ["- Model: geen model beschikbaar"];
    case "error":
      return [`- Fout: ${outcome.code}: ${outcome.message}`];
  }
}

const SEEN_TEXT: Record<Seen, string> = { yes: "ja", no: "nee", unknown: "niet ingevuld" };

export function buildReport(rounds: Rounds, environment: string[]): string {
  const lines = ["# Resultaat Copilot-prototype", "", ...environment.map((line) => `- ${line}`)];
  for (const [round, title] of [
    [rounds.on, "Ronde A: suggesties aan"],
    [rounds.off, "Ronde B: suggesties uit"],
  ] as const) {
    lines.push("", `## ${title}`);
    if (!round) {
      lines.push("- Nog niet uitgevoerd");
      continue;
    }
    lines.push(
      `- github.copilot.enable: * = ${String(round.effective.all)}, javascript = ${String(round.effective.javascript)}`,
      `- chat.disableAIFeatures: ${String(round.aiFeaturesDisabled)}`,
      ...describeOutcome(round.outcome),
      `- Grijze suggesties gezien: ${SEEN_TEXT[round.suggestionsSeen]}`,
    );
  }
  lines.push("", "## Conclusie", conclude(rounds));
  return lines.join("\n");
}
