# Prompt de reprise — Bible des réponses : correctifs structurels, lot 1

À copier dans un nouveau chat Ava, quand Ulrich lance ce lot. Ce lot seulement.

## Objectif

Corriger à la source, dans le code, les tics **structurels** de Max et Emma, chacun mesuré avant et après avec l'outil `npm run eval:tics` :

1. **Gabarit d'accroche** de [responseHook.ts](../src/agents/responseHook.ts) : le gabarit « [ce que tu réponds]. Et [un moment lourd de ta fiche]… je n'arrive pas à le dire. » est recopié presque mot pour mot (gabarit 69 / 13 répliques, aveu en fin 42 % / 43 %).
2. **Répétition dans l'appel** : 57 répliques sur 433 reprennent 5 mots à la suite d'une réplique précédente (« j'ai pointé le fusil sur Emma, puis sur Ava » aux tours 2, 3, 5 et 11 de `9d8b42a5`).
3. **Phrases fixes** de [characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts) : 56 % des ouvertures de Max finissent par une question, toutes celles d'Emma ont des points de suspension, et « Attendez. Qu'est-ce que vous voudriez lui dire ? » revient à l'identique.

L'ordre, et le choix de faire un, deux ou trois correctifs dans ce lot, sont **la décision d'Ulrich** : la lui demander au début, avec pour chaque correctif le mécanisme, un exemple réel et ce qui reste réglable ou codé en dur. Les tics **de langage** (« Oui » en tête, suspension dans les répliques, « je ne sais pas ») ne sont pas dans ce lot : ils relèvent des principes (lot 2a / 2b).

## État vérifié au 29 novembre (à revérifier sur origin/main)

- Outil livré (lot précédent) : module pur [src/services/replyTics.ts](../src/services/replyTics.ts), règles `REPLY_TICS_VERSION` = `2026-11-28.1` ; script `npm run eval:tics` (modes appels et contrôle, `--baseline`, `--from-raw`) ; 30 questions de contrôle versionnées dans [scripts/eval-judge/ticsControlQuestions.json](../scripts/eval-judge/ticsControlQuestions.json). Détail : [plan_cadre_appel.md](plan_cadre_appel.md#outil-de-mesure-des-tics-lot-1-livré-le-28-novembre-code).
- Première mesure des appels : [docs/eval/tics_20261128_appels.md](eval/tics_20261128_appels.md) (433 répliques, 49 appels, trois sandboxes, du 19 au 28 novembre, presque tout en « Actuel »). Sa sortie brute (`output/eval-judge/tics-…-appels.json`) n'est pas versionnée : si elle n'est plus là, la recréer avec la commande du rapport.
- **Mesure de contrôle « avant » : faite le 29 novembre** (accord d'Ulrich, coût réel 0,149 $ pour 60 répliques en « Fiche entière » sur `sandbox-ulrich`). [Rapport](eval/tics_20261129_controle.md). Référence de tous les correctifs, versionnée : [docs/eval/tics_20261129_controle_avant.json](eval/tics_20261129_controle_avant.json). Chiffres Max / Emma : aveu en fin 10 / 13 (28 % / 54 %), gabarit 3 / 6, suspension 34 / 21, récitation 11 / 6, approbation 4 / 8, répétition 6 / 2 (8 sur 60), sur 36 / 24 répliques.
- Aucun appel joué depuis la PR #327 (« Fiche entière » par défaut) au moment de la mesure : vérifier s'il y en a maintenant (`--since 2026-11-28T20:57:41Z`).
- Tâche Notion (Gamilab) : [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061).

## Périmètre

1. Référence « avant » : déjà faite, ne pas la relancer. Vérifier seulement que `docs/eval/tics_20261129_controle_avant.json` est là et que `REPLY_TICS_VERSION` vaut toujours `2026-11-28.1`.
2. Pour chaque correctif retenu par Ulrich : le changement de code, ses tests, puis la mesure « après », seulement avec l'accord d'Ulrich sur le coût annoncé par le dry-run (≈ 0,29 $ annoncé, ≈ 0,15 $ réel la première fois) :
   `npm run eval:tics -- --mode controle --sheet-compression full --repeats 2 --confirm-cost --max-cost-usd 0.40 --label "après <correctif>" --baseline docs/eval/tics_20261129_controle_avant.json`. Un correctif dont l'écart reste dans le bruit (moins de 3 répliques sur 36 / 24) ou qui fait naître une autre formule figée est signalé, pas présenté comme un gain.
3. Relire à l'oreille (texte) les répliques où le compte a baissé : un tic peut disparaître en laissant une formule tout aussi figée (manière de compter de la matière).
4. Si les règles de repérage changent, monter `REPLY_TICS_VERSION` et recompter la référence (`--baseline` le fait).

## Hors de ce lot

- Écrire des principes ou de bonnes réponses (Ulrich et Romed, lot 2a) ; les décisions ouvertes de la matière (lot 2b).
- Modifier une fiche Notion (base Caractères en lecture seule), un réglage enregistré ou un prompt éditorial.
- Le juge LLM (notation) et un écran Admin des tics.

## Limites

- Aucun appel au modèle sans accord d'Ulrich sur le coût annoncé ; plafond `--max-cost-usd` obligatoire.
- Lecture seule en base, aucune migration. Production non lue, non publiée. Base Caractères Notion en lecture seule. Gami DigiDouble exclu. Un seul agent actif sur Ava.
- Le repérage par mots reste approximatif : le dire dans chaque rapport, avec la version des règles.

## Validations

- Tests unitaires des modules touchés et de `replyTics`, `npm run test:quality` et `npm run test:delivery` verts.
- Rapports « avant » et « après » consignés dans `docs/eval/`, avec coût réel.

## Livraison et clôture obligatoire

- Lot de code selon `AGENTS.md` : tout commité avant le premier push, PR, CI du HEAD exact contenant main à jour (run et job `regression-gates` verts), fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`, vérification de l'arbre fusionné, nettoyage de notre branche.
- Consigner dans plan_cadre_appel.md, docs/etat_courant.md, STORY, CHANGELOG, et dans la tâche Notion Bible des réponses (Gamilab, workspace vérifié par get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`).
- Préparer ensuite le prompt du lot suivant (correctifs restants, ou lot 2b si Ulrich et Romed ont assez avancé), avec cette même obligation. S'il ne reste rien, le dire.

## Première action

Lire `AGENTS.md`, docs/etat_courant.md, `git status`, les six derniers commits de main, puis la section « Outil de mesure des tics, lot 1 » de plan_cadre_appel.md. Vérifier les PR et branches ouvertes, créer la branche du lot depuis main à jour, puis présenter à Ulrich les trois correctifs (mécanisme, exemple réel, réglable ou codé en dur) et lui demander lesquels faire et dans quel ordre, ainsi que son accord sur le coût de chaque mesure « après » (dry-run d'abord).
