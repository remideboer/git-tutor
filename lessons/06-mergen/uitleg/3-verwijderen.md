De commits van `thee` horen nu ook bij `main`. De branch `thee` heb je niet meer nodig.

`-d` komt van *delete*: verwijderen. Met `git branch -d thee` verwijder je de naam `thee`. De commits blijven bij `main`.

## Zo zie je dat het is gelukt

`Deleted branch thee` betekent: de branch `thee` is verwijderd. Achter `was` staat de hash van de nieuwste commit van `thee`. Bij jou is die hash anders.

## Meer weten

**Kun je per ongeluk werk weggooien?**

Met `-d` niet. Is een branch nog niet samengevoegd? Dan stopt Git met de tekst `not fully merged`.

Met de hoofdletter `-D` verwijdert Git de branch toch. Dan kun je commits kwijtraken. Gebruik `-D` daarom nu nog niet. Verderop in dit onderdeel staat wanneer `-D` wel nodig is.
