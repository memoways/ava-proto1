# Prompt de reprise : cinématiques-souvenirs, lot 2 (décrire les cinématiques)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : prépare, pour les 49 cinématiques, un brouillon de description : quel souvenir elle montre, quel
jour du film (J-n), quel lieu, quelles personnes, quelles émotions, et si c'est un souvenir précis ou une ambiance.
Ulrich ou Romed relisent et reportent eux-mêmes dans « Vidéos AVA » ; `sync-notion` apprend à lire ces champs.

**Pourquoi** et **enjeu** : l'algorithme ne peut montrer une vidéo pendant un souvenir raconté que s'il sait quel
souvenir elle illustre. Aujourd'hui beaucoup de fiches n'ont ni jour ni souvenir. Sans ce lot, le lot 3 (choix par
souvenir et garde chronologique) n'a rien sur quoi s'appuyer, et des vidéos existantes restent muettes.

**Quand** : maintenant ou après avoir trié quelques cartes du lot 1 (facultatif). Le brouillon ne change rien en
production.

**Avant de le lancer** : rien à faire. La relecture du brouillon par Ulrich ou Romed vient après, dans le lot.

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_souvenirs.md, puis réalise le lot 2, et seulement lui : décrire les cinématiques
(souvenir, jour, lieu, personnes, émotions, type). Réponds en français simple.

État vérifié au 12 décembre 2026 : main contient le lot 1 (page « Retours cinématiques », l'essentiel et les
actions ; règles dans src/services/cinematicFeedbackActions.ts). Dépôt ~/CodeProjects/memoways/ava-proto1, remote
https://github.com/memoways/ava-proto1. Vérifie d'abord git status, les branches et PR ouvertes, puis pars de main à
jour sur une branche du lot.

Sources : scripts/eval-judge/cinematicLabels.ts et docs/eval/cinematiques_etiquettes_brouillon.{json,md} (modèle du
brouillon), supabase/functions/sync-notion/index.ts (lit déjà on_screen et memory_refs), src/services/
cinematicSelectionRules.ts, docs/eval/cinematiques_annotations.json. Données en lecture seule par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) : video_triggers (nature 'transformed' = 49 cinématiques). Base « Vidéos AVA »
et Base Caractères dans Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2) en lecture seule. Tâche Notion
43262322e5958121bbaac7df7ccc088f.

Périmètre :
- Outil local qui produit un brouillon (JSON + Markdown lisible) pour les 49 cinématiques : souvenirs liés (format
  memory_refs, par ex. max:J-1.11), jour du film J-n, lieu, personnes à l'écran, émotions, type souvenir / ambiance
  abstraite (seulement si nécessaire). Chaque proposition dit d'où elle vient (titre, description, souvenir du
  personnage) et marque « à vérifier » quand elle est incertaine.
- Le brouillon est relu par Ulrich ou Romed, qui reportent eux-mêmes dans « Vidéos AVA » : l'agent n'écrit jamais
  dans cette base.
- sync-notion lit les nouveaux champs vers video_triggers, avec tests ; une colonne nouvelle passe par une migration
  collée dans le chat Lovable, seulement avec l'accord d'Ulrich ; redéploiement de la fonction sur accord, prouvé
  par un appel réel.

Limites : Base Caractères et « Vidéos AVA » en lecture seule ; aucune écriture Notion hors tâche ; aucun réglage,
migration, redéploiement ni publication sans accord d'Ulrich ; la sélection des vidéos ne change pas dans ce lot.

Validations : tests de l'outil et de sync-notion, npm run test:quality, tests de garde ; brouillon relu sur
quelques cas connus (Max s'effondre, thermos, Emma au téléphone).

Livraison selon CLAUDE.md et AGENTS.md : commit, push, PR, CI verte avec regression-gates, fusion par
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, vérification sur origin/main, synchronisation, nettoyage
de la branche du lot ; CHANGELOG, STORY, docs/etat_courant.md et reçu daté sur la tâche Notion.

Puis arrête-toi et donne le prompt de reprise du lot 3, précédé de son explication simple (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation pour le lot suivant.
```
