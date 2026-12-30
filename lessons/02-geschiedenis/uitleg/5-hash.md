In `git log` zag je achter `commit` een lange rij tekens. Dat is de **hash** van de commit.

Een hash is de naam van een commit. Git maakt die naam zelf. Elke commit heeft een andere hash. Twee commits kunnen hetzelfde bericht hebben. Hun hash is toch verschillend.

De hele hash heeft 40 tekens. Dat is lang. Vaak zijn de eerste 7 tekens genoeg. Dat heet de korte hash.

Met `git log --oneline` zie je de korte hash. Elke commit staat dan op één regel. *One line* betekent: één regel.

## Zo typ je het commando

- Zet twee streepjes voor `oneline`, zonder spatie ertussen.
- Schrijf `oneline` als één woord.

## Meer weten

**Hoe maakt Git een hash?**

Git maakt de hash uit de inhoud van de commit. Daar horen je bestanden bij, het bericht, je naam en de tijd. Ook de hash van de vorige commit telt mee.

Verandert er één letter? Dan komt er een heel andere hash uit. Daarom merkt Git het als een oude commit niet meer klopt.

**Welke tekens zitten erin?**

Een hash bestaat uit cijfers en de letters `a` tot en met `f`. Je hoeft hem niet te onthouden. Je kunt hem altijd opzoeken.
