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
  "uitleg-duidelijk-bericht": { incorrect: ["git log --oneline", "wrong answer"], alternative: ["git log", "right answer"] },
  "uitleg-feat": { incorrect: ['git commit -m "feat voeg plattegrond toe"'], alternative: ['git commit -m "voeg plattegrond toe"', 'git commit --amend -m "feat: voeg plattegrond toe"'] },
  "uitleg-fix": { incorrect: ['git commit -m "feat: herstel openingstijd"'], alternative: ['git commit -m "fix(tijd): Herstel tijd"'] },
  "uitleg-docs": { incorrect: ['git commit -m "docs:voeg uitleg toe"'], alternative: ['git commit -m "Docs: Uitleg"'] },
  "uitleg-apart": { incorrect: ["git add .", 'git commit -m "fix: herstel prijs"'], alternative: ['git commit -m "fix: herstel prijs" zwembad.md', 'git commit -am "docs: voeg uitleg toe"'] },
  "oefenen-types-lezen": { incorrect: ["wrong answer"], alternative: ["git log", "right answer"] },
  "oefenen-bericht": { incorrect: ['git commit -m "feature: voeg ezels toe"'], alternative: ['git commit -m "feat!: ezels"'] },
  "oefenen-type": { incorrect: ["write voer.md: Zakje voer: 1 euro\\n", 'git commit -am "feat: prijs"'], alternative: ["write voer.md: Zakje voer: 1 euro\\n", 'git commit -am "fix: herstel prijs"'] },
  "oefenen-uitleg-type": { incorrect: ["edit README.md: Maak voor elk dier een eigen bestand.", 'git commit -am "feat: uitleg"'], alternative: ["edit README.md: Een eigen bestand per dier.", 'git commit -am "docs: uitleg"'] },
  "oefenen-twee-commits": {
    incorrect: ["git add .", 'git commit -m "feat: voeg varkens toe"'],
    alternative: ["git add varkens.md", 'git commit -m "feat: voeg varkens toe"', 'git commit -am "fix: herstel gras"'],
  },
  "challenge-bioscoop": {
    incorrect: ["git add film.md", 'git commit -m "feat: voeg film toe"', 'git commit -am "fix: herstel stoelen"'],
    alternative: ['git commit -m "docs: voeg uitleg toe" README.md', 'git commit -m "fix: herstel stoelen" zaal.md', "git add .", 'git commit -m "feat: voeg film toe"'],
  },
  "challenge-dierenarts": {
    incorrect: ['git commit -m "docs: voeg uitleg toe" README.md', 'git commit -m "fix: herstel plaats" adres.md', "git add .", 'git commit -m "feat: voeg spoed toe"'],
    alternative: ['git commit -m "docs: voeg uitleg toe" README.md', "git push", 'git commit -m "fix: herstel plaats" adres.md', "git add .", 'git commit -m "feat: voeg spoed toe"', "git push"],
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
  "uitleg-squash": { incorrect: ["git merge ijs", "right answer"], alternative: ["git merge ijs --squash", "right answer"] },
  "uitleg-squash-commit": { incorrect: ["git merge ijs", "right answer"], alternative: ["git commit -a -m \"feat: ijs\"", "right answer"] },
  "uitleg-squash-opruimen": { incorrect: ["git branch -d ijs", "right answer"], alternative: ["git branch --delete --force ijs", "right answer"] },
  "uitleg-squash-kiezen": { incorrect: ["wrong answer"], alternative: ["wrong answer", "right answer"] },
  "oefenen-squash": { incorrect: ["git merge tips", "git branch -d tips"], alternative: ["git merge tips --squash", 'git commit -am "feat: tips"', "git branch --delete --force tips"] },
  "oefenen-squash-kiezen": { incorrect: ["wrong answer"], alternative: ["wrong answer", "right answer"] },
  "challenge-ijsbaan": {
    incorrect: ["git switch main", "git merge naam", "git merge tarief", "git branch -d naam", "git branch -d tarief"],
    alternative: ["git checkout main", "git merge --squash tarief", 'git commit -m "feat: prijs"', "git branch -D tarief", "git merge naam", "git branch -d naam"],
  },
  "challenge-park": {
    incorrect: ["git switch main", 'git commit -am "Honden"', "git switch main", 'git merge katten -m "Katten"'],
    alternative: ['git commit -am "Honden"', "git checkout main", "git merge honden --squash", 'git commit -m "feat: honden"', "git branch --delete --force honden"],
  },
  "uitleg-conflict": { incorrect: ["git switch laat", "right answer"], alternative: ["git merge laat -m \"Voeg laat samen\"", "right answer"] },
  "uitleg-conflict-lezen": { incorrect: ["git merge --abort", "right answer"], alternative: ["git diff", "right answer"] },
  "uitleg-conflict-aanpassen": { incorrect: ["write feest.md: Feest: zaterdag\\n<<<<<<< HEAD\\nTijd: 21 uur\\nPlaats: kantine\\n"], alternative: ["git checkout --theirs feest.md"] },
  "uitleg-conflict-afmaken": { incorrect: ["git add feest.md"], alternative: ['git commit -am "Klaar"'] },
  "uitleg-merge-stoppen": { incorrect: ["git status", "right answer"], alternative: ["git reset --merge", "right answer"] },
  "oefenen-conflict-maken": {
    incorrect: ["write film.md: Film: Robot 2\\nPrijs: 8 euro\\nZaal: 1\\nTijd: 20 uur\\nMuziek: ja\\n", 'git commit -am "Titel"', "git merge groot", "right answer"],
    alternative: ["write film.md: Film: Robot\\nPrijs: 8 euro\\nZaal: 7\\nTijd: 20 uur\\nMuziek: ja\\n", 'git commit -am "Zaal"', "git switch groot", "git merge main", "right answer"],
  },
  "oefenen-zelf-veroorzaken": {
    incorrect: ["git switch -c idee", "edit pizza.md: Extra: ui", 'git commit -am "Ui"', "git switch main", "git merge idee", "right answer"],
    alternative: ["git branch idee", "edit pizza.md: Extra: ui", 'git commit -am "Ui"', "git switch idee", "edit pizza.md: Extra: ei", 'git commit -am "Ei"', "git merge main", "right answer"],
  },
  "oefenen-beide-regels": {
    incorrect: ["git merge sport", 'git commit -am "Klaar"'],
    alternative: ["git merge sport", "write tas.md: Tas: rood\\nBoek: wiskunde\\nSchoenen: blauw\\nSchrift: geel\\n", 'git commit -am "Beide"'],
  },
  "oefenen-knoppen": { incorrect: ["git checkout --ours logo.md", "git add logo.md", 'git commit -m "Groen"'], alternative: ["git checkout --theirs logo.md", 'git commit -am "Oranje"'] },
  "oefenen-twee-bestanden": {
    incorrect: ["write kop.md: Titel: Winterpret\\n", "git add kop.md"],
    alternative: ["git checkout --theirs kop.md", "git checkout --ours voet.md", 'git commit -am "Winter"'],
  },
  "oefenen-merge-stoppen": { incorrect: ["git merge folder"], alternative: ["git reset --merge", "git merge folder"] },
  "challenge-escaperoom": {
    incorrect: ["write escaperoom.md: Kamer: kelder\\nTijd: 45 minuten\\nPrijs: 15 euro\\n", 'git commit -am "Klaar"'],
    alternative: ["git merge --abort", "git merge kort", "git checkout --theirs escaperoom.md", 'git commit -am "Kort"'],
  },
  "challenge-fietsen": {
    incorrect: ["git merge --abort", "git switch actie"],
    alternative: ["git reset --merge", "git checkout actie", "git merge main", "write fietsen.md: Verhuur: Wiel\\nPrijs: 10 euro\\nActie: maandag gratis\\nHelm: 2 euro\\n", 'git commit -am "Beide"'],
  },
  "uitleg-restore": { incorrect: ["git add kamp.md", "right answer"], alternative: ["git checkout -- kamp.md", "right answer"] },
  "uitleg-restore-staged": { incorrect: ["git restore kamp.md", "right answer"], alternative: ["git reset kamp.md", "right answer"] },
  "uitleg-revert": { incorrect: ["git revert --no-edit {hash2}", "right answer"], alternative: ["git revert --no-edit HEAD", "right answer"] },
  "uitleg-reset-soft": { incorrect: ["git reset --mixed {hash2}", "right answer"], alternative: ["git reset --soft HEAD~1", "right answer"] },
  "uitleg-reset-mixed": { incorrect: ["git reset --hard {hash2}", "right answer"], alternative: ["git reset {hash2}", "right answer"] },
  "uitleg-reset-hard": { incorrect: ["git reset --soft {hash2}", "right answer"], alternative: ["git reset --mixed {hash2}", "git restore kamp.md", "right answer"] },
  "uitleg-gedeelde-commit": { incorrect: ["git reset --hard {hash2}", "git push", "right answer"], alternative: ["git revert --no-edit HEAD", "git push origin HEAD", "right answer"] },
  "oefenen-verkeerde-wijziging": { incorrect: ["git restore les.md"], alternative: ["git checkout -- toets.md"] },
  "oefenen-niet-in-commit": { incorrect: ['git commit -m "Alles"'], alternative: ["git reset wachtwoord.md", 'git commit -m "Zaal"'] },
  "oefenen-oudere-commit": { incorrect: ["git revert --no-edit {hash1}"], alternative: ["git revert --no-edit HEAD~1"] },
  "oefenen-vergeten-bestand": { incorrect: ["git add bron.md", 'git commit -m "Bron"'], alternative: ["git add bron.md", "git commit --amend --no-edit"] },
  // Unstaging with `git restore --staged` after `reset --soft` goes wrong in Git before 2.25.1: the commit still holds both files.
  "oefenen-splitsen": {
    incorrect: ["git reset --mixed {hash2}", "git add .", 'git commit -m "Weer alles"'],
    alternative: ["git reset --soft {hash2}", "git reset --mixed HEAD", "git add rock.md", 'git commit -m "Rock"', "git add jazz.md", 'git commit -m "Jazz"'],
  },
  "oefenen-proef-weg": { incorrect: ["git reset --hard {hash2}"], alternative: ["git reset --mixed {hash3}", "git restore robot.md"] },
  "oefenen-gedeeld-of-niet": { incorrect: ["git revert --no-edit {hash1}", "right answer"], alternative: ["git reset --hard HEAD~1", "right answer"] },
  "challenge-theater": {
    incorrect: ["git reset --hard {hash2}"],
    alternative: ["git restore --staged notitie.md", "git reset --hard HEAD~1", "git revert --no-edit HEAD", "git push origin HEAD"],
  },
  "challenge-dierentuin": {
    incorrect: ["git restore dieren.md", "git reset --hard {hash2}"],
    alternative: ["git reset --mixed HEAD~1", "git revert --no-edit HEAD", "git push", "git restore dieren.md"],
  },
  "uitleg-strategie": { incorrect: ["wrong answer"], alternative: ["git branch -v", "right answer"] },
  "uitleg-per-taak": { incorrect: ["git switch cursus"], alternative: ["git checkout -b cursus"] },
  "uitleg-develop": { incorrect: ["git switch develop"], alternative: ["git branch develop", "git switch develop"] },
  "uitleg-uitbrengen": { incorrect: ["git switch develop", "git merge main"], alternative: ['git merge --no-ff develop -m "feat: nieuwe versie"'] },
  "uitleg-spoed": { incorrect: ["git switch main", 'git merge develop -m "feat: alles"'], alternative: ["git merge main"] },
  "uitleg-strategie-kiezen": { incorrect: ["wrong answer"], alternative: ["wrong answer", "right answer"] },
  "oefenen-strategie-herkennen": { incorrect: ["wrong answer"], alternative: ["git branch -v", "right answer"] },
  "oefenen-nieuwe-taak": { incorrect: ["git switch -c pauze", "edit schema.md: Pauze: 10 uur", 'git commit -am "feat: pauze"'], alternative: ["git switch -c pauze main", "edit schema.md: Pauze: 10 uur", 'git commit -am "feat: pauze"'] },
  "oefenen-taak-klaar": { incorrect: ["git merge quiz"], alternative: ["git checkout main", 'git merge --no-ff quiz -m "feat: quiz"', "git branch -d quiz"] },
  "oefenen-naar-develop": {
    incorrect: ["git switch -c fiets", "edit tarief.md: Fiets: 2 euro", 'git commit -am "feat: fiets"'],
    alternative: ["git switch -c fiets develop", "edit tarief.md: Fiets: 2 euro", 'git commit -am "feat: fiets"', "git switch develop", "git merge --no-ff fiets"],
  },
  "oefenen-spoed": {
    incorrect: ["git switch -c spoed", "write tijden.md: Open: 9 uur\\n", 'git commit -am "fix: tijd"', "git switch main", "git merge spoed"],
    alternative: ["git switch -c spoed main", "write tijden.md: Open: 9 uur\\n", 'git commit -am "fix: tijd"', "git switch develop", "git merge spoed", "git switch main", "git merge spoed"],
  },
  "oefenen-strategie-kiezen": { incorrect: ["wrong answer"], alternative: ["wrong answer", "right answer"] },
  "challenge-reisbureau": {
    incorrect: ["git switch main", "git switch -c prijs", "write reizen.md: Reis: Rome\\nPrijs: 190 euro\\n", 'git commit -am "fix: prijs"', "git switch main", "git merge prijs"],
    alternative: ["git switch -c prijs main", "write reizen.md: Reis: Rome\\nPrijs: 190 euro\\n", 'git commit -am "fix: prijs"', "git switch main", "git merge prijs", "git switch develop", "git merge main"],
  },
  "challenge-muziekschool": {
    incorrect: ["git switch main", "git merge huur"],
    alternative: ["git checkout develop", "git merge --no-ff drumles", "git branch -d drumles", "git checkout main", "git merge --no-ff develop"],
  },
};

