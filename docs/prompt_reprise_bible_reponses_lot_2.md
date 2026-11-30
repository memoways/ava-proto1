# Prompt de reprise — Bible des réponses, lot 2 : écrire les principes avec Ulrich, puis leur emplacement

À copier dans un nouveau chat Ava, quand Ulrich lance ce lot. Ce lot seulement.

> **Mise à jour du 28 novembre** : ce lot devient le **2b**. Avant lui : l'[outil de mesure](prompt_reprise_bible_reponses_outil_mesure_lot_1.md), puis les correctifs structurels. En parallèle, le **2a** se fait sans agent : Ulrich et Romed écrivent pourquoi, principe et bonnes réponses dans la page [Matière](https://app.notion.com/p/42662322e5958115a285c2a26eb5e6c0) de la tâche Notion. À la reprise, partir de ce qu'ils y ont écrit (le reporter dans `docs/bible_reponses_matiere.md`), et utiliser `npm run eval:tics` pour les mesures.

> **Mise à jour du 30 novembre** : les correctifs structurels sont faits (lot 1, #332) et mesurés sur 5 appels réels ([rapport](eval/tics_20261130_appels.md)) : ouvertures de Max sans question en fin, répétition et aveu en fin de Max dans le bruit, les trois correctifs gardés sauf avis contraire d'Ulrich. La formule de première réplique « [où est chacun] … et je ne sais pas comment lui / leur parler » (6 premières réponses sur 7) vient de la fiche : bon cas concret pour la décision 1. Le vouvoiement après « Je vous écoute. » (phrase fixe préexistante) relève de la décision 4. Même obligation de clôture : à la fin de ce lot, livrer le prompt du lot suivant, ou dire qu'il ne reste rien.

> **Mise à jour du 30 novembre, tri** : les cas sont rangés en quatre familles dans [bible_reponses_tri_familles.md](bible_reponses_tri_familles.md) (copie en tête de la page Notion « Matière »). Au début du lot, relire ce que Romed et Ulrich ont écrit, famille par famille.

## Objectif

Écrire avec Ulrich les principes de la Bible des réponses, à partir de la matière du lot 1. Pour chaque tic retenu : le « pourquoi » et le « quoi faire à la place », puis deux ou trois bonnes réponses très différentes. Ensuite, décider où vivent ces principes et la place qu'ils prennent. **C'est Ulrich qui écrit.** L'agent propose une formulation seulement si Ulrich la demande, la montre, puis la reprend selon son retour.

## État vérifié au 28 novembre (à revérifier sur origin/main)

- Matière du lot 1 : [bible_reponses_matiere.md](bible_reponses_matiere.md). 433 répliques (Max 365, Emma 68) et 62 ouvertures, 49 appels depuis le 19 novembre, sur `sandbox-ulrich`, `sandbox-romed` et `sandbox-benoit`. Repérage par mots, approximatif, règles écrites dans le document.
- Fréquences (Max / Emma) :
  - aveu d'impuissance dans la dernière phrase : 42 % / 44 % (gabarit « Et… je ne sais pas » 18 % / 21 %) ;
  - points de suspension : 86 % / 84 % ;
  - récitation du canon : 21 % / 29 % ;
  - « Oui » en tête : 18 % / 37 % ;
  - émotion nommée : 13 % / 16 % ;
  - reformulation : 6 % / 4 % ;
  - prudence affichée : 2 % / 12 % ;
  - méta et relance réflexe : environ 1 % / 0 %.
- Répétition d'une phrase dans le même appel : 15 % des répliques.
- 20 cas en cinq points, avec « Pourquoi », « Principe » et « Bonnes réponses » vides ; 30 questions de contrôle réelles ; 4 décisions ouvertes, dans l'ordre du document.
- Cause probable de l'aveu final, non testée : le gabarit d'accroche de [responseHook.ts](../src/agents/responseHook.ts). Les ouvertures et « Attendez. Qu'est-ce que vous voudriez lui dire ? » sont des phrases fixes de [characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts).
- Niveau de fiche : « Fiche entière » est le défaut du code depuis la PR #327 (28 novembre, 20 h 57 UTC ; clé `ava_character_sheet_compression` pour un niveau plus bas par personnage). La matière a été relevée sur des appels en « Actuel » ; un seul appel en « Fiche entière » (`9d8b42a5`, Max). Le bloc « Comment tu réponds » n'est pas collé et devient redondant.
- Si des appels ont été joués depuis la synchronisation Lovable de #327, refaire le relevé à la même méthode avant d'écrire les principes, et le dire à Ulrich.

## Périmètre

1. Poser à Ulrich les décisions ouvertes **une à la fois**, avec l'exemple concret de la matière :
   1. où vivent les principes (bloc « Comment tu réponds », Manière de parler, ou code à la place du gabarit d'accroche) ;
   2. ce qui est commun aux deux personnages ou propre à chacun ;
   3. la place qu'ils prendront, et si les exemples restent hors du personnage ;
   4. si les phrases fixes du code entrent dans la Bible.
2. Pour chaque cas qu'Ulrich retient : recueillir son « Pourquoi », son « Principe » et ses « Bonnes réponses », et les reporter dans `docs/bible_reponses_matiere.md` sans les réécrire. Il peut en écarter, fusionner ou ajouter.
3. Rédiger la liste des principes (courts, mis à jour comme un skill) dans `docs/bible_reponses_principes.md`, à partir de ses mots, avec la taille en caractères.
4. Si Ulrich choisit un emplacement dans Notion : lui donner le texte à coller ; il le colle lui-même. Si c'est le code : écrire le prompt du lot de code suivant, sans le lancer.
5. Facultatif, sur accord d'Ulrich et coût annoncé : rejouer les 30 questions de contrôle **avant** la Bible, selon la méthode de la matière. Il faut pour cela un petit script de rejeu et de comptage (lot de code : `npm run test:quality` et `npm run test:delivery` verts, PR, CI, garde) ou des questions ajoutées au corpus du juge (écriture en base, accord explicite).

## Hors de ce lot

- Écrire les principes ou les bonnes réponses à la place d'Ulrich.
- Modifier `responseHook.ts`, `characterConversationContinuity.ts`, le contrat de conversation, la règle hors-champ ou la directive relationnelle (lot de code à part, sur décision d'Ulrich).
- Raccrocher (`[END_CALL]`) ; les synonymes des sujets sensibles.
- Corriger le dédoublonnage de la mémoire contre le noyau entier : seulement le signaler s'il gêne.
- Changer un niveau de fiche enregistré sans demande d'Ulrich.

## Limites

- Lecture seule en base, par le connecteur ou les scripts d'évaluation existants. Aucune migration, aucune écriture en base, aucun réglage ni prompt modifié sans accord.
- Base Caractères Notion en lecture seule : aucun texte collé dans une fiche par l'agent.
- Aucun appel au modèle ni au juge sans accord d'Ulrich sur le coût annoncé.
- Production non lue pour les répliques, non publiée. Gami DigiDouble exclu. Un seul agent actif sur Ava.

## Livraison et clôture obligatoire

- Lot documentaire selon `AGENTS.md` : relire contenu, liens et diff, vérifier que le code est inchangé et citer la dernière CI verte. Si un script est ajouté, c'est un lot de code : `npm run test:quality` et `npm run test:delivery` verts, PR, CI du HEAD exact, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`.
- Consigner dans [plan_cadre_appel.md](plan_cadre_appel.md#bible-des-réponses), `docs/etat_courant.md`, STORY et le CHANGELOG.
- Préparer ensuite le prompt du lot suivant (`docs/prompt_reprise_bible_reponses_lot_3.md`), avec cette même obligation : mise en place des principes à l'emplacement choisi, puis rejeu des questions de contrôle avant et après. S'il ne reste rien, le dire.

## Première action

Lire `AGENTS.md`, `docs/etat_courant.md`, `git status`, puis [bible_reponses_matiere.md](bible_reponses_matiere.md). Revérifier le niveau de fiche par sandbox et les appels joués depuis #327. Puis poser à Ulrich la décision ouverte n° 1, avec son exemple, et attendre sa réponse.
