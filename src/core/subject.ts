// The contract between the framework (src/core, src/vscode) and one subject (src/subject).
// A new tutor fills in src/subject. The framework itself never names the subject.
import type { Sandbox, SandboxEnvironment } from "./sandbox.ts";
import type { BaseState, Command, Compare, Picture, Progress, SetupStep, State } from "./types.ts";

/** One box and one colour with a fixed meaning in every section. */
export interface Zone {
  /** Also the name of the CSS variable and class (media/subject.css) and of the colour in lessons/gedeeld/kleuren.yaml. */
  id: string;
  /** The Dutch name in the box. */
  title: string;
  /** The name behind "Eigen kleur voor:" in the settings and on the screen Uiterlijk. */
  label: string;
  /** The setting of VS Code: `<id of the tutor>.colors.<setting>`. */
  setting: string;
  /** Words in the lessons that get this colour. */
  terms: string[];
  /** "chain": circles on a line, newest first. "cells": memory as one row of cells below the other boxes. An item is `name: value (type)`, and the name
   *  points to its cell. Otherwise rectangles. */
  shape?: "list" | "chain" | "cells";
  /** The largest number of rows in the picture. Default: 4. A program needs more than a list of files. */
  rows?: number;
}

export interface SubjectConfig {
  /** Prefix of every command, view and setting in package.json, such as `pythonTutor`. */
  id: string;
  /** For log messages of the extension. */
  name: string;
  /** File that proves that the practice folder belongs to this extension. Never change it after the first release. */
  marker: string;
  workspaceFile: string;
  /** Extra settings for the practice window, such as `files.exclude`. */
  workspaceSettings: Record<string, unknown>;
  /** The programs that the student types, next to pwd, ls, cd and mkdir. The first one is the default in `ran`. */
  programs: string[];
  /** Subcommands and options without personal data. Only these words of a command go to the language model. */
  knownWords: string[];
  /** Two names for one option. The key is replaced by the value before a command is compared with `ran`. */
  sameOptions?: Record<string, string>;
  zones: Zone[];
  /** Content check: Dutch words that would replace a fixed term of this subject. */
  avoidWords: string[];
  /** Content check: names the text cannot treat as a person ("Git weet"), next to "terminal", "commando" and "computer". */
  notAPerson: string[];
  /** Content check: real output that holds "..." itself. */
  outputExceptions: RegExp[];
}

/** The website that the student works on, and the secret that opens it. The secret is never part of a state, text or log. */
export interface Connection { address: string | undefined; secret: string | undefined }

/** A website outside the computer, such as GitLab. The extension only reads from it: the student does the work on the website. */
export interface Service {
  /** The setting of VS Code with the address: `<id of the tutor>.<setting>`. A teacher can fill it in for everybody. */
  setting: string;
  /** Turns the text of the student or the setting into an address, or undefined when it is not safe or not an address. */
  address(text: string, fromSetting: boolean): string | undefined;
  /** Pages that an instruction can open (`page` in a lesson), with the text of the button. */
  pages: Record<string, { button: string; url(address: string, state: State | undefined): string | undefined }>;
  /** The address in use, to show on the screen. Undefined when it is not filled in yet. */
  current(state: State): string | undefined;
  /** What is wrong with the connection, and the first step. Undefined when all is well. */
  problem(state: State): { text: string; firstStep: string } | undefined;
  /** Nothing answers there as this website does. Asked without the secret, so a wrong address never gets one. */
  unreachable(address: string): Promise<boolean>;
  /** Says what is wrong with a new secret. Undefined when it can be saved. */
  refuse(connection: Connection): Promise<string | undefined>;
  /** The answer when a program in the terminal asks for a name and password. An empty text gives no answer. */
  answer(request: string, connection: Connection): string;
  texts: { connect: string; address: string; noAddress: string; enterAddress: string; changeAddress: string; askAddress: string; otherAddress: string; checkAddress: string; exampleAddress: string; wrongAddress: string; askSecret: string; problem: string };
}

/** Reads the log that a tool writes itself. Without such a log the framework uses the shell integration of VS Code. */
export interface LogReader {
  push(chunk: string): Command[];
  /** Commands that began to show something since the last call; their text can still be open in the terminal. */
  takeLooking(): Command[];
}

