Een **commit** is een bewaarde versie van je werk. Git bewaart alles wat je hebt klaargezet. Later kun je deze versie weer bekijken.

Bij elke commit hoort een kort **bericht**. Daarin staat wat je hebt veranderd. Zo vind je later snel terug wat je deed.

In de vorige stap heb je `plan.md` klaargezet. Nu maak je de commit met `git commit -m` en je bericht. `-m` komt van *message*: bericht.

## Meer weten

- `git` start het programma Git.
- `commit` is de opdracht voor Git: maak een commit.
- Het bericht staat tussen dubbele aanhalingstekens: `"`.

**Zie je `{wacht}`?**

Dan mist er een aanhalingsteken. Je commando is dus nog niet compleet. Druk op Ctrl+C. Typ het commando daarna opnieuw.

**Je naam en e-mailadres**

Git zet bij elke commit een naam en een e-mailadres. Zo weet je team wie de commit heeft gemaakt. In deze oefenmap zijn de naam en het e-mailadres al ingesteld. Je hoeft nu niets te doen.

Voor je eigen projecten stel je je naam en e-mailadres één keer in. Typ dan deze twee commando's, met je eigen gegevens:

```
git config --global user.name "Jouw naam"
git config --global user.email "jij@voorbeeld.nl"
```

`--global` in deze commando's betekent: dit geldt voor al je projecten op je computer.
