De huidige map is `oefenmap`. De map `foto` staat daarin. Je gaat nu naar `foto`.

`cd` komt van *change directory*: ga naar een andere map. Achter `cd` typ je de naam van die map. Die map is daarna de huidige map.

## Zo zie je dat het is gelukt

Kijk naar de onderste regel. Lees de naam vlak voor `{teken}`.

- Eerst stond `oefenmap` voor `{teken}`.
- Nu staat `foto` voor `{teken}`. `foto` is nu de huidige map.

Na `pwd` en `ls` staat er eerst tekst onder je commando. Na `cd foto` staat er meteen een nieuwe regel onder je commando.

Staat er geen naam voor `{teken}`? Typ dan `pwd` en lees de laatste naam in het pad.

## Meer weten

**Precies typen**

- Zet een spatie tussen `cd` en de naam.
- Typ hoofdletters en kleine letters precies zoals in de lijst van `ls`.

**Zie je een melding?**

::: powershell
Staat er `Cannot find path`? Dat betekent: kan het pad niet vinden. Dan staat er in de huidige map geen map met de naam die je typte.

De melding heeft meer regels. Je hebt alleen de regel met `Cannot find path` nodig. In de andere regels staan gegevens voor programmeurs. PowerShell kort het pad daar soms in met `...`.
:::
::: zsh bash
Staat er `no such file or directory`? Dan staat er in de huidige map geen map met de naam die je typte.
:::
Typ `ls` en lees de naam van de map nog eens.
