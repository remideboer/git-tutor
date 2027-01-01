Dit is een ander project. De branch `ijs` is klaar. Op `ijs` staan drie commits voor één taak. Eén commit herstelt alleen een typefout.

Met een **squash merge** komt al dat werk in één nieuwe commit op `main`. `--squash` komt van *squash*: samenpersen.

Je gebruikt twee commando's:

1. `git merge --squash ijs` zet alle wijzigingen van `ijs` klaar.
2. `git commit` maakt daarna de commit.

In dit scherm zet je de wijzigingen klaar. In het volgende scherm maak je de commit.

## Zo lees je de tekst in de terminal

- `Squash commit -- not updating HEAD` betekent: er is nog geen commit gemaakt.
- `Fast-forward` staat er ook. Toch staat `main` nog bij dezelfde commit.
- `ijs.md | 2 ++` betekent: in `ijs.md` staan 2 nieuwe regels.
