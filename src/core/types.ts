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
  | { folderExists: string }
  /** The next four need a remote. "Pushed": the newest own commit is there. "Up to date": the newest commit of the remote is in the own files. */
  | { hasRemote: boolean }
  | { pushed: boolean }
  | { fetched: boolean }
  | { upToDate: boolean }
  | { remoteFileContains: { path: string; text: string } }
  /** The next four are for the section about branches. `branch` is the current branch. */
  | { branch: string }
  | { branchExists: string }
  /** All commits of a branch, also those from before the task. */
  | { commitsOn: { branch: string; is?: number; min?: number } }
  | { branchFileContains: { branch: string; path: string; text: string } };

export type SetupStep =
  | { init: true }
  | { write: { path: string; text: string } }
  | { folder: string }
  | { stage: string }
  | { commit: string }
  /** An empty bare repository `server/<name>.git`. From here on, file names are inside the folder `<name>` in the practice folder. */
  | { remote: string }
  /** Somebody else puts a commit on the remote. */
  | { teammate: { write: { path: string; text: string }; commit: string } }
  /** Clones the remote. The terminal then opens in the clone. */
  | { clone: true }
  /** Fetches in the clone, without changing the files. */
  | { fetch: true }
  /** Makes a branch at the current commit and switches to it. */
  | { branch: string }
  | { switch: string }
  /** Opens the terminal in another folder, seen from the practice folder. */
  | { terminal: string };

/** The shell of the practice terminal. Its prompt and output differ, so some texts do too. */
export type Shell = "powershell" | "zsh" | "bash";

export interface Picture {
  repository?: boolean;
  working?: string[];
  staged?: string[];
  commits?: string[];
  /** Commits on the remote. Only the section about remotes shows this box. */
  remote?: string[];
  /** Commits that are in the repository after `git fetch`, but not in the files yet. */
  fetched?: string[];
  /** The commits of every branch, newest first. Only the section about branches shows them. */
  branches?: Record<string, string[]>;
  /** The current branch. */
  branch?: string;
  /** The short hash of every commit in the picture. Only the section about history shows them. */
  hashes?: string[];
  /** A drawing of folders instead of the three Git boxes. A folder ends with a slash. */
  tree?: string[];
  /** The folder the terminal is in, seen from the practice folder; "." is the practice folder itself. */
  here?: string;
  /** Files or branches that the student has to look up. Their names are not in the picture yet. */
  hidden?: string[];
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

/**
 * What the student does before an answer or note counts, so no step of the task can be left out. One object holds one kind of need.
 * VS Code cannot always tell the folder of the terminal. Then `folder`, `visited` and `commands` are not checked.
 */
export interface Need {
  /** This is the current folder. */
  folder?: string;
  /** This was the current folder at some moment in this step. */
  visited?: string;
  /** At least this many commands were run in this step. */
  commands?: number;
  /** One of these Git commands was run in this step. Other options may be present, so other solutions stay right. "diff !--staged" means: without that option. */
  git?: string[];
  /** This is the current branch. */
  branch?: string;
  /** With `git`: the command was run after the last change in the folder. */
  fresh?: boolean;
  /** Says what to do first. Only a need with `folder` has a standard text. */
  text?: string;
}

/** The first part of a task: the student writes down what is found. The note stays on the screen in the next part, which needs it. */
export interface Note {
  /** Only for the note of a task. A follow-up step has its own `do`. */
  do?: Instruction;
  label: string;
  /** The names that have to be in the note, in any order. */
  answer: string[];
  wrong: string;
  /** The text of the saved note. Only this text is stored, never what the student typed. */
  saved: string;
  /** The names of the hidden files in this folder appear in the picture when the note is saved. */
  folder?: string;
  needs?: Need[];
}

/** `ask` or `note` replaces `check` for a step that leaves no trace in the folder. */
export interface FollowUpStep { question: Question; do: Instruction; check?: Check; ask?: Question; note?: Note; needs?: Need[]; hint: string }
export interface FollowUp { title: string; setup: SetupStep[]; hide?: string[]; steps: FollowUpStep[] }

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
  /** Something that a teammate does while the student works, as soon as `when` is true. */
  event?: { when: Check; steps: SetupStep[] };
  do: Instruction;
  after?: Picture;
  /** An extra picture between before and after, for a task with two commands. */
  halfway?: Picture & { title: string };
  check: Check;
  /** The task is finished by the right answer, for a step that leaves no trace in the repository. With a `check` too, both are needed. */
  ask?: Question;
  /** What the student does before the answer to `ask` counts. */
  needs?: Need[];
  /** The first part of a task with two parts. `do` and `ask` or `check` are the second part. */
  note?: Note;
  /** Files or branches whose names the picture shows only after the task, because the student has to look them up. */
  hide?: string[];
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
  /** "folders" draws a folder tree instead of the three Git boxes. "history" adds the hash to every commit. "remote" adds a box for the remote. "branches" draws every branch with its commits. */
  picture?: "folders" | "history" | "remote" | "branches";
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
  /** Only for a command with at least this many words after the verb. */
  minArguments?: number;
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
  /** The saved notes of this step: texts from the lesson, not what the student typed. */
  notes?: string[];
  /** Folders that were the current folder in this step. */
  visited?: string[];
  /** Number of commands in this step. */
  ran?: number;
  /** Git commands in this step that only show something, with their options. An empty text marks a change in the folder. */
  looked?: string[];
  /** The event of this task has happened. */
  event?: boolean;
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
