# Cinématiques : jouées en entier, plus justes, plus variées, notées

Approuvé par Ulrich le 10 décembre 2026.
Tâche Notion : [Cinématiques AVA : jouées en entier, plus justes, plus variées, notées](https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f).
Chaque lot ajoute un reçu daté (PR, SHA, mesure) sur cette tâche et coche sa case.

Portée : les cinématiques (vidéos de nature `transformed`), pas les extraits du film.

## Pourquoi

Ulrich constate trois défauts : les cinématiques sont coupées avant la fin, elles ne viennent pas quand le thème
ou l'émotion s'y prêtent, et ce sont toujours les 2 ou 3 mêmes. Une cinématique qui arrive au moment juste ajoute
émotion et immersion, surtout dans le parcours « j'ai vu le film », mais aussi en ambiance pour ceux qui ne l'ont pas
vu. Il veut une notation après coup (1 à 5) pour entraîner peu à peu la sélection.

## Diagnostic (code et historique réel, lecture seule, 10 décembre 2026)

Source : `experience_events` (MCP Lovable Ava), 30 à 40 derniers jours, toutes sandbox confondues.

### 1. Coupées avant la fin

- En superposition (mode utilisé en jeu), la vidéo se ferme dès que la réplique s'arrête : `reply_ended`,
  `conversation_idle`, `turn_abandoned` et `turn_started` mènent à `close("reply_ended")`
  (`src/services/cinematicTransition.ts`, état `overlay_showing` ; `src/pages/IndexPRD4.tsx`, effet sur
  `audioState` et fin de `processTurn`).
- À la fermeture, le lecteur passe `active=false` : pause immédiate, la source repart sur le teaser
  (`IndexPRD4.tsx`, props du lecteur ; `GumletVideoPlayer.tsx`). Les 600 ms de fermeture ne laissent pas la vidéo
  continuer.
- Le départ « à la phrase repère » (`cueAlignedStart.ts`) peut ne laisser qu'environ 2,9 s de parole estimée
  (15 caractères par seconde).
- **Mesure** : 178 fins en superposition. 103 `completed` (vue à 96 % en médiane). **74 `reply_ended`, soit 42 %,
  vue à 70 % en médiane** : environ 3 s perdues, ce que décrit Ulrich.
- `duration_seconds` vaut 10 pour les 86 vidéos : valeur par défaut, jamais synchronisée. La vraie durée Gumlet ne
  va que dans Notion « Durée (s) ». Le mode interruption ne journalise pas le temps vu.

### 2. Rares quand elles pourraient venir

Environ 178 jouées pour 800 tours bloqués (superposition, 30 jours) :

| Raison | Tours |
|---|---|
| `overlay_no_allowed_video`, dont espacement (`cinematic_cooldown`) 222 et personnage absent (`ineligible`) 88 | 324 |
| `overlay_past_recount` (récit au passé) | 148 |
| `overlay_selection_weak_link` | 126 |
| `overlay_selection_none` | 90 |
| `overlay_selection_error` / `invalid` / `timeout` | 49 / 29 / 20 |

- La règle du passé (`pastRecount.ts`) s'appuie sur une regex (`lexicon/fr.ts`) qui compte comme passé tout mot de
  6 lettres ou plus en -ait/-ais : « jamais », « voudrais », « pourrait », « parfait », « mauvais ». Faux positifs
  probables, à mesurer.
- Le sélecteur (`overlayVideoSelector.ts`) exige un lien **concret** cité mot pour mot et refuse explicitement le
  thème ou l'ambiance ; `checkOverlayLink` exclut les thèmes. Une cinématique d'émotion ne peut jamais passer.
- Les étiquettes du Game Master (thèmes, émotions, enjeux du tour, `gm_post_turn_log`) ne servent qu'à l'admin.
  `experiencePath` (vu / pas vu) est transmis au GM mais jamais lu.
- Métadonnées des 49 cinématiques : **0 émotion**, 0 enjeu, 0 « À l'écran », 0 description humaine, environ 31
  thèmes en tout ; seule la « Description IA » porte le sens.

### 3. Toujours les mêmes

- 212 lectures, **26 cinématiques distinctes sur 49**, **top 3 = 40 % des lectures, top 5 = 55 %**
  (« Max, Emma et Leo suspendus » dans 41 sessions).
- Aucun anti-répétition hors « déjà jouée dans la session ». Température 0 en superposition, 0,2 pour le GM.
  Priorités toutes à 1. Départage par nombre de mots communs : avantage aux textes longs ou génériques et aux
  vidéos à noms concrets (fusil, neige, feu).

## Décisions d'Ulrich (10 décembre 2026)

