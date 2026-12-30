In `oefenmap` zijn twee bestanden veranderd. De wijziging in `menu.md` staat al klaar in de staging area. De wijziging in `drank.md` staat nog niet klaar.

`git diff` toont alleen wijzigingen die nog niet klaarstaan. Je ziet dan dus alleen `drank.md`.

`--staged` is Engels voor: klaargezet. Met `git diff --staged` bekijk je de wijzigingen die wel klaarstaan. Je ziet dan alleen `menu.md`.

Je leest de regels net als bij `git diff`.
