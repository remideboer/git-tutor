Je kopie staat in de map `reis`. De huidige map is nog `oefenmap`. Git-commando's werken pas als `reis` de huidige map is.

Git geeft de remote een korte naam: `origin`. `origin` is Engels voor: oorsprong. Je kopie komt van die remote.

Typ je `cd re` en druk je op Tab? Dan maakt de terminal de naam `reis` af.

## Zo lees je de tekst in de terminal

- `up to date` betekent: bijgewerkt.
- Tussen de aanhalingstekens staat eerst de naam van de remote.
- Achter de `/` staat `main` of `master`. Dat woord leer je in het onderdeel Branches.

Staat er `up to date`? Dan heeft je repository dezelfde commits als `origin`.

## Meer weten

**Waar staat de naam `origin`?**

`git clone` bewaart de naam en het pad van de remote in de map `.git`. Typ `git remote -v` als je ze wilt zien. Bij `(fetch)` en `(push)` staat hetzelfde pad.
