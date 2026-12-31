import { config } from "../subject/config.ts";
import { evaluate } from "./checks.ts";
import type { Command, ErrorRule, State } from "./types.ts";

export const isKnownWord = (word: string) => config.knownWords.includes(word);

export interface Explanation { id: string; meaning: string; firstStep: string; expected?: true }

/** Finds the first matching rule. The last rule in the lesson content matches every failure. */
export function explainError(rules: ErrorRule[], command: Command, state: State): Explanation | undefined {
  for (const rule of rules) {
    if (rule.noArguments ? command.args.length > 0 : command.exit === 0) continue;
    if (rule.minArguments && command.args.length < rule.minArguments) continue;
    if (rule.program && rule.program !== command.program) continue;
    if (rule.verb && rule.verb !== command.verb) continue;
    if (rule.unknownVerb && isKnownWord(command.verb)) continue;
    if (rule.message && !command.messages.some((m) => m.includes(rule.message!))) continue;
    if (rule.state && !evaluate(rule.state, state, 0)) continue;
    const fill = (text: string) => text.replaceAll("{verb}", command.verb);
    return { id: rule.id, meaning: fill(rule.meaning), firstStep: fill(rule.firstStep), ...(rule.expected ? { expected: true } : {}) };
  }
  return undefined;
}

/** Splits what the student typed, for a tool without its own log. Another program than those of the subject gives nothing. */
export function toCommand(line: string, exit: number, output: string): Command | undefined {
  const words = [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
  const [program = "", verb = "", ...args] = words;
  const name = program.toLowerCase().replace(/^.*[\\/]/, "").replace(/\.exe$/, "");
  return config.programs.includes(name) ? { program: name, verb, args, exit, messages: exit === 0 ? [] : [output] } : undefined;
}