export const exceptions = {
  /** The folder check in Basis is done in the Explorer, which the extension cannot see. Reading a file in the editor leaves no trace either. */
  answerWithoutAction: ["uitleg-git-map", "uitleg-conflict-lezen", "uitleg-strategie-kiezen", "oefenen-strategie-kiezen", "uitleg-squash-kiezen", "oefenen-squash-kiezen"],
  /** The text of these steps says which commit or which change was added. */
  freshStart: ["uitleg-squash", "uitleg-squash-kiezen", "uitleg-feat", "uitleg-fix", "uitleg-docs", "uitleg-apart", "uitleg-push", "uitleg-fetch", "uitleg-merge-stoppen", "uitleg-restore-staged", "uitleg-revert", "uitleg-reset-soft", "uitleg-reset-mixed", "uitleg-reset-hard", "uitleg-gedeelde-commit", "uitleg-develop", "uitleg-uitbrengen", "uitleg-spoed", "uitleg-strategie-kiezen"],
};

/** Hashes, the branch name, dates, sizes and paths differ per computer. */
export function sameOutput(line: string): string | undefined {
  // The lines about sending and counting appear only in a real terminal and differ per version.
  if (/objects|Delta|^Total|: Total|^ Date: /.test(line)) return undefined;
  return line.replace(/\b[0-9a-f]{7,40}\b|\b(?:main|master)\b|^Date: .*|^Author: .*|(?<=^Merge made by the ')(?:ort|recursive)/g, "*").replace(/\s+/g, " ").trim().toLowerCase();
}

export async function reachState(s: Student, state: Check): Promise<void> {
  if ("conflict" in state || s.engine.section.id === "herstellen" || s.engine.task?.id.startsWith("uitleg-squash")) {
    // The task says how the student gets there. Its own solution does the same.
    const { task, run } = s.engine;
    if (run.mode === "followUp") return s.type(/git merge [^`]+/.exec(s.engine.followUpStep!.hint)![0]);
    for (const step of task!.demo) if (step.command) await s.type(step.command); else await s.replace(step.write!.path, step.write!.text);
    return;
  }
  if ("not" in state && "merging" in state.not) return s.type("git merge --abort");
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
  assert.deepEqual([s.engine.now.conflicts ?? [], !!s.engine.now.merging], [after.conflicts ?? [], !!after.merging]);
  if (["mergen", "conflicten", "strategie"].includes(s.engine.section.id)) assert.deepEqual(shape(s.engine.now), shape(after), "picture shows the right circles and lines");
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
  if (s.engine.section.id === "berichten") {
    const wanted = /"typedCommit":\{"type":"([^"]+)","files":\["([^"]+)"\]/.exec(all);
    if (step.do.openFile) await s.replace(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)?.[1] ?? "# Titel\nNieuwe regel"}\n`);
    else if (/"pushed"/.test(all)) await s.type("git push");
    else {
      await s.type(`git add ${wanted![2]}`);
      if (!/"fileStaged"/.test(all)) await s.type(`git commit -m "${wanted![1]}: klaar"`);
    }
    return;
  }
  if (s.engine.section.id === "branches") {
    const to = /"branch":"([^"]+)"/.exec(all)?.[1];
    if (step.do.openFile) await s.edit(step.do.openFile, `${/"text":"([^"]+)"/.exec(all)![1]}\n`);
    else if (/branchFileContains|headCommitFiles/.test(all)) { await s.type(`git add ${target.find((f) => all.includes(`"${f}"`))}`); await s.type('git commit -m "Klaar"'); }
    else await s.type(engine.state!.branches!.list.some((b) => b.name === to) ? `git switch ${to}` : `git switch -c ${to}`);
    return;
  }
  if (["conflicten", "herstellen", "strategie"].includes(s.engine.section.id) || task.id.includes("squash") || /--squash/.test(step.hint)) {
    // The hint names the commands. The check names the lines that stay in the file.
    const wanted = [...all.replace(/\{"not":(?:\{[^{}]*\{[^{}]*\}\}|\{"any":\[.*?\]\})\}/g, "").matchAll(/"text":"([^"]+)"/g)].map((m) => `${m[1]}\n`);
    if (step.do.openFile) await s.replace(step.do.openFile, wanted.join(""));
    for (const [, command] of step.hint.matchAll(/`(git [^`]+)`/g)) await s.type(command!);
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

/** For scripts/review.ts: a student with an imitated website, and what must be on that website before a task. */
export const serviceStudent = {
  start: async (): Promise<Student> => new (await import("./gitlab-student.ts")).GitLabStudent().start(),
  /** Runs in the step before this task, so the explanation shows the result of the earlier steps. */
  before: {
    "uitleg-project": ["web token: glpat-voorbeeld"],
    "uitleg-clone-gitlab": ["web project: git-oefenen"],
    "uitleg-push-branch": ["web issue: Schrijf de spelregels"],
    "uitleg-merge-request": ["git push -u origin spelregels"],
    "uitleg-closes": ["web mr: spelregels"],
    "uitleg-review": ["web edit: spelregels | Closes #{issue:Schrijf de spelregels}"],
    "uitleg-samenvoegen-gitlab": ["edit spelregels.md: Einde: 11 uur", 'git commit -am "Voeg eindtijd toe"', "git push"],
    "oefenen-issue": ["web merge: spelregels", "git switch main", "git pull"],
  } as Record<string, string[]>,
  stop: async () => (await import("./gitlab-student.ts")).stopAll(),
  /** The address of the imitated website, and how it stands on the page. */
  address: [/http:\/\/127\.0\.0\.1:\d+/g, "https://gitlab.voorbeeld.nl"] as const,
};
