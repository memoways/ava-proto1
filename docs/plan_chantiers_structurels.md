# Chantiers structurels : arrêter les rustines (4 décembre 2026)

Décision d'Ulrich du 4 décembre 2026, après le lot 14 de « parole cohérente » : geler les micro-lots de parole et
traiter d'abord les causes structurelles. Cette carte remplace l'ordre des vagues de la
[feuille de route de décembre](feuille_de_route_decembre_2026.md), qui la reprend.

Sources : base Notion « Tâches Storygami » (Gamilab, lue le 4 décembre), `docs/etat_courant.md`, 85 commits depuis le
28 novembre, cartographie du chemin d'une réplique dans le code (main `c6b345ba`).

## Décisions d'Ulrich (4 décembre)

- Lot 14 publié, écouté une fois comme référence, puis **gel** : pas de lot 15. Ses défauts deviennent des scénarios
  du banc de conversation (S1).
- « Rendre les dialogues moins écrits et moins lisses », « Évaluer un complément rumination » et « Ava : parole sous le
  choc » passent **en pause**, absorbées par le contrat de parole (S3, tâche « Bible des réponses »).

## Diagnostic : pourquoi les lots ne convergeaient pas

1. **La consigne de parole a environ 15 auteurs.** Règles en français dans le code : `src/agents/maxAgent.ts`
   (`GAMEPLAY_RULES`, ~17), `maxOptimizedPromptCompiler.ts` (~13), `maxRichPromptCompiler.ts` (~10),
   `responseIntentStream.ts` (~12 phrases de contrat), `speechPace.ts` (5 paliers, 3 fins, texte du récit),
   `gravity.ts`, `responseHook.ts`, `experienceFrame.ts`, `volunteerBriefing.ts`, `callFarewell.ts`,
   `alreadySaid.ts`, `responseDelivery.ts`, `relationshipEngine.ts`, prompt du Game Master. S'y ajoutent les réglages
   Admin (`settingsService.ts`), la fiche Notion (`sync-notion`) et les indications du Game Master.
   Contradictions relevées :
   - longueur : « celle de ta fiche » (`RESPONSE_HOOK_RULE`, hiérarchie) contre « quelle que soit la longueur que
     permet ta fiche » (`describeReplyLimit`) ;
   - récit de 8 phrases contre « aucun monologue », « n'en prends qu'une chose », « ne déballe pas toute ta
     situation », et contre la gravité qui interdit la digression sensorielle que le récit demande ;
   - règle des questions écrite à 5 endroits, puis appliquée par 2 filtres ; « ne te répète pas » à 4 endroits.
2. **Environ 9 filtres réécrivent la sortie du modèle** : identité étrangère, noms, gravité, questions indésirables,
   arrêt après une question, plafond de phrases, déchet final, fragment final en « … », chemins de reprise qui
   rejouent les mêmes filtres. Chacun corrige un comportement que le prompt demande ailleurs.
3. **L'état de l'appel n'existe pas comme objet.** Échanges entendus (`crescendoExchange`), récit
   (`accountState`), souvenirs déjà reçus (`souvenirsToSetAside`), rappel et adieu (`callFarewell.ts`), déjà dit
   (`buildAlreadySaidBlock`), phrase non entendue (`joinUnheardPlayerTurn`) : chacun reparcourt l'historique. Les reçus
   existent deux fois. Le report du Game Master vit dans les 122 `useRef` de `src/pages/IndexPRD4.tsx` (4 069 lignes).
   Les lots 8, 9, 10 et 14 ont chacun ajouté un parcours.
4. **Aucun rejeu fidèle d'un appel.** `eval:tics` coupe le Game Master et la mémoire (palier `trust` jamais atteint,
   souvenirs et tirage non figés) ; `scripts/eval-judge/turnReplay.ts` ne récupère pas les souvenirs et prend la
   mémoire finale ; `eval:replay:reply-block` n'appelle pas le modèle. D'où la boucle : code, publication, un appel
   d'Ulrich, nouveau défaut.
