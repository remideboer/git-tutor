Een **commit** is een bewaarde versie van je werk. Je maakt er een in de volgende stap.

In de **staging area** zet je eerst klaar wat er in die commit komt. Klaarzetten doe je met `git add` en een bestandsnaam. `add` is Engels voor: toevoegen.

Git bewaart alleen wat klaarstaat.

Je hoeft de naam `plan.md` niet helemaal te typen:
1. Typ `git add pl`.
2. Druk op de toets Tab. De terminal maakt van `pl` de naam `plan.md`.
3. Druk op Enter.

## Meer weten

Tab zit links op je toetsenbord, boven Caps Lock.
::: powershell
PowerShell maakt van `pl` de naam `.\plan.md`. De punt en de `\` in `.\plan.md` betekenen: in de huidige map. `.\plan.md` en `plan.md` zijn dus hetzelfde bestand.
:::

Wil je meer bestanden klaarzetten? Gebruik dan `git add` voor elk bestand opnieuw.

Je bestand verdwijnt niet uit je map als je het klaarzet. Je kunt het gewoon blijven gebruiken.

Verander je het bestand daarna nog een keer? Dan staat die nieuwe wijziging nog niet klaar. Gebruik dan opnieuw `git add`.
