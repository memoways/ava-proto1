# Prompt de reprise : cinématiques-souvenirs, lot 3 (algorithme souvenir, ambiance, garde chronologique)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : apprend au jeu à choisir une cinématique d'après le souvenir que le personnage est en train de
raconter (« souvenir dit ↔ souvenir montré »), à ne jamais montrer une vidéo d'un jour plus tardif que celui
raconté, et à permettre l'ambiance abstraite dans les deux expériences quand la vidéo appartient au personnage.
Tout derrière un réglage éteint, mesuré au banc avant / après.

**Pourquoi** et **enjeu** : la moitié des moments manqués avaient déjà leur vidéo ; elle n'est pas choisie parce que
le jeu ne sait pas quel moment elle montre. Le lot 2 a préparé cette information. Sans le lot 3, elle reste inutile,
et la vidéo du feu continue de tomber « bien plus tard » que le récit.

**Quand** : après que les fiches du lot 2 ont été en partie reportées dans « Vidéos AVA » (au moins les cas connus).
Sans fiches, l'algorithme peut être écrit et testé sur des données simulées, mais la mesure au banc sera vide.

**Avant de le lancer** : dire à l'agent si la migration du lot 2 (colonnes `film_day`, `place`, `ambiance`) et le
redéploiement de `sync-notion` sont faits ou autorisés ; Ulrich ou Romed reportent quelques fiches (Timeline d'abord).

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_souvenirs.md (section « Résultat du lot 2 » comprise), puis réalise le lot 3, et
seulement lui : algorithme « souvenir dit ↔ souvenir montré », ambiance et garde chronologique, derrière un réglage
éteint. Réponds en français simple.

État au 12 décembre 2026 : main contient le lot 2 (brouillon docs/eval/cinematiques_souvenirs_brouillon.{json,md},
règles src/services/cinematicMemoryDraft.ts ; cinematicKinds, cinematicFilmDay, memoryRefDay, compareFilmDays dans
supabase/functions/_shared/videoMetadata.ts ; sync-notion lit « Jour du film », « Lieu », « Ambiance »). Vérifie
d'abord, en lecture seule par le MCP Lovable Ava (1265958d-b74e-40f2-917d-182fe05163fc) : les colonnes film_day,
place, ambiance de video_triggers existent-elles (migration du lot 2) ? Combien de cinématiques (nature
'transformed') ont des memory_refs ? Ne rien appliquer ni redéployer sans accord d'Ulrich. Dépôt
~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifie git status, branches et PR
ouvertes, puis pars de main à jour sur une branche du lot.

Sources : src/services/cinematicSelectionRules.ts (planCinematicTurn, AMBIANCE_LINK aujourd'hui réservé à « pas
vu » ou aux moments émotionnels), src/services/overlayVideoSelector.ts (lien concret, lien d'ambiance éteint),
src/services/extractSelection.ts et src/services/memoryReferences.ts (les extraits du film suivent déjà les
memory_refs : même format), src/services/souvenirDay.ts (jour raconté), trace du tour (souvenirs donnés au
personnage), scripts/eval-judge/cinematicsReplay.ts et docs/eval/cinematiques_annotations.json (banc), invariants
« cinematics » d'AGENTS.md.

Périmètre :
- Trois niveaux de lien, du plus sûr au plus faible : souvenir (la vidéo illustre un souvenir donné à ce tour,
  règle sans modèle, prioritaire), illustration (lien concret actuel du sélecteur), ambiance (émotion actuelle du
  personnage, vidéo sans ancrage, lien personnage obligatoire, permise pour « vu » et « pas vu »).
- Garde chronologique fixe dans le code : jamais une vidéo ancrée d'un jour plus tardif que le jour raconté ; une
  vidéo ancrée sans jour connu n'a droit qu'au lien illustration ; la garde ne s'applique pas à une ambiance.
- Un réglage par environnement, éteint par défaut ; journal du tour qui dit quel niveau a choisi ou refusé.
- Les notes ne changent jamais le choix ; une mauvaise vidéo est pire qu'aucune.
- Mesure au banc avant / après (contresens, souvenirs couverts, moments manqués « Algorithme » retrouvés), sur les
  fiches réellement reportées ; si le banc ne peut pas lire les nouveaux champs, le dire.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors tâche ; aucun réglage
allumé, aucune migration, aucun redéploiement ni publication sans accord d'Ulrich. Le lot 4 (préchargement,
espacement pendant un récit) ne se fait pas ici.

Validations : tests unitaires des règles (souvenir, garde, ambiance, réglage éteint = comportement actuel),
npm run test:quality, npm run test:delivery, npm run test:e2e:prepush (le lot touche src/), banc avant / après ;
un appel réel en mode test seulement si Ulrich allume le réglage.

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (via github-delivery-exec), vérification sur
origin/main, synchronisation, nettoyage de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md, plan mis à
jour et reçu daté sur la tâche Notion 43262322e5958121bbaac7df7ccc088f (Gamilab, get-self
7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Puis arrête-toi et donne le prompt de reprise du lot 4, précédé de son explication simple (ce qu'il fait, pourquoi
et enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot suivant.
```