5. **Les sandbox ne jouent pas la même expérience** (relevé du 3 décembre) : Game Master n° 16 / 14 / 15 / 9,
   plafond 700 / 360 tokens, texte en flux chez Ulrich seul, fins de parole, poussées de Max et fréquence des vidéos
   différentes. Les tests de Benoît et Romed ne mesurent pas ce qu'Ulrich écoute.
6. **Le suivi se diluait** : lots 5 à 14 consignés dans une tâche close (« Cadrer l'ouverture avec le bénévole »),
   aucune tâche « parole » ; 184 prompts de reprise dans `docs/`.

## Les cinq chantiers, dans l'ordre

| # | Chantier | Ce qu'il change | Qui | Taille |
|---|---|---|---|---|
| S1 | Rejeu d'appel et banc de conversation | Rejouer un appel réel tour par tour avec ce qui a été enregistré (sortie du Game Master, souvenirs trouvés, reçus) ; ~20 scénarios fixes ; mesures automatiques (longueur, tics, redites, souvenirs en double, chronologie) et juge ; rapport avant / après | Agent | 2 lots |
| S2 | Configuration de référence commune | Un profil d'expérience unique pour toutes les sandbox (restent propres : sortie voix / avatar, appareil, langues, base d'évaluation) ; écran Admin « Comparer les environnements » en lecture seule | Discussion Ulrich / Benoît / Romed, puis agent | 1 lot |
| S4 | État d'appel unique | Un module pur (réducteur) : répliques dites et entendues, récit en cours, souvenirs donnés, échanges, rappel, adieu, report du Game Master ; seule entrée du prompt, du Game Master et du journal ; **aucun changement de comportement** (rejeu S1 identique) | Agent | 3 lots (le 3e : report du Game Master) |
| S3 | Contrat de parole, source unique | Notion décide quoi dire et comment (principes de la Bible, manière de parler, récit, questions) ; le code ne garde que des contraintes mécaniques (budget de longueur, plafond technique, faits d'état de S4) et une hiérarchie écrite une fois. Inventaire des ~15 sources et ~9 filtres : déplacer, fusionner ou supprimer, chaque retrait mesuré par S1 | Ulrich + Romed (Bible 2a, décision « où vivent les principes »), puis agent | 2 à 3 lots |
| S5 | Mémoire des appels longs | Protocole C rejoué par S1, puis faits établis gardés à part dans l'état de S4 | Agent + Ulrich | 1 à 2 lots |

Ensuite, sur ces fondations : vidéo (D1 analyse, D2 extraits « film pas vu », D3 champs souvenir), traduction M3 à M6
pour Soleure (M4 personnages après S3, puisque les textes vivront dans Notion), avatars selon Tavus et Anam, latence.

## Logique d'enchaînement

- **S1 d'abord** : c'est l'instrument. Sans lui, S3 et S4 retombent dans « publier pour écouter ».
- **S2 juste après** : petit, et il rend les essais de Benoît et Romed comparables à ceux d'Ulrich.
- **S4 avant S3** : on refond l'état sans changer le comportement, preuve par rejeu, pendant qu'Ulrich et Romed
  écrivent la Bible 2a ; S3 retire ensuite règles et filtres devenus inutiles, sur une base saine.
- **Chemin humain, dès maintenant** : séance Bible 2a avec Romed (trancher où vivent les principes) et discussion de
  parité avec Benoît et Romed. Ces deux décisions débloquent S2 et S3.
- Ordre des lots d'agent : S1 → S2 → S4 → S3 → S5. Un lot par conversation, un seul agent sur Ava, un rapport S1
  avant / après à chaque lot, une seule écoute de confirmation.

## Tâches Notion (4 décembre)

| Chantier | Tâche |
|---|---|
| Gel | [Parole cohérente (lots 5 à 14) — bilan et gel](https://app.notion.com/p/42c62322e59581f7a198f9044faa9d6b) (En pause) |
| S1 | [S1 — Rejeu d'appel et banc de conversation](https://app.notion.com/p/42c62322e595815a98b6d833bd1f39df) |
| S2 | « Décider ce qui est commun aux sandbox AVA et ce qui reste individuel » (existante, priorité relevée) |
| S3 | « Bible des réponses : éviter les réponses qui sonnent « IA » » (existante, section « Contrat de parole ») |
| S4 | [S4 — État d'appel unique](https://app.notion.com/p/42c62322e59581988e5adc7a3c41dc45) |
| S5 | « Tester la mémoire des personnages sur des appels longs » (existante, section S5) |

## Avancement

- S1 lot 1 (4 décembre) : rejeu fidèle d'un appel enregistré, `npm run eval:replay:call`. Inventaire des entrées,
  télémétrie proposée et essai sur `973aea25` dans [plan_banc_conversation.md](plan_banc_conversation.md).
- S1 lot 2 (7 décembre) : banc de 22 scénarios figés, `npm run eval:bench` : mesures sans modèle, juge à trois
  critères (non calibré), avant / après avec le bruit des passages. Télémétrie du lot 1 reportée après le 17 décembre
  (campagne de tests). **S1 terminé.** [Banc](plan_banc_conversation.md#lot-2--scénarios-fixes-mesures-juge-7-décembre-2026).

- S1 lot 3 (10 décembre) : relevé de campagne `npm run eval:campaign`, un rapport de défauts par appel réel (mesures du
  banc et juge des faits, sans rejouer le modèle), synthèse en comptes dans
  [campagne_decembre_defauts.md](eval/campagne_decembre_defauts.md). Essai sur deux appels : 0,18 $.
  [Plan](plan_banc_conversation.md#lot-3--relevé-de-campagne-10-décembre-2026).

- S2 lot 1 (7 décembre) : écran Admin « Comparer les environnements », lecture seule ; 21 réglages diffèrent, Ulrich
  seul a les réglages écoutés des lots 13 à 17. [Plan et inventaire](plan_configuration_commune.md) ·
  [rapport](rapport_environnements_20261207.md). S2 lot 2 (aligner) attend la décision Ulrich / Benoît / Romed et la
  fin de la campagne (26 décembre).

- S4 lot 1 (7 décembre) : réducteur `callState.ts` et ses sélecteurs, égaux aux anciennes fonctions sur les 22
  historiques du banc ; le rang de l'échange y est lu ; entrées du prompt identiques avant / après (appel `176f605c`
  8/8, banc 22/22, mode gratuit `--inputs-only`). [Plan et inventaire](plan_etat_appel.md).

- S4 lot 2 (7 décembre) : l'état d'appel est la seule source des lecteurs du tour et du raccrochage ; anciennes
  boucles retirées (figées pour les tests) ; entrées identiques (8/8, 22/22). Report du Game Master proposé pour un
  lot 3. [Plan](plan_etat_appel.md).

- S4 lot 3 (7 décembre) : report du Game Master dans un réducteur pur (`gmCarryOver.ts`), une seule ref dans
  `IndexPRD4.tsx` ; entrées identiques (8/8, 22/22) ; trois asymétries gardées pour décision d'Ulrich ; seconde copie
  des reçus gardée (deux ouvertures ratées n'existent qu'au journal). **S4 terminé.** [Plan](plan_etat_appel.md).

- S5 lot 1 (8 décembre) : mesure en lecture seule sur les trois appels sandbox les plus longs (aucun de 25 échanges
  avec Max) : 5 faits du début présents sur 15 en fin d'appel, 1 déformé, 9 perdus ; résumé non envoyé en
  `optimized_v3`, mémoire coupée à 1 200 caractères, prénom écrasé. Lot 2 proposé. [Plan](plan_memoire_appels_longs.md).

## Prochain lot

S3 lot 1 dès que la décision « où vivent les principes » (Ulrich + Romed) est prise. D'ici là : S5 lot 2,
[prompt de reprise](prompt_reprise_memoire_appels_longs_lot_2.md) (prénom protégé, faits établis jamais coupés,
résumé : décision d'Ulrich). S2 lot 2
passe devant dès que la décision commune est prise.
