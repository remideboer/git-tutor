import * as fs from "node:fs/promises";
import * as path from "node:path";
import { includes } from "../core/checks.ts";
import type { Subject } from "../core/subject.ts";
import type { Picture, State } from "../core/types.ts";
import { readGitLab, PROJECT } from "./gitlab.ts";
import { completeGitLab, gitLabPicture } from "./gitlab-picture.ts";
import { messageForm, typeOf } from "./messages.ts";
import { service } from "./service.ts";
import { branchPicture, fillHashes, gitVariables, gitVersion, readRepository, readState, runGit, templateDir, TEMPLATE_CONFIG } from "./git.ts";
import { describeGitChange, describeZones, hasMerge, renderZones } from "./picture.ts";
import { fromBeforeFramework, fromVersion1 } from "./progress.ts";
import { addTeammateCommit, cloneProject, git, remoteDir, SERVER_FOLDER, TEAMMATE_FOLDER } from "./repository.ts";
import { G } from "./text.ts";
import { TraceReader } from "./trace.ts";
import type { Commit, MessageForm } from "./types.ts";

const MINIMUM_GIT = [2, 23] as const;
const has = (list: { path: string }[], file: string) => list.some((f) => f.path === file);
const holds = (list: { hash: string }[], newest: { hash: string } | undefined) => !!newest && list.some((c) => c.hash === newest.hash);
const sameFiles = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
/** The commits since the start of the task, newest first. */
const made = (s: { commits: Commit[] }, baseline: number) => s.commits.slice(0, Math.max(0, s.commits.length - baseline));
const within = ({ is, min }: { is?: number; min?: number }, count: number) => (is === undefined || count === is) && (min === undefined || count >= min);
/** The kinds of picture that show branches. */
const BRANCHES = ["branches", "merge", "conflict", "strategy"];
/** The kinds of picture that show the hash of every commit. */
const HASHES = ["history", "undo"];
const conflicts = (state: State) => state.working.filter((f) => f.status === "conflict").map((f) => f.path);
const onGitLab = (state: State, name: string) => state.gitlab?.branches.find((b) => b.name === name);
/** A capital or a point more is not a reason to do an issue again. */
const sameTitle = (a: string, b: string) => [a, b].map((t) => t.toLowerCase().replace(/[.!]+$/, "").replace(/\s+/g, " ").trim()).every((t, _, all) => t === all[0]);
const branch = (state: State, name: string) => state.branches?.list.find((b) => b.name === name);

/** The picture on the first screen of a section, per kind of picture. A new kind needs one line here. */
const INTRO: Record<string, { title: string; text: string; picture: Picture }> = {
  basic: { title: G.goalPicture, text: G.goalPictureText, picture: { repository: true, working: ["plan.md"], staged: ["plan.md"], commits: ["Voeg plan toe"] } },
  history: { title: G.goalHistory, text: G.goalHistoryText, picture: { repository: true, working: ["plan.md"], staged: ["lijst.md"], commits: ["Voeg lijst toe", "Voeg plan toe"], hashes: ["b7d91e4", "4f0a2c8"] } },
  messages: { title: G.goalMessages, text: G.goalMessagesText, picture: { repository: true, working: [], staged: [], commits: ["fix: herstel lijst", "feat: voeg lijst toe", "docs: voeg uitleg toe"] } },
  undo: { title: G.goalUndo, text: G.goalUndoText, picture: { repository: true, working: ["plan.md"], staged: ["lijst.md"], commits: ["feat: voeg lijst toe", "feat: voeg plan toe"], hashes: ["b7d91e4", "4f0a2c8"] } },
  remote: { title: G.goalRemote, text: G.goalRemoteText, picture: { repository: true, working: [], staged: [], commits: ["Voeg lijst toe", "Voeg plan toe"], remote: ["Voeg plan toe"] } },
  merge: { title: G.goalMerge, text: G.goalMergeText, picture: { repository: true, working: [], staged: [], branch: "main", branches: { main: ["feat: voeg idee samen", "feat: probeer idee", "feat: voeg lijst toe", "feat: voeg plan toe"], idee: ["feat: probeer idee", "feat: voeg plan toe"] }, parents: { "feat: voeg idee samen": ["feat: voeg lijst toe", "feat: probeer idee"], "feat: probeer idee": ["feat: voeg plan toe"] } } },
  strategy: { title: G.goalStrategy, text: G.goalStrategyText, picture: { repository: true, working: [], staged: [], branch: "idee", branches: { main: ["feat: voeg plan toe"], develop: ["feat: voeg lijst toe", "feat: voeg plan toe"], idee: ["feat: probeer idee", "feat: voeg lijst toe", "feat: voeg plan toe"] } } },
  conflict: { title: G.goalConflict, text: G.goalConflictText, picture: { repository: true, working: ["plan.md"], conflicts: ["plan.md"], merging: true, staged: [], branch: "main", branches: { main: ["feat: begin om 9 uur", "feat: voeg plan toe"], idee: ["feat: begin om 10 uur", "feat: voeg plan toe"] } } },
  gitlab: { title: G.goalGitLab, text: G.goalGitLabText, picture: { repository: true, working: [], staged: [], commits: ["feat: voeg plan toe", "Initial commit"], branch: "plan", gitlab: { token: ["read_api", "write_repository"], branches: [{ name: "plan", message: "feat: voeg plan toe" }, { name: "main", message: "Initial commit" }], issues: [{ title: "Maak een plan", number: 1 }], requests: [{ branch: "plan", number: 1 }] } } },
  branches: { title: G.goalBranches, text: G.goalBranchesText, picture: { repository: true, working: [], staged: [], branch: "idee", branches: { main: ["feat: voeg lijst toe", "feat: voeg plan toe"], idee: ["feat: probeer idee", "feat: voeg lijst toe", "feat: voeg plan toe"] } } },
};

