import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import { evaluate } from "./checks.ts";
import { explainError, type Explanation } from "./explain.ts";
import { toTree } from "./folder.ts";
import { describeChange } from "./picture.ts";
import { allKnown, awardBadges, emptySection, emptyTask, isKnown, levelOf, loadProgress, newRun, tasksUntilOpen, type ProgressStore } from "./progress.ts";
import type { Sandbox } from "./sandbox.ts";
import { acceptQuestion, buildPrompt, fallbackQuestion, MAX_TURNS, type TutorModel } from "./socratic.ts";
import { fill, T } from "./text.ts";
import type {
  Check, Command, Course, FollowUpStep, Instruction, Need, Note, Option, Picture, Place, Progress, Question, QuizItem, Run, Section, SectionEntry, SectionProgress, SetupStep,
  Shell, StartItem, State, Task, TaskProgress,
} from "./types.ts";

export type Action =
  | { type: "next" | "previous" | "check" | "help" | "restore" | "again" | "think" | "stopThinking" | "show" | "demoNext" | "newChallenge" }
  | { type: "startCheck" | "skipItem" | "nextItem" | "learn" }
  | { type: "goto"; phase: "practice" | "quiz" | "challenge" | "result"; index?: number }
  | { type: "answer"; option: number }
  | { type: "choice"; option: number }
  /** Back from the reasons to the options. */
  | { type: "reconsider" }
  | { type: "say"; text: string }
  | { type: "note"; text: string }
  /** A new secret was saved, or refused with a reason. */
  | { type: "connected"; refused?: string };

/** What the screen shows only until the next action. Never stored. */
export interface Moment {
  changes: string[];
  error?: Explanation;
  notYet?: string;
  /** What the student does before the answer or note counts. */
  need?: string;
  /** The note does not hold the right names yet. */
  noteWrong?: string;
  notice?: string;
  feedback?: { kind: "answer" | "choice"; correct: boolean; text: string; option: number; returns?: boolean; question: Question };
  /** The quiz question that belongs to the feedback. */
  answered?: { item: QuizItem; question: Question };
  /** The start check item that was just answered or done. */
  item?: { item: StartItem; question?: Question };
  approach?: string;
  welcome?: boolean;
  badges: string[];
  thinking?: boolean;
}

/** The program, the first word and the options say what was shown. Other words can be personal, so they are left out. */
const lookedAt = ({ program, verb, args }: Command) => [program, verb, ...args.filter((a) => a.startsWith("-")).map((a) => config.sameOptions?.[a] ?? a)].join(" ");
/** In a lesson the name of the first program may be left out. */
const withProgram = (command: string) => (config.programs.includes(command.split(" ")[0]!) ? command : `${config.programs[0]} ${command}`);
const sameFolder = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** The names in a note. Order, capitals, the ending `.md` and words like "en" do not matter. */
const namesIn = (text: string) => [...new Set(text.toLowerCase().replace(/\.md\b/g, "").split(/[^\p{L}\p{N}_-]+/u).filter((w) => w && w !== "en" && w !== "-"))].sort();
/** A follow-up step has no second demonstration, so there a missed command can never keep a student from going on. */
const LAST_BLOCK = 3;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The reasons of each option as a question, once, because the screen compares questions. */
const reasonQuestions = new WeakMap<Option, Question>();

