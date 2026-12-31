Kijk in het vak repository van de afbeelding:

- De commit `Voeg thee toe` hoort niet bij `cake`.
- De commit `Voeg cake toe` hoort niet bij `main`.

Beide branches hebben dus een eigen commit. Git maakt dan een nieuwe commit die ze samenvoegt. Die commit heet een **merge-commit**.

Een commit heeft een bericht nodig. Daarom gebruik je `-m`, net als bij `git commit`.

## Zo zie je dat het is gelukt

`Merge made by` betekent: samengevoegd met. Daarna staat de naam van de manier. Bij jou kan dat ook `recursive` zijn.

## Meer weten

**Wat gebeurt er zonder `-m`?**

In deze oefenmap maakt Git dan zelf een bericht. Het begint met `Merge branch 'cake'`.

In je eigen repository opent Git een editor met dat bericht. Vaak is dat de editor Vim. Typ dan `:wq` en druk op Enter. Git bewaart het bericht en maakt de merge-commit.
