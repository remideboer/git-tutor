Git heeft beide versies van de regel in `feest.md` gezet. Daaromheen staan drie regels met tekens.

## Zo lees je het bestand

```
Feest: zaterdag
<<<<<<< HEAD
Tijd: 19 uur
=======
Tijd: 21 uur
>>>>>>> laat
Plaats: kantine
```

- Onder `<<<<<<< HEAD` staat de regel van de huidige branch. Dat is `main`.
- `=======` staat tussen de twee versies.
- Boven `>>>>>>> laat` staat de regel van de branch `laat`.
- `Feest: zaterdag` en `Plaats: kantine` staan buiten de tekens. Die regels hebben geen conflict.

VS Code zet er zelf woorden bij, zoals `(Current Change)` en `Accept Current Change`. Die woorden staan niet echt in het bestand. Je gebruikt ze later.

In de editor staat ook een knop `Resolve in Merge Editor`. Die knop heb je in deze lessen niet nodig.
