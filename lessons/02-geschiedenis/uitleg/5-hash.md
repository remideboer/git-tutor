In `git log` zag je achter `commit` een lange rij tekens. Dat is de **hash** van de commit.

Een hash is de naam van een commit. Git maakt die naam zelf. Elke commit heeft een andere hash. Twee commits kunnen hetzelfde bericht hebben. Hun hash is toch verschillend.

De hele hash heeft 40 tekens. Dat is lang. Vaak zijn de eerste 7 tekens genoeg. Die eerste 7 tekens heten de korte hash.

`--oneline` komt van *one line*: één regel. Met `git log --oneline` staat elke commit op één regel, met de korte hash.

## Zo typ je het commando

- Zet twee streepjes voor `oneline`, zonder spatie ertussen.
- Schrijf `oneline` als één woord.

## Zo lees je de tekst in de terminal

- Elke regel is één commit. De nieuwste staat bovenaan.
- Vooraan in elke regel staat de korte hash.
- Achter de korte hash staat het bericht.

## Meer weten

**Hoe maakt Git een hash?**

Git maakt de hash uit de inhoud van de commit. Bij de inhoud horen je bestanden, het bericht, je naam en de tijd. Ook de hash van de vorige commit hoort bij de inhoud.

Verandert er één letter in de commit? Dan komt er een heel andere hash uit. Zo kan Git controleren of een oude commit is veranderd.

**Welke tekens staan er in een hash?**

Een hash bestaat uit cijfers en de letters `a` tot en met `f`. Je hoeft hem niet te onthouden. Je kunt hem altijd opzoeken.
