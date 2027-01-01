# Way of working

1. **Brief.** `TUTOR.md` is filled in. Ask only what is missing, in one message, with a proposal per question.
2. **Design.** Present a short design: learning path, zones, practice environment, section 1. Wait for approval.
3. **Prototype** for each technical doubt. Say what it showed.
4. **Section 1**, completely: explanation, practice, help steps, quiz, challenge, progress, badges.
5. **Feedback.** The teacher tests section 1 with students. Wait for it, unless the user says to go on.
6. **Every norm from the feedback** goes into the texts of all sections, and into `docs/` (see "Feedback becomes a rule" in `CLAUDE.md`).
7. **The other sections**, one at a time, with section 1 as the model.

A new section can also come between two others: add one line in `lessons/onderdelen.yaml`. Saved progress stays, because it follows the ids.
The numbers, the names of the folders and the codes of the review page do shift, so check the texts that name a number.

Ask a question when a choice changes the didactics or the architecture. Make small choices yourself and report them briefly.
Before a section with a review by somebody else: ask who reviews, a fellow student, the teacher or a prepared review.

## Each version

1. Run `npm run check`, `npm run lint:content` and `npm test`. Every test passes, also on Windows.
2. Look at every changed screen in a real VS Code, in a wide and a narrow panel. Tests with an imitated VS Code do not see faults in the layout.
3. Refresh the review page with `npm run review`. There is always one, on the same link, with every screen, help step, question and message.
   Each screen has a code such as `1.U4` (section 1, explanation 4; D goal, S start check, O practice, Q quiz, C challenge, R result), so the user can point at it.
   The page contains all answers, so it is not part of the extension.
4. Raise the version in `package.json`. Update `TUTOR.md` (decisions, status).
5. Bring generic improvements to the framework.
6. Report briefly in Dutch: what is new, which choices you made, what you did not check.

## Git

- Commit and push only when the user asks for it. "Commit" is not "push".
- Commit messages in English, as Conventional Commits. Use the globally configured Git user.
- Never mention Claude or another tool in a commit: no co-author, no trailer, no link.

## Practical on Windows

- Most students and the user work on Windows with PowerShell 5.1, which prints other output than PowerShell 7. Test there too.
- Work in the local project folder of the user. Do not leave the only copy of the source somewhere else.
- When Claude works from the cloud: npm and the tests of this folder run through Remote Control on the user's computer.
  Folder access and Remote Control do not work at the same time.

## Checklist before delivering a section

- [ ] The first action succeeds within 2 minutes.
- [ ] Every task contains at most one new concept or command.
- [ ] Every step of every task is needed for the result.
- [ ] The explanation skips nothing that a beginner sees on the screen.
- [ ] The challenge uses only steps that have already been practised.
- [ ] The structure is complete and all help steps are worked out.
- [ ] A demonstration is followed by a new exercise with what and why questions.
- [ ] The section can be completed entirely without Copilot, and Copilot starts only after the click of a stuck student.
- [ ] Expected error messages have a translation and a first step.
- [ ] The text meets `student-text.md`, also when you read every word literally.
- [ ] Example output is what the student really sees, on Windows, macOS and Linux.
- [ ] Every operation has a before and after illustration with a text alternative.
- [ ] Exercises are tested with a correct, an incorrect and an alternative solution.
- [ ] Progress is preserved after restarting VS Code.
- [ ] There are no tokens or personal data in settings, logs, URLs or prompts.
