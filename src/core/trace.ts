import { evaluate } from "./checks.ts";
import type { RepoState } from "./git.ts";
import type { GitErrorRule } from "./types.ts";

export interface GitCommand { verb: string; args: string[]; exit: number; messages: string[] }

/** Called by shell prompts and tools, not typed by a beginner. */
const BACKGROUND = new Set([
  "rev-parse", "config", "symbolic-ref", "describe", "for-each-ref", "diff-index", "diff-files", "ls-files",
  "rev-list", "name-rev", "update-index", "cat-file", "hash-object", "var", "version",
]);
const KNOWN = new Set([
  "add", "branch", "checkout", "cherry-pick", "clone", "commit", "diff", "fetch", "help", "init", "log", "merge",
  "mv", "pull", "push", "rebase", "remote", "reset", "restore", "revert", "rm", "show", "stash", "status", "switch", "tag",
]);

/** These only show something. A long text stays open in the terminal, and Git ends the command only when it is closed. */
const LOOKING = new Set(["status", "diff", "log", "show"]);
/** `git branch` without a name shows the branches. With a name it makes one. */
const looks = (verb: string, args: string[]) => LOOKING.has(verb) || (verb === "branch" && args.every((a) => a.startsWith("-")));

/** Reads the log that Git itself writes (GIT_TRACE2_EVENT), piece by piece. */
export class TraceReader {
  private rest = "";
  private open = new Map<string, { argv: string[]; messages: string[] }>();
  private began: GitCommand[] = [];

  push(chunk: string): GitCommand[] {
    const lines = (this.rest + chunk).split("\n");
    this.rest = lines.pop() ?? "";
    const finished: GitCommand[] = [];
    for (const line of lines) {
      let event: { event?: string; sid?: string; argv?: string[]; fmt?: string; code?: number };
      try { event = JSON.parse(line); } catch { continue; }
      const sid = event.sid ?? "";
      if (sid.includes("/")) continue; // child process of another Git command
      if (event.event === "start") {
        const [, verb = "", ...args] = event.argv ?? [];
        this.open.set(sid, { argv: event.argv ?? [], messages: [] });
        if (looks(verb, args) && !args.some((a) => a.startsWith("--porcelain"))) this.began.push({ verb, args, exit: 0, messages: [] });
      }
      const current = this.open.get(sid);
      if (!current) continue;
      if (event.event === "error") current.messages.push(event.fmt ?? "");
      if (event.event === "exit") {
        this.open.delete(sid);
        const args = current.argv.slice(1);
        const verb = args[0] ?? "";
        if (!verb || verb.startsWith("-") || BACKGROUND.has(verb)) continue;
        if (args.some((a) => a.startsWith("--porcelain"))) continue;
        finished.push({ verb, args: args.slice(1), exit: event.code ?? 0, messages: current.messages });
      }
    }
    return finished;
  }

  /** The commands that began to show something since the last call. */
  takeLooking(): GitCommand[] { return this.began.splice(0); }
}

export const isKnownVerb = (verb: string) => KNOWN.has(verb);

export interface Explanation { id: string; meaning: string; firstStep: string }

/** Finds the first matching rule. The last rule in the lesson content matches every failure. */
export function explainError(rules: GitErrorRule[], command: GitCommand, state: RepoState): Explanation | undefined {
  for (const rule of rules) {
    if (rule.noArguments ? command.args.length > 0 : command.exit === 0) continue;
    if (rule.minArguments && command.args.length < rule.minArguments) continue;
    if (rule.verb && rule.verb !== command.verb) continue;
    if (rule.unknownVerb && isKnownVerb(command.verb)) continue;
    if (rule.message && !command.messages.some((m) => m.includes(rule.message!))) continue;
    if (rule.state && !evaluate(rule.state, state, 0)) continue;
    const fill = (text: string) => text.replaceAll("{verb}", command.verb);
    return { id: rule.id, meaning: fill(rule.meaning), firstStep: fill(rule.firstStep) };
  }
  return undefined;
}
