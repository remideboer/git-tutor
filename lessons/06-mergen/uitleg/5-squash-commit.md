`ijs.md` staat klaar in het vak staging area van de afbeelding. Je maakt nu één commit. In het bericht staat wat de hele taak toevoegt.

## Waarom doe je dit?

- Op `main` staat dan één commit voor deze taak.
- De commit `fix: herstel typefout` staat niet op `main`. Daardoor is `git log` korter.
- Wil je het ijs later weghalen van `main`? Dan hoef je maar één commit ongedaan te maken. Daarover gaat het onderdeel Wijzigingen herstellen.

## Meer weten

**Wat is het verschil met een merge-commit?**

Een merge-commit bouwt verder op twee commits. De commits van de branch horen dan ook bij `main`.

Na een squash merge bouwt de nieuwe commit verder op één commit. De drie commits van `ijs` horen niet bij `main`.
