In deze stap is een nieuwe merge begonnen. `main` en `tuin` hebben allebei de regel met `Plaats` veranderd. Er is dus weer een conflict in `feest.md`.

Wil je het conflict nu niet oplossen? Dan kun je de merge stoppen.

`--abort` betekent: afbreken. Met `git merge --abort` stop je de merge. Je bestanden zijn daarna weer zoals ze vóór `git merge` waren.

## Zo zie je dat het is gelukt

- In de terminal komt een nieuwe regel waar je kunt typen. Verder staat er niets.
- In de afbeelding staat geen `(conflict)` meer.

## Meer weten

**Wanneer stop je een merge?**

- Je hebt de verkeerde branch samengevoegd.
- Je wilt eerst met een teamgenoot overleggen.

Later kun je `git merge` opnieuw typen. Het conflict komt dan terug.
