In `kamp.md` staat een verkeerde wijziging: `Dag: vrijdag` is veranderd in `Dag: maandag`. De wijziging staat nog niet klaar en zit niet in een commit.

`restore` is Engels voor: herstellen. Met `git restore kamp.md` haal je die wijziging weg uit `kamp.md`.

Let op: de wijziging is daarna echt weg. Git heeft er geen kopie van. Bekijk een wijziging daarom eerst met `git diff`.

## Zo zie je dat het is gelukt

- In de terminal komt een nieuwe regel waar je kunt typen. Verder staat er niets.
- In het vak working directory van de afbeelding staat `geen wijzigingen`.

## Meer weten

**Zie je op internet `git checkout -- kamp.md`?**

Dat is een ouder commando. Het doet hetzelfde als `git restore kamp.md`.