export interface PictureSubject {
  /** The picture of the situation now. Not called for a section with `picture: folders`. */
  of(state: State, kind: string | undefined): Picture;
  /** Only for a drawing that is not a folder tree and has no `boxes`. */
  draw?(picture: Picture, narrow: boolean): string;
  describe?(picture: Picture): string[];
  /** The part of the picture that decides whether two situations look the same. */
  key?(picture: Picture): unknown;
  /** The explanation of the signs below the picture. `now.hidden` holds the names that the student still has to look up. */
  notes(now: Picture, after: Picture | undefined): string;
  /** Said when a step only looks at something. */
  same(now: Picture): string;
  /** Title, picture and text on the first screen of a section. */
  intro(kind: string | undefined): { title: string; text: string; picture: Picture };
  /** Adds what only the student's own situation knows to the picture `after` of the lesson. */
  complete?(after: Picture, now: Picture, before: Picture | undefined): Picture;
}

export interface Subject {
  /** One function per check in SubjectCheck. `baseline` is the number at the start of the step. */
  checks: Record<string, (value: any, state: State, baseline: number) => boolean>;
  /** One function per setup step in SubjectStep. A step that gives `false` ends the setup: the rest is not needed or not possible. */
  steps: Record<string, (value: any, sandbox: Sandbox) => Promise<void | false>>;
  /** Folders of a step, read from its setup without changing anything. */
  follow?(steps: SetupStep[]): { startFolder?: string; filesFolder?: string };
  /** Names in a setup that are not files, such as a branch. A task can hide them in the picture until the student has looked them up. */
  names?(steps: SetupStep[]): string[];
  /** Folders next to the practice folder that every rebuild empties, such as an imitated server. */
  sideFolders?: string[];
  /** Files that must exist before the first command, outside the practice folder. */
  create?(sandbox: Sandbox): Promise<void>;
  /** Names in the practice folder that are not part of the student's files, such as `.git`. */
  ignored?: string[];
  /** Environment of the practice terminal and of the extension's own calls. Never change global settings of the student. */
  variables(env: SandboxEnvironment): Record<string, string>;
  /** Adds the state of the subject to the files and folders that the framework read. `sandbox.kind` says which picture the section shows. */
  read(sandbox: Sandbox, base: BaseState): Promise<State>;
  baseline(state: State): number;
  /** Runs one demo command per program. `folder` is an absolute path in the practice folder. Never use a shell. */
  run: Record<string, (args: string[], folder: string, sandbox: Sandbox) => Promise<void>>;
  /** The words that start a program without a shell, when its name in the terminal is a script of the tutor. Default: the name itself. */
  launch?(program: string, env: SandboxEnvironment): string[];
  log?: { variables(file: string): Record<string, string>; reader(): LogReader };
  /** Is the tool installed and new enough? Leave out when the subject needs nothing. */
  tool?: { check(): Promise<"ready" | "missing" | "old">; website: string };
  /** Only for sections with `service: true`. */
  service?: Service;
  picture: PictureSubject;
  /** Where the two versions of `compare` are. Default: the titles and zones in the lesson. */
  comparePlaces?(compare: Compare): { title: string; zone: string }[];
  /** What the last action changed, in words. `lines` holds the sentences about folders. */
  describeChange?(before: State, now: State, lines: string[]): string[];
  /** Values of the student's own work for the questions of a challenge, such as `{files}`. */
  placeholders?(state: State): Record<string, string | number>;
  /** Replaces signs such as `{hash1}` in every text and demo command. */
  fill?(text: string, state: State | undefined): string;
  /** One line about the state for the language model. Use `name` for every name that a student can make up, also when it is not a file: it hides names that are not from the lesson. */
  describeForModel(state: State, name: (name: string, other?: string) => string): string;
  /** Converts progress of older versions of this tutor. */
  migrate?(progress: Progress): void;
}


/** Every text about the subject on a shared screen, in Dutch at level 2F. */
export interface SubjectText {
  /** Title of the lesson panel. */
  course: string;
  /** Ends the sentence "Je helpt een eerstejaarsstudent met ..." for the language model. */
  modelTopic: string;
  /** Heading above the explanation of an error message. */
  toolMessage: string;
  challengeQuestions: string;
  /** Shown in an empty box. */
  emptyBox: string;
  startHeading: string;
  startIntro: string;
  /** Used only when the subject has a `tool`. */
  toolMissing: string;
  toolOld: string;
  toolText: string;
  toolButton: string;
}
