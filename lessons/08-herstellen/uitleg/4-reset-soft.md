In deze stap staat er een andere commit: `feat: kies soep`. Je maakte die commit te vroeg. De wijziging zelf is goed.

`reset` is Engels voor: opnieuw instellen. Met `git reset` ga je terug naar een oudere commit. De commits daarna horen dan niet meer bij je branch.

- Achter `git reset` typ je de hash van de commit waar je naar terug wilt. Bij `git revert` typ je juist de hash van de verkeerde commit.
- `--soft` betekent: zacht. De wijziging uit `feat: kies soep` blijft bestaan en staat daarna klaar in de staging area.

## Zo zie je dat het is gelukt

- In de terminal komt een nieuwe regel waar je kunt typen. Verder staat er niets.
- In het vak repository van de afbeelding staat `feat: kies soep` niet meer.
- In het vak staging area van de afbeelding staat `kamp.md`.
