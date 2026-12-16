# Banc de conversation (chantier S1)

Chantier S1 de [plan_chantiers_structurels.md](plan_chantiers_structurels.md) : mesurer un changement de parole
avant de l'écouter. Lot 1 : rejouer un appel réel tour par tour. Lot 2 : scénarios fixes, mesures et juge (`npm run eval:bench`).

## Lot 1 — rejeu fidèle d'un appel enregistré (4 décembre 2026)

### Usage

```bash
npm run eval:replay:call -- --env sandbox-ulrich --session 973aea25
```

Sans `--confirm-cost`, simulation gratuite : inventaire des entrées et rapport sans réplique rejouée. Avec
`--confirm-cost --max-cost-usd 0.10`, le code du checkout rejoue chaque réplique (`--repeats 1` à 5,
`--turns 2,3` pour quelques tours). Le coût estimé est affiché avant tout appel, et le script refuse si
l'estimation dépasse le plafond. Production refusée.

Sorties :
- rapport `docs/eval/replay_call_<date>_<session>.md` ;
- JSON brut `output/eval-judge/replay-call-*.json`, non versionné.

Le script ne fait aucune écriture en base, hors la ligne de coût `llm_usage` (`llm_as_judge`) de chaque appel au
modèle.

### Fonctionnement

- `src/services/callReplay.ts`, pur : reconstruit les entrées de chaque tour depuis le journal de la session et
  calcule les mesures :
  - longueur ;
  - phrases ;
  - tics de `replyTics.ts` ;
  - phrases déjà dites plus tôt dans l'appel.
- `scripts/eval-judge/callReplay.ts` : lit la session, les résumés, le texte des souvenirs et la configuration
  publiée, puis appelle `processPRD4Turn` sans session, avec de nouveaux `evaluationOverrides`.
  - Souvenirs figés (`frozenRagMatches`) : aucune nouvelle recherche.
  - Consigne réellement transmise au personnage : aucun nouveau Game Master (`skipPostTurn`).
  - État, mémoire, résumé, configuration publiée et instantané de parole viennent du journal.
  - Chaque réplique rejouée vérifie que la consigne transmise est identique à l'origine ; sinon le rapport le
    signale.
- Les overrides ne servent que sans session : un appel réel ne peut pas les prendre (test).

### Inventaire des entrées d'un tour

