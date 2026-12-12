# Reprise — cinématiques-souvenirs, lot 6 : fiches de production « Refaire » et « Créer »

Lis docs/plan_cinematiques_souvenirs.md (sections « Résultat du lot 4 » et « Résultat du lot 5 » comprises), puis
réalise le lot 6, et seulement lui : les fiches de production des cinématiques à refaire et à créer, prêtes pour la
centrale de production, et la lecture de l'appel réel fait avec la correction du lecteur. Réponds en français simple.

État au 12 décembre 2026 : main contient le lot 5 (commit « feat(video): start overlay cinematics before their
deadline and shorten the spacing while a story continues (lot 5) ») : le lecteur n'attend plus sa réserve de 4 s
au-delà du délai de 2,5 s d'une cinématique « pendant la réponse » (`overlayStartBufferDeadline`, journal
`bufferedAheadS` sur un départ perdu) ; réglage `RECOUNT_SPACING` (« Écart plus court pendant un récit », éteint
partout) et `MIN_TURNS_BETWEEN_RECOUNT` (2 par défaut) ; page Cinématiques en quatre blocs (Le choix du plan, Le
rythme du montage, Le départ du plan, Le son). Appel d'Ulrich du 12 décembre à 19 h 31 (sandbox-ulrich, session
3e99cccb) : 7 choix, 2 montrés, 5 perdus « pas prête en 2,5 s » avant la correction. Dépôt
~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifie git status, branches et
PR ouvertes, puis pars de main à jour sur une branche du lot.

Vérifie d'abord, en lecture seule par le MCP Lovable Ava (1265958d-b74e-40f2-917d-182fe05163fc) :
- que la version publiée contient le lot 5 (data-commit-sha de la page publiée), sinon le dire : la correction du
  lecteur ne vaut qu'une fois publiée ;
- les experience_events des appels faits après la publication : `cinematic_played` (decisionToStartMs, prewarm) et
  les annulations `transition_cancelled` (startMissing, `bufferedAheadS`) ; combien de choix perdus restent, et si
  `bufferedAheadS` dit « rien reçu » (réseau) ou « presque prêt » (délai) ;
- `RECOUNT_SPACING` par environnement dans admin_settings (clé ava_video_trigger_settings) et, s'il est allumé, les
  lignes `recountSpacing` du journal ;
- les cartes récentes de cinematic_feedback (« il en manque une », commentaires, notes).
S'il n'y a pas eu d'appel après la publication, dis-le et continue le reste.

Puis les fiches :
- Lis la page Retours (`src/services/cinematicFeedbackActions.ts`, `cinematicMissedExplanation.ts`) et les retours
  classés « Refaire » et « Créer » (et les « il en manque une » dont l'explication dit « à créer »).
- Lis la [centrale de production](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f) dans Gamilab, en
  lecture seule : si sa structure n'est pas décidée, prépare les fiches dans un document du dépôt
  (docs/eval/cinematiques_fiches_production_AAAAMMJJ.md) au format le plus simple à reporter, et demande à Ulrich
  la structure avant toute écriture Notion.
- Une fiche par moment : ce que raconte le personnage (session, tour, réplique), le souvenir et le jour du film, qui
  est à l'écran, le lieu, l'ambiance, ce qui ne va pas dans la vidéo actuelle (pour « Refaire » : sans faire rejouer
  les acteurs, image source et prompt, avis de Romed), et qui a fait le retour.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors la tâche
43262322e5958121bbaac7df7ccc088f, et rien dans la centrale sans accord explicite d'Ulrich ; aucun réglage allumé,
aucune migration, aucun redéploiement ni publication sans accord d'Ulrich.

Validations : tests unitaires des règles touchées, npm run test:quality, npm run test:delivery,
npm run test:e2e:prepush si du code client change.

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (via github-delivery-exec), vérification sur
origin/main, synchronisation, nettoyage de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md, plan mis à
jour et reçu daté sur la tâche Notion 43262322e5958121bbaac7df7ccc088f (Gamilab, get-self
7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Puis arrête-toi et donne le prompt de reprise du lot suivant (ou dis qu'il ne reste rien), précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même
obligation pour le lot suivant.
