import type { LogReader } from "../core/subject.ts";
import type { Command } from "../core/types.ts";

/** Called by shell prompts and tools, not typed by a beginner. */
const BACKGROUND = new Set([
  "rev-parse", "config", "symbolic-ref", "describe", "for-each-ref", "diff-index", "diff-files", "ls-files",
  "rev-list", "name-rev", "update-index", "cat-file", "hash-object", "var", "version",
]);

/** These only show something. A long text stays open in the terminal, and Git ends the command only when it is closed. */
const LOOKING = new Set(["status", "diff", "log", "show"]);
/** `git branch` without a name shows the branches. With a name it makes one. */
const looks = (verb: string, args: string[]) => LOOKING.has(verb) || (verb === "branch" && args.every((a) => a.startsWith("-")));

/** Reads the log that Git itself writes (GIT_TRACE2_EVENT), piece by piece. */
export class TraceReader implements LogReader {
  private rest = "";
  private open = new Map<string, { argv: string[]; messages: string[] }>();
  private began: Command[] = [];
  private talking = new Set<string>();

  push(chunk: string): Command[] {
    const lines = (this.rest + chunk).split("\n");
    this.rest = lines.pop() ?? "";
    const finished: Command[] = [];
    for (const line of lines) {
      let event: { event?: string; sid?: string; argv?: string[]; fmt?: string; code?: number };
      try { event = JSON.parse(line); } catch { continue; }
      const sid = event.sid ?? "";
      if (sid.includes("/")) {
        // The child process that talks with a website reports the problem. Other child processes only do a part of a command.
        const parent = this.open.get(sid.split("/")[0]!);
        if (event.event === "error" && parent && this.talking.has(sid)) parent.messages.push(event.fmt ?? "");
        if (event.event === "start" && /git-remote-https?(?:\.exe)?$/i.test(event.argv?.[0] ?? "")) this.talking.add(sid);
        if (event.event === "exit") this.talking.delete(sid);
        continue;
      }
      if (event.event === "start") {
        const [, verb = "", ...args] = event.argv ?? [];
        this.open.set(sid, { argv: event.argv ?? [], messages: [] });
        if (looks(verb, args) && !args.some((a) => a.startsWith("--porcelain"))) this.began.push({ program: "git", verb, args, exit: 0, messages: [] });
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
        finished.push({ program: "git", verb, args: args.slice(1), exit: event.code ?? 0, messages: current.messages });
      }
    }
    return finished;
  }

  /** The commands that began to show something since the last call. */
  takeLooking(): Command[] { return this.began.splice(0); }
}
