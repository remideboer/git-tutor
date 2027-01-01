// The form of a commit message: Conventional Commits, https://www.conventionalcommits.org/en/v1.0.0/
import type { MessageForm } from "./types.ts";

/** The lessons use the first three. A student may know the others. */
const TYPES = ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"];
/** A scope, as in "feat(menu): ...", and the sign for a breaking change are part of the standard. */
const EXTRA = "(?:\\([^()]+\\))?!?";
const GOOD = new RegExp(`^([a-z]+)${EXTRA}: +\\S`, "i"), STARTS = new RegExp(`^(?:${TYPES.join("|")})${EXTRA}(?=[\\s:]|$)`, "i");

/** The standard says that capitals make no difference. */
export const typeOf = (message: string): string | undefined => {
  const type = GOOD.exec(message)?.[1]!.toLowerCase();
  return type && TYPES.includes(type) ? type : undefined;
};

export function messageForm(message: string): MessageForm {
  if (GOOD.test(message)) return typeOf(message) ? "good" : "otherType";
  const start = STARTS.exec(message)?.[0];
  return !start ? "noType" : /^\s*:/.test(message.slice(start.length)) ? "noSpace" : "noColon";
}

/** Git writes these messages itself. They have no type. */
export const writtenByGit = (message: string) => /^(?:Merge (?:remote-tracking )?(?:branch|commit|tag)|Revert ")/.test(message);
