Een **remote** is een repository op een andere plek. Je deelt de remote met je team.

`clone` is Engels voor: een precieze kopie maken. Met `git clone` maak je een kopie van de remote. In die kopie zitten alle bestanden en alle commits.

Achter `git clone` typ je het pad naar de remote: `../server/reis.git`.

- `..` in `../server/reis.git` betekent: de map boven `oefenmap`.
- `server` is een map in de map boven `oefenmap`.
- `reis.git` is de remote.

## Zo zie je dat het is gelukt

- Achter `Cloning into` staat `'reis'`. Dat is de naam van de nieuwe map.
- `done.` betekent: klaar.

## Meer weten

**Waar staat een remote?**

Meestal staat een remote op een server, zoals GitLab. Dan typ je achter `git clone` een webadres.
In deze les staat de remote op je eigen computer. Zo kun je oefenen zonder internet. De commando's zijn hetzelfde.

**Heb je `git init` nog nodig?**

Nee. Na `git clone` is de nieuwe map meteen een repository. De map `.git` zit er al in.
