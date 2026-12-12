# Cinématiques : jouées en entier, plus justes, plus variées, notées

> **Suite remplacée le 12 décembre 2026** par le [plan cinématiques-souvenirs](plan_cinematiques_souvenirs.md) : la règle
> du récit au passé est retirée (PR 494), le lot 8 ci-dessous y est absorbé.

Approuvé par Ulrich le 10 décembre 2026.
Tâche Notion : [Cinématiques AVA : jouées en entier, plus justes, plus variées, notées](https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f).
Chaque lot ajoute un reçu daté (PR, SHA, mesure) sur cette tâche et coche sa case.

Portée : les cinématiques (vidéos de nature `transformed`), pas les extraits du film.

## Pourquoi

Ulrich constate trois défauts : les cinématiques sont coupées avant la fin, elles ne viennent pas quand le thème
ou l'émotion s'y prêtent, et ce sont toujours les 2 ou 3 mêmes. Une cinématique qui arrive au moment juste ajoute
émotion et immersion, surtout dans le parcours « j'ai vu le film », mais aussi en ambiance pour ceux qui ne l'ont pas
vu. Il veut une notation après coup (1 à 5) pour entraîner peu à peu la sélection.

Complément du 10 décembre (soir) : noter aussi **en direct**, pendant l'appel, dans un mode test choisi
consciemment, et dire **de vive voix**, conversation suspendue, ce qui manque ou ce qui ne va pas. Le but n'est pas
seulement d'évaluer : ces retours doivent servir à **produire** les cinématiques qui manquent et à **refaire** celles
faites un peu au hasard (prompt de génération, jeu des acteurs, cadrage), en connaissance du film.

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
- Notation après coup : **note et commentaire par cinématique jouée, plus « moment manqué »** sur un tour sans vidéo
  où il en fallait une, avec la vidéo proposée.
