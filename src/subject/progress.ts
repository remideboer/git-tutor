import { newRun } from "../core/progress.ts";
import type { Run, SectionProgress } from "../core/types.ts";

/** Version 0.1.0 of the extension taught `git init` last, and its `oefenen-repository` is now `oefenen-project`. */
export function fromVersion1(basis: SectionProgress): void {
  const { tasks, run } = basis;
  const old = tasks["oefenen-repository"];
  if (old) {
    tasks["oefenen-project"] = old;
    // The old task included `git init`. Its attempts count only once.
    if (old.done) tasks["oefenen-repository"] = { ...old, attempts: 0 };
    else delete tasks["oefenen-repository"];
  }
  if (run?.prepared === "oefenen-repository") run.prepared = "oefenen-project";
  if (run?.place.phase === "explain") {
    // The explanation is one story now: continue at the first step that is not done, from its own start state.
    const order = ["uitleg-repository", "uitleg-git-map", "uitleg-staging", "uitleg-commit", "uitleg-working-directory"];
    const open = order.findIndex((id) => !tasks[id]?.done);
    basis.run = newRun({ phase: "explain", index: open < 0 ? order.length - 1 : open });
  }
}

/** Up to 0.7.0 a step in progress had other names: `baseCommits`, and commands without their program. Without this, a student who updates halfway a step cannot finish it. */
export function fromBeforeFramework(run: Run & { baseCommits?: number }): void {
  if (run.baseCommits === undefined) return;
  run.baseline = run.baseCommits;
  delete run.baseCommits;
  if (run.looked) run.looked = run.looked.map((command) => command && `git ${command}`);
}
