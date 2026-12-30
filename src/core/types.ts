// Lesson content and progress types. No dependency on the VS Code API.
import type { Theme } from "./colours.ts";

export interface Option { text: string; correct?: boolean; feedback: string }
/** `output` is text from the terminal that belongs to the question. */
export interface Question { text: string; output?: string; options: Option[] }

/** Repository checks. One object holds exactly one key. */
export type Check =
  | { all: Check[] } | { any: Check[] } | { not: Check }
  | { isRepository: boolean }
  | { newCommits: { is?: number; min?: number } }
  | { headCommitFiles: string[] }
  | { fileCommitted: string }
  | { fileStaged: string }
  | { filePending: string }
  | { fileInWorkingDirectory: string }
  | { nothingStaged: boolean }
  | { fileInHead: string }
  | { headFileContains: { path: string; text: string } }
  | { workingFileContains: { path: string; text: string } }
  | { folderExists: string };

export type SetupStep =
  | { init: true }
  | { write: { path: string; text: string } }
  | { folder: string }
  | { stage: string }
  | { commit: string };

/** The shell of the practice terminal. Its prompt and output differ, so some texts do too. */
export type Shell = "powershell" | "zsh" | "bash";

export interface Picture {
  repository?: boolean;
  working?: string[];
  staged?: string[];
  commits?: string[];
  /** The short hash of every commit in the picture. Only the section about history shows them. */
  hashes?: string[];
  /** A drawing of folders instead of the three Git boxes. A folder ends with a slash. */
  tree?: string[];
  /** The folder the terminal is in, seen from the practice folder; "." is the practice folder itself. */
  here?: string;
}

/** Two versions of one file next to each other. The lines that differ get a minus or plus sign. */
export interface Compare { file: string; old: string[]; new: string[]; newIn: "working" | "staged" | "repository" }

export interface Instruction { what: string; where: string; result: string; openFile?: string; openExplorer?: boolean }

export interface Help {
  question: string;
  look: string;
  hint: string;
  choice: Question;
  smallerStep: string;
}

export interface DemoStep { command?: string; write?: { path: string; text: string }; explain: string }

/** `ask` replaces `check` for a step that leaves no trace in the folder. */
export interface FollowUpStep { question: Question; do: Instruction; check?: Check; ask?: Question; hint: string }
export interface FollowUp { title: string; setup: SetupStep[]; steps: FollowUpStep[] }

/** One line that Git or the terminal prints, and what it means. Without a line: Git prints nothing, or a general remark. */
export interface GitLine { line?: string; meaning: string; shell?: Shell[] }

export interface Task {
  id: string;
  learningGoals: string[];
  title: string;
  newConcept?: string;
  /** The whole output of the command. It stands above "## Zo lees je", because reading comes after seeing. */
  example?: { shell?: Shell[]; text: string }[];
  /** Markdown. Everything after "## Meer weten" becomes collapsible. */
  text?: string;
  compare?: Compare;
  setup: SetupStep[];
  do: Instruction;
  after?: Picture;
  /** An extra picture between before and after, for a task with two commands. */
  halfway?: Picture & { title: string };
  check: Check;
  /** The task is finished by the right answer, for a step that leaves no trace in the repository. With a `check` too, both are needed. */
  ask?: Question;
  diagnose: { when: Check; text: string }[];
  success: string;
  gitSays?: GitLine[];
  help: Help;
  demo: DemoStep[];
  followUp: FollowUp;
  /** Questions about the student's own repository, used by challenges. */
  questions: Question[];
}

export interface QuizItem { id: string; learningGoal: string; variants: Question[] }
/** One item of the start check: a question, or a small task that is checked in the practice folder. */
export interface StartItem {
  id: string;
  learningGoals: string[];
  variants?: Question[];
  do?: Instruction;
  check?: Check;
  diagnose?: { when: Check; text: string }[];
  success?: string;
}
export interface StartCheck { setup: SetupStep[]; items: StartItem[] }

export interface LearningGoal { id: string; name: string; text: string; exercise: string }

export interface Section {
  id: string;
  number: number;
  title: string;
  goal: string;
  duration: string;
  /** Explains the subject on the first screen. */
  intro: string;
  /** "folders" draws a folder tree instead of the three Git boxes. "history" adds the hash to every commit. */
  picture?: "folders" | "history";
  startCheck?: StartCheck;
  learningGoals: LearningGoal[];
  explanation: Task[];
  practice: Task[];
  quiz: QuizItem[];
  challenges: Task[];
  nextStep: string;
}

/** The section before the first Git section has number 0. */
export interface SectionEntry { id: string; number: number; title: string; section?: Section }

export interface GitErrorRule {
  id: string;
  verb?: string;
  unknownVerb?: boolean;
  message?: string;
  noArguments?: boolean;
  state?: Check;
  meaning: string;
  firstStep: string;
}

export interface Badge { id: string; title: string; description: string; tasks: string[]; icon: string; author: string; /** Content of the icon file. */ svg: string }

export interface Course { sections: SectionEntry[]; errors: GitErrorRule[]; badges: Badge[]; themes: Theme[] }

export interface TaskProgress {
  attempts: number;
  /** Every help step ever opened for this task. */
  helpSteps: number[];
  done: boolean;
  /** Highest help step used in the most recent finished run; 0 means no help. */
  lastHelp: number;
}

export interface QuizProgress { correct: boolean; misses: number }

export interface SectionProgress {
  tasks: Record<string, TaskProgress>;
  quiz: Record<string, QuizProgress>;
  challengeRuns: number;
  challengeAchieved: boolean;
  /** Learning goals that the student already showed in the start check. */
  known?: string[];
  check?: { round: number; results: Record<string, boolean> };
  run?: Run;
}

export type Place =
  | { phase: "goal" } | { phase: "check" } | { phase: "explain"; index: number } | { phase: "practice"; index: number }
  | { phase: "quiz" } | { phase: "challenge" } | { phase: "result" };

export type Mode = "do" | "questions" | "demo" | "followUp" | "done";

export interface DialogueTurn { question: string; answer?: string }

export interface Run {
  place: Place;
  mode: Mode;
  /** Step within the demonstration, follow-up or challenge questions. */
  step: number;
  /** Id of the task whose start state is in the practice folder. */
  prepared?: string;
  baseCommits: number;
  before?: Picture;
  failures: number;
  helpShown: number;
  helpUsed: number;
  stuck: boolean;
  questionAnswered: boolean;
  /** The question after a follow-up action is answered. */
  confirmed?: boolean;
  dialogue?: DialogueTurn[];
}

export interface Progress {
  version: 2;
  sections: Record<string, SectionProgress>;
  badges: Record<string, string>;
  /** Sections stay open once opened. */
  opened: string[];
  current?: string;
  /** The section whose files are in the practice folder. */
  folderOf?: string;
}

export type GoalStatus = "notStarted" | "practising" | "underControl";
