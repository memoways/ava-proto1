# Prompt de reprise — Bible des réponses : outil de mesure des tics, lot 1

À copier dans un nouveau chat Ava, quand Ulrich lance ce lot. Ce lot seulement.

## Objectif

Construire l'outil qui compte les tics des répliques de Max et Emma, pour mesurer finement, consigner chaque mesure et comparer avant et après chaque changement (correctif du code ou principe de la Bible). Décision d'Ulrich du 28 novembre : l'outil de mesure passe avant les correctifs et avant l'écriture des principes. C'est l'amorce de l'outil d'amélioration continue. Un écran Admin viendra plus tard, si la boucle tourne.

Ce lot **mesure seulement**. Aucune règle de style n'est écrite, aucun prompt de personnage n'est changé.

## État vérifié au 28 novembre (à revérifier sur origin/main)

- Matière du lot 1 : [bible_reponses_matiere.md](bible_reponses_matiere.md) (PR #328, main `852d9337`). Elle contient les **règles de repérage** (section « Méthode de comptage »), les fréquences obtenues, 20 cas réels et **30 questions de contrôle** (appel et date pour chacune).
- Chiffres de référence (433 répliques, 62 ouvertures, 49 appels, trois sandboxes, du 19 au 28 novembre, texte entendu) : aveu dans la dernière phrase Max 155/365, Emma 30/68 ; gabarit 67 / 14 ; suspension 313 / 57 ; approbation 65 / 25 ; récitation 75 / 20 ; répétition dans l'appel 67/433. L'outil doit retrouver ces chiffres sur le même corpus, ou expliquer chaque écart.
- Ces chiffres ont été obtenus par un script jetable, non versionné. Les règles exactes sont celles de la matière.
- Niveau de fiche : « Fiche entière » par défaut depuis la PR #327 ([sheetCompression.ts](../src/agents/sheetCompression.ts), clé `ava_character_sheet_compression` pour un niveau plus bas par personnage). Le corpus du lot 1 a été joué en « Actuel », sauf l'appel `9d8b42a5` (Max).
- Tâche Notion (Gamilab) : [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061), avec la page [Matière](https://app.notion.com/p/42662322e5958115a285c2a26eb5e6c0).
- Briques à réutiliser :
  - [session.ts](../scripts/eval-judge/session.ts) : connexion admin, `admin_settings` en lecture seule, prod refusée ;
  - [turnReplay.ts](../scripts/eval-judge/turnReplay.ts) : reconstruit le prompt réel de chaque question depuis `sessions` ;
  - [llmLatency.ts](../scripts/eval-judge/llmLatency.ts) et `src/services/llmLatencyBench.ts` : jouent un prompt par `proxy-llm`, en flux, avec annonce et plafond de coût ;
  - `projectDeliveredConversation` ([responseDelivery.ts](../src/services/responseDelivery.ts)) : texte réellement entendu.

## Périmètre

1. **Module pur** `src/services/replyTics.ts` : les règles de la matière, versionnées (`REPLY_TICS_VERSION`). Une fonction détecte les tics d'une réplique à partir de sa question et des répliques précédentes du même appel. Une autre agrège par personnage, par moment de l'appel (tours 1-2, 3-6, 7+) et par type de question. Ouvertures à part.
2. **Tests unitaires** : chaque citation des 20 cas de la matière déclenche le tic attendu ; des répliques sans tic n'en déclenchent pas (faux positifs connus, comme « je ne peux pas » dit avec justesse, documentés).
3. **Script** `npm run eval:tics`, sur sandboxes seulement :
   - mode appels : `--envs`, `--since`, `--until`, `--character`. Lecture des `sessions`, texte entendu, niveau de fiche attribué à chaque appel quand il est connu (réglage enregistré, sinon défaut, en signalant l'incertitude avant le 28 novembre) ;
   - mode contrôle : rejoue les 30 questions de contrôle (fichier versionné, avec session et tour) en tour isolé, avec l'historique réel de leur appel, au niveau de fiche demandé, par `proxy-llm`, deux passages. `--dry-run` par défaut ; appel réel seulement avec `--confirm-cost` et `--max-cost-usd` ;
   - `--baseline fichier.json` : compare deux mesures, tic par tic et personnage par personnage. Un écart de moins de 3 répliques sur 36 (Max) ou 24 (Emma) est marqué comme bruit.
4. **Consigner** : sortie brute dans `output/eval-judge/` (ignoré par git) ; résumé Markdown versionné dans `docs/eval/tics_<date>_<mode>.md`, avec la version des règles, le corpus, le niveau de fiche et le coût. Chaque mesure future s'ajoute ainsi à l'historique.
5. **Première mesure, appels** : rejouer le corpus du lot 1 (trois sandboxes, du 19 au 28 novembre) et vérifier qu'on retrouve les chiffres de référence. Ajouter les appels joués depuis la synchronisation Lovable de #327 s'il y en a : premier relevé en « Fiche entière ».
6. **Première mesure, contrôle (« avant »)** : seulement avec l'accord d'Ulrich sur le coût annoncé (repère : environ 0,0042 $ par réplique en « Fiche entière », soit environ 0,25 $ pour 30 questions × 2 passages). Sans accord, livrer l'outil avec le `--dry-run` vérifié, et dire que la mesure reste à lancer.

## Hors de ce lot

- Corriger un tic : gabarit d'accroche de `responseHook.ts`, répétition, phrases fixes de `characterConversationContinuity.ts`. Ce sera le lot suivant, sur décision d'Ulrich.
- Écrire des principes ou des bonnes réponses. C'est le travail d'Ulrich et Romed dans Notion (lot 2a).
- Un écran Admin des tics. Le juge LLM (notation) ; ajouter des questions au corpus du juge (écriture en base).
- Le dédoublonnage de la mémoire contre le noyau entier : seulement le signaler s'il gêne.

## Limites

- Lecture seule en base. Aucune migration, aucune écriture, aucun réglage ni prompt modifié.
- Aucun appel au modèle sans accord d'Ulrich sur le coût annoncé ; plafond obligatoire.
- Production non lue, non publiée. Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Un seul agent actif sur Ava.
- Le repérage par mots reste approximatif : le dire dans chaque rapport et donner la version des règles.

## Validations

- Tests unitaires du module, `npm run test:quality` et `npm run test:delivery` verts.
- `npm run eval:tics -- --envs sandbox-ulrich,sandbox-romed,sandbox-benoit --since 2026-11-19 --until 2026-11-28T23:59` retrouve les chiffres de référence, ou chaque écart est expliqué.
- `--dry-run` du mode contrôle : 30 questions reconstruites, coût annoncé, aucun appel parti.

## Livraison et clôture obligatoire

- Lot de code selon `AGENTS.md` : tout commité avant le premier push, PR, CI du HEAD exact contenant main à jour (run et job `regression-gates` verts), fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, vérification de l'arbre fusionné, nettoyage de notre branche.
- Consigner dans [plan_cadre_appel.md](plan_cadre_appel.md#bible-des-réponses), `docs/etat_courant.md`, STORY, CHANGELOG, et dans la tâche Notion Bible des réponses (Gamilab, workspace vérifié par get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Préparer ensuite le prompt du lot suivant (`docs/prompt_reprise_bible_reponses_correctifs_structurels_lot_1.md`), avec cette même obligation : correctifs structurels (gabarit d'accroche, répétition, phrases fixes), chacun mesuré avant et après avec cet outil, sur décision d'Ulrich. S'il ne reste rien, le dire.

## Première action

Lire `AGENTS.md`, `docs/etat_courant.md`, `git status`, les six derniers commits de main, puis la section « Méthode de comptage » de [bible_reponses_matiere.md](bible_reponses_matiere.md). Vérifier les PR et branches ouvertes, puis créer la branche du lot depuis main à jour.
