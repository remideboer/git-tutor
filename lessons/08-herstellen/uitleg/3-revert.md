In deze stap zit de verkeerde wijziging al in een commit: `feat: kies maandag`. Het kamp begint op vrijdag.

`revert` is Engels voor: terugdraaien. Met `git revert` maakt Git een nieuwe commit. Die nieuwe commit doet precies het omgekeerde van de verkeerde commit. De verkeerde commit blijft bestaan.

- Achter `git revert` typ je de hash van de verkeerde commit.
- `--no-edit` betekent: niet bewerken. Git maakt dan zelf het bericht.

## Zo lees je de tekst in de terminal

- `[main 3c9d1f2]` noemt de branch en de hash van de nieuwe commit. Jouw hash is anders.
- `Revert "feat: kies maandag"` is het bericht van de nieuwe commit.
- Achter `Date:` staan de datum en de tijd.
- `1 insertion(+), 1 deletion(-)` betekent: er is één regel bij gekomen en één regel verwijderd.

## Meer weten

**Moet je `--no-edit` altijd typen?**

Nee. Zonder `--no-edit` opent Git een editor. Daarin kun je het bericht veranderen. In de oefenmap staat die editor uit.