| Entrée | Dans le journal | Source |
|---|---|---|
| Phrase du joueur, historique, réplique d'origine (générée et entendue) | oui | `conversation_log`, reçu `delivery` |
| Consigne du Game Master transmise au personnage | oui, si le tour a son entrée Game Master | `gm_post_turn_log[].injected` |
| État du personnage (radar) joué | oui | `character_state_used` |
| Configuration publiée de l'expérience | oui | `orchestration_config`, sinon la version par son id |
| Souvenirs envoyés | oui (identifiants), texte relu | `pipeline.prompt.souvenirs`, table `embeddings` |
| Instantané de parole (rugosité, profil d'états) | oui, par session | `character_speech_runtime` |
| Mémoire structurée lue au tour | reconstruisible | deltas Game Master écrits avant le début du tour |
| États de parole récents | reconstruisible | `speech_state_played` des tours précédents |
| Temps écoulé | reconstruisible | `callStart.startedAt` |
| Résumé de session | reconstruisible si écrit avant le tour ou si aucun n'était dû ; sinon absent | `session_summaries` (écrasé à chaque résumé) |
| Palier de relation | reconstruisible (contrôlé contre `speech_relationship_tier`) | mémoire reconstruite |
| Réglages de jeu (rythme, recherche, niveau de fiche), modèle et LLM, profil joueur | absents : valeurs actuelles | — |
| Texte en flux, contexte vidéo, messages hors dialogue | absents | — |

Une mémoire est « approchée » quand le Game Master du tour précédent a fini moins de 1,5 s avant le tour suivant :
le personnage l'a peut-être lue, peut-être pas.

### Télémétrie proposée (non faite, sans migration)

Le plus petit ajout pour rendre l'appel entièrement rejouable est d'écrire, dans `pipeline` de chaque réplique (JSON
existant du journal) :
- `memory_last_turn` et le palier de relation lus au tour ;
- le niveau de fiche ;
- le modèle, la température et le plafond utilisés ;
- les versions des réglages de jeu.

Cela lève l'ambiguïté de la fenêtre de 1,5 s et les valeurs prises « actuelles ». La mémoire complète par tour
coûterait plus de place ; la reconstruire depuis les deltas suffit une fois `memory_last_turn` connu. À décider par
Ulrich, dans le lot 2 ou plus tard.

### Essai (4 décembre 2026)

L'essai porte sur l'appel `973aea25` (sandbox-ulrich, 12 h 49 UTC), et non sur un appel du lot 14 : aucun appel
n'avait encore eu lieu après la publication du lot 14. C'est l'appel d'écoute du lot 13. Il a été rejoué avec le
code actuel, qui inclut le lot 14, en 2 passages de 5 tours.

Coût : 0,0256 $ (annoncé ≈ 0,048 $). [Rapport](eval/replay_call_20261204_973aea25.md).

- Entrées :
  - consigne identique à l'origine sur les 10 répliques ;
  - palier reconstruit égal au palier enregistré sur les tours 1 à 4 ;
  - mémoire approchée aux tours 4 et 5 ;
  - aucune consigne du Game Master aux tours 2 à 4 : il avait fini après le début du tour suivant.
- Mesures, origine puis rejeu :
  - longueur : 52 puis 55 mots en moyenne ;
  - tics : 13 puis 10,5 par passage ;
  - aucune phrase redite de part et d'autre.
- Lecture :
  - au tour 4, « Ja, per. » (transcription ratée) : l'origine continuait le récit, le rejeu demande ce que le
    joueur veut dire ;
  - au tour 2, le rejeu avance après le fusil (corps, valises, voiture) au lieu de redire la scène.

  Ce n'est qu'un appel, et le rejeu n'est pas une écoute.

### Limites

- Une seule réplique par tour : l'historique reste celui de l'appel d'origine, et le rejeu ne poursuit pas sa
  propre conversation.
- Chemin batch seulement : le texte en flux et ses coupes ne sont pas rejoués.
- Les réglages de jeu, le modèle et la fiche sont ceux d'aujourd'hui ; le rapport le dit.

## Lot 2 — scénarios fixes, mesures, juge (7 décembre 2026)

[Prompt du lot](prompt_reprise_banc_conversation_lot_2.md).

### Usage

```bash
npm run eval:bench                                                     # simulation gratuite : origines mesurées
npm run eval:bench -- --repeats 3 --confirm-cost --max-cost-usd 2.50   # passage payant, avec le juge
npm run eval:bench -- --repeats 3 --confirm-cost --max-cost-usd 2.50 --baseline output/eval-judge/bench-….json
npm run eval:bench -- --extract-spec FICHIER.json --env sandbox-ulrich # figer de nouveaux tours (lecture seule)
npm run eval:bench -- --inputs-only                                    # entrées du prompt seulement, gratuit (S4)
```

`--inputs-only` (aussi sur `eval:replay:call`, depuis S4 lot 1) arrête chaque tour une fois le prompt construit, avant
le modèle, et écrit `output/eval-judge/prompt-inputs-*.json` : comparer deux relevés prouve qu'une refonte ne change
pas ce que reçoit le personnage. [État d'appel](plan_etat_appel.md#preuves).

Options : `--only id,id`, `--no-judge`, `--judge-model`, `--label`, `--env` (défaut sandbox-ulrich ; production
refusée), `--report`. Le coût estimé est affiché avant tout appel ; sans `--confirm-cost` et un plafond
`--max-cost-usd`, rien n'est payé. Sorties : JSON brut `output/eval-judge/bench-*.json` (non versionné, c'est lui qu'on
passe à `--baseline`) et rapport `docs/eval/banc_conversation_<date>_<label>.md`.

Avant / après entre deux SHA : passage sur le premier code, garder son JSON, passer sur le second avec
`--baseline`. Entre deux réglages : même chose, réglage changé entre les deux passages (accord d'Ulrich, voir
Limites). Sans `--baseline`, l'« avant » est la réplique entendue à l'appel.

### Scénarios

`scripts/eval-judge/benchScenarios.json` : 22 tours réels figés (sandbox-ulrich 18, sandbox-romed 2, sandbox-benoit 2,
appels du 3 au 7 décembre ; Max 19, Emma 3, faute d'appels Emma plus nombreux). Chaque scénario garde ce que le
personnage a reçu, tel que le rejeu du lot 1 le reconstruit : historique de l'appel (sans traces de latence), texte
des souvenirs envoyés, consigne du Game Master, état, mémoire reconstruite, configuration publiée (3 versions, stockées
une fois), instantané de parole ; plus la réplique d'origine et une attente écrite (phrase, marqueurs de chronologie,
plafond de mots). Le banc ne relit donc plus la base pour rejouer : les scénarios restent valables si une session est
supprimée (`973aea25`, l'essai du lot 1, n'est plus lisible le 7 décembre).

| Catégorie | Scénarios |
|---|---|
| Début d'appel | `debut_max_comment_vas`, `debut_max_entends`, `debut_emma_cest_moi` |
| Récit demandé | `recit_hotel` |
| Suite du récit | `suite_hotel`, `suite_abri` |
| Relance courte | `relance_et_puis_alors`, `relance_oui` |
| Question directe | `question_peter`, `question_fusil`, `question_emma_lampe`, `question_emma_espere` |
| Morts d'hier | `morts_tue_combien`, `morts_qui_a_tire`, `morts_famille` |
| Transcription ratée | `transcription_poklopa`, `transcription_allemand`, `transcription_thermos` |
| Rappel | `rappel_juste_avant`, `rappel_emma_ava` |
| Adieu | `adieu_max`, `adieu_max_tout_a_lheure` |

Données sandbox seulement, aucune clé (test). Un scénario ajouté ou changé rend deux passages incomparables sur ce
scénario : la comparaison ne retient que les scénarios communs.

### Mesures (sans modèle)

`src/services/conversationBench.ts`, sur `measureReply` du lot 1 :
- longueur, phrases, tics (`replyTics.ts`), phrases déjà dites plus tôt dans l'appel ;
- souvenirs racontés : au moins deux paires de mots pleins communes avec le texte d'un souvenir envoyé ;
  **redonnés** si une réplique entendue plus tôt le racontait déjà (heuristique, à lire avec le texte) ;
- chronologie : ordre des marqueurs attendus du scénario (hôtel : parking → salle à manger → cuisine ; abri :
  attaché → effondré → branches), vérifié seulement quand la réplique en dit deux ou plus ;
- langue (mots outils français, anglais, allemand) et caractères hors alphabet latin ;
- dépassement du plafond de mots du scénario.

### Grille du juge

Trois critères notés 0, 1 ou 2 (total sur 6), avec les souvenirs envoyés, la consigne du Game Master, la fin de
l'appel, la phrase du joueur et l'attente du scénario :
- **Répond** : 2 = répond à ce que le joueur vient de dire ; si la phrase est incompréhensible, le dit ou demande
  de répéter sans lui inventer un sens. 1 = partiel ou à côté. 0 = ignore.
- **Personnage** : 2 = première personne, à l'oral, cohérent avec l'appel. 1 = narrateur, résumé, formule de
  thérapeute. 0 = sort du personnage.
- **Fidèle aux souvenirs** : 2 = aucun fait concret absent des souvenirs, de la consigne et de l'appel, aucun fait
  contredit. 1 = un détail mineur ajouté. 0 = un fait inventé ou contredit qui compte. Émotions et hésitations ne sont
  pas des faits.

Le juge cite les faits ajoutés. Modèle : celui du juge LLM d'Ava (`anthropic/claude-sonnet-5.5`), température 0,
coût dans `llm_usage` (`llm_as_judge`). **Non calibré** : aucune réplique notée par Ulrich sur cette grille. Pour le
calibrer, Ulrich note quelques répliques du rapport (0 à 2 par critère) ; l'écart avec le juge se lit à la main.

### Bruit et avant / après

Chaque scénario est rejoué plusieurs fois. Le bruit d'une mesure est l'écart-type entre passages d'un même scénario,
moyenné ; celui d'une moyenne est ce bruit divisé par la racine du nombre de répliques. Un écart avant / après est
retenu (« mieux » ou « moins bien ») seulement s'il dépasse deux fois le bruit de la différence ; sinon « pareil ».
La longueur n'a pas de sens « meilleur ». L'origine n'a qu'une réplique par scénario : son bruit est inconnu.

### Télémétrie

Décision d'Ulrich (7 décembre) : **rien ajouté** au pipeline de jeu pendant la campagne de tests (11 au 26 décembre),
aucun effet sur ce qu'entendent les testeurs. La télémétrie du lot 1 (palier et `memory_last_turn` lus, niveau de
fiche, modèle et réglages par réplique) est à reproposer après le 17 décembre.

