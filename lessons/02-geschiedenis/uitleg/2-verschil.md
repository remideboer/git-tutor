Je weet nu dat `reis.md` is veranderd. Je weet nog niet wat er is veranderd.

Met `git diff` zie je de regels die anders zijn. Het woord *diff* komt van *difference*. Dat betekent verschil.

## Zo lees je het antwoord

- Een regel met `-` ervoor is de oude regel. Die is weg.
- Een regel met `+` ervoor is de nieuwe regel. Die is erbij gekomen.
- Een regel zonder teken is hetzelfde gebleven.

Heb je één woord veranderd? Dan zie je de hele regel twee keer. Eerst zie je de oude regel met `-`. Daarna zie je de nieuwe regel met `+`.

## Zie je onderaan `:` of `(END)`?

De tekst past dan niet in het venster van de terminal. Git wacht op jou.

1. Druk op de pijl omlaag om verder te lezen.
2. Druk op de letter `q` om te stoppen.
3. Zie je weer `{teken}`? Dan kun je het volgende commando typen.

De `q` komt van het woord *quit*. Dat betekent stoppen.

## Meer weten

**De eerste regels**

Boven je tekst staan nog een paar regels. Die zijn vooral voor de computer. Je mag ze overslaan.

**Waarmee vergelijkt Git?**

Zonder extra woorden vergelijkt `git diff` je bestand met wat je het laatst hebt klaargezet. Heb je niets klaargezet? Dan vergelijkt Git met je laatste commit.

**Zie je `No newline at end of file`?**

Dan staat er geen Enter na de laatste regel van je bestand. Dat geeft niet.