- Réplique finie avant la vidéo : **la vidéo va jusqu'au bout avec un fondu doux, micro ouvert**. Si le joueur
  parle, la vidéo continue jusqu'à sa fin, puis retour au personnage.
- Notation : **note 1 à 5 et commentaire par cinématique jouée, plus « moment manqué »** sur un tour sans vidéo où
  il en fallait une, avec la vidéo proposée.

## Lots

Un lot par conversation : livré, puis arrêt et prompt de reprise du suivant.

### Lot 0 — Plan et traçabilité (10 décembre, docs)

Ce document, tâche Notion, entrée d'état courant, CHANGELOG, prompt de reprise du lot 1.

### Lot 1 — Jouées en entier

- `cinematicTransition.ts` : en `overlay_showing`, la fin de réplique, l'inactivité, un nouveau tour ou la parole du
  joueur ne ferment plus la vidéo ; elle continue seule et se ferme sur `video_ended`. `cancel` reste pour raccroché,
  fin de session, changement de personnage, erreur média. Micro jamais retenu. Invariant mis à jour dans `AGENTS.md`.
- Pas de nouvelle sélection tant que la vidéo finit seule (état non idle).
- Fermeture en fondu (opacité et volume) au lieu de la pause immédiate.
- Journal : `visibleMs` et `mediaDurationMs` (durée réelle lue sur le média) dans `cinematic_completed`, pour les deux
  modes ; issue `played_after_reply` quand la vidéo a dépassé la réplique.
- `sync-notion` : « Durée (s) » vers `duration_seconds` (redéploiement explicite via Lovable, preuve par un appel).
- Mesure : part `reply_ended` vers 0 %, vu / durée réelle ≥ 0,95 sur un appel réel.

### Lot 2 — Notation 1 à 5 et moments manqués

- Table `cinematic_ratings` (`session_id`, `turn_index`, `turn_id`, `video_id`, `kind` played|missed, `score` 1-5,
  `suggested_video_id`, `comment`, `rater`, `created_at`), RLS admin seul. Migration collée dans le chat Lovable.
- Admin › Décisions vidéo, vue « Par session » : étoiles et commentaire sur chaque cinématique jouée ; « il en
  fallait une ici » sur un tour sans vidéo, avec les cinématiques éligibles ; filtre « non notées ».
- Synthèse : note moyenne par vidéo, par raison, par mécanisme ; part notée 4 ou plus.
- Export des tours notés vers le corpus du banc.

### Lot 3 — Banc de rejeu cinématiques

- `scripts/eval-judge/cinematicsReplay.ts` sur le modèle de `extractsReplay.ts` (`npm run eval:cinematics`), corpus
  `docs/eval/cinematiques_corpus.json` tiré des tours notés et du journal.
- Mesures : justesse des choix, rappel des moments manqués, faux positifs, variété (distinctes, top 3), latence.
- Ligne de base avant tout changement de sélection.

### Lot 4 — Émotions, enjeux et thèmes des cinématiques

Brouillon LLM par cinématique à partir de la description IA et du vocabulaire `video_label_vocabulary`, en tableau
dans `docs/`. Ulrich ou Romed valide et remplit Notion « Vidéos AVA » ; aucune écriture Notion automatique sans
accord. Resynchronisation.

### Lot 5 — Sélection plus juste et plus variée (derrière réglages, mesurée au banc)

- Deux liens : **illustration** (lien concret, règle actuelle) et **ambiance** (émotion ou thème du tour ↔ émotions
  et thèmes de la vidéo), l'ambiance surtout en parcours « pas vu » et aux moments émotionnels ; `experiencePath` lu.
- Regex du passé corrigée, effet mesuré sur `overlay_past_recount`.
- Variété : pénalité pour les vidéos souvent jouées sur les dernières sessions, mélange des ex æquo, note moyenne en
  bonus ou malus.
- Espacement testé au banc et en recette, sans changement silencieux de sens.
- Toujours : pas de vidéo plutôt qu'une mauvaise.

### Lot 6 — Boucle de calibrage

Après chaque série d'appels notés : rejeu, comparaison à la ligne de base, réglages ajustés, reçu sur la tâche
Notion. Recette humaine (Ulrich, Romed) avant toute production.

## Vérification

Tests unitaires, `npm run test:quality`, `test:delivery`, `test:e2e:prepush`, CI `regression-gates` ; appel réel en
sandbox-ulrich ; requête `experience_events` avant / après (part `reply_ended`, distinctes, top 3, raisons de
blocage) ; banc de rejeu dès le lot 3. Fusion, publication Lovable (`data-commit-sha`) et production sont distinctes.
