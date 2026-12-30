Je hebt gezien wat er is veranderd. Nu zet je de wijziging klaar met `git add`. `git add` ken je al. Typ `git add re` en druk op Tab. Dan maakt de terminal de naam `reis.md` af.

Kijk daarna opnieuw met `git status`.

## Zo lees je de tekst in de terminal

Boven `reis.md` staat nu een andere kop: `Changes to be committed:`. Dat betekent: deze wijziging komt in de volgende commit. Zo zie je zonder afbeelding dat je wijziging klaarstaat.

## Meer weten

**Waarom laat `git diff` nu geen wijziging zien?**

`git diff` toont wijzigingen die nog niet klaarstaan. Alles staat nu klaar. Daarom zie je na `git diff` alleen een nieuwe regel met `{teken}`. Straks leer je hoe je een klaargezette wijziging bekijkt.

**De tip van Git**

Je ziet ook `git restore --staged`. Met `git restore --staged` haal je een bestand uit de staging area. Dit commando leer je in een later onderdeel.
