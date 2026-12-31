// Solutions for every task about Git. test/framework/exercises.test.ts runs them with real Git.
import assert from "node:assert/strict";
import type { Check, Picture, State, Task } from "../src/core/types.ts";
import { branchRows, hasMerge } from "../src/subject/picture.ts";
import type { Cases, Student } from "./helpers.ts";

export const cases: Cases = {
  "uitleg-git-map": { incorrect: ["wrong answer"], alternative: ["git init", "right answer"] },
  "uitleg-commit": { incorrect: ["git commit"], alternative: ['git commit --message "Mijn plan"'] },
  "uitleg-staging": { incorrect: ["git add plan"], alternative: ["git add ."] },
  "uitleg-working-directory": { incorrect: ["git status"], alternative: ["edit plan.md: x", "git add -A"] },
  "uitleg-repository": { incorrect: ["git add plan.md"], alternative: ["git init ."] },
  "oefenen-commit": { incorrect: ["git commit -m Voeg taken toe"], alternative: ['git commit -a -m "Taken"'] },
  "oefenen-klaarzetten": { incorrect: ["git add lijst.md"], alternative: ['git commit -am "Oplader"'] },
  "oefenen-wijzigen": { incorrect: ["edit notities.md: x", 'git commit -m "x"'], alternative: ["edit notities.md: x", 'git commit -am "Les 2"'] },
  "oefenen-kiezen": { incorrect: ["git add .", 'git commit -m "Alles"'], alternative: ['git commit -m "Agenda" agenda.md'] },
  "oefenen-repository": { incorrect: ["git add gasten.md"], alternative: ["git init ."] },
  "oefenen-project": { incorrect: ['git commit -m "x"'], alternative: ["git init", "git add .", 'git commit -m "Start"'] },
  "challenge-cafe": {
    incorrect: ["git init", "edit prijzen.md: - Thee: 2", "git add .", 'git commit -m "Alles"'],
    alternative: ["edit prijzen.md: - thee 3", "git init", "git add menu.md prijzen.md", 'git commit -m "Menu"'],
  },
  "challenge-sportclub": {
    incorrect: ["git init", "git add teams.md trainingen.md", 'git commit -m "Zonder wijziging"'],
    alternative: ["edit trainingen.md: Dinsdag team B", "git init", "git add t*.md", "git add teams.md trainingen.md", 'git commit -m "Teams"'],
  },
  "uitleg-status": { incorrect: ["wrong answer"], alternative: ["git status --short", "right answer"] },
  "uitleg-verschil": { incorrect: ["wrong answer"], alternative: ["git diff reis.md", "right answer"] },
  "uitleg-klaar": { incorrect: ["git status", "right answer"], alternative: ["git add .", "git status", "right answer"] },
  "uitleg-log": { incorrect: ["wrong answer"], alternative: ["git log --oneline", "right answer"] },
  "uitleg-hash": { incorrect: ["wrong answer"], alternative: ["git log", "right answer"] },
  "uitleg-commit-bekijken": { incorrect: ["git show {hash2}", "wrong answer"], alternative: ["git show", "right answer"] },
  "oefenen-nieuw-bestand": { incorrect: ["wrong answer"], alternative: ["git status -s", "right answer"] },
  "oefenen-verschil": { incorrect: ["git status", "wrong answer"], alternative: ["git diff training.md", "right answer"] },
  "oefenen-klaar-bekijken": { incorrect: ["git diff", "wrong answer"], alternative: ["git diff --cached", "git diff drank.md", "right answer"] },
  "oefenen-log": { incorrect: ["wrong answer"], alternative: ["git log --reverse", "right answer"] },
  "oefenen-speuren": { incorrect: ["git show {hash1}", "wrong answer"], alternative: ["git log -p", "right answer"] },
  "oefenen-eerst-kijken": { incorrect: ["git diff", "right note", "git add .", 'git commit -m "Alles"'], alternative: ["git diff verslag.md", "right note", 'git commit -m "Rooster" rooster.md'] },
  "challenge-winkel": {
    incorrect: ["write prijzen.md: Appel: 1,00\\nBrood: 3,00\\nKaas: 5,50\\n", 'git commit -am "Alles"'],
    alternative: ["git log -p", "write prijzen.md: Kaas: 5,50\\nAppel: 1,00\\nBrood: 3,00\\n", 'git commit -m "Prijs" prijzen.md'],
  },
  "challenge-museum": {
    incorrect: ["write tijden.md: Zondag: 12 uur\\n", "git add tijden.md", 'git commit -m "Regel weg"'],
    alternative: ["write tijden.md: Zaterdag: 10 uur\\nZondag: 12 uur\\nMaandag: gesloten\\n", "git stage tijden.md", 'git commit -m "Tijd"'],
  },
  "uitleg-clone": { incorrect: ["git clone ../server/ries.git"], alternative: ["git clone ../server/reis.git reis"] },
  "uitleg-origin": { incorrect: ["git status", "right answer"], alternative: ["cd reis", "git status -sb", "right answer"] },
  "uitleg-push": { incorrect: ["git status"], alternative: ["git push origin HEAD"] },
  "uitleg-fetch": { incorrect: ["git pull"], alternative: ["git fetch origin"] },
  "uitleg-behind": { incorrect: ["wrong answer"], alternative: ["git status -sb", "right answer"] },
  "uitleg-pull": { incorrect: ["git fetch", "right answer"], alternative: ["git merge", "right answer"] },
  "oefenen-clone": { incorrect: ["git init", "right answer"], alternative: ["git clone ../server/muziek.git", "cd muziek", "right answer"] },
  "oefenen-push": { incorrect: ["wrong note", "git status", "right note"], alternative: ["git status", "right note", "git push --all"] },
  "oefenen-delen": { incorrect: ["edit boodschappen.md: Kaas", 'git commit -am "Kaas"'], alternative: ["edit boodschappen.md: Kaas", 'git commit -am "Kaas"', "git push origin HEAD"] },
  "oefenen-fetch": { incorrect: ["git status", "right answer"], alternative: ["git remote update", "git status -sb", "right answer"] },
  "oefenen-pull": { incorrect: ["git fetch", "right answer"], alternative: ["git fetch", "git merge", "right answer"] },
  "oefenen-eerst-pull": { incorrect: ["edit taken.md: Drinken: Lisa", 'git commit -am "Drinken"', "git push"], alternative: ["git fetch", "git merge", "edit taken.md: Drinken: Lisa", 'git commit -am "Drinken"', "git push"] },
  "challenge-festival": {
    incorrect: ["git clone ../server/festival.git", "cd festival", "edit programma.md: Zondag: jazz", 'git commit -am "Zondag"', "git push"],
    alternative: ["git clone ../server/festival.git", "cd festival", "git fetch", "git merge", "edit programma.md: Zondag: jazz", 'git commit -am "Zondag"', "git push"],
  },
  "challenge-krant": {
    incorrect: ["git clone ../server/krant.git", "cd krant", "git pull", "write artikelen.md: Pagina 3: puzzel", 'git commit -am "Puzzel"', "git push"],
    alternative: ["git clone ../server/krant.git", "cd krant", "git pull", "edit artikelen.md: Pagina 3: puzzel", 'git commit -am "Puzzel"', "git push origin HEAD"],
  },
  "uitleg-branch": { incorrect: ["wrong answer"], alternative: ["git branch -v", "right answer"] },
  "uitleg-switch": { incorrect: ["git switch dier"], alternative: ["git checkout dieren"] },
  "uitleg-terug-naar-main": { incorrect: ["wrong answer"], alternative: ["git checkout main", "right answer"] },
  "uitleg-branch-maken": { incorrect: ["git switch weer"], alternative: ["git branch weer", "git switch weer"] },
  "uitleg-commit-op-branch": { incorrect: ["git switch main", "edit regels.md: x", 'git commit -am "Regen"'], alternative: ["edit regels.md: x", 'git commit -am "Regen"'] },
  "uitleg-checkout": { incorrect: ["wrong answer"], alternative: ["git switch main", "right answer"] },
  "uitleg-checkout-b": { incorrect: ["git checkout kleuren"], alternative: ["git switch -c kleuren"] },
  "oefenen-checkout": { incorrect: ["git checkout -b contact", "right answer"], alternative: ["git switch -c contact main", "right answer"] },
  "oefenen-branches-bekijken": { incorrect: ["wrong answer"], alternative: ["git status", "right answer"] },
  "oefenen-wisselen": { incorrect: ["git switch zomer", "wrong answer"], alternative: ["git checkout actie", "right answer"] },
  "oefenen-branch-maken": { incorrect: ["git branch kleuren"], alternative: ["git checkout -b kleuren"] },
  "oefenen-apart": { incorrect: ["edit recept.md: Extra: aardbei", 'git commit -am "Fruit"', "git switch -c fruit"], alternative: ["edit recept.md: Extra: aardbei", "git switch -c fruit", 'git commit -am "Fruit"'] },
  "oefenen-vanaf-main": { incorrect: ["git switch -c route"], alternative: ["git switch -c route main"] },
  "oefenen-eerst-bewaren": { incorrect: ["git switch main"], alternative: ['git commit -am "Yoga"', "git checkout main"] },
  "challenge-bakker": {
    incorrect: ["git switch -c koffie", "edit prijzen.md: Koffie: 2 euro", 'git commit -am "Koffie"', "git switch main"],
    alternative: ["git switch -c koffie main", "edit prijzen.md: Koffie: 2 euro", 'git commit -am "Koffie"', "git checkout main"],
  },
  "challenge-schoolfeest": {
    incorrect: ["git switch main"],
    alternative: ['git commit -am "Band"', "git switch -c snacks main", "edit feest.md: Snack: friet", 'git commit -am "Snack"'],
  },
  "uitleg-merge": { incorrect: ["git switch thee", "right answer"], alternative: ["git merge --no-ff thee", "right answer"] },
  "uitleg-merge-commit": { incorrect: ["git merge caek", "right answer"], alternative: ["git merge cake", "right answer"] },
  "uitleg-branch-verwijderen": { incorrect: ["git branch -d main", "right answer"], alternative: ["git branch --delete thee", "right answer"] },
  "oefenen-samenvoegen": { incorrect: ["git switch tijden", "git merge main"], alternative: ["git merge refs/heads/tijden"] },
  "oefenen-richting": { incorrect: ["git merge main"], alternative: ["git checkout main", "git merge slot"] },
  "oefenen-merge-commit": { incorrect: ['git merge main -m "Voeg samen"', "right answer"], alternative: ["git checkout main", "git merge bloemen", "right answer"] },
  "oefenen-zelfde-bestand": { incorrect: ["git switch prijs", "git merge main", "right answer"], alternative: ["git merge prijs", "right answer"] },
  "oefenen-opruimen": { incorrect: ["git branch -D level"], alternative: ["git branch --merged", "git branch -d geluid"] },
  "oefenen-bijwerken": { incorrect: ["git switch main", 'git merge chat -m "Chat"'], alternative: ["git merge main"] },
  "challenge-ijsbaan": {
    incorrect: ['git merge naam -m "Naam"', "git switch main"],
    alternative: ["git checkout main", "git merge tarief", "git branch -d tarief", "git merge naam", "git branch -d naam"],
  },
  "challenge-park": {
    incorrect: ["git switch main", 'git commit -am "Honden"', "git switch main", 'git merge katten -m "Katten"'],
    alternative: ['git commit -am "Honden"', "git checkout main", "git merge honden", "git branch -d honden"],
  },
};

