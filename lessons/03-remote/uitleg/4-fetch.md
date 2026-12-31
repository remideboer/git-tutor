Een teamgenoot heeft een commit op de remote gezet: `Verander reis`. Die commit staat nog niet in jouw repository.

`fetch` is Engels voor: ophalen. Met `git fetch` haal je nieuwe commits van de remote op. Je bestanden blijven hetzelfde. Zo kun je eerst kijken.

## Zo lees je de tekst in de terminal

Je hebt alleen de laatste twee regels nodig.

- Achter `From` staat het pad van de remote.
- `main -> origin/main` of `master -> origin/master` betekent: er zijn nieuwe commits opgehaald.

De regels boven `From` gaan over het ophalen. Die mag je overslaan.

## Meer weten

**Staat er alleen een nieuwe regel onder `git fetch`?**

Dan waren er geen nieuwe commits op de remote.

**Kijkt Git vanzelf of er iets nieuws is?**

Nee. Je ziet nieuwe commits pas na `git fetch` of `git pull`. Alleen de afbeelding in deze les laat de remote altijd zien.
