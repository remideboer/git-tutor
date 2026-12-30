In de **terminal** typ je opdrachten voor je computer. Zo'n opdracht heet een **commando**.

De terminal werkt altijd met één map tegelijk. Die map heet de **huidige map**. Je commando's werken met die map. Daarom wil je weten welke map dat is.

`pwd` komt van *print working directory*: toon de huidige map. Je ziet dan het **pad** van die map. Een pad is de weg naar een map of een bestand.

## Zo typ je een commando

1. Klik in de terminal. Die staat onder aan je scherm.
2. Zoek de laatste regel in de terminal. Meestal staat op die regel de naam van de map: `oefenmap`.
3. Aan het einde van die regel staat het teken `{teken}`. Het teken `{teken}` betekent: je kunt nu typen.
4. Typ je commando achter `{teken}`.
5. Druk op Enter. Dan pas voert de computer het commando uit.
6. Zie je onderaan weer `{teken}`? Dan is het commando klaar.

## Zo lees je een pad

- Lees het pad van links naar rechts.
- Elke naam in het pad is een map. De map rechts staat in de map links ervan.
- De laatste naam in het pad is de naam van de huidige map.
::: powershell
- Tussen twee namen in het pad staat steeds het teken `\`.
- Vooraan in het pad staat een letter met een dubbele punt, zoals `C:`. `C:` is een schijf van je computer.
:::
::: zsh bash
- Tussen twee namen in het pad staat steeds het teken `/`.
- De eerste `/` in het pad is de bovenste map van je computer.
:::

::: powershell
## Zie je `...` aan het einde van het pad?

Dan is het venster van de terminal te smal voor het hele pad. Er is niets kapot.

Kijk dan naar de onderste regel in de terminal. Achter `PS` staat daar ook het pad. De laatste naam in het pad staat vlak voor `{teken}`.
:::

## Meer weten

**Een typefout verbeteren**

- Nog niet op Enter gedrukt? Gebruik Backspace en typ het opnieuw.
- Wel op Enter gedrukt? Druk op de pijl omhoog. Dan staat je vorige commando er weer.
- Zie je een melding? Lees hem rustig. Er is niets kapot. Je kunt het commando opnieuw typen.

**Handige toetsen en commando's**

- `clear` maakt het scherm van de terminal leeg. Je bestanden blijven staan.
- Kun je geen nieuw commando typen? Druk op Ctrl+C. Dan stopt het commando.

**De woorden**

- *Print* betekent hier: op het scherm tonen. Er komt niets uit een printer.
- *Working directory* is Engels. Bij `pwd` betekent het: de huidige map.

**Elke stap begint opnieuw**

Bij een nieuwe stap opent soms een nieuwe terminal. Dan is `oefenmap` weer de huidige map.
