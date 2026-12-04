# Prompt de reprise — S1 lot 1 : rejeu fidèle d'un appel enregistré

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), `docs/etat_courant.md`, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis `docs/plan_chantiers_structurels.md` (diagnostic, points 3 et 4).

## Objectif

Premier chantier structurel (S1) : pouvoir rejouer **un appel réel, tour par tour**, avec les entrées qui ont été
réellement utilisées, puis mesurer la réplique produite par le code actuel à côté de celle d'origine. C'est
l'instrument qui remplace « publier pour écouter » pour S2 à S5.

## État vérifié (4 décembre 2026, à revérifier contre origin/main)

- Micro-lots de parole gelés (décision d'Ulrich du 4 décembre) ; lot 14 (`c6b345ba`) publié et écouté une fois comme
  référence : relire `data-commit-sha` sur https://ava-proto1.lovable.app et le compte rendu de l'appel d'écoute
  dans la tâche Notion « Parole cohérente (lots 5 à 14) — bilan et gel ».
- Outils existants, insuffisants : `npm run eval:tics` (`scripts/eval-judge/tics.ts`, mode contrôle via
  `processPRD4Turn` avec `gmMode: "off"` et `conversationMemory: null`), `scripts/eval-judge/turnReplay.ts`
  (pas de souvenirs, mémoire finale de la session), `eval:replay:reply-block` (prompt seulement, pas de modèle),
  `src/services/replyTics.ts`, `replyLength.ts`, corpus `scripts/eval-judge/speechLengthTurns.json`.
- Le journal d'une session garde `conversation_log[].pipeline.prompt` (souvenirs envoyés), les reçus de livraison
  (`delivery`) et la trace du Game Master ; vérifier ce qui manque pour rejouer un tour (sortie du Game Master du tour
  précédent, palier de relation, mémoire structurée à ce tour, réglages épinglés à la session).

## Périmètre du lot

1. Inventaire en lecture seule : pour un tour donné, la liste exacte des entrées de `processPRD4Turn` et de
   `simulateMaxResponse`, et pour chacune si le journal la contient (oui / reconstruisible / absente).
2. Script `eval:replay:call` (nom à confirmer) : charge une session sandbox, reconstitue tour par tour ces entrées
   (souvenirs et sortie du Game Master **figés** depuis le journal, pas de nouvelle recherche ni de nouveau Game
   Master), appelle le modèle avec le code actuel et écrit un rapport côte à côte (réplique d'origine, réplique
   rejouée, longueur, tics, redites, souvenirs). Entrée absente : la signaler, ne pas l'inventer.
3. Si une entrée indispensable n'est pas enregistrée, proposer le plus petit ajout de télémétrie (sans le faire sans
   accord d'Ulrich si cela touche une migration).
4. Essai sur l'appel d'écoute du lot 14 (sandbox-ulrich), coût annoncé avant l'appel payant.

Hors périmètre : la vingtaine de scénarios fixes et le juge (S1 lot 2) ; tout changement de comportement de la parole.

## Limites

Données sandbox ; aucune écriture en base ni dans Notion hors tâches ; Base Caractères en lecture seule ; publication,
production, réglages, migration et redéploiement seulement avec accord ; coût annoncé avant tout appel payant ;
clés via `~/CodeProjects/_shared/scripts/agent-env` ; aucun accès au Trousseau ; GitHub par la voie directe
d'AGENTS.md ; Gami DigiDouble exclu ; préserver le travail étranger du checkout canonique.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, tests du script ; CI `regression-gates` verte sur le HEAD exact,
garde `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`. STORY, CHANGELOG,
`docs/etat_courant.md`, `docs/plan_chantiers_structurels.md`, tâche Notion « S1 — Rejeu d'appel et banc de
conversation ». Un seul lot, puis stop, avec le prompt du lot suivant (S1 lot 2 : scénarios fixes, mesures, juge)
sous la même obligation, ou dire qu'il n'en reste pas.
