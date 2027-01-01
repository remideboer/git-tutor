Kijk in het vak repository van de afbeelding:

- De commit `feat: voeg thee toe` hoort niet bij `cake`.
- De commit `feat: voeg cake toe` hoort niet bij `main`.

Beide branches hebben dus een eigen commit. Git maakt dan een nieuwe commit die ze samenvoegt. Die commit heet een **merge-commit**.

Een commit heeft een bericht nodig. Daarom gebruik je `-m`, net als bij `git commit`. Ook dit bericht begint met een type. Hier is dat `feat`, want `main` krijgt iets nieuws.

## Zo zie je dat het is gelukt

`Merge made by` betekent: samengevoegd met. Daarna staat de naam van de manier. Bij jou kan dat ook `recursive` zijn.

## Meer weten

**Wat gebeurt er zonder `-m`?**

In deze oefenmap maakt Git dan zelf een bericht. Het begint met `Merge branch 'cake'`. Een bericht dat Git zelf maakt, heeft geen type.

In je eigen repository opent Git een editor met dat bericht. Vaak is dat de editor Vim. Typ dan `:wq` en druk op Enter. Git bewaart het bericht en maakt de merge-commit.