/** The hashes of commits in the picture after the task. A commit that does not exist yet has no hash. */
const hashesOf = (messages: string[] = [], now: Picture): string[] => {
  const known = new Map([[now.remote, now.remoteHashes], [now.fetched, now.fetchedHashes], [now.commits, now.hashes]].flatMap(([names = [], hashes = []]) => names.map((name, i) => [name, hashes[i]!] as const)));
  return messages.map((message) => known.get(message) ?? G.picture.newHash);
};

export const subject: Subject = {
  checks: {
    isRepository: (wanted: boolean, s) => s.repository === wanted,
    newCommits: (wanted: { is?: number; min?: number }, s, baseline) => within(wanted, s.commits.length - baseline),
    hasCommit: (message: string, s) => s.commits.some((c) => c.message === message),
    typedCommit: (wanted: { type?: string; files?: string[] }, s, baseline) => made(s, baseline).some((c) => typeOf(c.message) && (!wanted.type || typeOf(c.message) === wanted.type) && (!wanted.files || sameFiles(c.files, wanted.files))),
    messageForm: (form: MessageForm, s, baseline) => made(s, baseline).slice(0, 1).some((c) => messageForm(c.message) === form),
    headCommitFiles: (files: string[], s) => sameFiles(s.commits[0]?.files ?? [], files),
    fileCommitted: (file: string, s) => file in s.headFiles && !has(s.staged, file) && !has(s.working, file),
    fileStaged: (file: string, s) => has(s.staged, file),
    filePending: (file: string, s) => has(s.staged, file) || has(s.working, file),
    fileInWorkingDirectory: (file: string, s) => has(s.working, file),
    nothingStaged: (wanted: boolean, s) => (s.staged.length === 0) === wanted,
    fileInHead: (file: string, s) => file in s.headFiles,
    headFileContains: (wanted: { path: string; text: string }, s) => includes(s.headFiles[wanted.path], wanted.text),
    hasRemote: (wanted: boolean, s) => !!s.remote === wanted,
    pushed: (wanted: boolean, s) => holds(s.remote?.commits ?? [], s.commits[0]) === wanted,
    fetched: (wanted: boolean, s) => holds([...s.fetched, ...s.commits], s.remote?.commits[0]) === wanted,
    upToDate: (wanted: boolean, s) => holds(s.commits, s.remote?.commits[0]) === wanted,
    remoteFileContains: (wanted: { path: string; text: string }, s) => includes(s.remote?.files[wanted.path], wanted.text),
    branch: (name: string, s) => (s.branches ?? s.gitlab)?.current === name,
    branchExists: (name: string, s) => !!branch(s, name),
    commitsOn: (wanted: { branch: string; is?: number; min?: number }, s) => !!branch(s, wanted.branch) && within(wanted, branch(s, wanted.branch)!.commits.length),
    branchFileContains: (wanted: { branch: string; path: string; text: string }, s) => includes(branch(s, wanted.branch)?.files[wanted.path], wanted.text),
    merged: (wanted: { branch: string; into: string }, s) => holds(branch(s, wanted.into)?.commits ?? [], branch(s, wanted.branch)?.commits[0]),
    merging: (wanted: boolean, s) => !!s.merging === wanted,
    conflict: (file: string, s) => conflicts(s).includes(file),
    connected: (wanted: boolean, s) => (!!s.gitlab?.token && !s.gitlab.problem) === wanted,
    // At the start of a step the baseline holds the number of the token.
    newToken: (wanted: boolean, s, baseline) => (!!s.gitlab?.token && !s.gitlab.problem && s.gitlab.token.id !== baseline) === wanted,
    project: (wanted: boolean, s) => !!s.gitlab?.project?.main === wanted,
    mayCreateProject: (wanted: boolean, s) => !s.gitlab?.mayNotCreate === wanted,
    projectPrivate: (wanted: boolean, s) => !!s.gitlab?.project?.private === wanted,
    issue: (wanted: { title: string; open?: boolean }, s) => !!s.gitlab?.issues.some((i) => sameTitle(i.title, wanted.title) && (wanted.open === undefined || i.open === wanted.open)),
    onGitLab: (name: string, s) => !!onGitLab(s, name),
    gitlabFile: (wanted: { branch: string; path: string; text: string }, s) => includes(onGitLab(s, wanted.branch)?.files[wanted.path], wanted.text),
    mergeRequest: (wanted: { branch: string; state?: "open" | "merged"; closes?: string }, s) => !!s.gitlab?.requests.some((r) => r.branch === wanted.branch && r.into === (s.gitlab!.project?.main ?? "main") &&
      (wanted.state ? r.state === wanted.state : r.state !== "closed") && (!wanted.closes || s.gitlab!.issues.some((i) => sameTitle(i.title, wanted.closes!) && r.closes.includes(i.number)))),
    sameAsGitLab: (name: string, s) => s.gitlab?.current === name && !!s.gitlab.head && onGitLab(s, name)?.hash === s.gitlab.head,
  },
  steps: {
    async init(_, box) {
      await git(box, ["init", "-q"]);
      // Older versions of Git always start with "master". The lessons about branches name the first branch.
      await git(box, ["symbolic-ref", "HEAD", "refs/heads/main"]);
    },
    branch: (name: string, box) => git(box, ["checkout", "-q", "-b", name]),
    switch: (name: string, box) => git(box, ["checkout", "-q", name]),
    async merge(value: { branch: string; message?: string; conflict?: true; squash?: true }, box) {
      await git(box, ["merge", ...(value.squash ? ["--squash"] : value.message ? ["-m", value.message] : ["--no-edit"]), value.branch]);
      const halfway = await fs.access(path.join(box.workFolder, ".git", "MERGE_HEAD")).then(() => true, () => false);
      if (halfway !== !!value.conflict) throw new Error(`Merging ${value.branch} should ${value.conflict ? "" : "not "}give a conflict`);
    },
    delete: (name: string, box) => git(box, ["branch", "-D", name]),
    stage: (file: string, box) => git(box, ["add", "--", file]),
    commit: (message: string, box) => git(box, ["commit", "-q", "-m", message]),
    remote: (name: string, box) => git(box, ["init", "-q", "--bare", `../${SERVER_FOLDER}/${name}.git`]),
    clone: (_, box) => git(box, ["clone", "-q", `../${SERVER_FOLDER}/${box.filesFolder}.git`]),
    project: async (value: "website" | "clone" | { branch: string }, box) => (value === "website" ? undefined : cloneProject(box, typeof value === "object" ? value.branch : undefined)),
    fetch: (_, box) => git(box, ["fetch", "-q"]),
    teammate: (value, box) => addTeammateCommit(box, value.write, value.commit),
  },
  follow(steps) {
    let filesFolder: string | undefined, startFolder: string | undefined;
    for (const step of steps) {
      if ("remote" in step) filesFolder = step.remote;
      if ("clone" in step) startFolder = filesFolder;
      if ("project" in step) { filesFolder = PROJECT; if (step.project !== "website") startFolder = PROJECT; }
    }
    return { filesFolder, startFolder };
  },
  names: (steps) => ["main", ...steps.flatMap((step) => ("branch" in step ? step.branch : []))],
  sideFolders: [SERVER_FOLDER, TEAMMATE_FOLDER],
  async create({ env }) {
    await fs.mkdir(templateDir(env), { recursive: true });
    await fs.writeFile(path.join(templateDir(env), "config"), TEMPLATE_CONFIG);
  },
  ignored: [".git"],
  variables: gitVariables,
  async read(box, base) {
    if (box.kind === "gitlab") {
      const ask = async (...args: string[]) => (await runGit(box.env, args, box.workFolder)).stdout.trim();
      const [local, gitlab] = await Promise.all([readRepository(box.env, base, path.join(box.env.practiceDir, PROJECT)), readGitLab(box)]);
      const [current, head] = local.repository ? await Promise.all([ask("symbolic-ref", "--short", "-q", "HEAD"), ask("rev-parse", "-q", "--verify", "HEAD")]) : [];
      return { ...local, gitlab: { ...gitlab, ...(current ? { current } : {}), ...(head ? { head } : {}) } };
    }
    return readState(box.env, base, box.filesFolder === "." ? undefined : { name: box.filesFolder, dir: remoteDir(box) }, BRANCHES.includes(box.kind ?? ""));
  },
  baseline: (state) => (state.gitlab ? state.gitlab.token?.id ?? 0 : state.commits.length),
  run: { git: (args, folder, box) => git(box, args, folder) },
  log: { variables: (file) => ({ GIT_TRACE2_EVENT: file }), reader: () => new TraceReader() },
  service,
  tool: {
    async check() {
      const version = await gitVersion();
      if (!version) return "missing";
      return version[0] > MINIMUM_GIT[0] || (version[0] === MINIMUM_GIT[0] && version[1] >= MINIMUM_GIT[1]) ? "ready" : "old";
    },
    website: "https://git-scm.com/downloads",
  },
  picture: {
    of: (state, kind) => ({
      repository: state.repository,
      working: state.repository ? state.working.map((f) => f.path) : Object.keys(state.workingFiles).sort(),
      staged: state.staged.map((f) => f.path),
      commits: state.commits.map((c) => c.message),
      ...(state.remote ? { fetched: state.fetched.map((c) => c.message), remote: state.remote.commits.map((c) => c.message) } : {}),
      ...(state.branches ? branchPicture(state.branches) : {}),
      ...(state.gitlab ? gitLabPicture(state.gitlab) : {}),
      ...(conflicts(state).length ? { conflicts: conflicts(state) } : {}),
      ...(state.merging ? { merging: true } : {}),
      ...(HASHES.includes(kind ?? "") ? { hashes: state.commits.map((c) => c.hash) } : {}),
      ...(HASHES.includes(kind ?? "") && state.remote ? { fetchedHashes: state.fetched.map((c) => c.hash), remoteHashes: state.remote.commits.map((c) => c.hash) } : {}),
    }),
    draw: renderZones,
    describe: describeZones,
    key: (p) => [p.repository !== false, p.working ?? [], p.staged ?? [], p.commits ?? [], p.fetched ?? [], p.remote ?? [], p.branch ?? "", Object.entries(p.branches ?? {}).sort(), p.conflicts ?? [], !!p.merging, p.gitlab ?? null],
    notes: (now, after) => [G.pictureNote, now.gitlab && G.gitlabNote, now.gitlab?.issues?.length && G.issueNote, now.gitlab?.requests?.length && G.requestNote, now.hashes && G.hashNote, now.remote && G.remoteNote, now.branches && G.branchNote, (now.conflicts?.length || after?.conflicts?.length) && G.conflictNote, hasMerge(now, after) && G.mergeNote, now.branches && now.hidden?.length && G.branchHidden, (now.fetched?.length || after?.fetched?.length) && G.fetchedNote].filter(Boolean).join(" "),
    same: (now) => (now.gitlab ? G.pictureSameGitLab : now.hashes ? G.pictureSameGit : G.pictureSameLook),
    intro: (kind) => INTRO[kind ?? "basic"] ?? INTRO.basic!,
    /** The commits that are there already keep their hash in the picture of the situation after the task. */
    complete: (after, now, before) => after.gitlab ? completeGitLab(after, now, before ?? now) : now.hashes
      ? { ...after, hashes: hashesOf(after.commits, now), ...(after.remote ? { fetchedHashes: hashesOf(after.fetched, now), remoteHashes: hashesOf(after.remote, now) } : {}) } : after,
  },
  comparePlaces: (c) => {
    const [was, is] = c.newIn === "repository" ? [G.picture.compareBefore, G.picture.compareAfter]
      : [G.picture.compareCommit, c.newIn === "staged" ? G.picture.compareStaged : G.picture.compareWorking];
    return [{ title: was, zone: "repository" }, { title: is, zone: c.newIn! }];
  },
  describeChange: describeGitChange,
  placeholders(state) {
    const latest = state.commits[0];
    return {
      message: latest?.message ?? "", files: latest?.files.join(" en ") ?? "", commits: state.commits.length,
      branch: state.branches?.current ?? state.gitlab?.current ? `\`${state.branches?.current ?? state.gitlab?.current}\`` : "",
      pending: state.working.map((f) => f.path).join(" en "),
    };
  },
  fill: (text, state) => fillHashes(text, state).replaceAll("{project}", state?.gitlab?.project?.clone ?? `https://gitlab.voorbeeld.nl/jouw-naam/${PROJECT}.git`)
    .replace(/\{issue:([^}]+)\}/g, (_, title: string) => String(state?.gitlab?.issues.find((i) => sameTitle(i.title, title))?.number ?? "nummer")),
  describeForModel(state: State, name) {
    const names = (list: { path: string }[]) => list.map((f) => name(f.path)).join(", ") || "leeg";
    // Only numbers: a message of a commit can hold personal data.
    const remote = state.remote ? ` Commits op de remote: ${state.remote.commits.length}. Opgehaald, maar nog niet in de bestanden: ${state.fetched.length}.` : "";
    // The name of a branch can hold personal data too.
    const branchName = (n: string | undefined) => (n === "main" ? n : name(n ?? "", "[andere branch]"));
    const branches = state.branches ? ` Branches: ${state.branches.list.map((b) => `${branchName(b.name)} met ${b.commits.length} commits`).join(", ")}. Huidige branch: ${branchName(state.branches.current)}.${state.merging ? ` Er is een merge bezig. Bestanden met een conflict: ${conflicts(state).map((f) => name(f)).join(", ") || "geen"}.` : ""}` : "";
    const { gitlab } = state;
    const website = gitlab ? ` Op GitLab: ${gitlab.branches.length} branches, ${gitlab.issues.filter((i) => i.open).length} open issues, ${gitlab.requests.filter((r) => r.state === "open").length} open merge requests, ${gitlab.requests.filter((r) => r.state === "merged").length} samengevoegde merge requests.${gitlab.current ? ` Huidige branch: ${branchName(gitlab.current)}.` : ""}` : "";
    if (gitlab && !state.repository) return `Toestand: ${gitlab.problem ? "er is nog geen verbinding met GitLab" : "er is nog geen kopie van het project op de computer"}.${website}`;
    return state.repository
      ? `Toestand: working directory: ${names(state.working)}. Staging area: ${names(state.staged)}. Aantal commits: ${state.commits.length}.${remote}${branches}${website}`
      : state.remote ? "Toestand: er is nog geen kopie van de remote." : "Toestand: de map is nog geen repository.";
  },
  migrate(progress) {
    const basis = progress.sections.basis;
    if ((progress.version as number) === 1 && basis) fromVersion1(basis);
    for (const { run } of Object.values(progress.sections)) if (run) fromBeforeFramework(run);
  },
};
