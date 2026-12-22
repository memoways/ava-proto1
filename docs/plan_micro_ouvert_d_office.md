# Micro ouvert d'office — plan et prompt du lot 1 (C1 des tests de décembre)

**État : plan validé par Ulrich le 20 décembre 2026 (décisions 1A et 2A), lot 1 réalisé (voir « Exécution »).
Non publié ; pas essayé en usage réel.**
Tâche Notion : <https://app.notion.com/p/43c62322e5958119ad5cc7c55e56ed9d> (point C1).
Origine : [prompt de reprise du lot 1](https://github.com/memoways/ava-proto1/blob/claude/affectionate-mccarthy-ugvs6k/docs/prompt_reprise_micro_ouvert_lot_1.md) (PR memoways/ava-proto1#578, non fusionnée).

**Changé le 22 décembre 2026** : le micro s'ouvre au début de l'appel, en pause pendant le bonjour, et non plus après.
Voir [micro prêt avant l'appel, lot 2](plan_micro_pret_avant_appel.md).

## Constat vérifié (main `bea8794`, 20 décembre 2026)

- `handleToggleHandsFree` (`src/pages/IndexPRD4.tsx`, ligne 3987) est la seule porte d'ouverture du micro d'appel.
  Elle est appelée par le bouton (ligne 4766) et par `rearmHandsFreeRef` (après une vidéo, un commentaire ou une
  perte du micro). **Aucun appel ne l'ouvre au début d'un appel.**
- Deux chemins ouvrent un appel :
  - premier appel (ligne ~1660) : `openingPending` vrai, accueil enregistré, `openingPending` faux, puis l'accueil
    est dit, puis `setAudioState("idle")` ;
  - appel depuis la grille, le raccourci ou un rappel (ligne ~4280) : accueil enregistré, écran de conversation,
    accueil dit, puis `setAudioState('idle')`. `openingPending` n'y est pas utilisé.
- `handleHangUp` remet tout à zéro par `cleanupAudio` (qui coupe aussi le micro) et repasse à la grille.
- Chaque appel a un identifiant : `currentCall(conversationRef.current)?.callStart?.id`.
- `conversationMicHold` (`src/services/cinematicComment.ts`) dit quand une vidéo ou un commentaire retient le micro ;
  `cinematicHoldsInput` retient aussi la saisie pendant une cinématique interrompante.
- Télémétrie : `beginInputTelemetry("hands_free")` crée l'enregistrement du tour (`voice_turn_events.metadata_json`,
  JSON libre) ; `trackEvent("prd4_hands_free_started", …)` à l'ouverture, `prd4_mic_start_failed` à l'échec.
- Le libellé actuel quand le micro est coupé : `conversation.handsFreeHint`, « Active le micro, puis parle librement ».

### Réglage mains libres (lecture seule, MCP Lovable, 20 décembre)

| Environnement | `VOICE_HANDS_FREE.enabled` |
| --- | --- |
| Production | **activé** |
| sandbox-benoit | activé |
| sandbox-ulrich | activé |
| sandbox-romed, sandbox-julien | activé |

Rien n'est à changer chez Benoît. **Mais la production a aussi le mains libres activé.**

## Deux décisions pour Ulrich avant le code (tranchées le 20 décembre : 1A et 2A)

1. **Production.** Le site Lovable est unique : publier pour sandbox-benoit publie aussi pour la production. Comme
   le mains libres y est activé, le micro s'y ouvrira d'office dès la publication. Options :
   - A (recommandée) : accepter que la production change aussi à la publication (même expérience que les testeurs) ;
   - B : ajouter un sous-réglage « ouvrir le micro d'office » par environnement, éteint par défaut, à allumer sur
     sandbox-benoit et sandbox-ulrich (changement de réglage, donc ton accord).
2. **Anglais et allemand du nouveau libellé.** Les traductions vivent dans `translations_global`, commune à tous les
   environnements. Options :
   - A (recommandée) : une petite migration de données insère « Mic off — tap to talk » (validé, comme ta validation en
     bloc de l'anglais du 9 décembre) et « Mikro aus — tippen zum Sprechen » (relu, non validé), appliquée par le chat
     Lovable ;
   - B : rien en base ; tu génères et valides les deux brouillons dans Expérience › Langues. D'ici là, une session
     anglaise affiche ce libellé en français.

## Règle d'ouverture

Le micro s'ouvre seul, **une fois par appel**, quand toutes ces conditions sont vraies :

- réglage mains libres actif ;
- écran de conversation, appel non terminé ;
- accueil enregistré (`openingPending` faux) **et accueil fini de dire** (réussi, échoué ou coupé) : on ouvre après
  l'accueil, comme le demande la tâche, pour qu'un écho de la voix du personnage ne le coupe pas ;
- aucune vidéo ni commentaire ne retient le micro, aucune cinématique ne retient la saisie ;
- le micro n'écoute pas déjà et n'est pas en cours d'ouverture ;
- pas d'essai automatique déjà fait dans cet appel, et le joueur n'a pas coupé le micro lui-même dans cet appel.

Si une vidéo retient le micro au moment voulu, l'ouverture attend sa fin. Un clic du joueur pour ouvrir compte comme
l'essai de l'appel. Un nouvel appel (nouvel identifiant) repart de zéro.

La règle est une fonction pure, nouvelle : `src/services/autoOpenMic.ts` (`shouldAutoOpenMic`). L'ouverture passe par
`handleToggleHandsFree`, jamais par un second chemin. Un échec suit le parcours existant (`describeMicStartError`,
toast, relance par le bouton). `handsFreeVoice.ts`, la façade `src/services/stt` et la langue de reconnaissance ne
changent pas.

## Changements prévus

| Fichier | Changement |
| --- | --- |
| `src/services/autoOpenMic.ts` + test | règle pure, mémoire par appel (essai fait, coupé par le joueur) |
| `src/pages/IndexPRD4.tsx` | « accueil fini » marqué en fin des deux chemins d'appel ; effet qui applique la règle ; le bouton note la coupure volontaire ; `handleToggleHandsFree(trigger)` avec `trigger` = `auto`, `player` ou `rearm` (défaut) ; remise à zéro dans `cleanupAudio` |
| `src/services/voiceTurnTelemetryV2.ts` | champ JSON facultatif `mic_open` dans le tour (aucune colonne) |
| `src/components/prd4/ConversationScreen.tsx` | micro coupé en mains libres : libellé « Micro coupé — touchez pour parler » à côté du bouton, au lieu de « Active le micro, puis parle librement » |
| `src/services/locale/catalog.ts` | clé `conversation.micMuted` (fr) ; instantané français mis à jour pour ce seul texte |
| migration de données (si décision 2A) | en et de de `conversation.micMuted` |
| `trackEvent` | `prd4_hands_free_started` et `prd4_mic_start_failed` portent `trigger` |

## Tests

- Unitaires (`autoOpenMic.test.ts`) : accueil en attente, accueil en cours de diction, vidéo ou commentaire, cinématique,
  appel terminé, déjà essayé, coupé par le joueur, nouvel appel qui rouvre, mains libres éteint.
- E2E (micro simulé, Chromium) : ouvrir un appel sans cliquer, le micro écoute après l'accueil ; couper, il reste coupé ;
  raccrocher, rappeler depuis la grille, il se rouvre. Tests existants verts sans changer leur intention (ceux qui
  cliquaient pour ouvrir le micro seront relus : le micro sera déjà ouvert).
- Libellé vu à l'écran sur ordinateur et téléphone (capture Playwright).

## Validations et livraison

`npm run lint`, `npm run typecheck`, `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`.
Branche du lot, PR, CI verte sur le HEAD exact, fusion par `ship-pr.mjs`, SHA vérifié sur main.
**Publication Lovable seulement après la décision 1** (elle touche la production). Puis essai réel sur sandbox :
ouvrir un appel sans cliquer, parler après l'accueil ; couper, rester coupé ; raccrocher, rappeler, rouvert.
Recette humaine (Ulrich, puis Benoît le 26) distincte de la livraison technique.
Schémas : vérifier dans `docs/schemas/README.md` si l'ouverture du micro y est décrite.

## Après ce lot

C1 couvre aussi le micro du questionnaire à la voix : il n'est pas dans ce lot. Un lot 2 est à prévoir s'il faut
l'ouvrir d'office aussi : [prompt de reprise du lot 2](prompt_reprise_micro_ouvert_lot_2.md), décision d'Ulrich d'abord.

## Prompt d'exécution du lot 1 (après validation)

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 1 « Micro ouvert d'office » selon
`docs/plan_micro_ouvert_d_office.md`, et seulement ce lot, avec les décisions d'Ulrich : production [A ou B],
traductions [A ou B]. Lis d'abord CLAUDE.md, AGENTS.md (invariants parole et mains libres), `docs/etat_courant.md`,
le plan ci-dessus. Revérifie les numéros de ligne sur main à jour. Suis la règle d'ouverture, les changements, les
tests et la livraison du plan. Invariants : décisions de tour dans `handsFreeVoice.ts`, façade `src/services/stt`
seule entrée STT, langue de reconnaissance inchangée (C2), Base Caractères en lecture seule, aucun animal affiché.
Mets à jour `docs/etat_courant.md`, le CHANGELOG, ce plan et la tâche Notion (point C1). Termine par le prompt du lot 2
s'il y en a un, avec cette même obligation, sinon dis qu'aucun lot ne suit. Première action : `git fetch origin main &&
git status`, puis créer `src/services/autoOpenMic.ts` et son test.

## Exécution du lot 1 (20 décembre 2026)

Décisions d'Ulrich : **1A** (la production change aussi à la publication) et **2A** (migration des traductions).

- `src/services/autoOpenMic.ts` : règle pure `shouldAutoOpenMic` et mémoire par appel (`noteMicOpened`,
  `noteMicCutByPlayer`) ; 10 tests unitaires (accueil en attente ou en cours, vidéo ou commentaire, appel terminé,
  déjà essayé, coupé par le joueur, nouvel appel, mains libres éteint).
- `src/pages/IndexPRD4.tsx` : `markGreetingDone` en fin d'accueil des deux chemins d'appel (y compris l'accueil en
  échec) ; un effet applique la règle et appelle `handleToggleHandsFree("auto")` ; le bouton passe `"player"` et note
  la coupure volontaire ; les réouvertures après vidéo, commentaire ou perte gardent `"rearm"` ; `cleanupAudio`
  remet « accueil fini » à zéro. Un échec suit le parcours existant (toast au premier essai, relance par le bouton).
- Télémétrie : `mic_open` (`auto`, `player`, `rearm`) dans le JSON du tour (`voice_turn_events.metadata_json`) et
  `trigger` dans `prd4_hands_free_started` et `prd4_mic_start_failed`. Aucune colonne.
- Libellé : l'interface tutoie partout, donc **« Micro coupé — touche pour parler »** (téléphone, tablette) et
  **« Micro coupé — clique pour parler »** (ordinateur), au lieu de « touchez ». Ils remplacent « Active le micro, puis
  parle librement » (clé `conversation.handsFreeHint` retirée du catalogue).
- `supabase/migrations/20261220200000_translations_mic_muted.sql` : anglais validé (« Mic off — tap to speak »,
  « Mic off — click to speak »), allemand relu (« Mikrofon aus — zum Sprechen tippen / klicken »), sans écraser une
  traduction existante. **À appliquer par le chat Lovable** ; d'ici là, une session anglaise lit ce libellé en français.
- E2E : nouveau test « micro ouvert d'office » (ouvert sans clic après l'accueil, réponse au joueur, `mic_open: auto`,
  coupé par le joueur et resté coupé, rouvert au rappel d'Emma depuis la grille). Les tests mains libres qui cliquaient
  pour ouvrir le micro attendent maintenant son ouverture seule (`expectMicOpenedByItself`), sauf « texte en flux »,
  où chaque voix dure 20 s : le joueur y ouvre le micro pendant l'accueil, comme avant. « F2 : mains libres, STT
  abandonné… » attend le micro rouvert au rappel ; la nouvelle parole simulée pour Emma y est admise, la garde porte
  sur l'absence de la parole de l'ancien appel dans tout appel au personnage et dans le journal.
- Vérifications locales : qualité et garde vertes ; e2e Chromium verts pour le domaine. Échecs hors lot, identiques sur
  main dans ce conteneur : « expiration technique sur grille » et « invitation sandbox… rechargement » ; WebKit absent
  ici (tests iPhone/iPad laissés à la CI). Téléphone vérifié en émulation Pixel 7 : libellé « touche pour parler »
  lisible au-dessus du bouton.
- Schémas : le schéma 2 dit « micro ouvert (mains libres) ou bouton » ; il reste juste, aucune mise à jour.

Limites : l'ouverture attend la fin de l'accueil (quelques secondes sans micro) ; non essayé sur un vrai téléphone (émulation seulement) ;
la production change dès la publication (décision 1A).
