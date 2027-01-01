# Didactics

Holds for everything the student sees, in every section of every tutor.

## Guiding principle: "oh, dit is best te doen"

Do not rely on intrinsic motivation. The design keeps students going by giving them real success quickly and often, and prevents panic.
When a choice is in doubt, this principle decides.

- In every section the student does something that succeeds within 2 minutes.
- Introduce at most one new concept or command per task. Everything else is familiar.
- State for every task: what to do, where to do it and what you will see afterwards.
- After every action, show at once what changed.
- Start with an almost completed task. Let the student do more, step by step.
- After two failures, offer the next help step and a smaller step within the screen. Do not repeat the same task.
- Show that the practice folder can always be restored: "Je kunt hier niets kapotmaken." The restore button has a fixed place.
- Translate every error message: what does it mean and what is your first step?
- Make growth visible with facts: "Dit deed je net zonder hint."
- Make a task achievable by making it smaller, not by giving away the answer. Only success of their own gives students a sense of competence.

## No expert blind spots

An expert skips small things that a beginner needs to feel independent. Look for them in every text.

- Explain what appears on the screen, also when it is "only" a side effect. Git: after `git init`, explain the folder `.git` and its role.
- Name a term the first time it comes into view, in one sentence. Depth can come later.
- Do not trust that beginners see a sign by themselves. Point at it (`student-text.md`, "point at the sign").
- Start where the student really starts: an ordinary folder, an empty terminal. Not halfway a prepared project.

## Section structure

1. **Goal**: what can you do afterwards, how many steps, roughly how long?
2. **Explanation**: one concept per screen, with an illustration and an immediate small action. The steps form one story: each starts where the previous one ended.
3. **Practice**: short tasks in the practice folder, with less and less help.
4. **Quiz**: 3 to 5 questions about what a step does and why. A missed question returns in another variant.
5. **Challenge**: a new situation without a step-by-step plan, built from steps that were practised. The student does the steps and
   answers short multiple-choice questions about why they are needed. The questions are about the student's own files. At least two situations, used in turn.
6. **Result**: what goes well, what needs practice, what is the next step?

A preparation before section 1 (such as the terminal) starts with a **start check**: a few questions and small tasks.
Who shows a goal there may skip its tasks. A mistake in the start check has no negative result.

## Every step is needed

A student must not be able to leave out a step and still finish the task. Ask of every step: does the result need it?
Make it needed, or remove it. The means (`note`, `hide`, `needs`) are in `lesson-format.md`.

## Guidance: steer, do not give the answer

Help comes in this order, one step at a time:

1. Ask a question about what the student sees or expects.
2. Point out where to look.
3. Give a hint about the concept.
4. Give part of the solution, or a choice of 2 or 3 options.
5. Start a Socratic dialogue with Copilot ("Samen verder denken").
6. Demonstrate the solution step by step, with explanation ("Doe het voor").

Steps 1 to 4 and 6 are written in the lesson. Students can always open steps 1 to 4. Asking for help never leads to a negative message or lost points.
A student is stuck when step 4 was used and the next attempt fails. Then both buttons of step 5 and 6 appear, and the student chooses.
Step 6 is always followed by a similar exercise with other files or names. For each step the student says what it does and why, and then does it alone.

- Not: "Verwijder regel 4 tot en met 8 en commit."
- But: "Git laat twee versies zien. Welke versie komt van jouw branch? Hoe zie je dat?"

## Copilot

- Inline suggestions are off in the practice window (`github.copilot.enable`). Leave `chat.disableAIFeatures` alone.
- Do not block Copilot Chat and do not lecture about trying first. Make the tasks so accessible that no detour is needed.
- The model is called only after the click on "Samen verder denken". Announce that VS Code may ask for permission.
- The model gets the task, learning goal, state, attempts and used hints. Never names, tokens, paths or other personal data.
  A name that the student made up is personal too, also when it is not a file. Only names from the lesson are sent (`name` in `describeForModel`).
- One short question per turn, in Dutch at level 2F. No ready-made command and no solution. At most 5 turns, then step 6.
- "Doe het voor" stays visible. After the dialogue the model is not called again until the student gets stuck again.
- Copilot missing, declined or out of quota: go to step 6 with a short, calm explanation. The extension works fully without Copilot.
- Copilot never decides whether a task is correct or what the progress is.

## Feedback and tone

- Say "je". Be friendly, calm, encouraging and specific. Do not exaggerate compliments.
- Name the approach, not the aptitude. Not: "Je bent hier goed in." But: "Je controleerde eerst `git status`. Daardoor zag je het conflict op tijd."
- A mistake is information: what happened, what does it tell you, what will you try now?
- "nog niet", never "fout" or "onvoldoende".
- Write only what is checked. Not: "Je ging eerst terug naar `oefenmap`", when another route is possible too.
- A question about a choice of strategy: an answer counts when its reason fits the situation. Say so in the feedback. Use `reasons`, see `docs/lesson-format.md`.

## Progress, levels and badges

Stored locally per section and learning goal, and kept across sessions: attempts, help steps, quiz and challenge.
Each learning goal has one status, as text and icon:

- **Nog niet gestart**
- **Verder oefenen**: names the goal and offers an exercise
- **Zelfstandig gelukt**: all quiz questions correct, and the challenge done without help step 4, 5 or 6. A correct answer stays valid. (Never "Onder controle".)

Each section has three levels: 1 Geoefend (practice tasks), 2 Uitgelegd (quiz), 3 Zelfstandig (challenge with at most help step 3).
The next section opens after the practice tasks of the previous one, with or without help. What is open never locks again.
Badges mark a real step, such as a first commit or a deliberate choice, and are never taken away.
It is feedback, not an assessment: no leaderboards, no points to lose, always free to practise again.

## Accessible for students with autism and ADHD

- Predictable: every section and screen has the same structure. "Vorige" is at the bottom left, "Verder" at the bottom right, on every screen.
- Explicit: exactly what to do, and when it is finished.
- Small: one task at a time, with visible progress ("Stap 2 van 5").
- Calm: no unexpected pop-ups, sound, animation or time pressure. The game themes too.
- Interruptible: saves by itself, and on return shows where the student was and what comes next.
- Clear: short paragraphs, white space, extra explanation can be opened.
- Colour is never the only carrier of meaning. Contrast is at least WCAG AA. Keyboard and screen reader work.

## Illustrations

- Show the situation before and after every operation, directly next to the text, with a text alternative.
- Use the same colours, shapes and names for the same concept in all sections. Those are the zones of the subject.
- Choose the simplest clear form: boxes or a folder tree. Draw something else only when these cannot show it.
- Do not give away what the student has to find out (`hide`).
