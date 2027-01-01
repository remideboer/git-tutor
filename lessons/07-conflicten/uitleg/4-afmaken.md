Het bestand is goed, maar de merge is nog niet klaar. Je hebt twee bekende commando's nodig:

- `git add feest.md` zet het bestand klaar. Voor Git is het conflict dan opgelost.
- `git commit` maakt de merge-commit.

Controleer altijd eerst of de tekens `<<<<<<<` weg zijn. Git controleert dat niet.

## Meer weten

**Welke stap moet je nog doen?**

Typ `git status`. Staat er `both modified`? Dan is het conflict in dat bestand nog niet opgelost. Staat er `All conflicts fixed`? Dan hoef je alleen nog een commit te maken.
