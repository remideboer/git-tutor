// Lesson content and progress types. No dependency on the VS Code API.

export interface Option { text: string; correct?: boolean; feedback: string }
export interface Question { text: string; options: Option[] }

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
  | { workingFileContains: { path: string; text: string } };

export type SetupStep =
  | { init: true }
  | { write: { path: string; text: string } }
  | { stage: string }
  | { commit: string };

export interface Picture {
  repository?: boolean;
  working?: string[];
  staged?: string[];
  commits?: string[];
}

export interface Instruction { what: string; where: string; result: string; openFile?: string; openExplorer?: boolean }

export interface Help {
  question: string;
  look: string;
  hint: string;
  choice: Question;
  smallerStep: string;
}

export interface DemoStep { command?: string; write?: { path: string; text: string }; explain: string }

export interface FollowUpStep { question: Question; do: Instruction; check: Check; hint: string }
export interface FollowUp { title: string; setup: SetupStep[]; steps: FollowUpStep[] }

/** One line that Git prints, and what it means. Without a line: Git prints nothing, or a general remark. */
export interface GitLine { line?: string; meaning: string }

export interface Task {
  id: string;
  learningGoals: string[];
  title: string;
  newConcept?: string;
  /** Markdown. Everything after "## Meer weten" becomes collapsible. */
  text?: string;
  setup: SetupStep[];
  do: Instruction;
  after?: Picture;
  check: Check;
  /** The task is finished by the right answer, for a step that leaves no trace in the repository. Replaces `check`. */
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
export interface LearningGoal { id: string; name: string; text: string; exercise: string }

export interface Section {
  id: string;
  number: number;
  title: string;
  goal: string;
  duration: string;
  learningGoals: LearningGoal[];
  explanation: Task[];
  practice: Task[];
  quiz: QuizItem[];
  challenges: Task[];
  nextStep: string;
}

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

export interface Badge { id: string; title: string; description: string; tasks: string[] }

export interface Course { sections: SectionEntry[]; errors: GitErrorRule[]; badges: Badge[] }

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
  run?: Run;
}

export type Place =
  | { phase: "goal" } | { phase: "explain"; index: number } | { phase: "practice"; index: number }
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
  dialogue?: DialogueTurn[];
}

export interface Progress {
  version: 2;
  sections: Record<string, SectionProgress>;
  badges: Record<string, string>;
  /** Sections stay open once opened. */
  opened: string[];
  current?: string;
}

export type GoalStatus = "notStarted" | "practising" | "underControl";