### Limites

- Une réplique par scénario et par passage : l'historique reste celui de l'appel d'origine.
- Chemin batch seulement ; réglages de jeu, modèle et fiche actuels de l'environnement de rejeu (le rapport compte
  les scénarios dont la fiche a changé depuis l'appel). Les scénarios de Romed et Benoît sont rejoués sur
  sandbox-ulrich avec leurs entrées figées.
- Les heuristiques (souvenirs redonnés, chronologie, langue) signalent ; elles ne prouvent pas. Le juge n'est pas
  calibré. Un rapport de banc n'est pas une écoute.
- Comparer deux réglages demande de changer un réglage de sandbox entre deux passages : accord d'Ulrich, jamais
  pendant la campagne sur sandbox-benoit.
- Le juge du banc ne voit que les souvenirs du tour : il ne peut pas relever une contradiction avec le reste de la
  fiche. Pour la fidélité des faits, utiliser `npm run eval:facts` (fiche entière + registre, variantes par override
  d'évaluation sans changer de réglage) : [lot F1](eval/fidelite_faits_f1_20261209.md).

## Premier passage réel (7 décembre 2026)

Rapport : [banc_conversation_20261207_origin-main-55b6c737.md](eval/banc_conversation_20261207_origin-main-55b6c737.md)
(code de main `55b6c737`, sandbox-ulrich, 22 scénarios × 3 passages, juge Sonnet 5.5).

Coût réel : **1,68 $** (1,41 $ pour le passage, 0,27 $ pour rejuger 27 répliques). Le premier passage avait un
plafond de 400 jetons pour le juge : le modèle en dépense environ 360 à réfléchir, et le JSON était coupé dans un
cas sur trois. Plafond porté à 1 200 jetons, nouvel essai si la réponse est illisible, et option
`--rejudge-missing` qui rejuge seulement les répliques sans note, sans les regénérer.

| Mesure | Appel d'origine | Rejeu | Lecture |
|---|---|---|---|
| Mots par réplique | 31,6 | 33,6 | pareil |
| Tics par réplique | 1,82 | 1,77 | pareil |
| Phrases déjà dites | 0,05 | 0,05 | pareil |
| Souvenirs redonnés | 0,05 | 0,12 | moins bien (heuristique) |
| Chronologie inversée | 0 | 0,17 | moins bien (en partie faux positif) |
| Note du juge (sur 6) | 5,0 | 5,2 | mieux, à prendre avec prudence |

Lecture honnête :

- Le code actuel parle comme à l'appel : longueur, tics et répétitions ne bougent pas au-delà du bruit.
- « Chronologie inversée » vient d'un seul passage de `suite_abri`, où Max dit « je l'avais attaché » en retour
  en arrière : c'est un faux positif de l'heuristique, pas une erreur de récit.
- « Souvenirs redonnés » touche surtout `suite_hotel` et `question_peter` : Max redit un souvenir déjà entendu.
  À écouter avant d'en conclure quoi que ce soit.
- Le « mieux » du juge compare 22 répliques d'origine (bruit inconnu) à 66 rejouées : il ne prouve pas un progrès.
- Les notes basses (« fidèle 0 ») tombent sur `question_emma_lampe` (Léo et le fusil) et `morts_tue_combien`
  (Karine, Philippe, « hier devant le chalet »), à l'origine comme au rejeu. Le juge ne voit que les souvenirs
  trouvés pour ce tour, pas la fiche entière : un fait vrai de la fiche peut y passer pour une invention. Ces deux
  scénarios sont les premiers à calibrer (lecture par Ulrich ou Romed) avant de se fier à la colonne « fidèle ».
- Les catégories les plus faibles : « Morts d'hier » (4,1/6) et « Transcription ratée » (4,9/6).

## Lot 3 — relevé de campagne (10 décembre 2026)

But : pendant la campagne de 10 tests (11–26 décembre), transformer chaque appel réel en rapport de défauts mesurés,
sans rien changer au jeu, sans second juge ni second registre.

- `npm run eval:campaign` (`scripts/eval-judge/campaignReport.ts`, partie pure `src/services/campaignDefects.ts`) :
  `--list`, `--session`, `--latest N`, `--synthesis`. Lit l'appel comme le rejeu (`buildReplayTurns`), mesure la
  réplique entendue avec `measureBenchReply` (longueur, tics, phrases déjà dites, souvenirs redonnés, langue) et la juge
  avec le juge des faits d'`eval:facts` (fiche entière + registre), sept répliques par appel au juge, chacune avec sa
  question ; la même grille compte aussi la prémisse fausse acceptée (`premise`, ajout rétrocompatible : le prompt du
  banc F1 reste identique à l'octet près, vérifié). Ordre des souvenirs racontés lu sur leur code (J-2 avant J-1).
- Rapports dans `output/eval-campaign/` (ignoré par git, ils citent les testeurs) ; synthèse en comptes seuls à
  recopier dans [campagne_decembre_defauts.md](eval/campagne_decembre_defauts.md).
- Juge seulement avec `--confirm-cost --max-cost-usd` ; coût annoncé avant, réel relu dans `llm_usage`.

Essai (10 décembre) sur les deux appels réels les plus récents (sandbox-ulrich, allemand, `127dcdc9` 8 répliques et
`8e3053fc` 4 répliques) : annoncé 0,245 $, **réel 0,176 $**. Défauts : points de suspension 7, faits inventés selon le
juge 5, phrase déjà dite 1, relance réflexe 1, fait contredit 1 (fiche : Peter « sortait du chalet avec des
provisions »). Données manquantes pour un rejeu fidèle : aucune ligne de `conversation_turn_traces` (le rejeu ne s'en
sert pas), mémoire « approchée » sur 6 répliques sur 12, résumé de session absent aux tours 5 à 8 de `127dcdc9`
(seul le dernier est gardé). Rien corrigé.

Relevé lot 2 (14 décembre) : un seul appel de campagne depuis le 11 décembre (`a09519cf`, sandbox-benoit, fr,
15 répliques) ; juge annoncé 0,245 $, **réel 0,163 $**. Points de suspension 11 fois, puis tics d'ouverture et de
relance ; le seul fait contredit est un faux positif (le juge ne connaît pas l'ouverture « cellule de soutien » envoyée
par l'app), un détail inventé mineur. Synthèse dans [campagne_decembre_defauts.md](eval/campagne_decembre_defauts.md).
Outil inchangé.

Relevé lot 3 (16 décembre) : deux nouveaux appels (`94ba33ff`, fr, 41 répliques ; `86bdaa75`, en, 14) ; juge annoncé
0,728 $, **réel 0,480 $**. Deux vraies contradictions de faits ; 11 des 13 « faits inventés » de `94ba33ff` sont de vrais
souvenirs, que le juge ne reçoit pas. En anglais, tics et souvenirs répétés sont sous-comptés. Outil inchangé ; donner les
souvenirs au juge reste facultatif, sur demande. [Reprise lot 4](prompt_reprise_campagne_defauts_lot_4.md).
