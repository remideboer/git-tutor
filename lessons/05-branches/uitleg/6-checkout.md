`git checkout` is een ouder commando. Met `git checkout main` ga je ook naar de branch `main`.

`checkout` komt van *check out*: iets ophalen uit een verzameling. Git haalt de bestanden van een branch uit de repository.

Je ziet dit woord vaak. Veel voorbeelden op internet gebruiken `git checkout`. In VS Code heet wisselen `Checkout to...`.

## Zo zie je dat het is gelukt

`Switched to branch 'main'` staat er ook na `git switch main`. De twee commando's doen hier hetzelfde.

## Meer weten

**Waarom zijn er twee commando's?**

`git checkout` kan meer dan wisselen. Zet je er een bestandsnaam achter? Dan zet Git een bewaarde versie van dat bestand terug. Een wijziging zonder commit is dan weg.

`git switch` is alleen voor branches. Daarom gebruik je in deze lessen meestal `git switch`. Je hebt er Git 2.23 of nieuwer voor nodig.

**Waar staat `Checkout to...` in VS Code?**

Druk op F1 en typ `checkout`. In de lijst staat dan `Git: Checkout to...`.
