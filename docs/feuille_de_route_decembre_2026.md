# Feuille de route Ava — décembre 2026

## Mise à jour du 4 décembre : chantiers structurels d'abord

Décision d'Ulrich : les micro-lots de parole (lots 5 à 14) sont gelés après la publication et une écoute du lot 14.
Les causes structurelles passent avant toute nouvelle retouche. Diagnostic complet :
[plan des chantiers structurels](plan_chantiers_structurels.md).

| Ordre | Chantier | Débloqué par | Tâche Notion |
|---|---|---|---|
| 1 | S1 — Rejeu d'appel et banc de conversation ([prompt lot 1](prompt_reprise_banc_conversation_lot_1.md)) | — | [S1](https://app.notion.com/p/42c62322e595815a98b6d833bd1f39df) |
| 2 | S2 — Configuration de référence commune aux sandbox | discussion Ulrich / Benoît / Romed | [Commun / individuel](https://app.notion.com/p/42b62322e595810682eeef8c7c7fda66) |
| 3 | S4 — État d'appel unique (sans changement de comportement) | S1 | [S4](https://app.notion.com/p/42c62322e59581988e5adc7a3c41dc45) |
| 4 | S3 — Contrat de parole, source unique | Bible 2a (Ulrich et Romed), S1, S4 | [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061) |
| 5 | S5 — Mémoire des appels longs | S1, S4 | [Appels longs](https://app.notion.com/p/f1c62322e5958358a65281f3df763fad) |
| ensuite | Vidéo (D1–D3), traduction M3–M6, avatars, latence | S3 pour M4 | inchangées |

Série gelée : [Parole cohérente (lots 5 à 14)](https://app.notion.com/p/42c62322e59581f7a198f9044faa9d6b). Absorbées par S3 et mises en pause : « Rendre les dialogues moins écrits et moins lisses », « Évaluer un complément
rumination », « Ava : parole sous le choc ». Les prompts de parole cohérente lots 11 à 14 ont été exécutés ; celui du lot 15 est remplacé.
Les vagues ci-dessous restent comme historique du 2 décembre ; leur ordre ne s'applique plus.

---

## Historique : version du 2 décembre

Date : 2 décembre 2026 (soir). Base : main `5beecaf0` (appel par boutons lot 1 fusionné, #374). Sources : tâches Notion « Tâches Storygami » (Gamilab) ouvertes ou modifiées
depuis le 20 novembre, [réunion avec Romed du 2 décembre](https://app.notion.com/p/42a62322e5958080941fc423786abf5d),
`docs/etat_courant.md`, prompts de reprise du dépôt.

Échéances qui fixent l'ordre : tests utilisateurs de Benoît les 4 et 6 décembre, présentation
Pixis le 5 décembre, Soleure en janvier 2027 (français et allemand publics).

## Règles d'exécution

- Un lot par conversation, puis stop et prompt du lot suivant.
- Un seul agent de code sur Ava à la fois. Seuls les travaux humains et éditoriaux (Ulrich,
  Romed, Benoît) avancent en parallèle.
- Les tâches du groupe A touchent le même code (fin et début d'appel, Game Master) : toujours
  en série, dans l'ordre A1 → A2 → A3.
- Chaque prompt de reprise ancien se revérifie contre origin/main avant de partir : beaucoup
  datent d'avant la « Fiche entière » (28 novembre) et le retrait du passage entre personnages.

## Carte des groupes

| Groupe | Contenu | Dépend de | Bloque |
|---|---|---|---|
| A. Cycle d'appel | A1 appel par boutons, A2 au revoir et raccrochage, A3 ouverture avec le bénévole | — | B, C, G (M3) |
| B. Parole | Bible des réponses (2a humain, 2b agent), dialogues moins lisses, rumination, fiches | A3 (phrases d'ouverture) | G (M4) |
| C. Mémoire | Appels longs, compactage, cohérence émotionnelle | A2 | — |
| D. Vidéo | Analyse vidéo (modèles lot 5), extraits « film pas vu » lot 4, qualification, champs souvenir, liens | — | G (M6) |
| E. Avatars | Tavus, Anam, voix d'Emma, portraits d'Ava et Léo | réponses des fournisseurs | — |
| F. Questionnaire | Livré ; optimisation (synthèse par email) plus tard | tests | — |
| G. Traduction | M3 textes, M4 personnages, M5 règles, M6 vidéos | A, B, D | Soleure |
| H. Terrain | Tests utilisateurs, base des tests, enregistrement, matériel, teaser, landing | — | — |

## Vagues

### Vague 0 — finir l'ouvert (2 et 3 décembre)

1. Appel par boutons lot 1 fusionné (#374, main `5beecaf0`).
2. Tâches Notion remises à l'heure : « Remplacer le passage direct » → Terminé après fusion ;
   « Corriger la proposition automatique des notes du questionnaire » → Terminé (#366, #367).
3. Lovable, à confirmer : redéploiement de `rag-question-corpus` (modèles lot 4) et de
   `rewrite-query`, `summarize-session`, `sync-notion`, `describe-video`, `transcribe-video`
   (modèles lot 2). Contrôler aussi les migrations `20261121193000_video_triggers_label_vocabulary`
   et `20261119140000_character_state_profile`. 3 décembre : `summarize-session` redéployée et vérifiée (session
   `a123050a`) ; `rewrite-query`, `rag-question-corpus`, `describe-video`, `transcribe-video` non vérifiées.
4. Cette feuille de route.

### Vague 1 — un appel cohérent avant les tests (3 au 5 décembre)

1. **A2 — au revoir et mémoire du raccrochage** = lot 2 de [l'appel par boutons](plan_appel_par_boutons.md),
   avec le [complément](#complément-a2--au-revoir) ci-dessous.
2. **A3 — ouverture avec le bénévole** = [souvenirs absents lot 2](prompt_reprise_souvenirs_absents_lot_2.md)
   élargi, avec le [complément](#complément-a3--ouverture-avec-le-bénévole) ci-dessous.

3. **Parole cohérente (lot 5, code livré le 3 décembre)** : [décisions et retouches](audit_longueur_maniere_de_parler_20261203.md#6-décisions-dulrich-et-exécution-3-décembre-2026-lot-5).
   Retouches Notion, écoute rapide et publication avant les tests (décision d'Ulrich), puis
   Lot 6 fait le 3 décembre ([mesures](audit_longueur_maniere_de_parler_20261203.md#7-mesure-avantaprès-3-décembre-2026-lot-6)) :
   publié, retouches du lot 5 faites ; lot 7 fait (déchets en fin de réplique retirés, publié) ; [lot 8](plan_parole_debut_appel_parite.md) fait (seuls les
   échanges entendus ouvrent la parole ; réglages inchangés) ; restent l'écoute, le
   [lot 9](plan_replique_coupee.md) fait et publié (ce qui a été entendu avant une coupure) ; lot 10 fait (coupure
   pendant l'écriture en texte en flux) ; [lot 11](plan_recit_demande.md) fait (récit demandé, panne après un début de voix) ; lot 11 publié ; [lot 12](plan_recit_demande.md#lot-12--un-moment-vécu-pas-une-déposition) fait (un moment vécu puis vérification) ; publié et écouté ; [lot 13](plan_recit_demande.md#lot-13--raconter-coûte-la-fin-change) fait (récit pénible, fins qui tournent), publié et écouté ; [lot 14](plan_recit_demande.md#lot-14--un-moment-raconté-est-derrière-toi) fait (suites de récit sans redites) ; restent la publication et l'[écoute](prompt_reprise_parole_coherente_lot_15.md)
   et la parité des sandbox, après l'échange d'Ulrich avec Benoît et Romed.

Une recette réelle sur sandbox après chaque lot (appel complet, micro simulé ou Ulrich).

### Vague 2 — tester et mesurer (5 au 10 décembre)

- **C — mémoire des appels longs** : [protocole](#protocole-c--mémoire-des-appels-longs) ci-dessous.
- Retours des tests de Benoît (4 et 6 décembre) triés en tâches.
- **D1 — modèles remplaçants lot 5** ([prompt](prompt_reprise_modeles_remplacants_lot_5.md)), en y
  ajoutant le défaut vu en réunion : l'analyse automatique d'une vidéo sans description bloque.
  Même chaîne (`describe-video`, `transcribe-video`, `DEFAULT_MEDIA_MODEL`) ; à régler avant que
  Romed qualifie les extraits.
- **D2 — extraits « film pas vu » lot 4** ([prompt](prompt_reprise_extraits_film_lot_4.md)) :
  allumer en sandbox, écouter, tester avec des personnes qui n'ont pas vu le film.
- Humains en parallèle : Bible 2a (Ulrich et Romed), qualification des extraits (Romed), contacts
  Tavus et Anam, portraits d'Ava et Léo, écoutes en attente (interruption douce à 2000 ms ;
  voix EN et DE dans l'Atelier de parole).

### Vague 3 — parole et vidéo (10 au 17 décembre)

- **B — Bible lot 2b** ([prompt](prompt_reprise_bible_reponses_lot_2.md)) quand 2a est assez
  avancé, puis mise en place des principes et mesure `npm run eval:tics`.
- **D3 — champs souvenir des extraits** : [cadrage](#cadrage-d3--champs-souvenir-des-extraits)
  écrit et validé ; synchro, règle de choix, et corrections de références par Romed.
- Si les écoutes sont faites : [interruption douce lot 2](prompt_reprise_interruption_douce_lot_2.md),
  [cohérence émotionnelle lot 2](prompt_reprise_coherence_emotionnelle_lot_2.md).

### Vague 4 — traduction (à partir du 15 décembre environ)

- **M3 — textes** ([prompt](prompt_reprise_multilingue_lot_m3.md)) une fois A1 à A3 livrés :
  les écrans d'appel et l'accueil ne changent plus. M4 (personnages) après la mise en place de la
  Bible. M5 perd le lexique de passage Max → Emma (mécanique retirée au lot 1). M6 (vidéos
  sous-titrées) après D. Recette FR et DE avant Soleure. Préalable : écoutes EN et DE d'Ulrich.

### En continu, selon disponibilité

Latence conversationnelle lot 5 (bloqué tant que la mesure du lot 4 manque), avatars (selon les
réponses de Tavus et Anam), optimisation du questionnaire (après les tests), courbe d'expérience
E2 (catalogue à valider avec Romed).

## Tâches Notion : rang et point de reprise

Rang = ordre de passage dans les vagues. « Humain » : aucun agent de code.

| Rang | Tâche Notion | État | Prochaine étape | Reprise |
|---|---|---|---|---|
| 0.1 | [Remplacer le passage direct entre personnages](https://app.notion.com/p/48a62322e59582ea90d401c4383b9afb) | En cours | Lot 1 fusionné (#374) : Terminé après vérification | `prompt_reprise_appel_par_boutons_lot_1.md` (exécuté) |
| 0.2 | [Corriger la proposition automatique des notes du questionnaire](https://app.notion.com/p/58b62322e595825791e401237256f267) | En cours → Terminé | Livré par #366, #367 | — |
| 1.1 | [Gérer l'au revoir et la mémoire d'un raccrochage](https://app.notion.com/p/a4c62322e59583079fcb81bdcf05b640) | Terminé (code) | Lot 2 de l'appel par boutons + A2 livrés le 3 décembre ; recette d'appel réel par Ulrich | `prompt_reprise_appel_par_boutons_lot_2.md` (exécuté) |
| 1.2 | [Cadrer l'ouverture de l'appel avec le bénévole](https://app.notion.com/p/c1662322e5958327b33881f7a23b0013) | Terminé (3 déc. : ouverture, rappel, question, prénom, souvenirs points 3-4 ; cadre sandbox déjà actif) | Lots 5 et 6 parole livrés (code, mesures) ; lots 7 (déchets en fin de réplique), 8 (crescendo sur échanges entendus) et 9 (réplique coupée, phrase recollée) livrés ; écoute, coupure pendant l'écriture (lot 10), parité (tâche à part), ligne des souvenirs à revoir avec Romed | `prompt_reprise_parole_coherente_lot_10.md` |
| 2.1 | [Tester la mémoire des personnages sur des appels longs](https://app.notion.com/p/f1c62322e5958358a65281f3df763fad) | À faire | Protocole C | Ce document |
| 2.2 | [Qualifier les extraits du film pour l'expérience AVA](https://app.notion.com/p/47762322e59583d18d1c815672d90bbf) | À faire | Humain (Romed), après D1 | — |
| 2.3 | [Exporter les extraits de scènes du film pour l'usage « film pas vu »](https://app.notion.com/p/41462322e595803581e6f27b508c87ab) | À faire | Lot 4 | `prompt_reprise_extraits_film_lot_4.md` |
| 2.4 | [Contacter Tavus sur l'articulation de Max](https://app.notion.com/p/61b62322e5958268844581272f49e977) | À faire | Humain (Ulrich) | — |
| 2.5 | [Contacter Anam sur la désynchronisation initiale](https://app.notion.com/p/5d862322e595836eaf9481d79d0c6e4f) | À faire | Humain (Ulrich) | — |
| 2.6 | [Configurer et tester la voix d'Emma dans Anam](https://app.notion.com/p/f6262322e595835eb2cd81d870ce682f) | À faire | Après l'entraînement de l'avatar | — |
| 2.7 | [Fournir les portraits d'Ava et Léo pour Anam](https://app.notion.com/p/00c62322e59582b884100122b1146734) | À faire | Humain (Romed) | — |
| 2.8 | [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061) | En cours | Lot 2a humain, puis 2b (vague 3) | `prompt_reprise_bible_reponses_lot_2.md` |
| 3.1 | [Synchroniser les champs souvenir des extraits vidéo](https://app.notion.com/p/d4962322e59582c092cc01275deaf40d) | À faire (cadrage écrit le 4 déc.) | Schéma et règle validés (4 déc.) ; lot 1 (synchro) | `prompt_reprise_souvenirs_extraits_video_lot_1.md` |
| 3.2 | [Renseigner les liens entre souvenirs et extraits](https://app.notion.com/p/03362322e595831f95840164fde28873) | À faire | Humain (Romed), après 3.1 | — |
| 3.3 | [Rendre les dialogues moins écrits et moins lisses](https://app.notion.com/p/f3944bc8e9ce48138f2b309db223035d) | En cours | Suit la Bible | — |
| 3.4 | [Évaluer un complément rumination](https://app.notion.com/p/9b645b26a2154c8691a07effedac1623) | En cours | Suit la Bible | — |
| 3.5 | [Fiches Max et Emma, juge de factualité : actions pour Romed](https://app.notion.com/p/41f62322e59581069c5bdd6c83e144a6) | À faire | Humain (Romed) ; inclut la décision sur les souvenirs du fusil | — |
| 4.1 | [Multilingue AVA (FR/EN/DE)](https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac) | En cours (en pause) | M3 après A1–A3 | `prompt_reprise_multilingue_lot_m3.md` |
| C | [Réduire la latence conversationnelle](https://app.notion.com/p/18662322e59582878b6381b14558d632) | En cours | Mesure du lot 4 avant le lot 5 | `prompt_reprise_latence_conversationnelle_lot_5.md` |
| C | [Avatars vidéo photoréalistes](https://app.notion.com/p/a641a570cb734eb98e11afbf8af1b529) | En cours | Selon Tavus et Anam | — |
| C | [5 développements Game Master](https://app.notion.com/p/fd65f37db8bc473e92189da38527894c) | En cours | Cohérence émotionnelle lot 2, courbe E2 | `prompt_reprise_coherence_emotionnelle_lot_2.md`, `prompt_reprise_courbe_experience_gm_lot_e2.md` |
| C | [Définir les premiers triggers narratifs du Game Master](https://app.notion.com/p/2083482bf92f477aa47b66cf473fac25) | À faire | Avec la courbe E2 | — |
| C | [Créer la batterie de tests automatiques avec LLM juge](https://app.notion.com/p/90aa857038a04342b363677e71d84d3a) | En cours | Sert à mesurer B et C | — |
| C | [Optimisation du questionnaire](https://app.notion.com/p/42862322e59581748ad5fb61d4478dba) | À faire | Après les tests ; synthèse par email sans plan | — |
| H | [Protocole de tests utilisateurs](https://app.notion.com/p/9f5179a373954f6897febfbddccaac3a), [base des tests](https://app.notion.com/p/b7d4365fcfce47d4aafb08fe530b1d83), [outil d'enregistrement](https://app.notion.com/p/0d162322e595822b92ad81aa66b92d6f), [Tester Max et Emma en audio](https://app.notion.com/p/3d862322e59581b5b845d0bcd4d3a8fd), [Todos Romed et Benoît](https://app.notion.com/p/41f62322e59580158eedcd2fe0357a72) | En cours / À faire | Terrain, en parallèle | — |
| H | [Bible dramaturgique et session type filmée](https://app.notion.com/p/f4b62322e59582cab08101046ac45d7c), [teaser](https://app.notion.com/p/70ee397e65914242a1ae2ef6ded38570), [landing page](https://app.notion.com/p/d610b91766cc4455aaa8d2d1fc7c9d5d), [matériel](https://app.notion.com/p/2ae0f26a5bb647f9a3d2dea421fec91d) | À faire / En cours | Hors dépôt Ava ou humain | — |

## Complément A2 — au revoir

À joindre au prompt du lot 2 de l'appel par boutons. La tâche Notion demande, en plus du souvenir
du départ abrupt :

- le personnage **répond** à un au revoir (le Game Master et le personnage reçoivent l'adieu comme
  une réplique normale) et ne raccroche jamais seul sur cette seule parole
  (`src/agents/gameMasterPRD4.ts`, règle « jamais de raccrochage spontané », conservée) ;
- raccrocher pendant qu'il parle coupe l'audio net, et une réponse tardive du Game Master ou du
  personnage n'atteint ni l'appel suivant ni sa mémoire (`callGenerationRef`) ;
- tests à ajouter : au revoir puis réponse ; raccrochage pendant la parole ; rappel du même
  personnage ; appel d'un autre personnage ; nouvelle session ; coupure réseau (jamais un départ
  abrupt, jamais un faux souvenir).

Hors périmètre : le personnage qui raccroche de lui-même (`plan_cadre_appel.md`, « Plus tard :
raccrocher »), à décider par Ulrich après les tests.

## Complément A3 — ouverture avec le bénévole

À joindre au prompt [souvenirs absents lot 2](prompt_reprise_souvenirs_absents_lot_2.md) (écrit le
24 novembre, à revérifier : la « Fiche entière » est le défaut depuis le 28 novembre et le passage
entre personnages a disparu).

- Le cadre bénévole existe déjà, éteint : `src/services/experienceFrame.ts` (`enabled:false`), avec
  l'écran de briefing (`src/services/volunteerBriefing.ts`, `VolunteerBriefingScreen.tsx`). La
  consigne relationnelle est coupée à 1 400 caractères.
- L'ouverture passe par `initialGreetingLines` / `openingLine`
  (`src/services/characterConversationContinuity.ts`, `src/services/experienceOrchestration.ts`),
  et le salut de rappel `characterRecallGreeting` (modifié par A2).
- Intention (tâche Notion) : le personnage situe son interlocuteur sans mot de passe ; si ce n'est
  toujours pas clair après environ deux échanges, il demande naturellement si la personne fait
  partie des bénévoles, puis continue. Aucune phrase imposée, aucune étape bloquante, rien de privé
  révélé gratuitement, ne pas supposer que l'appelant a vu le film.
- Les phrases fixes d'ouverture font partie de la Bible des réponses : les changer ici, le
  signaler dans la tâche Bible.
- Tests : identité claire dès le départ, réponse vague, question inattendue, suite normale.

## Protocole C — mémoire des appels longs

Pas de code au départ. État : le seul compactage est le résumé `summarize-session`, tous les
4 tours (`RAG_SUMMARY_EVERY_N_TURNS`, `src/services/prd4Orchestrator.ts`,
`src/services/sessionMemoryService.ts`), propre à chaque personnage.

1. Sur sandbox-ulrich, après A2 : deux appels longs (au moins 25 échanges) avec Max, un avec Emma.
   Placer 5 faits précis au début (prénom, détail donné, promesse), les redemander à 10, 20 et
   25 échanges, puis après un raccrochage et un rappel dans la même session.
2. Lire dans Admin › Sessions le « Détail du tour » : résumé injecté, souvenirs envoyés, taille du
   prompt.
3. Compter : faits retrouvés, faits déformés, faits inventés. Comparer Max et Emma.
4. Décider ensuite s'il faut un lot de code (résumé plus fréquent, faits établis gardés à part,
   etc.) ; écrire alors son prompt.

Mesure faite le 8 décembre sur les appels existants (S5 lot 1, [plan](plan_memoire_appels_longs.md)) : aucun appel
de 25 échanges avec Max ; le lot de code est proposé ([reprise S5 lot 2](prompt_reprise_memoire_appels_longs_lot_2.md)).
Lot 2 livré le 8 décembre (prénom protégé, faits établis jamais coupés, résumé envoyé ; [plan](plan_memoire_appels_longs.md)).
Les appels du protocole C restent à faire par Ulrich, sur une sandbox où le lot 2 est publié
([reprise S5 lot 3](prompt_reprise_memoire_appels_longs_lot_3.md)).

## Cadrage D3 — champs souvenir des extraits

Cadrage écrit le 4 décembre : [plan](plan_souvenirs_extraits_video.md). La base Notion « Vidéos AVA »
porte déjà les liens : champ texte « Timeline », une référence par ligne (`SOUVENIR MAX J-1.11`),
33 des 37 extraits « En ligne » remplis, 70 références, aucune absente des pages personnages.
Aucun code ne lit ce champ : `sync-notion` l'ignore, `video_triggers` n'a pas de colonne et la
sélection vidéo n'utilise pas les souvenirs.

Schéma et règle validés par Ulrich le 4 décembre. Suite : [lot 1, synchro](prompt_reprise_souvenirs_extraits_video_lot_1.md).
Aucun nouveau déclencheur vidéo, aucun nouveau champ Notion.

## Chantiers anciens à classer

Prompts présents dans le dépôt sans livraison au CHANGELOG. À relire un par un quand un lot les
touche ; d'ici là, en pause assumée :

`prompt_reprise_decisions_video_lot_3.md`, `prompt_reprise_elevenlabs_annuel_lot_2.md`,
`prompt_reprise_tavus_audio_tenue_lot_1.md`, `prompt_reprise_import_gumlet_lot_2.md`,
`prompt_reprise_sessions_reponses_manquantes.md`, `prompt_reprise_laboratoire_rag_epinglage_lot_1.md`
(sur demande), `prompt_reprise_couts_scenarios_diffusion.md`, `prompt_reprise_tavus_face_emotion_lot_4.md`,
`prompt_reprise_juge_lot_d2.md`, `prompt_reprise_rappel_sortant_max_lot_1.md`.

## Actions humaines en attente

- Ulrich : écoute de l'interruption douce à 2000 ms ; test vocal du « Détail du tour » ; voix EN
  et DE ; appel d'écoute avec Max (cohérence émotionnelle) ; bloc « Comment tu réponds » à coller
  dans Notion ; mesures latence lot 4 et Tavus T7/T8 ; contacts Tavus et Anam.
- Romed : Bible 2a (avec Ulrich) ; qualification des extraits ; portraits d'Ava et Léo ;
  décision sur les souvenirs du fusil (J-3.08, J-3.11) ; vocabulaire vidéo et directions
  d'expérience.
- Lovable : redéploiements et migrations listés en vague 0.
