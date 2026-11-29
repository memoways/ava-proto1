# Prompt de reprise — Bible des réponses : correctifs structurels, lot 2 (mesure sur appels réels)

À copier dans un nouveau chat Ava, quand Ulrich lance ce lot. Ce lot seulement. Il suppose
qu'Ulrich (ou Romed) a joué **quelques appels réels** sur une sandbox depuis la fusion du lot 1,
dont au moins un appel long (10 tours ou plus) avec Max, et un passage Max → Emma.

## Objectif

Vérifier sur de vrais appels l'effet des trois correctifs du lot 1, que les questions de contrôle
ne pouvaient pas montrer, et décider avec Ulrich de garder ou d'ajuster chacun :

1. **Ouvertures et phrases fixes** (correctif 3) : le mode contrôle ne les rejoue pas.
2. **Répétition dans un appel long** (correctif 2) : les questions de contrôle n'en contiennent presque pas.
3. **Aveu en fin chez Max** : il monte sur le contrôle (10 → 15 → 19 sur 36) après les correctifs 1 et 2.
   Hausse confirmée sur les appels réels, bruit, ou effet d'un correctif ?

## État vérifié au 29 novembre (à revérifier sur origin/main)

- Lot 1 livré : règle d'accroche sans phrases modèles ([responseHook.ts](../src/agents/responseHook.ts)),
  section « DÉJÀ DIT PAR TOI DANS CET APPEL » ([alreadySaid.ts](../src/services/alreadySaid.ts), prompt
  `optimized_v3` seulement), phrases fixes réécrites ([characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts),
  textes validés par Ulrich : [proposition](proposition_phrases_fixes_tics.md)). Détail et chiffres :
  [plan_cadre_appel.md](plan_cadre_appel.md#correctifs-structurels-des-tics-lot-1-livré-le-29-novembre-code).
- Mesures de contrôle versionnées : [avant](eval/tics_20261129_controle_avant.json),
  [après 1](eval/tics_20261129_controle_apres_gabarit.json), [après 1 + 2](eval/tics_20261129_controle_apres_deja_dit.json).
  Règles `REPLY_TICS_VERSION` = `2026-11-28.1`.
- Référence appels réels : [tics_20261128_appels.md](eval/tics_20261128_appels.md) (433 répliques, 62 ouvertures,
  presque tout en « Actuel »). Aucun appel joué entre la PR #327 et ce lot 1.
- Non vérifié : la variante de prompt (`MAX_PROMPT_VARIANT`) de chaque sandbox ; le bloc « déjà dit » n'existe
  qu'en `optimized_v3`.
- Constaté une fois, hors lot : une réplique de Max terminée par du texte parasite (« JSONObject ntiyiso… »,
  mesure « après 1 », `70968df2` tour 6).
- Tâche Notion (Gamilab) : [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061).

## Périmètre

1. Lister les appels depuis la fusion du lot 1 : `npm run eval:tics -- --mode appels --since <date de fusion>`
   (gratuit, lecture seule). S'il n'y en a pas, le dire à Ulrich et s'arrêter : une seule action humaine
   (jouer un appel long sur `sandbox-ulrich`).
2. Comparer à la référence appels réels : ouvertures (question en fin chez Max, suspension chez Emma),
   répétition dans l'appel par tour, aveu en fin par moment de l'appel. Écarts sous 3 répliques = bruit ;
   petit corpus = le dire.
3. Lire en texte les répliques longues et les ouvertures : une formule figée nouvelle (par ex. « Oui, c'est Max. »
   suivi d'un silence gênant, ou la liste « déjà dit » recopiée) est signalée.
4. Vérifier en lecture seule la variante de prompt des sandboxes jouées.
5. Présenter à Ulrich : garder, ajuster ou retirer chaque correctif (mécanisme, exemple réel, ce qui est réglable
   ou codé en dur). Un ajustement de code seulement sur sa décision, mesuré comme au lot 1 (contrôle payant
   seulement avec son accord sur le coût du dry-run, `--max-cost-usd` obligatoire).

## Hors de ce lot

- Principes et bonnes réponses (Ulrich et Romed, lot 2a) ; décisions ouvertes de la matière (lot 2b,
  [reprise](prompt_reprise_bible_reponses_lot_2.md)).
- Modifier une fiche Notion (base Caractères en lecture seule), un réglage enregistré (dont la première
  réplique du profil « Bonjour, qu'est-ce qui t'amène à me contacter ? ») ou un prompt éditorial.

## Limites

- Aucun appel au modèle sans accord d'Ulrich sur le coût annoncé. Lecture seule en base, aucune migration.
  Production non lue, non publiée. Gami DigiDouble exclu. Un seul agent actif sur Ava.
- Repérage par mots approximatif : le dire dans chaque rapport, avec la version des règles.

## Validations

- Rapport consigné dans `docs/eval/tics_<date>_appels.md`. Si du code change : tests unitaires des modules
  touchés, `npm run test:quality` et `npm run test:delivery` verts.

## Livraison et clôture obligatoire

- Lot de code selon `AGENTS.md` (tout commité avant le premier push, PR, CI du HEAD exact contenant main à jour,
  run et job `regression-gates` verts, fusion par
  `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`,
  vérification de l'arbre fusionné, nettoyage de notre branche). Lot seulement documentaire : exception
  documentaire d'AGENTS.
- Consigner dans plan_cadre_appel.md, docs/etat_courant.md, STORY, CHANGELOG et la tâche Notion Bible des
  réponses (Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Préparer ensuite le prompt du lot suivant (ajustements restants, ou lot 2b), avec cette même obligation.
  S'il ne reste rien, le dire.

## Première action

Lire `AGENTS.md`, docs/etat_courant.md, `git status`, les six derniers commits de main et la section
« Correctifs structurels des tics, lot 1 » de plan_cadre_appel.md ; vérifier PR et branches ouvertes ; puis
lancer la liste gratuite des appels depuis la fusion du lot 1.
