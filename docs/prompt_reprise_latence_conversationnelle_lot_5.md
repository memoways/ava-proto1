# Prompt de reprise — Latence, audit du 10 décembre, lot 4 (silence de fin de parole, B1)

À copier dans un nouveau chat Ava. Constat et chiffres : [audit_latence_2026-12-10.md](audit_latence_2026-12-10.md),
candidat B1, « Silence réel avant la décision » (lot 1e), « Lot 2 » et « Lot 3 ». Ancien plan :
[plan_latence_conversationnelle_llm_tts.md](plan_latence_conversationnelle_llm_tts.md), section « Lot 5 ».
Tâche Notion : [Réduire la latence conversationnelle AVA](https://app.notion.com/p/18662322e59582878b6381b14558d632)
(Gamilab).

**Objectif** : raccourcir l'attente entre la fin de la phrase du joueur et la décision du tour, en mains libres,
**sans couper davantage le joueur**. Constat du lot 1e : 35 % des tentatives sont interrompues (tour lancé pendant que
le joueur parle encore), 43 sur 74 décidées avant 850 ms de vrai silence, parce que le délai court depuis le dernier
mot reconnu et non depuis la fin réelle de la voix. Ce lot seulement : ne pas commencer C1, B2, A7 ni A5.

**Règle de démarrage** : diagnostiquer, expliquer le mécanisme à Ulrich en langage simple avec un exemple, puis coder
après son accord. Le réglage du silence (`endOfSpeechMs`) est une décision d'Ulrich : proposer, ne pas changer seul.

## État au 14 décembre 2026 (fin du lot 3)

- Lots 1 à 3 de l'audit faits et fusionnés (`git log origin/main --oneline -8`). Lot 3 : quota à côté du
  fournisseur dans `proxy-llm`, `proxy-tts`, `query-rag` ; profil de recherche gardé 2 minutes ; délais Voyage.
- **Mesure réelle des lots 2 et 3 pas encore faite.** Chercher un appel d'Ulrich (≥ 10 tours mains libres, voix
  seule, `sandbox-ulrich`, sans banc ni transfert de vidéos : aucune ligne `cinematic_feedback` pour la session). S'il
  existe, l'écrire d'abord dans l'audit (sections « Lot 2 » et « Lot 3 », critères qui y sont décrits) ; sinon le dire
  et continuer. Écarter `05cbcbe5`, `378d5fdf` (locaux) et `102516b4` (transferts).
- Réglages actifs (identiques partout depuis le 8 décembre) : silence 850 ms, +650 ms sur une fin hésitante,
  interruption acoustique confirmée à 3 mots. `voice_end` est enregistré depuis le lot 1d.

## Sources à lire

- `src/services/handsFreeVoice.ts` : seule place de la décision de fin de tour (`endOfSpeechMs`,
  `hesitationExtraMs`, fin hésitante).
- La façade `src/services/stt` (seule entrée STT), `src/services/stt/finalization.ts`.
- Dans `src/pages/IndexPRD4.tsx`, la décision en mains libres, la recherche anticipée pendant le silence (lot 1d) et la
  continuation d'un bloc de parole.
- Invariants mains libres, interruption, passage de personnage en fin d'`AGENTS.md`.

## Périmètre

1. Mesurer d'abord, en lecture seule (MCP Lovable, `voice_turn_events`) : silence réel `-milestones.voice_end` avant
   la décision, tours interrompus parce que le joueur parlait encore, répartition par environnement, sur les appels
   valables depuis le 12 décembre.
2. Proposer à Ulrich, avec un exemple : compter le silence depuis la fin réelle de la voix plutôt que depuis le dernier
   mot reconnu, puis seulement ensuite essayer 600-700 ms sur `sandbox-ulrich`. Toute nouvelle borne derrière un
   réglage, absent = comportement actuel.
3. Télémétrie au besoin (JSON de `voice_turn_events`, sans migration).

**Hors périmètre** : modèle, prompt, voix, sorties vidéo, Edge Functions, production.

## Invariants et limites d'autorisation

- Décision de fin de tour dans `handsFreeVoice.ts` seulement. Interruption, passage de personnage, cinématiques,
  continuation d'un bloc de parole et post-tour du Game Master inchangés.
- Sandbox uniquement ; aucun réglage de production changé ; aucune publication en production sans autorisation
  distincte d'Ulrich. Aucune migration.
- Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Aucun animal affiché.

## Validations

- Tests sur toute borne ou tout réglage ajouté. `npm run test:quality`, `npm run test:delivery`,
  `npm run test:e2e:prepush` (`src/` touché).
- Adoption seulement si, sur ≥ 20 tours mains libres comparés aux appels valables précédents, les tours interrompus
  n'augmentent pas et Ulrich ne ressent pas de coupure (écoute d'Ulrich).

## Livraison

Branche du lot depuis main à jour, même nom en local que la tête de la PR. Résultat écrit dans
`docs/audit_latence_2026-12-10.md` (section « Lot 4 »), `docs/etat_courant.md`, `CHANGELOG.md`. Commit, push, PR,
CI complète (`regression-gates` vert), fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`.
Vérifier `origin/main`, la synchronisation Lovable, nettoyer la branche du lot. Mettre à jour la tâche Notion latence
(Gamilab).

## Clôture

Un lot, puis stop. Livrer dans le compte rendu le prompt de reprise du lot suivant (C1, B2, A7 ou A5, au choix
d'Ulrich, ou le bilan si plus rien), précédé de son explication en langage simple (ce qu'il fait, pourquoi et enjeu,
quand, avant de le lancer, comment), avec cette même obligation.

**Première action** : `git fetch --prune && git status`, chercher l'appel de mesure des lots 2 et 3, puis lire
`handsFreeVoice.ts`.