export const exceptions = {
  /** The folder check in Basis is done in the Explorer, which the extension cannot see. */
  answerWithoutAction: ["uitleg-git-map"],
  /** The text of these steps says which commit was added. */
  freshStart: ["uitleg-push", "uitleg-fetch"],
};

/** Hashes, the branch name, dates, sizes and paths differ per computer. */
export function sameOutput(line: string): string | undefined {
  // The lines about sending and counting appear only in a real terminal and differ per version.
  if (/objects|Delta|^Total|: Total/.test(line)) return undefined;
  return line.replace(/\b[0-9a-f]{7,40}\b|\b(?:main|master)\b|^Date: .*|^Author: .*|(?<=^Merge made by the ')(?:ort|recursive)/g, "*").replace(/\s+/g, " ").trim().toLowerCase();
}

export async function reachState(s: Student, state: Check): Promise<void> {
  if ("merged" in state) return s.type(`git merge ${state.merged.branch} -m "Voeg samen"`);
  if (!("branch" in state)) throw new Error(`Say here how a student reaches ${JSON.stringify(state)}`);
  await s.type(`git switch ${state.branch}`);
}

export function checkAfter(s: Student, task: Task): void {
  const after = task.after!, state = s.engine.state!;
  if (after.commits) assert.equal(state.commits.length, after.commits.length, "picture shows the right number of commits");
  assert.deepEqual(state.staged.map((f) => f.path), after.staged);
  assert.deepEqual(state.working.map((f) => f.path), after.working);
  assert.deepEqual(s.engine.now.fetched ?? [], after.fetched ?? []);
  assert.equal(s.engine.now.remote?.length, after.remote?.length);
  assert.equal(s.engine.now.branch, after.branch);
  // The student makes up some messages, so those only have to be in the same place.
  const free = (list: Record<string, string[]> = {}) => Object.entries(list).map(([name, commits]) => [name, commits.length, commits.slice(1)]).sort();
  assert.deepEqual(free(s.engine.now.branches), free(after.branches));
  if (s.engine.section.id === "mergen") assert.deepEqual(shape(s.engine.now), shape(after), "picture shows the right circles and lines");
}

/** The picture without the messages: which row is in which lane, which names are there and how many commits it builds on. */
const shape = (picture: Picture) => [branchRows(picture).map(({ lane, names }) => [lane, names]), hasMerge(picture)];

export async function solveFollowUp(s: Student, task: Task, index: number): Promise<void> {
  const { engine } = s, step = task.followUp.steps[index]!;
  const target = [...new Set([...JSON.stringify(task.followUp.setup).matchAll(/"path":"([^"]+)"/g)].map((m) => m[1]!))];
  const all = JSON.stringify(step.check);
  if (s.engine.section.id === "remote") {
    const { filesFolder: name } = s.sandbox, file = target.find((f) => all.includes(`"${f}"`));
    if (/upToDate/.test(all)) await s.type(engine.state!.repository ? "git pull" : `git clone ../server/${name}.git`);
    else if (/"fetched"/.test(all)) await s.type("git fetch");
    else if (/"pushed"/.test(all)) await s.type("git push");
    else if (step.do.openFile) await s.edit(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)?.[1] ?? "Nieuwe regel"}\n`);
    else { await s.type(`git add ${file}`); await s.type('git commit -m "Klaar"'); }
    return;
  }
  if (s.engine.section.id === "branches") {
    const to = /"branch":"([^"]+)"/.exec(all)?.[1];
    if (step.do.openFile) await s.edit(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)![1]}\n`);
    else if (/branchFileContains|headCommitFiles/.test(all)) { await s.type(`git add ${target.find((f) => all.includes(`"${f}"`))}`); await s.type('git commit -m "Klaar"'); }
    else await s.type(engine.state!.branches!.list.some((b) => b.name === to) ? `git switch ${to}` : `git switch -c ${to}`);
    return;
  }
  if (s.engine.section.id === "mergen") {
    const { branch: to = "" } = "merged" in step.check! ? step.check.merged : {}, name = /"(?:branch|branchExists)":"([^"]+)"/.exec(all)?.[1];
    if (to) await s.type(`git merge ${to} -m "Voeg samen"`);
    else if (/branchFileContains/.test(all)) { await s.type("git add ."); await s.type('git commit -m "Klaar"'); }
    else await s.type(/branchExists/.test(all) ? `git branch -d ${name}` : `git switch ${name}`);
    return;
  }
  const last = index === task.followUp.steps.length - 1 || !/fileStaged|filePending|isRepository/.test(all);
  if (/isRepository/.test(all)) await s.type("git init");
  else if (step.do.openFile && "workingFileContains" in step.check!) await s.replace(step.do.openFile, `${step.check.workingFileContains.text}\n`);
  else if (step.do.openFile) await s.edit(step.do.openFile, "Nieuwe regel\n");
  else if (/headCommitFiles|fileCommitted/.test(all) && !/^\{"any"/.test(all) && last) await s.type('git commit -m "Klaar"');
  else await s.type(`git add ${target.filter((f) => new RegExp(`"${f}"`).test(all.replace(/\{"not":\{[^}]*\}\}/g, ""))).join(" ")}`);
}

export const EMPTY_STATE: State = { workingFiles: {}, folders: [], repository: false, working: [], staged: [], commits: [], headFiles: {}, fetched: [] };
