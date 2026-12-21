# Prompt de reprise — Audit technique d'Ava, lot A2 : essai de charge 2 vidéo + 18 voix

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main `53f9150a` ou plus
récent). Réalise le lot A2 du [plan](plan_audit_technique_et_design_system_admin.md), et seulement ce lot : un **essai de
charge réel par paliers courts, à budget plafonné, sur sandbox-ulrich, jamais en production**. Il lit et complète le
[rapport A1](audit_technique_20261222.md).

## À lire d'abord
CLAUDE.md, AGENTS.md, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis le plan
(section Lot A2) et le rapport A1 en entier (surtout « Capacité 2 + 18 », I1 à I4, G3).

## État à revérifier
- A1 livré le 21 décembre : aucun correctif appliqué. Verdict A1 : « tient » **non démontré**, aucun essai de charge n'existe.
- Places simultanées **éteintes** (`admin_settings.concurrency_limits`, prod voiceMax 10, sandbox-ulrich voiceMax 6) : à régler
  sur sandbox-ulrich seulement, avec l'accord d'Ulrich, puis remettre l'état d'origine à la fin (écriture en base : la seule
  autorisée, limitée à cette ligne de cette sandbox).
- Plafonds des forfaits inconnus : demander à Ulrich avant les paliers hauts (Deepgram, ElevenLabs, Voyage, OpenAI, OpenRouter,
  Tavus, Anam, Gamilab).

## À faire
1. Cadrage d'environ 10 lignes, puis vérifier main propre, branches et PR ouvertes.
2. Écrire `scripts/load/` : joueurs simulés qui jouent un vrai tour (jeton STT, `query-rag`, `proxy-llm`, `proxy-tts`, GM
   post-tour, places, télémétrie) contre sandbox-ulrich. Réutiliser `scripts/eval-judge/` et `authenticatedFunctionFetch`
   (`src/services/gameAuth.ts`). Ajouter `npm run load:…` et des tests unitaires du script (aucun appel réseau dans les tests).
3. Coût estimé affiché avant chaque palier ; **plafond total 40 $**, arrêt automatique au-delà. Aucun palier sans l'accord
   d'Ulrich sur le coût.
4. Paliers 1 / 5 / 10 / 20, quelques minutes chacun. Les 2 vidéos sont 2 vrais appels humains pendant le palier 20 : demander à
   Ulrich quand les lancer, ne pas les simuler.
5. Mesures : premier son (médiane, p95), erreurs, 429, replis, places refusées, charge de la base, durée des écritures
   `sessions`, effet du déclencheur d'alertes (G3), appels de coût différés (I4), plafond `summarize-session` (5 par 10 min).
6. Livrable : `docs/constat_essai_de_charge_lot_a2.md`, tableau par palier, verdict « tient / ne tient pas à 20 » et causes,
   coût réel, état remis en place.

## Limites
Aucune action en production ; aucune publication Lovable ; pas de correctif (ils viennent en A3/A4, cochés par Ulrich) ;
base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; aucun secret écrit dans un fichier ; un seul agent sur Ava ;
Lovable seule chaîne.

## Validations et livraison
Branche du lot, `test:quality`, `test:delivery`, PR, CI verte, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, vérification
sur origin/main, nettoyage de la branche du lot. Entrée dans `docs/etat_courant.md` et le CHANGELOG.

## Clôture obligatoire
Compte rendu (fait, vérifié, non vérifié). Écrire le prompt du lot suivant (B1, maquette de l'admin, ou le lot de correction
choisi par Ulrich), l'expliquer juste au-dessus du bloc à copier (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), puis **s'arrêter** : le lot suivant démarre dans un nouveau chat. Ce prompt porte cette même obligation.
