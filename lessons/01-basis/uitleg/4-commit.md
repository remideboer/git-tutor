Een **commit** is een bewaard moment van je werk. Git bewaart alles wat je hebt klaargezet. Later kun je naar dit moment terugkijken.

Bij elke commit hoort een kort **bericht**. Daarin staat wat je hebt veranderd. Zo vind je later snel terug wat je deed.

In de vorige stap heb je `plan.md` klaargezet. Nu maak je de commit.

## Meer weten

- `git` start het programma Git.
- `commit` zegt wat Git moet doen.
- `-m` betekent: hierna komt het bericht. De `m` komt van het woord *message*.
- Het bericht staat tussen dubbele aanhalingstekens: `"`.

**Zie je `>>` of alleen `>`?**

Dan mist er een aanhalingsteken. De terminal wacht tot je dat typt. Druk op Ctrl+C. Typ het commando daarna opnieuw.

**Je naam en e-mailadres**

Git zet bij elke commit een naam en een e-mailadres. Zo weet je team wie de commit heeft gemaakt. In deze oefenmap is dat al geregeld. Je hoeft nu niets te doen.

In een eigen project vraagt Git er één keer om. Dan typ je deze twee commando's, met je eigen gegevens:

```
git config --global user.name "Jouw naam"
git config --global user.email "jij@voorbeeld.nl"
```

Het woord `--global` betekent: dit geldt voor al je projecten op deze computer.
