// Lesson content and progress types. No dependency on the VS Code API.
// The parts that belong to one subject come from src/subject/types.ts.
import type { SubjectCheck, SubjectPicture, SubjectState, SubjectStep } from "../subject/types.ts";
import type { Theme } from "./colours.ts";

/** What every subject knows about the practice folder. */
export interface BaseState {
  workingFiles: Record<string, string>;
  /** Every folder, also an empty one. */
  folders: string[];
}
export type State = BaseState & SubjectState;

/** One command that the student ran. `messages` holds what identifies an error. */
export interface Command { program: string; verb: string; args: string[]; exit: number; messages: string[] }

export interface Option {
  text: string; correct?: boolean; feedback: string;
  /** A choice without right or wrong: how well it fits the situation, and the reasons to choose from. One or more reasons are `correct`: they fit the situation. */
  fit?: "more" | "less"; reasons?: Option[];
}
/** `output` is text from the terminal that belongs to the question. */
export interface Question {
  text: string; output?: string; options: Option[];
  /** Only for the reasons of a choice: the question and the option that the student chose. */
  of?: { question: Question; option: Option };
}

/** One object holds exactly one key. */
export type Check =
  | { all: Check[] } | { any: Check[] } | { not: Check }
  | { fileExists: string }
  | { workingFileContains: { path: string; text: string } }
  | { folderExists: string }
  | SubjectCheck;

export type SetupStep =
  | { write: { path: string; text: string } }
  | { folder: string }
  /** Opens the terminal in another folder, seen from the practice folder. */
  | { terminal: string }
  | SubjectStep;

/** The shell of the practice terminal. Its prompt and output differ, so some texts do too. */
export type Shell = "powershell" | "zsh" | "bash";

/** A picture is a folder tree (`tree`), boxes (`boxes`), or a drawing of the subject itself (src/subject/types.ts). */
export interface Picture extends SubjectPicture {
  /** A drawing of folders. A folder ends with a slash. */
  tree?: string[];
  /** The folder the terminal is in, seen from the practice folder; "." is the practice folder itself. */
  here?: string;
  /** Files, or other names of the subject, that the student has to look up. Their names are not in the picture yet. */
  hidden?: string[];
  /** What is in each box. The key is the id of a zone in src/subject/config.ts. */
  boxes?: Record<string, string[]>;
  /** Boxes that do not exist yet. */
  missing?: string[];
}

/** Two versions of one file next to each other. The lines that differ get a minus or plus sign. */
export interface Compare {
  file: string; old: string[]; new: string[];
  /** The zones (colours) of the two versions, and their titles. A subject can fill these in itself. */
  oldIn?: string; newIn?: string; oldTitle?: string; newTitle?: string;
}

/** Remarks of a reviewer about the student's work. They are part of the lesson, not of the website. */
export interface Review {
  /** The remarks appear when this is true. Without it they are always there. */
  when?: Check;
  /** Says when the remarks appear. Only with `when`. */
  waiting?: string;
  remarks: { file: string; line: string; text: string }[];
}

/** How a page of the website is filled in. A row with `checked` is a box to tick. */
export interface Form { title: string; rows: { name: string; value?: string; checked?: boolean }[]; button?: string }

/** `page` opens a page of the website of the subject, `connect` asks for the secret, and `address` shows the address with a button to change it. All only with a `service`. */
export interface Instruction { what: string; where: string; result: string; openFile?: string; openExplorer?: boolean; page?: string; connect?: true; address?: true; form?: Form; review?: Review }

export interface Help {
  question: string;
  look: string;
  hint: string;
  choice: Question;
  smallerStep: string;
}

/** In a section with a `service` a demonstration changes nothing: every step only shows its command and an example `picture`. */
export interface DemoStep { command?: string; write?: { path: string; text: string }; explain: string; picture?: Picture }

