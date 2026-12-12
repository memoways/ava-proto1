# Reprise — cinématiques-souvenirs, lot 5 : espacement pendant un récit, réglages regroupés, appel réel

Lis docs/plan_cinematiques_souvenirs.md (sections « Résultat du lot 3 » et « Résultat du lot 4 » comprises), puis
réalise le lot 5, et seulement lui : espacement plus court pendant un récit, réglages visibles des cinématiques
regroupés, et lecture de l'appel réel fait avec le préchargement. Réponds en français simple.

État au 12 décembre 2026 : main contient le lot 4 (commit « feat(video): warm candidate cinematics during the choice
and explain missed moments (lot 4) ») : `src/services/cinematicPrewarm.ts` (réglage `PRELOAD`, éteint par défaut,
« Préparer les vidéos pendant le choix ») et `src/services/cinematicMissedExplanation.ts` (page Retours : existe et
écartée, extrait seulement, ou à créer). Appel d'Ulrich du 12 décembre (sandbox-ulrich, session 6c80fb87) : 3 choix
justes sur 6 perdus faute de chargement en 2,5 s ; le tour 4 gardé libre par l'espacement pendant le récit du
fusil. Dépôt ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifie git status,
branches et PR ouvertes, puis pars de main à jour sur une branche du lot.

Vérifie d'abord, en lecture seule par le MCP Lovable Ava (1265958d-b74e-40f2-917d-182fe05163fc) : `PRELOAD` et
`MEMORY_LINK` dans admin_settings (clé ava_video_trigger_settings) par environnement ; les experience_events
récents portant `prewarm` (état `warm` / `warming` / `cold`, avance en ms) sur `cinematic_played` et sur les
annulations `transition_cancelled` ; les cartes « il en manque une » récentes de cinematic_feedback. Si Ulrich n'a
pas encore fait d'appel avec `PRELOAD`, dis-le et continue le reste.

Sources : src/pages/IndexPRD4.tsx (sélection « overlay », reserveCinematic, onMemoriesSent), src/services/
experienceDirector.ts (espacement MIN_TURNS_BETWEEN), src/services/cinematicMemoryLink.ts (souvenirs, jour raconté),
src/services/cinematicPrewarm.ts (spacingAllowsCinematic), src/components/admin/video/CinematicRules.tsx,
src/services/environmentComparison.ts, scripts/eval-judge/cinematicsReplay.ts, invariants « cinematics » d'AGENTS.md.

Périmètre :
- Espacement plus court quand le tour raconte un souvenir lié au précédent (même jour ou souvenir suivant de la
  Timeline), derrière un réglage éteint par défaut ; le préchargement suit la même règle ; ne jamais changer
  l'espacement existant sans le dire.
- Réglages visibles des cinématiques regroupés dans la page Cinématiques (choix, rythme, préparation, son), avec le
  vocabulaire de tournage ; rien ne change quand les réglages sont éteints.
- Lire l'appel réel avec `PRELOAD` s'il existe : pertes « pas chargée » restantes, `decisionToStartMs` des vidéos
  préparées ; sinon le dire.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors tâche ; aucun réglage
allumé, aucune migration, aucun redéploiement ni publication sans accord d'Ulrich. Le lot 6 (fiches de production)
ne se fait pas ici.

Validations : tests unitaires (espacement pendant un récit, réglage éteint = comportement actuel, regroupement des
réglages), npm run test:quality, npm run test:delivery, npm run test:e2e:prepush ; banc
`npm run eval:cinematics -- --rules souvenirs` avant / après.

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (via github-delivery-exec), vérification sur
origin/main, synchronisation, nettoyage de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md, plan mis à
jour et reçu daté sur la tâche Notion 43262322e5958121bbaac7df7ccc088f (Gamilab, get-self
7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Puis arrête-toi et donne le prompt de reprise du lot 6, précédé de son explication simple (ce qu'il fait, pourquoi
et enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot suivant.
