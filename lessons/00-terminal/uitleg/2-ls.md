Je weet wat de huidige map is. Nu wil je zien wat er in die map staat.

`ls` komt van *list*: lijst. Je krijgt een lijst van de bestanden en mappen in de huidige map. Er verandert niets.

::: powershell
## Zo lees je de lijst

- Elke regel is één bestand of één map. De naam staat helemaal rechts.
- Begint de regel met `d`? Dan is het een map.
- Begint de regel met `-`? Dan is het een bestand.
:::
::: zsh bash
## Zo lees je de lijst

- Je ziet alleen de namen.
- Een naam met `.md` aan het einde is hier een bestand.
- Een naam zonder punt is hier een map.
:::

## Meer weten

**De letters**

De eerste letter van `ls` is een kleine L. Het is geen cijfer 1.

::: powershell
**De andere kolommen**

- `LastWriteTime` is het moment van de laatste wijziging.
- `Length` is de grootte van een bestand. Bij een map staat er niets onder `Length`.
:::
::: zsh bash
**Meer zien**

Typ `ls -l` als je meer wilt weten. Een regel met `d` vooraan is dan een map.
:::
