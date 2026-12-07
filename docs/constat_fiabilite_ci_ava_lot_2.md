# Fiabilité de la CI d'Ava, lot 2 : les e2e avant push (7 décembre 2026)

Suite du [lot 1](constat_fiabilite_ci_ava_lot_1.md) : 8 des 20 échecs venaient de tests e2e non joués avant push.

## Règle approuvée par Ulrich

`npm run test:e2e:prepush` avant le push d'un lot qui touche `src/`, `tests/e2e/`, les dépendances ou la
configuration de test ou de build. Texte : [AGENTS.md](../AGENTS.md), section Livraison.

## Mesures locales

Mac 10 cœurs, 32 Go, partagé avec d'autres sessions : charge moyenne 24 à 199, donc durées plutôt hautes.
Main `13c4ac35`, 79 tests, serveur de développement dédié (port 4180).

| Sélection (`--fully-parallel --workers=4`) | Durée (3 passages) | Passages verts | Runs rouges attrapés |
| --- | --- | --- | --- |
| Chromium | 193, 213, 253 s | 1/3 (sans reprise) | 6/8 |
| Chromium + iPhone + iPad | 218, 219, 290 s | 2/3 (sans reprise) | 8/8 |
| Chromium + iPhone + iPad, `--retries=1` | 233, 243, 226 s | 3/3 | 8/8 |
| Suite complète | 538, 564, 549 s | 0/3 (sans reprise) | 8/8 |
| `playwright test` sans option | 904 s | 0/1 | non rejoué |

Commande exacte retenue, sur main `3d12b415` : 227 s, 68 verts, 1 vert à la reprise, **1 rouge deux fois**
(voir Limites). Port 4173 occupé : arrêt immédiat avec « is already used », vérifié.

## Les 8 runs rouges rejoués

Tests rouges en CI, rejoués sur le commit rouge : les 8 échouent aussi en local.

| Run | Commit | Projets en échec en CI |
| --- | --- | --- |
| 46001082370 | `5562a4e9` | Chromium |
| 46253074643 | `6213f15d` | Chromium |
| 46292822867 | `9358d7f3` | **iPhone, iPad seulement** |
| 46872958995 | `c7c0717e` | Chromium, iPhone, iPad |
| 46980228554 | `1f6b59a0` | Chromium, iPhone, iPad |
| 46986396580 | `047eb415` | **iPhone seulement** |
| 47102186068 | `8e1ffc2e` | Chromium |
| 47676341887 | `0de58776` | Chromium |

Firefox et WebKit de bureau n'ont attrapé aucun des 8. Firefox ne démarre pas dans ces passages locaux
(`browserType.launch`, 180 s ; cause non établie), ce qui rend la suite complète locale rouge à chaque fois.

## Choix du script

`CI=1` donne la reprise unique, le refus des `test.only` et surtout le refus de réutiliser un serveur déjà
ouvert sur le port 4173 : sans lui, une session testait sans le dire le code d'une autre. `--workers=4`
remplace l'unique worker de la CI. Aucun changement de `playwright.config.ts` ni du workflow.

## Limites et suites

- **Test instable non corrigé** : « questionnaire conversationnel au clavier » (les deux variantes). Après
  « Terminer l'appel », la grille s'affiche parfois sans « Terminer et répondre au questionnaire ». 1 échec
  sur 8 en le rejouant seul ; observé aussi avant ce lot. Cause établie au lot 3 : défaut de l'application
  ([micro actif avant l'accueil](plan_micro_avant_accueil.md)).
- D'autres tests Chromium passent parfois à la reprise sous forte charge (1 ou 2 par passage).
- Mesures non refaites sur une machine au repos.
