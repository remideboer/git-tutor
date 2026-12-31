Je hebt een commit opgehaald. Nu bekijk je hoeveel commits nog niet in je bestanden staan. Dat zie je met `git status`.

## Zo lees je de tekst in de terminal

- `behind` is Engels voor: achter.
- `behind 'origin/main'` betekent: op de remote staan commits die jij nog niet in je bestanden hebt.
- Achter `by` staat hoeveel commits dat zijn.

## Meer weten

**Typ eerst `git fetch`, dan pas `git status`**

`git status` haalt zelf niets op. Zonder `git fetch` kan er dus `up to date` staan, terwijl er iets nieuws op de remote staat.

**De woorden `can be fast-forwarded`**

Dat betekent: Git kan de nieuwe commits zonder problemen achter jouw commits zetten.
