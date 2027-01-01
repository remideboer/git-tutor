Je begint weer met dezelfde twee commits. Nu wil je `feat: kies soep` weg hebben en de wijziging ook.

`--hard` betekent: hard. Met `git reset --hard` worden al je bestanden weer zoals in de commit waar je naar teruggaat.

Let op: ook andere wijzigingen zonder commit zijn dan weg. Typ daarom altijd eerst `git status`.

## Zo lees je de tekst in de terminal

- `HEAD is now at` betekent: dit is nu je nieuwste commit.
- Achter `HEAD is now at` staan de hash en het bericht van die commit.

## Zo onthoud je de drie opties

Na `git reset` staat de wijziging uit de commit:

- met `--soft` in de staging area;
- met `--mixed` in de working directory;
- met `--hard` in geen enkel vak.

## Meer weten

**Heb je per ongeluk een commit weggehaald?**

Git bewaart zo'n commit nog een tijd. Met `git reflog` zie je de hash van eerdere commits. Met `git reset --hard` en die hash ga je weer naar die commit. Een wijziging die nooit in een commit zat, krijg je zo niet terug.