- **Mode test cinématiques** (complément du soir), activé dans le back-office, de façon consciente :
  - pendant chaque cinématique, une **note en direct** d'un seul toucher ;
  - un bouton **« Commentaire »** suspend la conversation (le personnage n'écoute plus et se tait, le minuteur
    s'arrête), on parle librement, puis on ferme et la conversation reprend ;
  - le commentaire peut porter sur la cinématique montrée (ce qui marche, ce qui ne marche pas, ce qu'il faudrait
    changer : prompt, acteurs, cadrage), dire qu'elle n'a pas de sens à ce moment, ou décrire **la cinématique qui
    manquait ici** (scène, personnages, lieu, moment du film, émotion) pour la produire.

### Échelle de note proposée

0 à 5, la même en direct et après coup. **0 = contresens : à ne jamais montrer à ce moment**, 1 = gratuite,
2 = faible, 3 = acceptable, 4 = juste, 5 = renforce vraiment le moment. Le 0 sépare la vidéo nuisible de la vidéo
simplement moyenne ; le banc de rejeu en a besoin pour compter les faux positifs.

## Lots

Un lot par conversation : livré, puis arrêt et prompt de reprise du suivant.

### Lot 0 — Plan et traçabilité (10 décembre, docs, livré `8e7f43da`)

Ce document, tâche Notion, entrée d'état courant, CHANGELOG, prompt de reprise du lot 1. Complété le même soir par
le mode test cinématiques (lots 2 à 4 ci-dessous) ; les anciens lots 3 à 6 deviennent 5 à 8.

### Lot 1 — Jouées en entier

**Livré le 10 décembre 2026 (code client)**, sauf le redéploiement de `sync-notion` (accord d'Ulrich attendu, puis
une synchronisation pour remplir `duration_seconds`). Choix faits : `playsToEnd` posé seulement pour les
cinématiques du sélecteur de superposition, les extraits du film se ferment encore avec la réplique ; une
cinématique en cours ferme la porte aux nouvelles sélections (`overlay_cinematic_playing`) ; quitter l'appel annule
(`call_left`). Le son de la vidéo reste atténué après la réplique (pas de remontée). Mesure réelle à faire.


- `cinematicTransition.ts` : en `overlay_showing`, la fin de réplique, l'inactivité, un nouveau tour ou la parole du
  joueur ne ferment plus la vidéo ; elle continue seule et se ferme sur `video_ended`. `cancel` reste pour raccroché,
  fin de session, changement de personnage, erreur média. Micro jamais retenu. Invariant mis à jour dans `AGENTS.md`.
- Pas de nouvelle sélection tant que la vidéo finit seule (état non idle).
- Fermeture en fondu (opacité et volume) au lieu de la pause immédiate.
- Journal : `visibleMs` et `mediaDurationMs` (durée réelle lue sur le média) dans `cinematic_completed`, pour les deux
  modes ; issue `played_after_reply` quand la vidéo a dépassé la réplique.
- `sync-notion` : « Durée (s) » vers `duration_seconds` (redéploiement explicite via Lovable, preuve par un appel).
- Mesure : part `reply_ended` vers 0 %, vu / durée réelle ≥ 0,95 sur un appel réel.

### Lot 2 — Mode test cinématiques et note en direct

**Livré le 10 décembre 2026 (code client + migration à appliquer par le chat Lovable).** Choix faits : réglage
`LIVE_TEST_MODE` dans `ava_video_trigger_settings` ; `cinematic_feedback` en **ajout seul** (un toucher = une ligne,
la dernière d'une cinématique gagne à la lecture, sans droit de mise à jour côté joueur), `video_id` sans clé
étrangère pour survivre à une resynchronisation ; pas de note sur un extrait du film ni pendant l'attente ou le fondu
de fermeture ; pastilles en haut au centre. Module `src/services/cinematicLiveRating.ts`.
Mesure du lot 1 (appel `0745a6b6`) : 1 cinématique jouée, vue à 100 %, `played_after_reply` ; les 6 autres tours
bloqués par `overlay_past_recount` : c'est la principale cause du « une seule cinématique » relevé par Ulrich (lot 7).


- Réglage back-office **« Mode test cinématiques »** (Admin › Expérience › Cinématiques, par environnement, éteint
  par défaut), visible dans « Comparer les environnements ». Un bandeau discret rappelle en jeu que le mode est actif.
- Table `cinematic_feedback` (migration collée dans le chat Lovable) : `id`, `session_id`, `turn_index`, `turn_id`,
  `video_id` (nul pour un moment manqué), `source` live|admin, `kind` rating|comment|missed, `score` 0-5,
  `video_position_ms`, `reply_excerpt`, `user_excerpt`, `comment_text`, `structured` (jsonb, lot 4), `rater`,
  `created_at`. RLS : écriture par le testeur de la session, lecture admin.
- Pendant une cinématique (superposition comme interruption) : six pastilles 0 à 5, un toucher, aucune attente,
  modifiable jusqu'à la fin de la vidéo ; enregistre la position dans la vidéo. Rien n'est envoyé au personnage ni au
  Game Master, rien dans `conversation_log`.
- Journal : la note apparaît sous la cinématique dans Admin › Décisions vidéo (lecture seule à ce lot).
- Tests : machine d'état intacte, aucune note hors mode test, une note par cinématique (la dernière gagne).

### Lot 3 — Commentaire vocal, conversation suspendue

**Livré le 10 décembre 2026 (code client, aucune migration), avec la règle révisée d'Ulrich du même soir.** Après
l'appel du lot 2 (2 cinématiques notées 5/5, « il en manquait »), Ulrich veut commenter **chaque tour** du
personnage, même sans cinématique, **sans arrêter le personnage** : le bouton coupe seulement le micro de
conversation ; la dictée s'ouvre quand la réplique est finie (500 ms de calme) ; « Enregistrer » ferme le micro du
commentaire et rouvre celui de la conversation. La cinématique n'est donc plus figée : elle continue comme la
réplique. Le minuteur s'arrête pendant la dictée seulement. Règles pures dans `src/services/cinematicComment.ts`
(`conversationMicHold`, `replyBusy`, `commentContext`, `buildCommentRow`, `attachLiveComments`), panneau
`src/components/CinematicCommentPanel.tsx`. Le texte ci-dessous est la version d'origine, remplacée sur ces points.

- Bouton **« Commentaire »** en mode test, toujours visible (pendant une cinématique ou à tout moment).
- À l'ouverture : le micro de la conversation est détaché (le personnage n'entend rien), la réplique en cours
  s'arrête proprement sans être recopiée au tour suivant (règles du lot 19), le minuteur de session est en pause, la
  cinématique en cours se fige sur son image pour qu'on parle de ce qu'on voit.
- Dictée par la façade STT (`src/services/stt`), en réutilisant `useDictation` du questionnaire conversationnel :
  texte affiché pendant qu'on parle, modifiable, aucun audio conservé. Trois choix rapides : « Cette cinématique »,
  « Il en manquait une ici », « Hors sujet ici » (modifiable ensuite).
- À la fermeture : enregistrement dans `cinematic_feedback` (`kind` comment ou missed, contexte du tour joint), la
  vidéo reprend jusqu'à sa fin, le micro et le minuteur repartent, la conversation reprend là où elle était.
- Points à vérifier dans ce lot : deux sessions STT ne doivent pas coexister (libérer celle de la conversation
  avant d'ouvrir la dictée) ; le mode mains libres ne doit pas renvoyer le commentaire au personnage ; iPhone.
- Tests : rien du commentaire dans `conversation_log`, l'entrée du personnage ou le Game Master ; reprise sans
  double réponse ; raccrocher pendant un commentaire enregistre le texte déjà dicté.

### Lot 4 — Retours structurés, notation après coup et carnet de production

**Livré le 11 décembre 2026 (code client, aucune migration).** Données réelles avant de coder : 4 notes, 1
commentaire et 2 moments manqués (source live, sandbox-ulrich). `pg_policies` confirme que « Named members full
access » permet l'écriture admin : pas de migration. Choix faits :
- une note par cinématique et par session, **la dernière gagne, en direct ou après coup** (une note après coup
  corrige la note en direct au lieu de compter deux fois) ; « à refaire » = moyenne sous 3, au moins un 0, ou une
  structure validée « à refaire » ;
- une structure validée est **une nouvelle ligne** `source: 'admin'` (`structured.source_id`, `validated`,
  `structured_by` llm_draft | manual, `model`) ; l'original n'est jamais modifié ; la dernière version gagne ;
- structuration par `openai/gpt-5.6-luna` via proxy-llm, un appel par commentaire, coût affiché avant (plafond 0,05 $
  et 30 commentaires), brouillon modifiable à l'écran, « Valider et enregistrer » un par un ; structurer à la main
  sans modèle est aussi possible ;
- scènes manquantes regroupées sans modèle : au moins 2 mots de contenu communs et la moitié des mots de la plus
  courte description (scène validée d'abord, sinon le texte dicté) ;
- exports Markdown (carnet) et deux CSV « ; » ; **aucun envoi vers Notion** à ce lot (étape séparée, sur accord
  d'Ulrich). Module `src/services/cinematicFeedbackBoard.ts`, panneaux `CinematicFeedbackPanel.tsx` et
  `AfterCallFeedback.tsx`.
Essai réel (admin locale, lignes de sandbox-ulrich) : « Emma regard feu avec Max » en tête des « à refaire » (0/5) ;
deux brouillons du modèle justes (manquante : thermos, vieille voiture, le lendemain, phrase du dialogue ; hors sujet
ici : arrive trop tôt dans la narration), écartés sans rien enregistrer ; filtre « non notées » : 78 sessions sur 95.
Aucune note ni structure n'a été écrite par l'agent : la validation revient à Ulrich.

- Admin › Décisions vidéo, vue « Par session » : note 0-5 et commentaire après coup sur chaque cinématique jouée,
  « il en fallait une ici » sur un tour sans vidéo (même table, `source` admin) ; filtre « non notées ».
- Nouvel onglet **« Retours cinématiques »** : chaque note et commentaire avec son contexte (phrases du joueur et du
  personnage, vidéo, position, session).
- Structuration par LLM, brouillon validé par un humain (coût affiché avant) : type (bien / à améliorer / à refaire /
  hors sujet ici / manquante), ce qui marche, ce qui ne marche pas, à changer (prompt de génération, jeu des acteurs,
  cadrage, durée, son), et pour une cinématique manquante : scène, personnages, lieu, moment du film, émotion,
  phrase du dialogue qui l'appelle.
- Deux listes de travail :
  - **par cinématique** : note moyenne, nombre de 0, demandes de modification regroupées → « à refaire » ;
  - **cinématiques à produire** : scènes manquantes regroupées quand elles se ressemblent, avec leurs occurrences.
- Export Markdown/CSV pour Romed et la production. Envoi vers Notion (« Vidéos AVA » ou la tâche « Intégrer les 50
  cinématiques AVA ») seulement sur accord explicite d'Ulrich, dans une étape séparée ; jamais de modification
  automatique des fiches vidéo.

### Lot 5 — Banc de rejeu cinématiques

**Livré le 11 décembre 2026 (outil local, aucune migration, sélection inchangée).** Deux lectures par tour (comme en
appel ; sélecteur seul) ; règles pures dans `src/services/cinematicsBench.ts` ; les moments manqués sont lus dans
`docs/eval/cinematiques_annotations.json` (à corriger si besoin). Corpus maigre : 18 lignes, 15 tours étiquetés.
[Ligne de base](eval/cinematiques_ligne_de_base_20261211.md) : moments manqués trouvés 0 sur 14 rejeux en appel,
arrêtés par la règle du récit au passé (premier chantier du lot 7) ; « Emma au téléphone » réservée à Emma.

- `scripts/eval-judge/cinematicsReplay.ts` sur le modèle de `extractsReplay.ts` (`npm run eval:cinematics`), corpus
  `docs/eval/cinematiques_corpus.json` tiré de `cinematic_feedback` (4-5 = attendu, 0-1 = à éviter, moment manqué =
  attendu) et du journal.
- Mesures : justesse, rappel des moments manqués, faux positifs (choix notés 0), variété (distinctes, top 3), latence.
- Ligne de base avant tout changement de sélection.

### Lot 6 — Émotions, enjeux et thèmes des cinématiques

**Brouillon livré le 11 décembre 2026 (outil local, aucune migration, sélection inchangée), validation attendue.**
`npm run eval:cinematic-labels` : un appel par cinématique (49, 0,007 $), résultat dans
[le tableau à corriger](eval/cinematiques_etiquettes_brouillon.md) (et son JSON). « Vidéos AVA » n'a que « Thèmes » :
les listes « Émotions », « Enjeux » et « À l'écran » sont **proposées**, à créer dans Notion. 8 vidéos n'ont ni
émotion ni enjeu. Seules les deux « Emma cherche reception » sont bloquées par « Personnages ». Règles pures dans
`src/services/cinematicLabelDraft.ts`.

Brouillon LLM par cinématique à partir de la description IA, du vocabulaire `video_label_vocabulary` et des retours
du lot 4, en tableau dans `docs/`. Ulrich ou Romed valide et remplit Notion « Vidéos AVA » ; aucune écriture Notion
automatique sans accord. Resynchronisation.

### Lot 7 — Sélection plus juste et plus variée (derrière réglages, mesurée au banc)

- Deux liens : **illustration** (lien concret, règle actuelle) et **ambiance** (émotion ou thème du tour ↔ émotions
  et thèmes de la vidéo), l'ambiance surtout en parcours « pas vu » et aux moments émotionnels ; `experiencePath` lu.
- Regex du passé corrigée, effet mesuré sur `overlay_past_recount`.
- Variété : pénalité pour les vidéos souvent jouées sur les dernières sessions, mélange des ex æquo, note moyenne en
  bonus ou malus ; une vidéo souvent notée 0 dans un contexte donné y est écartée.
- Espacement testé au banc et en recette, sans changement silencieux de sens.
- Toujours : pas de vidéo plutôt qu'une mauvaise.

**Livré le 11 décembre** : cinq réglages, tous éteints, section « Choix de la vidéo » des règles cinématiques ;
[mesures](eval/cinematiques_lot_7_20261211.md). Seul le lien exact pendant un récit gagne nettement ; rotation et
notes sont à laisser éteintes. Espacement mesuré, non modifié. Pas de recette humaine.
[Reprise lot 8](prompt_reprise_cinematiques_calibrage_lot_8.md).

### Lot 8 — Boucle de calibrage et de production

Après chaque série d'appels en mode test : rejeu, comparaison à la ligne de base, réglages ajustés, liste « à
produire / à refaire » mise à jour pour Romed, nouvelles cinématiques synchronisées puis retestées. Reçu sur la tâche
Notion. Recette humaine (Ulrich, Romed) avant toute production.

## Vérification

Tests unitaires, `npm run test:quality`, `test:delivery`, `test:e2e:prepush`, CI `regression-gates` ; appel réel en
sandbox-ulrich avec le mode test ; requête `experience_events` et `cinematic_feedback` avant / après (part
`reply_ended`, distinctes, top 3, raisons de blocage, notes) ; banc de rejeu dès le lot 5. Fusion, publication
Lovable (`data-commit-sha`) et production sont distinctes.
