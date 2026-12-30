Je kunt nu elke commit aanwijzen met de hash. Daarmee kun je ook in een commit kijken.

`show` is Engels voor: laten zien. Met `git show` en een hash zie je wat er in die commit is veranderd.

## Zo lees je de tekst in de terminal

- Bovenaan staan de gegevens van de commit. Die ken je van `git log`.
- Onder de gegevens staan de regels met `-` en `+`. Die ken je van `git diff`.

Zie je onderaan `:`? Dan staat er nog meer tekst onder. Druk op de pijl omlaag om verder te lezen. Druk daarna op `q` om te stoppen.

## Meer weten

**De hash kopiëren**

1. Sleep met de muis over de hash in de terminal.
2. Kopieer met Ctrl+C (Mac: Cmd+C).
3. Typ `git show` en een spatie.
4. Plak met Ctrl+V (Mac: Cmd+V). Werkt plakken niet? Typ de tekens van de hash dan over.

Let op: heb je niets geselecteerd? Dan stopt Ctrl+C het commando in de terminal.

**Zonder hash**

Typ je alleen `git show`? Dan zie je de nieuwste commit.