/**
 * What the student does before an answer or note counts, so no step of the task can be left out. One object holds one kind of need.
 * VS Code cannot always tell the folder of the terminal. Then `folder`, `visited` and `commands` are not checked, and `ran` only when the tool has its own log.
 */
export interface Need {
  /** This is the current folder. */
  folder?: string;
  /** This was the current folder at some moment in this step. */
  visited?: string;
  /** At least this many commands were run in this step. */
  commands?: number;
  /** One of these commands was run in this step. Other options may be present, so other solutions stay right. "diff !--staged" means: without that option. */
  ran?: string[];
  /** This is true now, for a step that leaves something behind. An answer then counts only after the step is really done. */
  state?: Check;
  /** With `ran`: the command was run after the last change in the folder. */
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

/** One line that the terminal shows, and what it means. Without a line: there is no output, or a general remark. */
export interface OutputLine { line?: string; meaning: string; shell?: Shell[] }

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
  /** The task is finished by the right answer, for a step that leaves no trace in the practice folder. With a `check` too, both are needed. */
  ask?: Question;
  /** What the student does before the answer to `ask` counts. */
  needs?: Need[];
  /** The first part of a task with two parts. `do` and `ask` or `check` are the second part. */
  note?: Note;
  /** Files, or other names of the subject, whose names the picture shows only after the task, because the student has to look them up. */
  hide?: string[];
  diagnose: { when: Check; text: string }[];
  success: string;
  explainOutput?: OutputLine[];
  help: Help;
  demo: DemoStep[];
  followUp: FollowUp;
  /** Questions about the student's own work, used by challenges. */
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
  /** "folders" draws a folder tree. Any other value, or none, is a kind of picture of the subject. */
  picture?: string;
  /** The work is on a website, so a step cannot be put back or demonstrated there. */
  service?: true;
  startCheck?: StartCheck;
  learningGoals: LearningGoal[];
  explanation: Task[];
  practice: Task[];
  quiz: QuizItem[];
  challenges: Task[];
  nextStep: string;
}

/** A preparation before section 1 has number 0. */
export interface SectionEntry { id: string; number: number; title: string; section?: Section }

export interface ErrorRule {
  id: string;
  program?: string;
  verb?: string;
  unknownVerb?: boolean;
  message?: string;
  noArguments?: boolean;
  /** Only for a command with at least this many words after the verb, such as a name with a space in it. */
  minArguments?: number;
  state?: Check;
  /** The message belongs to a task that goes well, so it does not count as a failed attempt. */
  expected?: true;
  meaning: string;
  firstStep: string;
}

export interface Badge { id: string; title: string; description: string; tasks: string[]; icon: string; author: string; /** Content of the icon file. */ svg: string }

export interface Course { sections: SectionEntry[]; errors: ErrorRule[]; badges: Badge[]; themes: Theme[] }

export interface TaskProgress {
  attempts: number;
  /** Every help step ever opened for this task. */
  helpSteps: number[];
  done: boolean;
  /** Highest help step used in the most recent finished run; 0 means no help. */
  lastHelp: number;
  /** How often a student did this task again on a website, where the work of the last time is still there. Fills `{ronde}` and `{nummer}`. */
  again?: number;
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
  /** The number of the subject at the start of the step, for checks that count, such as "one new commit". */
  baseline: number;
  before?: Picture;
  failures: number;
  helpShown: number;
  helpUsed: number;
  stuck: boolean;
  questionAnswered: boolean;
  /** The question after a follow-up action is answered. */
  confirmed?: boolean;
  /** The option that the student chose in a question with reasons. The reason is still open. */
  chosen?: number;
  /** The saved notes of this step: texts from the lesson, not what the student typed. */
  notes?: string[];
  /** Folders that were the current folder in this step. */
  visited?: string[];
  /** Number of commands in this step. */
  ran?: number;
  /** Commands in this step that show something, with their options. An empty text marks a change in the folder. */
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
