De drie commits van `ijs` horen niet bij `main`. Alleen hun wijzigingen staan op `main`, in de commit `feat: voeg ijs toe`.

Typ je nu `git branch -d ijs`? Dan stopt Git met de tekst `not fully merged`. Dat is na een squash merge normaal.

Met de hoofdletter `-D` verwijdert Git de branch toch. Er is dan geen controle door Git. Controleer dus eerst zelf of het werk op `main` staat.

## Zo controleer je dat

1. Kijk of `main` de huidige branch is. De pijl in de afbeelding wijst dan naar `main`.
2. Open het bestand van de taak.
3. Kijk of al het werk erin staat.

Is een branch niet samengevoegd? Gebruik `-D` dan niet. Je kunt dan werk kwijtraken.
