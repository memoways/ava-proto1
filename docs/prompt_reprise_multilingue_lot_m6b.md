# Prompt de reprise — Multilingue, lot M6b « Sous-titres et teaser par langue »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : Ulrich décide (1) sous-titres par colonne `subtitle_tracks` sur `video_triggers` (migration
Lovable + `sync-notion` modifiée et redéployée) **ou** par lignes `translations_global` sans migration, (2) où sont
hébergés les fichiers VTT, (3) s'il existe une version anglaise du teaser. Sans ces décisions, le lot se limite à les
reproposer. Les textes vidéo de M6 peuvent être traduits et validés avant ou après, dans l'admin.

---

Ava — lot « Multilingue M6b : sous-titres et teaser par langue » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (sections 3.6, 4,
« Exécution lot M6 »).

## État à la clôture de M6 (9 décembre 2026) — à revérifier

- M6 : en session non française, les sélecteurs de cinématiques et d'extraits et le contrôle du mot commun lisent les
  textes vidéo traduits (portée `video` de `translations_global`, `src/services/locale/videoTexts.ts`), édités dans
  Expérience › Langues › « Textes des vidéos ». 0 texte traduit à la livraison. Mots vides et vagues par langue dans
  `src/services/lexicon/`.
- En base le 9 décembre : 86 vidéos, 37 extraits, 31 parlés. Le teaser est une seule adresse Gumlet écrite dans
  `src/pages/IndexPRD4.tsx` (`TEASER_VIDEO_URL`). Le lecteur est un `<video>` natif (hls.js),
  `src/components/GumletVideoPlayer.tsx` : des `<track>` sont possibles.
- Site publié : lire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation de publication.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M6b), selon les décisions d'Ulrich

1. Pistes de sous-titres par langue pour les extraits parlés : stockage décidé, lecture par le lecteur (piste de la
   langue de session active, aucune piste en français), saisie dans l'admin, préservation par la synchro Notion.
2. Teaser dans la langue de la session si une version existe ; sinon français, signalé.
3. Cinématiques inchangées en français ; français strictement identique.

## Limites

Aucune migration, Edge Function, base Notion ou réglage sans accord explicite d'Ulrich ; aucune traduction ni
sous-titre écrit ni validé par l'agent ; toute dépense LLM annoncée avant ; Base Caractères Notion en lecture seule
(interdiction formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas d'accès au Trousseau.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant (M7, avatars) précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec cette même obligation.
