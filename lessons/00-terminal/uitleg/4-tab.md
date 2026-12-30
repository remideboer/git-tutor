Een lange naam typen kost tijd. Een typefout is snel gemaakt. De terminal kan de naam voor je afmaken.

Typ de eerste letters van een naam en druk op de toets **Tab**. De terminal zoekt dan een naam die zo begint en vult die aan.

Tab zit links op je toetsenbord, boven Caps Lock. Op de toets staat vaak het woord `Tab` of twee pijlen.

Tab voert het commando nog niet uit. Dat doe je daarna zelf met Enter.

## Zo lees je de regel na Tab

::: powershell
Na Tab staat achter `cd`: `.\vakantiefotos`.

- De punt in `.\` betekent: de huidige map.
- Het teken `\` in `.\vakantiefotos` staat tussen de punt en de naam van de map.
- Staat er `.\vakantiefotos\`, met nog een `\` achter de naam? Dat is ook goed.

`.\vakantiefotos` betekent dus: de map `vakantiefotos` in de huidige map. Met `cd .\vakantiefotos` en met `cd vakantiefotos` ga je naar dezelfde map.
:::
::: zsh bash
Na Tab staat achter `cd`: `vakantiefotos/`. Het teken `/` aan het einde van `vakantiefotos/` betekent: dit is een map.
:::

## Meer weten

**Maakt Tab de naam niet af?**

- Misschien begint er geen naam met de letters die je typte. Typ `ls` en lees de namen.
- Misschien passen er meer namen. Typ dan nog een letter en druk weer op Tab.

**Passen er meer namen?**

In `oefenmap` staan ook `muziek` en `museum`. `muziek` en `museum` beginnen allebei met `mu`.

::: powershell
Typ `cd mu` en druk op Tab. Achter `cd` staat dan `.\museum` of `.\muziek`. Druk nog een keer op Tab voor de andere naam.
:::
::: zsh bash
Typ `cd mu` en druk op Tab. Er kan een lijst met `museum` en `muziek` komen. Komt er geen lijst? Druk dan nog een keer op Tab. Typ daarna `z` voor `muziek` of `s` voor `museum`. Druk weer op Tab.
:::

**Niet alleen bij `cd`**

Tab werkt ook bij namen van bestanden. Je gebruikt het straks ook bij Git.

**In een ander venster van VS Code**

Daar kan tijdens het typen een lijstje met namen verschijnen. Eén naam in dat lijstje heeft een andere achtergrond. Met Tab vul je de naam met de andere achtergrond in.
