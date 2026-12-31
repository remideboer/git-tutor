import { subject } from "../subject/index.ts";
import type { Check, State } from "./types.ts";

const GENERAL = ["all", "any", "not", "fileExists", "workingFileContains", "folderExists"];
export const checkNames = (): string[] => [...GENERAL, ...Object.keys(subject.checks)];

export const includes = (text: string | undefined, part: string) => (text ?? "").toLowerCase().includes(part.toLowerCase());

/** Looks only at the state of the practice folder. How the student got there does not matter. */
export function evaluate(check: Check, state: State, baseline: number): boolean {
  if ("all" in check) return check.all.every((c) => evaluate(c, state, baseline));
  if ("any" in check) return check.any.some((c) => evaluate(c, state, baseline));
  if ("not" in check) return !evaluate(check.not, state, baseline);
  if ("fileExists" in check) return check.fileExists in state.workingFiles;
  if ("workingFileContains" in check) {
    return includes(state.workingFiles[check.workingFileContains.path], check.workingFileContains.text);
  }
  if ("folderExists" in check) return state.folders.includes(check.folderExists);
  const [name, value] = Object.entries(check)[0]!;
  return subject.checks[name]?.(value, state, baseline) ?? false;
}
