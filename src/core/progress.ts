import type { Course, GoalStatus, Place, Progress, Run, Section, SectionProgress, Task, TaskProgress } from "./types.ts";

export interface ProgressStore { load(): Progress | undefined; save(progress: Progress): Promise<void> }

export const emptyProgress = (): Progress => ({ version: 2, sections: {}, badges: {}, opened: [] });
export const emptySection = (): SectionProgress => ({ tasks: {}, quiz: {}, challengeRuns: 0, challengeAchieved: false });
export const emptyTask = (): TaskProgress => ({ attempts: 0, helpSteps: [], done: false, lastHelp: 0 });

export const newRun = (place: Place): Run => ({
  place, mode: "do", step: 0, baseCommits: 0, failures: 0, helpShown: 0, helpUsed: 0, stuck: false, questionAnswered: false,
});

export function loadProgress(store: ProgressStore): Progress {
  const progress = structuredClone(store.load() ?? emptyProgress());
  const basis = progress.sections.basis;
  if ((progress.version as number) === 1 && basis) fromVersion1(basis);
  progress.version = 2;
  // A section with progress is never locked again, also when a new section comes before it.
  for (const id of Object.keys(progress.sections)) if (!progress.opened.includes(id)) progress.opened.push(id);
  return progress;
}

/** Version 0.1.0 of the extension taught `git init` last, and its `oefenen-repository` is now `oefenen-project`. */
function fromVersion1(basis: SectionProgress): void {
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

/** The student showed every learning goal of this task in the start check. */
export const isKnown = (task: Task, p: SectionProgress | undefined): boolean =>
  !!p?.known?.length && task.learningGoals.every((g) => p.known!.includes(g));

/** The student showed every learning goal of the section in the start check. */
export const allKnown = (section: Section, p: SectionProgress | undefined): boolean =>
  !!section.startCheck && section.learningGoals.every((g) => p?.known?.includes(g.id));

const practisedTask = (task: Task, p: SectionProgress | undefined) => !!p?.tasks[task.id]?.done || isKnown(task, p);

export interface Level { practised: boolean; explained: boolean; independent: boolean; level: number }

export function levelOf(section: Section, p: SectionProgress | undefined): Level {
  const practised = section.practice.every((t) => practisedTask(t, p));
  const explained = section.quiz.every((q) => p?.quiz[q.id]?.correct);
  const independent = p?.challengeAchieved ?? false;
  return { practised, explained, independent, level: [practised, explained, independent].filter(Boolean).length };
}

export function goalStatus(section: Section, goal: string, p: SectionProgress | undefined): GoalStatus {
  if (!p) return "notStarted";
  const questions = section.quiz.filter((q) => q.learningGoal === goal);
  if (p.challengeAchieved && questions.every((q) => p.quiz[q.id]?.correct)) return "underControl";
  const tasks = [...section.explanation, ...section.practice].filter((t) => t.learningGoals.includes(goal));
  const started = tasks.some((t) => p.tasks[t.id]) || questions.some((q) => p.quiz[q.id]);
  return started ? "practising" : "notStarted";
}

export function sectionStatus(section: Section, p: SectionProgress | undefined): GoalStatus {
  const all = section.learningGoals.map((g) => goalStatus(section, g.id, p));
  if (all.every((s) => s === "underControl")) return "underControl";
  return all.every((s) => s === "notStarted") ? "notStarted" : "practising";
}

/** Facts per learning goal: attempts, help steps, quiz and challenge. */
export function goalFacts(section: Section, goal: string, p: SectionProgress | undefined) {
  const tasks = [...section.explanation, ...section.practice].filter((t) => t.learningGoals.includes(goal));
  const questions = section.quiz.filter((q) => q.learningGoal === goal);
  return {
    attempts: tasks.reduce((sum, t) => sum + (p?.tasks[t.id]?.attempts ?? 0), 0),
    helpSteps: [...new Set(tasks.flatMap((t) => p?.tasks[t.id]?.helpSteps ?? []))].sort(),
    quizCorrect: questions.filter((q) => p?.quiz[q.id]?.correct).length,
    quizTotal: questions.length,
    challenge: p?.challengeAchieved ?? false,
  };
}

/** Number of practice tasks still needed before this section opens; 0 means open. */
export function tasksUntilOpen(course: Course, index: number, progress: Progress): number {
  const entry = course.sections[index];
  if (!entry || index === 0 || progress.opened.includes(entry.id)) return 0;
  const previous = course.sections[index - 1];
  if (!previous?.section) return 1;
  const own = tasksUntilOpen(course, index - 1, progress);
  const p = progress.sections[previous.id];
  return Math.max(own, previous.section.practice.filter((t) => !practisedTask(t, p)).length);
}

/** Adds newly earned badges and returns their ids. Badges are never taken away. */
export function awardBadges(course: Course, progress: Progress, now: string): string[] {
  const done = new Set(Object.values(progress.sections).flatMap((s) => [
    ...Object.keys(s.tasks).filter((id) => s.tasks[id]!.done), ...Object.keys(s.check?.results ?? {}).filter((id) => s.check!.results[id]),
  ]));
  const earned = course.badges.filter((b) => !progress.badges[b.id] && b.tasks.some((t) => done.has(t)));
  for (const badge of earned) progress.badges[badge.id] = now;
  return earned.map((b) => b.id);
}
