Er is nu een nieuwe branch: `sap`. Die branch is klaar. Zet je het werk met een squash merge op `main`, of met een gewone merge?

**Een squash merge past vaak als:**

- alle commits bij één kleine taak horen;
- er commits zijn die alleen een typefout herstellen;
- je de branch daarna verwijdert.

**Een gewone merge past vaak als:**

- elke commit een eigen wijziging is die je later wilt terugvinden;
- iemand anders nog verder werkt op de branch;
- je de branch zelf daarna nog gebruikt.

Een team maakt hierover vaak één afspraak. Jouw antwoord telt mee als je reden bij de situatie past.

## Meer weten

**Waarom is een squash merge lastig als je de branch nog gebruikt?**

De oude commits van de branch horen niet bij `main`. Voeg je de branch later nog een keer samen? Dan gebruikt Git die oude wijzigingen opnieuw. Dat kan een merge conflict geven. Daarover gaat het volgende onderdeel.
