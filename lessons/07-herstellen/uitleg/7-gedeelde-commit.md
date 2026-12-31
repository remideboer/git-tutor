In deze stap werk je met een remote. De verkeerde commit `Kies maandag` staat ook in het vak remote van de afbeelding. Je hebt die commit dus al gedeeld met je team.

Gebruik voor een gedeelde commit altijd `git revert`:

- Je teamgenoten hebben `Kies maandag` misschien al opgehaald.
- Met `git revert` komt er een nieuwe commit. Die kun je gewoon delen met `git push`.
- Met `git reset` blijft `Kies maandag` op de remote staan. Git weigert daarna je `git push`.

## Zo bepaal je welk commando je nodig hebt

- Staat de commit alleen in het vak repository? Dan mag je `git reset` gebruiken.
- Staat de commit ook in het vak remote? Gebruik dan `git revert`.

## Meer weten

**Kun je een `git push` ook afdwingen?**

Ja, met `git push --force`. Dan kun je commits van teamgenoten van de remote halen. Gebruik `--force` daarom niet op een branch die je met anderen deelt.
