# Student text: Dutch at level 2F

Check every student text against this page before you deliver it, also one sentence. `npm run lint:content` finds a part of the mistakes.
Read the text yourself as well, word by word, as a student who takes everything literally.

- Short, active sentences: at most 15 words, one message per sentence. Everyday words. No figurative language, irony or double negatives.
- Keep English technical terms. Explain a term at first use, and then always use the same word. Fixed terms are in `TUTOR.md`.
- Simplify the language, not the content. Do not be childish.
- Keep it short. Leave out a sentence that only repeats the previous step or announces the next one.

## Leave nothing to guess

An instruction is complete only when the student does not have to fill in anything. This matters most for students
with autism. Name the folder (from `oefenmap` down), the file, the window and its place on the screen, and the box in
the picture. Not: "Maak `css` in `project/website`." But: "`css` komt in `website`. `website` staat in `project`.
`project` staat in `oefenmap`." If the student may choose something, such as a text, say so. The content check refuses
"deze map", "eerste vak" and a `where` that is only "In de terminal."

## One step on one line

Never put steps behind each other in one paragraph. Each step has its own line, in the same paragraph, with normal line spacing.

- In `what`, `where`, `result`, help steps, hints, `needs`, `diagnose` and `firstStep` the extension puts every sentence on its own line.
  Only a sentence after a question stays on the same line: "Zie je `:`? Druk dan op `q`."
- In a Markdown file, start a new line in the text for the next step. One new line is a line break, an empty line is a new paragraph.
  Use a numbered list when the order matters.

## Every word is literally true

Some students, for example students with autism, read every word literally. Read each sentence that way and check that it is still true.

- A program, text or picture does not speak, know, want, wait or look. Not: "Wat zegt de terminal?" But: "Wat staat er in de terminal?"
- Use "kies" only when the options are visible on the screen. Otherwise use "bedenk", "typ" or "klik op". Not: "Kies zelf de tekst." But: "Bedenk zelf de tekst."
- Do not use figurative language. Not: "Je loopt door je mappen." But: "Je gaat naar een andere map."
- Translate the meaning of an English text, not each word.
- The folder of the terminal has one fixed name: "de huidige map". It is explained at `pwd` and again at the first task of section 1.
  Not: "De terminal is in `foto`", "Je bent in `foto`" or "werkmap". But: "De huidige map is nu `foto`."

The content check finds only the known words. Read the text yourself as well.

## Keep a reference close

Repeat the sign, the name or the command in the sentence that explains it, also when it is already on the screen.
It can sound dull. But the further away the thing is, the more the student has to remember, and the easier it goes wrong.

- Bad: "De punt betekent: de huidige map." Good: "De punt in `.\` betekent: de huidige map."
- Bad: "Daarachter staat de naam." Good: "Achter `modified:` staat de naam."
- Bad: "Gebruik het commando uit stap 1." Good: "Gebruik `git status`."
- "Die", "dat" and "deze" point only to a thing in the same sentence or in the sentence directly before it.
- The word is "afbeelding". Do not write "tekening" or "plaatje"; the content check refuses them.
- "De afbeelding" is always the picture with that title: the situation of the student now. The extension puts it directly below the text
  of a finished step and directly above the button of an open one. The other pictures have titles without that word ("Voorbeeld", "Zo was het").
  Name the picture the first time a text mentions a box: "In het vak repository van de afbeelding staat ...".
- In a narrow panel the boxes stand below each other. Never write "left", "right" or "next to" about boxes; name the box.
- The feedback box repeats the answer of the student, and the question when that has left the screen.

## Point at the sign

Applies to every student text in every section. Never state only the conclusion.
Point at the exact sign on the screen (word, character, number or place) and say what it means.
Pattern: "Je ziet X. Dat betekent Y."

- Bad: "Er zijn drie regels bij gekomen."
- Good: "`3 insertions(+)` betekent: er zijn drie regels bij gekomen. Dat zie je aan het plusteken `+`."

Explain a sign fully the first time. After that, only name it briefly.
In `explainOutput`, use one `meaning` per sign. A `meaning` without `line` continues the line above it.
Run the real program to check which signs a student can see, also when the student does something slightly different.

## Fixed words

| Write | Not |
|---|---|
| de huidige map | werkmap, "je bent in", "de terminal is in" |
| pad, for the route to a folder or file (English *path*) | plek |
| afbeelding | tekening, plaatje |
| nog niet | fout, onvoldoende |
| "geopend in `oefenmap`", only for the folder where the terminal really opens | "geopend in" for the current folder |

## Commands and output

- Tell in one plain sentence where the name of a new command or option comes from, at first use. It helps to remember.
  "`cd` komt van *change directory*: ga naar een andere map." No separate heading and no question. Only write an origin that you have checked.
- First show the output, then explain how to read it.
- Show exactly what the student will see, copied from the real program. Never shorten it with `...`. Explain every part that you show.
- Never say that nothing appears. Say what the student does see and where, for example a new line below the command.
- Explain in words how a path leads from one folder to another.
- Remind the student of the Tab key for a long name. It makes typing shorter and prevents typing errors.
- Check the text for Windows (PowerShell 5.1), macOS and Linux. Most students use Windows. The marks for differences are in `lesson-format.md`.
