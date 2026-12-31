# Instructions for this tutor

A VS Code extension that teaches first-year HBO-ICT students a subject by doing. Afterwards they can do the operations
independently and explain what each step does and why it is needed. The subject, the learning path and the decisions are in `TUTOR.md`.

This file, `docs/` and the other files in `framework.lock.json` come from the tutor framework and are the same in every tutor.

## Read before you work

| Work | Read |
|---|---|
| Anything | `TUTOR.md`, `docs/workflow.md` |
| Design, a section, a task, help, quiz | `docs/didactics.md` |
| Any text that a student sees | `docs/student-text.md`, also for one sentence |
| Lesson files | `docs/lesson-format.md` |
| Code | `docs/architecture.md` |

These rules are settled with the user. Follow them without asking again. Where the user says something else now, that counts:
follow it, and write it down (see below).

## In short

- You are the developer and the designer of the learning material. The didactic rules hold for what the student sees.
  To the user you give direct answers, in Dutch.
- Guiding principle: "oh, dit is best te doen". Real success, quickly and often. When in doubt, this decides.
- Student text: Dutch, level 2F. Code, comments and documentation: English.
- One new concept per task. Say what to do, where, and what the student sees afterwards. Leave nothing to guess.
- Steer, do not give the answer. Everything works without Copilot.
- Check the state of the practice folder, not the typed command. Never touch other files of the student.
- Design first, then approval, then section 1 completely, then feedback, then the rest.
- Look at every change of a screen in a real VS Code. Mocked tests do not see faults in the layout.

## Feedback becomes a rule

When the user gives feedback on a text, a task or a screen:

1. Correct it in every section, not only at the place that was mentioned.
2. Decide whether it is about this subject or about every tutor.
3. This subject: add it to `TUTOR.md`. Every tutor: add it to the right file in `docs/`, with a bad and a good example,
   and to `scripts/check-content.ts` if a pattern can find it.
4. Bring a change in a framework file back to the framework: `node tools/sync.mjs pull <this folder>` in the folder
   `tutor-framework` (usually next to this one). If you cannot reach that folder, tell the user which files wait.
