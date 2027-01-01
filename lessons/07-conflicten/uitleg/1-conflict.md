In `feest.md` is op beide branches dezelfde regel veranderd:

- Op `main` staat nu: `Tijd: 19 uur`.
- Op `laat` staat nu: `Tijd: 21 uur`.

Je voegt `laat` nu samen met `main`. Git kan niet bepalen welke tijd goed is. Dat heet een **merge conflict**. Je bestanden zijn niet kapot. Git stopt en jij bepaalt wat er blijft.

## Zo lees je de tekst in de terminal

- `CONFLICT` betekent: er is een merge conflict. Achter `Merge conflict in` staat de naam van het bestand.
- `Automatic merge failed` betekent: Git kon niet alles zelf samenvoegen.
- `fix conflicts and then commit the result` betekent: los het conflict op en maak daarna een commit.
