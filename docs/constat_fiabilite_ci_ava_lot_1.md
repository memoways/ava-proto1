# Fiabilité de la CI d'Ava, lot 1 (6 décembre 2026)

Source : [prompt d'audit du 2 décembre](prompt_reprise_ci_fiabilite_tous_projets.md), limité au dépôt Ava. PR [#415](https://github.com/memoways/ava-proto1/pull/415).

## Les 100 derniers runs (27 novembre → 6 décembre)

77 verts, 20 échecs, 3 annulés (nouveau push). Chaque échec classé d'après ses journaux et le diff entre le commit rouge et le commit vert suivant de la même branche.

| Cause | Runs | Nature |
| --- | --- | --- |
| Installation Playwright (apt) | 46245459624, 46253962906, 46410282183, 46828753334, 46904113790, 46906004240 | infrastructure |
| E2E : assertion devenue fausse après un changement de la branche, corrigée dans la même PR | 46001082370, 46253074643, 46292822867, 46872958995, 46980228554, 46986396580, 47102186068, 47676341887 | la CI a fait son travail |
| `test:quality` : test unitaire instable | 46045843488, 46052479737, 46163892791, 46245459624, 46578113292, 46587430665, 47064537135 | instable |

(46245459624 compte dans deux lignes.) Les trois cas cités par l'inventaire (superposition `overlay_selection_none`, réponse lue jusqu'au bout, iPhone `boundingBox`) sont dans la deuxième ligne : échec identique au retry, test ou attente modifiés ensuite. Ce ne sont pas des tests instables.

## Tests instables : ceux qui ne passaient qu'au second essai

Journaux e2e des 77 runs verts (308 jobs) : 11 reprises.

| Test | Reprises | Cause | Traitement |
| --- | --- | --- | --- |
| « lot 2 : T11 », « appel GM : la recommandation… », « validation retardée… PTT » | 6 | non établie | tests retirés depuis avec les anciens passages |
| A4 accueil unique | 2 | accueil pas encore synthétisé à la lecture | attente de la synthèse |
| P1 Gradium | 1 | accueil compté après la remise à zéro | attente de la fin de son contexte |
| réglages par appareil lot 2 | 1 | tour lancé avant l'accueil | attente de la lecture de l'accueil |
| P2 perte du micro | 1 | `page.goto` plus de 30 s (premier chargement du serveur de dev, probable) | rien changé, une seule fois |

Cause commune aux trois corrections, reproduite en retardant de 0,8 s et de 2,5 s la lecture de la fiche du personnage : sans correction, les 6 tests visés échouent ; avec, les 7 tests passent (lot 1 des réglages compris), puis 35/35 sans retard (5 répétitions). Aucun délai augmenté, aucun contrôle retiré. Aucune reprise dans les 28 derniers runs verts avant ce lot.

Instabilité unitaire encore présente (run 46045843488, `window is not defined`) : le test quittait pendant l'enregistrement du profil ; il attend maintenant sa fin. Les autres instabilités unitaires avaient déjà été corrigées.

## Installation Playwright

Cause : `timeout` ne pouvait pas arrêter l'`apt-get` lancé en root ; il gardait le verrou dpkg et les essais 2 et 3 échouaient.

- [install-playwright.sh](../.github/scripts/install-playwright.sh) : dépendances système et navigateurs séparés, 3 essais chacun ; `timeout` en root ; apt/dpkg arrêtés et réparés avant un nouvel essai ; `DPkg::Lock::Timeout`, délais réseau apt ; miroir `archive.ubuntu.com` conservé.
- Navigateurs inchangés (chromium, firefox, webkit : les trois sont utilisés), cache indexé sur la version de Playwright et l'image du runner, écrit depuis main par `playwright-browser-cache.yml` (aucun test).
- Échec final : annotation « INFRA » et résumé du job. `regression-gates` inchangé.

### Preuves sur le runner réel

| Essai | Run | Résultat |
| --- | --- | --- |
| 1er essai coupé à 25 s en plein téléchargement apt (commit temporaire) | 47698279516 | 4 shards : essai 2 réussi, aucun « Could not get lock », 76 tests verts |
| 3 essais coupés à 5 s (commit temporaire) | 47700952178 | e2e rouges, tests non lancés, annotation INFRA, `regression-gates` rouge |
| configuration finale, cache chaud | 47700309837 | vert, navigateurs restaurés, aucune reprise |

### Durée

Par shard, médiane. Avant : 76 jobs des 19 derniers runs verts. Après : **un seul run** (4 jobs).

| | Avant | Après |
| --- | --- | --- |
| Installation (cache, apt, navigateurs) | 65 s (p90 85, max 272) | environ 60 s (53 à 68) |

**Le gain de durée est négligeable** : apt (49 à 60 s) domine, et restaurer le cache (4 à 8 s) coûte presque autant que télécharger. L'apport est la robustesse et l'indépendance au CDN de Playwright.

## Limites et suites

- La coupure simulée tombe pendant le téléchargement apt, pas pendant `dpkg` ; la réparation `dpkg --configure -a` n'est pas prouvée sur ce cas.
- Pire cas d'installation (environ 18 min + tests) proche du `timeout-minutes: 30` du job.
- **Défaut de l'app, observé seulement avec lecture retardée en test** : le bouton micro est actif avant l'accueil ; parler dans cet intervalle donne ni accueil ni réponse audible pendant 20 s. Non vérifié en usage réel, non corrigé ([IndexPRD4.tsx](../src/pages/IndexPRD4.tsx)).
- Les 8 échecs « assertion devenue fausse » viennent de tests e2e non joués avant push.
- Avertissement GitHub : actions `@v4` sur Node 20 déprécié.
- Non traités (hors lot) : finalisation en une commande, autres dépôts, `actions: write` de l'App (décision d'Ulrich).
