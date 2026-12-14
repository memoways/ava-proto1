# Prompt de reprise — Latence, audit du 10 décembre, lot 5 (mesure du lot 4, puis un candidat au choix)

À copier dans un nouveau chat Ava. Constat et chiffres : [audit_latence_2026-12-10.md](audit_latence_2026-12-10.md),
sections « Candidats, classés », « Lot 2 » (mesure du 14 décembre) et « Lot 4 ». Tâche Notion :
[Réduire la latence conversationnelle AVA](https://app.notion.com/p/18662322e59582878b6381b14558d632) (Gamilab).

Lis `docs/audit_latence_2026-12-10.md` (« Lot 4 », « Candidats, classés »), puis réalise ce lot et seulement ce lot.

## État au 14 décembre 2026 (fin du lot 4)

- Lots 1 à 4 de l'audit faits et fusionnés (`git log origin/main --oneline -8`).
- Lots 2 et 3 mesurés sur l'appel `05587ec8` : premier son médian 2,17 s après la décision (2,99 s le 12 décembre),
  critère 2,45 s atteint.
- Lot 4 : réglage `VOICE_HANDS_FREE.endOfSpeechFrom` (`words` par défaut, `voice`) ; règle `endOfTurnStep` dans
  `src/services/handsFreeVoice.ts` ; télémétrie `end_of_speech` dans `voice_turn_events`. `sandbox-ulrich` réglé à
  850 ms depuis la voix (choix d'Ulrich ; avant : 700 ms depuis les mots). Autres environnements et production
  inchangés (850 ms depuis les mots). Référence avant le lot 4 sur `sandbox-ulrich` : 39 tentatives interrompues sur
  112 (35 %), silence réel médian 1,21 s sur les tours terminés.

## Périmètre

1. **Mesurer le lot 4 d'abord**, en lecture seule (MCP Lovable, `voice_turn_events`, `voice_turn_finished`) : chercher
   un appel d'Ulrich après la publication du lot 4, ≥ 20 tours mains libres, voix seule, `sandbox-ulrich`, aucune ligne
   `cinematic_feedback` pour la session. Lire `end_of_speech.from` (attendu `voice`), le silence réel
   `-milestones.voice_end` (attendu vers 0,85 s), la part des tentatives `interrupted` (doit rester sous 35 %), le
   premier son médian. Écrire le résultat dans l'audit (« Lot 4 », « Mesure réelle ») et demander à Ulrich s'il s'est
   senti coupé. Pas d'appel valable : le dire et continuer. Adoption ailleurs qu'à `sandbox-ulrich` : décision d'Ulrich,
   jamais en production sans son autorisation distincte.
2. **Puis un seul candidat, au choix d'Ulrich** (lui demander au démarrage s'il ne l'a pas donné) :
   - **C1** — en-tête privé écrit avant la parole (`src/services/responseIntentStream.ts`) : jusqu'à 0,19 s en voix
     seule ; change le format de sortie du modèle, donc `eval:judge` avant et après obligatoire.
   - **B2** — Anam, parole pendant la génération : mesurer sur ≥ 10 tours avant toute activation.
   - **A7** — démarrage d'un appel (sonnerie fixe de 5 s, attentes après le décroché) : mesurer d'abord ; la sonnerie
     est un choix d'expérience d'Ulrich.
   - **A5** — préconnexion aux hôtes (fonctions, voix), jeton Gradium plus tôt : 0,1 à 0,25 s au premier appel de chaque
     service.
   - Ou le **bilan** de l'audit si Ulrich arrête là.

**Règle de démarrage** : diagnostiquer, expliquer le mécanisme à Ulrich en langage simple avec un exemple, puis coder
après son accord.

## Invariants et limites d'autorisation

- Décision de fin de tour dans `handsFreeVoice.ts` seulement. Interruption, passage de personnage, cinématiques,
  continuation d'un bloc de parole et post-tour du Game Master inchangés.
- Toute nouvelle borne derrière un réglage, absent = comportement actuel. Sandbox uniquement ; aucun réglage de
  production changé ; aucune publication en production sans autorisation distincte d'Ulrich. Aucune migration.
- Edge Functions touchées : la fusion ne redéploie pas ; redéploiement via Lovable, preuve par un appel réel.
- Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Aucun animal affiché.

## Validations

- Tests sur tout comportement ou réglage ajouté. `npm run test:quality`, `npm run test:delivery`,
  `npm run test:e2e:prepush` si `src/` est touché ; `eval:judge` pour C1.
- Un gain n'est annoncé que mesuré : médiane sur ≥ 10 tours comparables, avant et après, même environnement.

## Livraison

Branche du lot depuis `origin/main` à jour, même nom en local que la tête de la PR. Résultat dans
`docs/audit_latence_2026-12-10.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Commit, push, PR, CI complète
(`regression-gates` vert), fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`,
sans demander. Vérifier `origin/main`, la synchronisation Lovable, nettoyer la branche du lot. Mettre à jour la tâche
Notion latence (Gamilab).

## Clôture

Un lot, puis stop. Livrer dans le compte rendu le prompt de reprise du lot suivant (un autre candidat ou le bilan),
précédé de son explication en langage simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment),
avec cette même obligation.

**Première action** : `git fetch --prune && git status`, puis chercher l'appel de mesure du lot 4.
