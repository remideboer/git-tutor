Je weet in welke map je bent. Nu wil je zien wat er in die map staat.

`ls` toont een lijst met de bestanden en mappen in de map waarin je bent. Er verandert niets.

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

- `ls` komt van het Engelse woord *list*. Dat betekent: lijst.
- De eerste letter is een kleine L. Het is geen cijfer 1.

::: powershell
**De andere kolommen**

- `LastWriteTime` is het moment van de laatste wijziging.
- `Length` is de grootte van een bestand. Bij een map blijft die plek leeg.
:::
::: zsh bash
**Meer zien**

Typ `ls -l` als je meer wilt weten. Een regel met `d` vooraan is dan een map.
:::