/** Drives one section. All rules about help, attempts and progress are here; the screens only show the result. */
export class Engine {
  readonly course: Course;
  readonly section: Section;
  progress: Progress;
  state: State | undefined;
  previousState: State | undefined;
  moment: Moment = { changes: [], badges: [] };
  onChange: () => void = () => {};
  /** Texts about the terminal differ per shell. */
  shell: Shell = "bash";
  /** The folder the terminal is in, or undefined when VS Code cannot tell. */
  here: string | undefined;
  private readonly sandbox: Sandbox;
  private readonly store: ProgressStore;
  private readonly model: TutorModel | undefined;
  private commands: Command[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  private dialogueId = 0;

  constructor(input: { course: Course; sectionId: string; sandbox: Sandbox; store: ProgressStore; model?: TutorModel }) {
    this.course = input.course;
    const section = input.course.sections.find((s) => s.id === input.sectionId)?.section;
    if (!section) throw new Error(`Section ${input.sectionId} has no content.`);
    this.section = section;
    this.sandbox = input.sandbox;
    this.sandbox.kind = section.picture;
    this.store = input.store;
    this.model = input.model;
    this.progress = loadProgress(input.store);
    this.alignPlace();
  }

  /** Lessons can change between versions. The id of the prepared task decides, not the stored position. */
  private alignPlace(): void {
    const { place, prepared } = this.run;
    if (!("index" in place) && place.phase !== "challenge") return;
    if (this.task && (prepared === undefined || prepared === this.task.id)) return;
    if (!("index" in place)) { this.own.run = newRun(place); return; }
    const tasks = place.phase === "explain" ? this.section.explanation : this.section.practice;
    const index = tasks.findIndex((t) => t.id === prepared);
    if (index >= 0) place.index = index;
    else this.own.run = newRun({ phase: place.phase, index: 0 });
  }

  /** The practice folder as the student's terminal writes it, or with forward slashes, as many tools write it. Only for the screen, never for the model: it can hold a name. */
  folderPath(by: Shell | "tool"): string {
    const folder = this.sandbox.env.practiceDir.replace(/^[a-z]:/, (drive) => drive.toUpperCase());
    if (by === "powershell") return folder;
    const slashes = folder.replaceAll("\\", "/");
    return by === "tool" ? slashes : slashes.replace(/^([A-Z]):/, (_, drive: string) => `/${drive.toLowerCase()}`);
  }

  get own(): SectionProgress { return (this.progress.sections[this.section.id] ??= emptySection()); }
  get run(): Run { return (this.own.run ??= newRun({ phase: "goal" })); }

  /** Steps that the student already showed in the start check are left out, except the step on the screen. */
  get places(): Place[] {
    const steps = (phase: "explain" | "practice", tasks: Task[]) => tasks.map((_, index): Place => ({ phase, index }))
      .filter((place, index) => same(place, this.run.place) || !isKnown(tasks[index]!, this.own));
    return [
      { phase: "goal" }, ...(this.section.startCheck ? [{ phase: "check" as const }] : []),
      ...steps("explain", this.section.explanation), ...steps("practice", this.section.practice),
      { phase: "quiz" }, { phase: "challenge" }, { phase: "result" },
    ];
  }

  /** The first open item of a running start check. */
  get startItem(): StartItem | undefined {
    const results = this.own.check?.results;
    return results && this.section.startCheck?.items.find((i) => !(i.id in results));
  }

  /** Every round uses the next variant, because the feedback gave the previous answer away. */
  startQuestion(item: StartItem): Question | undefined {
    return item.variants?.[(this.own.check?.round ?? 0) % item.variants.length];
  }

  get startCheckDone(): boolean { return !!this.own.check && !this.startItem && !this.moment.item; }

  /** The next section, when it has lessons and is open. */
  get nextSection(): SectionEntry | undefined {
    const index = this.course.sections.findIndex((s) => s.id === this.section.id) + 1;
    const next = this.course.sections[index];
    return next?.section && tasksUntilOpen(this.course, index, this.progress) === 0 ? next : undefined;
  }

  picture(state: State, here?: string): Picture {
    if (this.section.picture === "folders") return toTree(state, here);
    return subject.picture.of(state, this.section.picture);
  }

  /** The situation now. After a finished step without a signal from VS Code, the lesson knows where the student is. */
  get now(): Picture {
    const { mode } = this.run;
    const here = mode === "demo" ? this.sandbox.demoFolder : this.here ?? (mode === "done" ? this.task?.after?.here : undefined);
    return this.picture(this.state!, here);
  }

  get task(): Task | undefined {
    const task = this.lessonTask;
    return task && this.section.service ? this.again(task) : task;
  }

  private readonly versions = new Map<string, Task>();
  /** On a website the work of an earlier time is still there. So a task that is done again uses other names. */
  private again(task: Task): Task {
    const again = this.own.tasks[task.id]?.again ?? 0, key = `${task.id} ${again}`;
    if (!this.versions.has(key)) this.versions.set(key, JSON.parse(JSON.stringify(task).replaceAll("{ronde}", again ? `-${again + 1}` : "").replaceAll("{nummer}", again ? ` ${again + 1}` : "")));
    return this.versions.get(key)!;
  }

  private get lessonTask(): Task | undefined {
    const { place } = this.run;
    if (place.phase === "explain") return this.section.explanation[place.index];
    if (place.phase === "practice") return this.section.practice[place.index];
    if (place.phase === "challenge") return this.section.challenges[this.own.challengeRuns % this.section.challenges.length];
    return undefined;
  }

  /** The explanation on a website is one story, and its result stays there. The practice tasks can always be done again. */
  get canRepeat(): boolean { return !this.section.service || this.run.place.phase !== "explain"; }

  get taskProgress(): TaskProgress | undefined { return this.task && this.own.tasks[this.task.id]; }
  get followUpStep(): FollowUpStep | undefined {
    return this.run.mode === "followUp" ? this.task?.followUp.steps[this.run.step] : undefined;
  }

  /** The note that the student still has to write. */
  get openNote(): Note | undefined {
    const { run, task } = this;
    if (run.mode === "do") return run.notes?.length ? undefined : task?.note;
    return run.questionAnswered ? this.followUpStep?.note : undefined;
  }

  /** A task with a note has two parts, each with its own instruction. */
  get instruction(): Instruction | undefined {
    return this.followUpStep?.do ?? this.openNote?.do ?? this.task?.do;
  }

  /** Files whose names the student still has to look up. A saved note shows the names in its folder. */
  get hidden(): string[] {
    const { run, task } = this;
    if (!task || (run.mode !== "do" && run.mode !== "followUp")) return [];
    const notes = run.mode === "do" ? (run.notes?.length ? [task.note] : []) : task.followUp.steps.slice(0, run.step).map((s) => s.note);
    return ((run.mode === "do" ? task.hide : task.followUp.hide) ?? []).filter((file) => !notes.some((n) => n?.folder && file.startsWith(`${n.folder}/`)));
  }

  /** The first thing that the student has not done yet in this step. */
  private unmet(needs: Need[] = []): string | undefined {
    const { run, here } = this;
    const looked = run.looked ?? [], fresh = looked.slice(looked.lastIndexOf("") + 1);
    const ran = (command: string, list: string[]) => {
      const [program, verb, ...options] = withProgram(command).split(" ");
      return list.some((l) => { const [by, v, ...given] = l.split(" "); return by === program && v === verb && options.every((o) => (o.startsWith("!") ? !given.includes(o.slice(1)) : given.includes(o))); });
    };
    const missing = needs.find((n) => n.state ? !this.state || !evaluate(n.state, this.state, run.baseline) : n.ran
      ? (subject.log || here !== undefined) && !(run.mode === "followUp" && run.failures >= LAST_BLOCK) && !n.ran.some((c) => ran(c, n.fresh ? fresh : looked))
      : here !== undefined && (
        (n.folder !== undefined && !sameFolder(here, n.folder)) ||
        (n.visited !== undefined && !run.visited?.some((v) => sameFolder(v, n.visited!))) ||
        (n.commands !== undefined && (run.ran ?? 0) < n.commands)));
    if (!missing) return undefined;
    const name = (folder: string) => folder === "." ? "oefenmap" : folder.split("/").at(-1)!;
    return missing.text ?? fill(here!.startsWith("..") ? T.outside : T.needFolder, { here: name(here!), folder: name(missing.folder!), button: this.openNote ? T.noteSave : T.needAnswer });
  }

  /** The open question with the fewest misses comes first, so a missed question returns later. */
  get quizItem(): QuizItem | undefined {
    const open = this.section.quiz.filter((q) => !this.own.quiz[q.id]?.correct);
    return [...open].sort((a, b) => (this.own.quiz[a.id]?.misses ?? 0) - (this.own.quiz[b.id]?.misses ?? 0))[0];
  }

  quizVariant(item: QuizItem): Question {
    return item.variants[(this.own.quiz[item.id]?.misses ?? 0) % item.variants.length]!;
  }

  /** A choice without right or wrong has a second part: after the option come its reasons. */
  asked(question: Question): Question {
    const option = this.run.chosen === undefined ? undefined : question.options[this.run.chosen];
    if (!option?.reasons) return question;
    if (!reasonQuestions.has(option)) reasonQuestions.set(option, { text: T.whichReason, options: option.reasons, of: { question, option } });
    return reasonQuestions.get(option)!;
  }

  /** Two failed attempts: show the smaller step and point to the next help step. */
  get needsSmallerStep(): boolean { return this.run.failures >= 2; }

  get canGoOn(): boolean {
    const { place, mode } = this.run;
    if (place.phase === "goal") return true;
    if (place.phase === "check") return this.startCheckDone && !allKnown(this.section, this.own);
    if (place.phase === "quiz") return !this.quizItem && !this.moment.answered;
    if (place.phase === "result") return false;
    return mode === "done" || (place.phase !== "challenge" && mode === "do" && !!this.taskProgress?.done);
  }

  start(): Promise<void> {
    return this.enqueue(async () => {
      const resumed = !!this.own.run && this.run.place.phase !== "goal";
      if (!this.progress.opened.includes(this.section.id)) this.progress.opened.push(this.section.id);
      this.progress.current = this.section.id;
      // The folder can belong to another section, or be gone.
      const other = this.progress.folderOf !== undefined && this.progress.folderOf !== this.section.id;
      if (this.run.place.phase === "check") {
        if (this.startItem) await this.prepareStartCheck();
      } else if (this.task && this.run.prepared !== undefined && other) {
        // Start this step again, but keep the help that was already open.
        const { place, helpShown, helpUsed } = this.run;
        this.own.run = { ...newRun(place), helpShown, helpUsed };
        if (!this.taskProgress?.done) await this.prepare();
      } else if (this.task && this.run.prepared !== undefined) {
        this.sandbox.follow(this.run.mode === "followUp" ? this.task.followUp.setup : this.task.setup);
        this.state = await this.sandbox.read();
        const empty = !Object.keys(this.state.workingFiles).length && !this.state.folders.length && await this.sandbox.isEmpty();
        if (empty) await this.prepare();
        // A question that was still on its way when VS Code closed will not arrive any more.
        const last = this.run.dialogue?.at(-1);
        if (this.run.dialogue && (!last || last.answer !== undefined)) { this.closeDialogue(); this.run.stuck = true; }
        await this.finishIfReady();
      } else if (!this.taskProgress?.done) await this.prepare();
      if (resumed) this.moment.welcome = true;
    });
  }

  dispatch(action: Action): Promise<void> { return this.enqueue(() => this.handle(action)); }

  /** Called after a command of the subject or a change in the folder. `looking` are commands that began to show something; their text can still be open in the terminal. */
  folderChanged(commands: Command[] = [], looking: Command[] = []): Promise<void> {
    return this.enqueue(async () => {
      if (this.run.place.phase === "check" && this.startItem && this.state) {
        if (await this.refresh()) this.moment.notYet = undefined;
        this.finishStartItem();
        return;
      }
      if (!this.task || this.run.prepared === undefined) return;
      this.commands.push(...commands);
      const changed = await this.refresh();
      const looked = (this.run.looked ??= []);
      if (changed && looked.at(-1)) looked.push("");
      looked.push(...looking.map(lookedAt));
      for (const command of commands.filter((c) => c.exit !== 0 && c.messages.length)) {
        const at = looked.lastIndexOf(lookedAt(command));
        if (at >= 0) looked.splice(at, 1);
      }
      let error: Explanation | undefined;
      for (const command of commands) error = explainError(this.course.errors, command, this.state!) ?? undefined;
      if (changed || commands.length) {
        this.moment.error = error;
        this.moment.notYet = undefined;
        this.moment.notice = undefined;
      }
      if (changed || commands.length || looking.length) this.moment.need = undefined;
      if (await this.finishIfReady()) return;
      if (error && !error.expected && (this.run.mode === "do" || this.run.mode === "followUp")) this.countFailure();
    });
  }

  /** True when the folder differs from the screen. The file watcher of VS Code can miss a new folder in a new folder. */
  async isBehind(): Promise<boolean> {
    return !!this.state && !same(this.state, await this.sandbox.read());
  }

  /** Called when VS Code reports the folder of the terminal. */
  movedTo(here: string | undefined): void {
    if (here === this.here) return;
    this.here = here;
    if (here !== undefined && !this.run.visited?.includes(here)) (this.run.visited ??= []).push(here);
    this.moment.need = undefined;
    if (this.section.picture === "folders") this.enqueue(async () => {}).catch(() => {});
  }

  /** Called when a command in the terminal has ended, if VS Code can tell. */
  commandEnded(): void {
    this.run.ran = (this.run.ran ?? 0) + 1;
    if (!this.moment.need) return;
    this.moment.need = undefined;
    this.enqueue(async () => {}).catch(() => {});
  }

  private enqueue(work: () => Promise<void>): Promise<void> {
    const result = this.queue.then(async () => {
      await work();
      await this.store.save(structuredClone(this.progress));
      this.onChange();
    });
    this.queue = result.catch(() => {});
    return result;
  }

  private async handle(action: Action): Promise<void> {
    const { run } = this;
    // An answer in the running dialogue keeps its error message and result in view.
    if (action.type !== "say") this.moment = { changes: [], badges: [], thinking: this.moment.thinking };
    switch (action.type) {
      case "next":
      case "previous": {
        const at = this.places.findIndex((p) => same(p, run.place));
        const target = this.places[at + (action.type === "next" ? 1 : -1)];
        if (target && (action.type === "previous" || this.canGoOn)) await this.goTo(target);
        return;
      }
      case "goto": {
        const practised = levelOf(this.section, this.own).practised;
        if (action.phase === "practice") return this.goTo({ phase: "practice", index: action.index ?? this.firstOpenPractice() }, true);
        if (practised || action.phase === "result") return this.goTo({ phase: action.phase });
        return;
      }
      case "startCheck":
        if (!this.section.startCheck || run.place.phase !== "check") return;
        this.own.check = { round: (this.own.check?.round ?? -1) + 1, results: {} };
        return this.prepareStartCheck();
      case "skipItem":
        if (this.startItem && !this.moment.item) this.recordStartItem(this.startItem, false);
        return;
      case "nextItem": return; // the moment is cleared above
      case "learn":
        this.own.known = [];
        return this.goTo({ phase: "explain", index: 0 });
      case "check":
        if (run.place.phase === "check" && this.startItem?.check) {
          await this.refresh();
          if (!this.finishStartItem()) this.moment.notYet = this.startItem.diagnose?.find((d) => this.passes(d.when))?.text ?? T.notYetDefault;
          return;
        }
        if (!this.task) return;
        if (this.openNote) {
          this.countFailure();
          this.moment.notYet = T.noteFirst;
          return;
        }
        await this.refresh();
        if (!(await this.finishIfReady())) {
          this.countFailure();
          this.moment.notYet = this.diagnose();
        }
        return;
      case "help":
        if (!this.task || run.mode !== "do" || run.helpShown >= 4) return;
        run.helpShown++;
        this.useHelp(run.helpShown);
        return;
      case "choice": {
        const option = this.task?.help.choice.options[action.option];
        if (option) this.moment.feedback = this.feedback("choice", this.task!.help.choice, action.option);
        return;
      }
      case "reconsider": delete run.chosen; return;
      case "answer": return this.answer(action.option);
      case "restore": return this.restore();
      case "again": return this.goTo(run.place, true);
      case "show":
        if (run.stuck || run.dialogue || run.mode === "followUp") this.toDemo();
        return;
      case "demoNext": return this.demoNext();
      case "think": return this.think();
      case "stopThinking":
        this.closeDialogue();
        run.stuck = false;
        return;
      case "say": return this.say(action.text);
      case "note": return this.note(action.text);
      case "connected":
        if (!this.task || run.prepared === undefined) return;
        // Without the connection the folder could not be filled from the website.
        if (!action.refused && !this.task.do.connect && await this.sandbox.isEmpty()) await this.build(run.mode === "followUp" ? this.task.followUp.setup : this.task.setup);
        else await this.refresh();
        if (action.refused) this.moment.notYet = action.refused;
        else await this.finishIfReady();
        return;
      case "newChallenge":
        if (levelOf(this.section, this.own).practised) await this.goTo({ phase: "challenge" }, true);
        return;
    }
  }

  private firstOpenPractice(): number {
    return Math.max(0, this.section.practice.findIndex((t) => !this.own.tasks[t.id]?.done && !isKnown(t, this.own)));
  }

  private async goTo(place: Place, fresh = false): Promise<void> {
    this.closeDialogue();
    this.own.run = newRun(place);
    // A finished challenge is never repeated at once: the next one is a new situation.
    if (place.phase === "challenge" && this.taskProgress?.done) this.own.challengeRuns++;
    this.commands = [];
    const done = this.taskProgress;
    if (this.section.service && done?.done && (fresh || place.phase === "challenge") && place.phase !== "explain") done.again = (done.again ?? 0) + 1;
    const task = this.task;
    if (!task) return;
    // Looking back at a finished task leaves the folder alone until the student asks for it.
    if (this.own.tasks[task.id]?.done && !fresh && place.phase !== "challenge") return;
    await this.prepare();
  }

  private async prepareStartCheck(): Promise<void> {
    await this.build(this.section.startCheck!.setup);
  }

  private finishStartItem(): boolean {
    const item = this.startItem;
    if (!item?.check || !this.passes(item.check)) return false;
    this.moment.item = { item };
    this.recordStartItem(item, true);
    return true;
  }

  /** After the last item, a goal is known when every item about it went well. A good result from an earlier round stays. */
  private recordStartItem(item: StartItem, correct: boolean): void {
    const { own, section } = this;
    own.check!.results[item.id] = correct;
    this.moment.badges = awardBadges(this.course, this.progress, new Date().toISOString());
    if (this.startItem) return;
    const shown = section.learningGoals.map((g) => g.id)
      .filter((g) => section.startCheck!.items.every((i) => !i.learningGoals.includes(g) || own.check!.results[i.id]));
    own.known = [...new Set([...(own.known ?? []), ...shown])];
    this.openNextSection();
  }

  private openNextSection(): void {
    const next = this.nextSection;
    if (next && !this.progress.opened.includes(next.id)) this.progress.opened.push(next.id);
  }

  private async prepare(): Promise<void> {
    if (!this.task) return;
    this.own.tasks[this.task.id] ??= emptyTask();
    await this.build(this.task.setup);
    this.run.prepared = this.task.id;
  }

  private async build(steps: SetupStep[]): Promise<void> {
    await this.sandbox.build(steps);
    this.progress.folderOf = this.section.id;
    this.state = this.previousState = await this.sandbox.read();
    delete this.run.chosen;
    delete this.run.notes;
    delete this.run.visited;
    delete this.run.ran;
    delete this.run.looked;
    delete this.run.event;
    this.run.baseline = subject.baseline(this.state);
    this.run.before = this.picture(this.state, ".");
    this.moment.changes = [];
  }

  private async refresh(): Promise<boolean> {
    let now = await this.sandbox.read();
    const before = this.state, { run, task } = this;
    // A teammate works at the same time, so the remote can change while the student is busy.
    if (task?.event && !run.event && (run.mode === "do" || run.mode === "demo") && evaluate(task.event.when, now, run.baseline)) {
      run.event = true;
      await this.sandbox.apply(task.event.steps);
      now = await this.sandbox.read();
    }
    this.state = now;
    if (!before || same(before, now)) return false;
    this.previousState = before;
    const changes = describeChange(before, now);
    if (changes.length) this.moment.changes = changes;
    return true;
  }

  private passes(check: Check): boolean { return evaluate(check, this.state!, this.run.baseline); }

  private diagnose(): string {
    if (this.run.mode === "followUp") return T.notYetFollowUp;
    return this.task?.diagnose.find((d) => this.passes(d.when))?.text ?? T.notYetDefault;
  }

  private countFailure(): void {
    const { run } = this;
    run.failures++;
    if (this.taskProgress) this.taskProgress.attempts++;
    if (run.mode === "do" && run.helpShown >= 4) run.stuck = true;
  }

  private useHelp(step: number): void {
    this.run.helpUsed = Math.max(this.run.helpUsed, step);
    const p = this.taskProgress;
    if (p && !p.helpSteps.includes(step)) p.helpSteps.push(step);
  }

  private async finishIfReady(): Promise<boolean> {
    const { run, task } = this;
    if (!task) return false;
    if (run.mode === "do" && run.prepared === task.id && !this.openNote && (!task.ask || run.questionAnswered) && this.passes(task.check)) {
      this.taskProgress!.attempts++;
      this.closeDialogue();
      run.stuck = false;
      if (task.questions.length) { run.mode = "questions"; run.step = 0; }
      else this.complete();
      return true;
    }
    const step = this.followUpStep;
    if (step && run.questionAnswered && (step.ask || step.note ? run.confirmed : this.passes(step.check!))) {
      this.taskProgress!.attempts++;
      run.failures = 0;
      run.questionAnswered = false;
      delete run.confirmed;
      if (++run.step >= task.followUp.steps.length) this.complete();
      return true;
    }
    return false;
  }

  private complete(): void {
    const { run, own } = this;
    const progress = this.taskProgress!;
    this.moment.approach = run.helpUsed > 0 ? T.withHelpNow : run.failures > 0 ? T.retriedNow : T.noHelpNow;
    run.mode = "done";
    run.failures = 0;
    progress.done = true;
    progress.lastHelp = run.helpUsed;
    if (run.place.phase === "challenge" && run.helpUsed < 4) own.challengeAchieved = true;
    this.moment.badges = awardBadges(this.course, this.progress, new Date().toISOString());
    this.openNextSection();
  }

  private feedback(kind: "answer" | "choice", question: Question, index: number) {
    const option = question.options[index]!;
    return { kind, correct: option.correct === true, text: option.feedback, option: index, question };
  }

  private async answer(index: number): Promise<void> {
    const { run } = this;
    if (run.place.phase === "quiz") {
      const item = this.quizItem;
      const question = item && this.asked(this.quizVariant(item));
      const option = question?.options[index];
      if (!item || !question || !option) return;
      if (option.reasons) { run.chosen = index; return; }
      delete run.chosen;
      const p = (this.own.quiz[item.id] ??= { correct: false, misses: 0 });
      this.moment.answered = { item, question };
      this.moment.feedback = { ...this.feedback("answer", question, index), returns: !option.correct };
      if (option.correct) p.correct = true; else p.misses++;
      return;
    }
    if (run.place.phase === "check") {
      const item = this.startItem;
      const question = item && !this.moment.item ? this.startQuestion(item) : undefined;
      const option = question?.options[index];
      if (!item || !question || !option) return;
      this.moment.item = { item, question };
      this.moment.feedback = this.feedback("answer", question, index);
      this.recordStartItem(item, option.correct === true);
      return;
    }
    const step = this.followUpStep;
    const base = run.mode === "questions" ? this.task?.questions[run.step] : run.mode === "do" ? this.task?.ask
      : step?.ask && run.questionAnswered ? step.ask : step?.question;
    const question = base && this.asked(base), option = question?.options[index];
    if (!question || !option || (this.openNote && (run.mode === "do" || step?.note))) return;
    // The answer to the question before the action needs nothing. The answer after it needs the action.
    const need = this.unmet(run.mode === "do" ? this.task?.needs : base === step?.ask ? step?.needs : undefined);
    if (need) {
      this.countFailure();
      this.moment.need = need;
      return;
    }
    if (run.mode === "do" && this.task?.needs) {
      await this.refresh();
      this.moment.changes = [];
      // The answer is about the situation after the action, so it does not count before that.
      if (!this.passes(this.task.check)) {
        this.countFailure();
        this.moment.notYet = this.diagnose();
        return;
      }
    }
    if (option.reasons) { run.chosen = index; return; }
    this.moment.feedback = this.feedback("answer", question, index);
    if (!option.correct) {
      if (run.mode === "do") this.countFailure();
      return;
    }
    delete run.chosen;
    if (run.mode === "questions") {
      if (++run.step >= this.task!.questions.length) this.complete();
    } else {
      if (step?.ask && run.questionAnswered) run.confirmed = true;
      run.questionAnswered = true;
      await this.refresh();
      this.moment.changes = [];
      // The answer is right, but the task also asks for an action.
      if (!(await this.finishIfReady()) && run.mode === "do") this.moment.notYet = this.diagnose();
    }
  }

  /** Compares the note with the names in the lesson. The text of the student itself is not kept. */
  private async note(text: string): Promise<void> {
    const note = this.openNote;
    if (!note || !text.trim()) return;
    const need = this.unmet(note.needs);
    if (need || !same(namesIn(text), namesIn(note.answer.join(" ")))) {
      this.countFailure();
      if (need) this.moment.need = need; else this.moment.noteWrong = note.wrong;
      return;
    }
    const { run } = this;
    (run.notes ??= []).push(note.saved);
    run.failures = 0;
    if (run.mode === "followUp") run.confirmed = true;
    await this.refresh();
    this.moment.changes = [];
    if (!(await this.finishIfReady()) || run.mode === "followUp") this.moment.notice = T.noteSaved;
  }

  private async restore(): Promise<void> {
    const { run, task } = this;
    if (run.place.phase === "check" && this.startItem) {
      await this.prepareStartCheck();
      this.moment.notice = T.restored;
      return;
    }
    if (!task) { this.moment.notice = T.nothingToRestore; return; }
    // The finished work is still on the website, so this step starts again with other names.
    if (this.section.service && run.mode === "done") { await this.goTo(run.place, true); this.moment.notice = T.restoredService; return; }
    if (run.mode === "followUp") {
      run.step = 0;
      run.questionAnswered = false;
      delete run.confirmed;
      await this.build(task.followUp.setup);
    } else {
      if (run.mode === "questions" || run.mode === "done") run.mode = "do";
      run.step = 0;
      run.questionAnswered = false;
      await this.prepare();
    }
    this.moment.notice = this.section.service ? T.restoredService : T.restored;
  }

  // Help step 6: demonstrate, then practise the same steps with other files.

  private toDemo(notice?: string): void {
    this.closeDialogue();
    this.useHelp(6);
    delete this.run.chosen;
    Object.assign(this.run, { mode: "demo", step: 0, stuck: false, failures: 0, questionAnswered: false });
    this.moment.notice = notice;
  }

  private async demoNext(): Promise<void> {
    const { run, task } = this;
    if (!task || run.mode !== "demo") return;
    if (this.section.service) {
      // The demonstration only shows pictures. The website and the folder stay as they are.
      if (run.step < task.demo.length) { run.step++; return; }
    } else if (run.step === 0) await this.build(task.setup);
    if (run.step < task.demo.length) {
      try {
        const step = task.demo[run.step]!;
        await this.sandbox.runDemoStep(step.command ? { ...step, command: subject.fill?.(step.command, this.state) ?? step.command } : step);
      } catch {
        run.step = 0;
        this.moment.notice = T.demoRestarted;
        return;
      }
      run.step++;
      await this.refresh();
      return;
    }
    run.mode = "followUp";
    run.step = 0;
    await this.build(task.followUp.setup);
  }

  // Help step 5: a Socratic dialogue. The model never decides about progress.

  private closeDialogue(): void {
    this.dialogueId++;
    delete this.run.dialogue;
    this.moment.thinking = false;
  }

  private think(): void {
    if (!this.run.stuck || this.run.mode !== "do") return;
    this.useHelp(5);
    this.run.dialogue = [];
    this.askModel();
  }

  private say(text: string): void {
    const { run } = this;
    const last = run.dialogue?.at(-1);
    if (!last || last.answer !== undefined || !text.trim()) return;
    last.answer = text.trim().slice(0, 500);
    if (run.dialogue!.length >= MAX_TURNS) this.toDemo(T.dialogueEnded);
    else this.askModel();
  }

  /** Runs outside the queue, so the student can keep working while the model answers. */
  private askModel(): void {
    const id = ++this.dialogueId;
    const task = this.task!, turns = this.run.dialogue!;
    this.moment.thinking = true;
    const prompt = buildPrompt({
      section: this.section, task, state: this.state!, commands: this.commands, helpShown: this.run.helpShown, turns, note: this.openNote,
    });
    const reply = this.model ? this.model.ask(prompt) : Promise.reject(new Error("No model"));
    reply.then(
      (text) => () => { turns.push({ question: acceptQuestion(text) ?? fallbackQuestion(task, turns.length) }); },
      () => () => this.toDemo(T.copilotUnavailable),
    ).then((apply) => this.enqueue(async () => {
      if (id !== this.dialogueId) return; // closed in the meantime
      this.moment.thinking = false;
      apply();
    })).catch(() => {});
  }
}
