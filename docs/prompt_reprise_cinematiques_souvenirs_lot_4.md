# Prompt de reprise : cinématiques-souvenirs, lot 4 (mécanique : préchargement, espacement pendant un récit)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : fait apparaître la cinématique plus vite (le début des 2 ou 3 vidéos candidates est chargé dès que
le choix commence) et permet un espacement plus court quand le personnage enchaîne des souvenirs liés ; les réglages
de cinématiques visibles sont regroupés. Mesure du délai entre le choix et l'image, puis un appel réel en mode test.

**Pourquoi** et **enjeu** : le lot 3 sait maintenant quelle vidéo montre le souvenir raconté. Si elle arrive tard,
elle tombe après la phrase qu'elle illustre ; si l'espacement est trop long, le deuxième souvenir d'un même récit
reste sans image. Sans ce lot, le bon choix existe mais se voit mal.

**Quand** : après qu'Ulrich a allumé « Montrer le souvenir raconté, dans l'ordre du récit » sur un environnement de
test et fait un appel en mode test (le lot 3 n'a pas été essayé en appel réel). Facultatif tant que ce n'est pas fait.

**Avant de le lancer** : dire à l'agent sur quel environnement le réglage du lot 3 est allumé et donner l'identifiant
de la session de test, s'il y en a une ; sinon rien à faire.

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_souvenirs.md (sections « Résultat du lot 2 » et « Résultat du lot 3 » comprises), puis
réalise le lot 4, et seulement lui : mécanique des cinématiques (préchargement, espacement pendant un récit, réglages
visibles regroupés), mesure du délai et appel réel. Réponds en français simple.

État au 12 décembre 2026 : main contient le lot 3 (src/services/cinematicMemoryLink.ts : niveaux souvenir,
illustration, ambiance et garde chronologique, réglage MEMORY_LINK éteint par défaut, branché dans IndexPRD4 sur la
présentation « pendant la réponse » seulement ; banc npm run eval:cinematics -- --rules souvenirs). Le réglage n'a pas
été allumé ni essayé en appel réel par l'agent. Vérifie d'abord, en lecture seule par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) : MEMORY_LINK dans admin_settings (clé ava_video_trigger_settings) par
environnement ; les experience_events récents dont le payload porte memoryLink (niveau choisi ou refus) ; combien de
cinématiques ont memory_refs ou film_day. Dépôt ~/CodeProjects/memoways/ava-proto1, remote
https://github.com/memoways/ava-proto1. Vérifie git status, branches et PR ouvertes, puis pars de main à jour sur
une branche du lot.

Sources : src/pages/IndexPRD4.tsx (sélection « overlay », reserveCinematic, startOverlay), src/services/
cinematicTransition.ts (machine d'état), src/services/cinematicMemoryLink.ts, src/services/experienceDirector.ts
(espacement MIN_TURNS_BETWEEN), src/components/admin/video/CinematicRules.tsx, scripts/eval-judge/
cinematicsReplay.ts, invariants « cinematics » d'AGENTS.md.

Périmètre :
- Préchargement du début des 2 ou 3 vidéos candidates dès que le choix commence (souvenir : la vidéo choisie
  immédiatement) ; jamais de vidéo jouée sans choix ; mesurer le délai choix → image dans le journal du tour.
- Espacement plus court quand le tour raconte un souvenir lié au précédent (même jour ou souvenir suivant), derrière
  un réglage éteint ; ne jamais le changer sans le dire.
- Réglages visibles des cinématiques regroupés dans la page Cinématiques, vocabulaire de tournage.
- Rien ne change quand les réglages sont éteints.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors tâche ; aucun réglage
allumé, aucune migration, aucun redéploiement ni publication sans accord d'Ulrich. Le lot 5 (fiches de production)
ne se fait pas ici.

Validations : tests unitaires (préchargement borné, espacement, réglages éteints = comportement actuel),
npm run test:quality, npm run test:delivery, npm run test:e2e:prepush ; délai mesuré au banc ou en appel local ;
un appel réel en mode test seulement si Ulrich allume les réglages.

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (via github-delivery-exec), vérification sur
origin/main, synchronisation, nettoyage de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md, plan mis à
jour et reçu daté sur la tâche Notion 43262322e5958121bbaac7df7ccc088f (Gamilab, get-self
7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Puis arrête-toi et donne le prompt de reprise du lot 5, précédé de son explication simple (ce qu'il fait, pourquoi
et enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot suivant.
```
