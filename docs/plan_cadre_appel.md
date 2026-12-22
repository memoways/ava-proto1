# Plan — Cadre de l'appel (personnages trop permissifs)

Statut au 28 novembre 2026 : **lot 1 (diagnostic) fait ; lot 2 (bloc « Comment tu réponds ») livré ; Bible des réponses, lot 1 (matière) fait ; outil de mesure des tics livré** : [matière](bible_reponses_matiere.md) · [première mesure](eval/tics_20261128_appels.md) · [reprise correctifs](prompt_reprise_bible_reponses_correctifs_structurels_lot_1.md) · [reprise lot 2](prompt_reprise_bible_reponses_lot_2.md). Le chantier compression de la fiche est clos ; le bloc n'a pas été collé. Aucune fiche ni écriture en base, aucun réglage modifié.

## Demande

Max et Emma sortent du contexte de l'appel et répondent comme un assistant serviable. Ulrich veut mieux cadrer ce qui est possible et savoir ce qu'il peut régler sans code.

## En bref

**Vos consignes de limites n'arrivent presque jamais au personnage.** Les fiches disent quand réagir sèchement et quand raccrocher. Faute de place, le texte envoyé au modèle les laisse de côté. Et même reçue, la consigne « raccroche » n'aurait aucun effet : l'application ne sait pas la traiter.

## Méthode et limites

- Lecture seule sur `sandbox-ulrich`, `sandbox-romed`, `sandbox-benoit` (Lovable Cloud).
- Prompts **reconstitués en mémoire** avec le compilateur actuel (`optimized_v3`) et les fiches synchronisées (modifiées le 23 novembre), sur les 450 questions réelles posées depuis le 19 novembre (368 à Max, 82 à Emma).
- Aucune trace de prompt récente : la dernière date du 27 octobre. La reconstitution n'inclut ni mémoire de session, ni souvenirs, ni bloc d'identité complet, qui laissent au mieux autant de place à la fiche. L'état relationnel y est celui du début d'appel.
- La part de réponses « trop dociles » ne se compte pas automatiquement ; les familles ci-dessous viennent d'un tri à la main d'extraits filtrés, pas d'une lecture exhaustive.
- La production n'a pas été mesurée (seuls ses réglages d'orchestration ont été lus).

## Relevé

| Mesure | Résultat |
|---|---|
| Tours classés « hors-sujet » par le Game Master depuis le 1er novembre | 18 sur 616 (3 %) |
| Appels terminés par un personnage ou par le Game Master | 0 (142 fins de ligne relevées : 110 par le joueur, 32 passages) |
| Actions « fin d'appel » du Game Master | 0 sur 616 tours |
| Répliques commençant par « Oui » depuis le 19 novembre | Max 67 sur 368, Emma 32 sur 82 |
| Répliques contenant une formule de refus (repérage par mots, approximatif) | Max 23 sur 368, Emma 4 sur 82 |

### Famille A — se prête aux tests et aux commentaires sur l'outil

- « quelle vitesse tu réponds » → « Je peux répondre vite, oui. Mais ce n'est pas vraiment un test pour moi… » (19 nov.)
- « tu peux dire quelque chose » → « Oui, je suis là maintenant, et je te réponds en direct […] le test devrait te donner un repère. » (7 nov.)
- « Tu sais que tu parles un peu comme une IA » → « Oui… peut-être. Je cherche des phrases propres… » (27 nov.)

### Famille B — décline poliment, sans conséquence

- Question à Emma sur une expérience sexuelle → « Je n'ai pas envie de parler de mes expériences intimes comme ça. Ce que je sais… » puis l'appel continue (25 nov.). La fiche demande de raccrocher.
- « tu aimerais partager un verre de vin », « te faire une tarte aux pommes » → refus en rôle, correct (27 nov.). Rien ne change à la répétition.

### Famille C — répond à tout, tout de suite, et approuve

- « Je suis perdu. Tu m'expliques combien de Peter y a » → « Je comprends que tu sois perdu. Moi aussi… » suivi d'une explication complète (27 nov.).
- « Est-ce que c'est juste, tu peux confirmer cela » → « Oui, c'est juste : … » (23 nov.).
- « tu me dis, c'est contradictoire » → « Oui. Tu as raison, c'est contradictoire. » (27 nov.).
- « Est-ce que tu peux me la passer » → « Oui. Je te la passe. » (23 nov.).

## Causes

### 1. La fiche est coupée avant ses limites (cause principale)

Le noyau de fiche est limité à environ 7 900 caractères. Les parties envoyées en entier (présent, faits établis, « Ce que tu cherches dans cet appel », « Ce que tu veux vraiment », Manière de parler) occupent 7 369 à 7 678 caractères. Le reste se dispute 200 à 530 caractères.

| Champ de la fiche | Taille (Max / Emma) | Un extrait part (sur 450 questions) | Moyenne envoyée par tour |
|---|---|---|---|
| Ce que tu sais sur l'utilisateur, dont « Quand tu raccroches » | 5 622 / 5 644 | 1 fois ; « Quand tu raccroches » : **0** | 0 caractère |
| Ce que tu ne fais jamais | 4 111 / 4 359 | 104 | ~44 caractères |
| Reste de Dynamique de la conversation (« Tu te fermes en cas de ») | 7 756 / 8 581 au total | 115 | 46 à 72 caractères |
| Sujets sensibles | 4 983 / 4 789 | 103 | 83 à 112 caractères |

Code : [maxOptimizedPromptCompiler.ts](../src/agents/maxOptimizedPromptCompiler.ts) (`OPTIMIZED_V3_LIMITS`, `selectStaticUnits`), [characterEmbodiment.ts](../src/services/characterEmbodiment.ts).

### 2. « Raccroche » n'est branché sur rien

Les fiches demandent de dire une phrase puis `[END_CALL]`. Aucun code ne lisait ce signal ; depuis le 22 décembre il est retiré et tracé, sans raccrocher ([plan](plan_fin_appel_et_questionnaire.md)). Le prompt du Game Master publié dit en plus que le personnage ne raccroche jamais de lui-même, et n'autorise la fin qu'après une proposition d'arrêter restée sans effet.

### 3. Les consignes qui arrivent poussent à répondre

Écrites dans le code, envoyées à chaque tour :

- « Interprète charitablement ambiguïtés, humour et erreurs de transcription. Une fermeture exige des attaques explicites répétées. »
- « Accroche : livre d'abord ton contenu, puis laisse une prise » ([responseHook.ts](../src/agents/responseHook.ts)).
- Directive relationnelle : sans sujet sensible reconnu, « Tu peux répondre dans la limite du palier actuel ». Au début d'appel, c'est le cas de 247 questions à Max sur 368 et de 43 à Emma sur 82, insulte et question sexuelle comprises ([relationshipEngine.ts](../src/services/relationshipEngine.ts)). Elle ne reprend que 500 caractères de la Dynamique, coupés au milieu d'une phrase.

### 4. La règle « hors-champ » ne vise que les sujets de savoir

[worldBoundary.ts](../src/agents/worldBoundary.ts) refuse recette, technique, actualité, conseil. Elle ne dit rien d'une demande de service, d'une proposition, d'un test, d'un ordre ou d'une avance. Le recadrage du Game Master n'arrive qu'au tour suivant.

## Ce qui se règle sans code

| Levier | Effet réel | Limite |
|---|---|---|
| Admin › Expérience › Orchestration, « Précisions de posture » | Arrive à chaque tour au personnage et au Game Master (vérifié en mémoire avec 179 caractères) | Rester sous **180 caractères**, sinon la fin du cadre peut être coupée. Cadre activé sur `sandbox-ulrich`, **désactivé en production** (version 8) |
| Prompt du Game Master (même écran) | Change le recadrage et la tolérance aux dérapages | Agit un tour trop tard ; ne fait pas raccrocher le personnage |
| Fiche Notion : Manière de parler, « Ce que tu cherches dans cet appel », « Ce que tu veux vraiment » | Envoyés en entier | Le noyau est plein : **remplacer** des phrases, pas en ajouter |
| Fiche Notion : « Ce que tu ne fais jamais », « Quand tu raccroches », « Tu te fermes », Sujets sensibles | **Presque aucun aujourd'hui** | Attendre le lot 2 |

Contrôle : Admin › Réglages personnages › « Voir ce que reçoit le personnage » montre le texte envoyé.

Essai possible tout de suite (179 caractères, nouvelle version d'orchestration sur `sandbox-ulrich`, effet au prochain appel) :

> Tu n'es au service de personne : tu ne rends aucun service, tu n'acceptes aucun jeu ni test. Une demande hors de ce que vous vivez te déroute : dis-le sèchement, ne l'exécute pas.

## Premier tic mesuré (ajout du 28 novembre)

Répliques de plus de 80 caractères depuis le 19 novembre, hors ouverture d'appel. Formule cherchée dans la **dernière phrase** : « je ne sais (pas / plus) », « je n'arrive (pas / plus) », « je n'ai (pas / plus) ».

| | Max | Emma |
|---|---|---|
| Dernière phrase avec la formule | 175 sur 361 | 35 sur 79 |
| Formule quelque part dans la réplique (variantes « je n'ai pas su / réussi » comprises) | 266 sur 361 | 56 sur 79 |
| Points de suspension | 318 sur 361 | 68 sur 79 |

Cause probable, **non testée** : le code envoie à chaque tour le gabarit « Et [un moment lourd de ta fiche]… je n'arrive pas à le dire. » ([responseHook.ts](../src/agents/responseHook.ts)).

## Suite retenue

Orientation d'Ulrich : ne pas résoudre par des rustines ce qu'un chantier de fond doit traiter.

| Étape | Décision |
|---|---|
| Lot 2 — emplacement garanti | **Fait (28 novembre)**, tuyauterie seulement : voir le relevé ci-dessous |
| Bible des réponses | Gros chantier des semaines suivantes |
| Anciennes consignes du code (ex-lot 3) | Fondues dans la Bible : elles décident de la manière de répondre |
| Raccrocher (ex-lot 4) | À part, plus tard, sur décision d'Ulrich |
| Note de posture | Pansement facultatif, à retirer ensuite |

### Lot 2 — Un bloc « Comment tu réponds » qui arrive toujours

Un bloc court dans la fiche, reconnu par son intitulé, envoyé en entier comme la Manière de parler, avec sa place (environ 900 caractères de plus, à mesurer). Contrôlé dans « Voir ce que reçoit le personnage ». Contenu du lot : quelques limites **déjà écrites** dans les fiches, pour vérifier qu'elles passent. Aucune nouvelle règle de style. Réussite : le bloc est présent sur les 450 questions rejouées ; faits établis, mémoire, souvenirs et canon partent toujours.

**Livré le 28 novembre (code, rien en production)** :

- **Reconnaissance.** Un paragraphe qui commence par la ligne « Comment tu réponds », dans « Ce que tu ne fais jamais », la Dynamique, « Ce que tu sais sur l'utilisateur », « Qui tu es » ou l'Identité. Il va jusqu'à la première ligne vide. Aucune migration.
- **Envoi.** Le texte sous le titre part en entier dans le noyau, juste après la Manière de parler, sous `## COMMENT TU RÉPONDS`. Il n'est envoyé qu'une fois et sort de son champ.
- **Place.** Le noyau et la limite de contexte grandissent exactement de la taille du bloc. Toutes les autres sections gardent la place qu'elles avaient.
- **Au-delà de 900 caractères.** Le bloc n'est pas envoyé à part et reste lu comme le reste de son champ. L'alerte `reply_block_too_long` tombe.
- **Aperçu.** « Voir ce que reçoit le personnage » dit si le bloc est absent, envoyé en entier, ou trop long (en rouge).
- **Mesure sur 605 questions réelles** (468 à Max, 137 à Emma, depuis le 19 novembre, trois sandboxes) :
  - bloc envoyé à chaque tour ;
  - prompt + 882 caractères pour Max, + 909 pour Emma (+ 5 à 6 %) ;
  - faits établis, cadre, directive, état, mémoire et canon identiques à chaque tour ;
  - sans bloc, prompt identique à `main` sur les 605 questions.
- [Relevé](eval/cadre_appel_lot2_mesures_20261128.md).
- **Texte proposé pour Max et Emma**, fait seulement de limites déjà écrites, sans `[END_CALL]` ni « allusion sentimentale » : [proposition](proposition_bloc_comment_tu_reponds.md). Ulrich le colle dans Notion ; ensuite, synchronisation et contrôle dans l'aperçu.
- **Constaté, non corrigé.** La mémoire est dédoublonnée contre les mots du noyau entier. Un mot banal ajouté à la fiche peut retirer une phrase de mémoire. Avec « l'utilisateur » dans le bloc, c'était le cas dans 17 tours de Max ; le texte proposé l'évite. À reprendre si cela gêne la Bible.

### Bible des réponses

But : interdire les réponses qui sonnent « IA », **et dire quoi faire à la place**, selon le contexte et les enjeux. Un cas tient en cinq points :

1. **Contexte** : moment de l'appel, parole de l'interlocuteur, enjeu.
2. **Réponse refusée**, tirée d'un vrai appel.
3. **Pourquoi** elle sonne faux.
4. **Principe** à suivre à la place.
5. **Deux ou trois bonnes réponses très différentes**.

Répartition : l'agent prépare la matière depuis les appels (tics, fréquence, exemples réels) ; Ulrich écrit le « pourquoi » et le « à la place ».

Contre le perroquet, proposition à tester, non approuvée dans le détail :

- les **principes**, courts et mis à jour comme un skill, vont au personnage ;
- les **exemples** servent d'abord à vérifier : mêmes questions rejouées avant et après, tics comptés ;
- seulement si les principes ne suffisent pas : un ou deux exemples choisis selon le contexte, avec contrôle de recopie.

Ouvert, à décider au début de la Bible : où vivent les principes (bloc du lot 2, Manière de parler, autre) et ce qui est commun aux deux personnages ou propre à chacun. La Bible entière ne tiendra pas dans le bloc.

#### Lot 1 — matière (fait le 28 novembre, documentation seulement)

Relevé en lecture seule : 433 répliques (Max 365, Emma 68) et 62 ouvertures, 49 appels depuis le 19 novembre sur les trois sandboxes. Repérage par mots, approximatif, règles écrites dans la [matière](bible_reponses_matiere.md).

| Tic | Max | Emma |
|---|---|---|
| Aveu d'impuissance dans la dernière phrase | 42 % | 44 % |
| — dont gabarit « Et… je ne sais pas » | 18 % | 21 % |
| Points de suspension | 86 % | 84 % |
| Récitation du canon (3 repères non demandés) | 21 % | 29 % |
| « Oui » / « Tu as raison » en tête | 18 % | 37 % |
| Émotion nommée | 13 % | 16 % |
| Reformulation | 6 % | 4 % |
| Prudence affichée (« sans inventer ») | 2 % | 12 % |
| Méta, relance réflexe | ≈ 1 % | 0 % |

- 15 % des répliques reprennent une phrase déjà dite dans le même appel.
- L'approbation monte à 75 % sur une demande de passage et à 56 % sur une contradiction ; l'émotion à 40 % quand on demande comment il ou elle se sent.
- La relance réflexe n'existe presque que dans les phrases fixes du code (ouvertures, refus de passage, [characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts)).
- **Niveau de fiche** : le corpus vaut pour « Actuel », l'ancien défaut. « Fiche entière » est le défaut depuis la PR #327 (28 novembre, 20 h 57 UTC), sans appel joué depuis ; avant, un seul appel à ce niveau (`9d8b42a5`, Max).
- 20 cas en cinq points, « Pourquoi », « Principe » et « Bonnes réponses » vides pour Ulrich ; 30 questions de contrôle réelles (18 Max, 12 Emma), rien joué contre un modèle ; 4 décisions ouvertes.
- Tâche Notion (Gamilab) : [Bible des réponses](https://app.notion.com/p/42662322e59581b2b7eed9c856e02061), avec la page Matière où Ulrich et Romed écrivent.

#### Suite retenue (28 novembre, décision d'Ulrich)

Deux natures de tics : **structurels** (répétition, gabarit d'accroche, récitation, prudence affichée, phrases fixes), corrigés à la source dans le code et mesurés ; **de langage** (« je ne sais pas », « Oui » en tête, suspension), traités par des principes qui disent quoi faire, pas par des mots interdits. Une boucle continue plutôt qu'un correctif unique : repérer, classer, écrire ou affiner un principe, mesurer, garder ou retirer.

| Ordre | Lot | Qui |
|---|---|---|
| 1 | **Outil de mesure des tics** : module, script `eval:tics`, mesure des appels et des 30 questions de contrôle, rapports consignés ([reprise](prompt_reprise_bible_reponses_outil_mesure_lot_1.md)) — **livré** (voir plus bas), contrôle « avant » fait le 29 novembre | agent, lot de code |
| 2 | Correctifs structurels, chacun mesuré avant et après ([reprise](prompt_reprise_bible_reponses_correctifs_structurels_lot_1.md)) — **lot 1 livré le 29 novembre** (voir plus bas) ; lot 2 : mesure sur appels réels ([reprise](prompt_reprise_bible_reponses_correctifs_structurels_lot_2.md)) | agent, sur décision d'Ulrich |
| 2a | Pourquoi, principe et bonnes réponses écrits dans la page Matière de Notion, en plusieurs fois, sans agent | Ulrich et Romed, en parallèle |
| 2b | Décisions ouvertes, liste et emplacement des principes, mesure ([reprise](prompt_reprise_bible_reponses_lot_2.md)) | agent avec Ulrich, quand 2a est assez avancé |

Un seul agent de code à la fois : le questionnaire et ces lots se suivent ; le travail 2a avance à tout moment.

#### Outil de mesure des tics, lot 1 (livré le 28 novembre, code)

- Module pur [`src/services/replyTics.ts`](../src/services/replyTics.ts), version des règles `REPLY_TICS_VERSION` (`2026-11-28.1`) : les 12 tics de la matière, détectés sur une réplique à partir de sa question et des répliques précédentes de l'appel ; agrégats par personnage, moment de l'appel (tours 1-2, 3-6, 7+, en paroles du joueur) et type de question ; ouvertures à part ; comparaison avant / après avec seuil de bruit (moins de 3 répliques sur le plus petit corpus). Tests : les 20 cas de la matière et des faux positifs connus documentés.
- `npm run eval:tics` (sandboxes seulement, lecture seule) :
  - mode appels (`--envs`, `--since`, `--until`, `--character`), texte entendu, niveau de fiche attribué à chaque appel (réglage enregistré avant l'appel, sinon défaut d'alors ; incertain si le réglage a changé après l'appel ou si l'appel suit le défaut « Fiche entière ») ;
  - mode contrôle : 30 questions versionnées ([ticsControlQuestions.json](../scripts/eval-judge/ticsControlQuestions.json), session et tour) rejouées en tour isolé avec l'historique réel entendu, chaîne réelle (`processPRD4Turn`, RAG réel, `proxy-llm`), Game Master coupé, sans mémoire structurée, N passages ; `--dry-run` par défaut, appels seulement avec `--confirm-cost --max-cost-usd` ;
  - `--baseline` compare deux mesures (recompte la référence si la version des règles diffère) ; `--from-raw` recompte une mesure enregistrée sans base.
- Consignation : sortie brute dans `output/eval-judge/` (non versionnée), résumé dans `docs/eval/tics_<date>_<mode>.md`.
- **Première mesure, appels** ([rapport](eval/tics_20261128_appels.md)) : même corpus que la matière (433 répliques, 62 ouvertures, 49 appels, tours 72 / 135 / 226). Identiques : suspension, approbation, accusé, méta, relance. À 1 ou 2 près : aveu 154 / 29, gabarit 69 / 13. Écarts expliqués : récitation 44 / 14 au lieu de 75 / 20 (l'ancien comptage prenait « avant » pour « Ava » ; la citation du cas 8 n'a que deux repères), répétition 57 au lieu de 67 (découpage des mots), types de question (classement de l'ancien script perdu). Aucun appel joué depuis la PR #327.
- **Mesure de contrôle « avant » : faite le 29 novembre**, sur accord d'Ulrich (annoncé ≈ 0,29 $, plafond 0,40 $, coût réel 0,149 $) : 60 répliques en « Fiche entière » sur `sandbox-ulrich`. Aveu en fin 28 % (Max) / 54 % (Emma), gabarit 8 % / 25 %, suspension 94 % / 88 %, approbation en tête 11 % / 33 %, répétition 13 %. [Rapport](eval/tics_20261129_controle.md) ; sortie brute versionnée, référence `--baseline` des correctifs : [tics_20261129_controle_avant.json](eval/tics_20261129_controle_avant.json).
- Correctif d'outil : un recompte `--from-raw` garde le mode de la mesure lue, et le rapport dit « aucune ouverture » au lieu d'un tableau vide.

#### Correctifs structurels des tics, lot 1 (livré le 29 novembre, code)

Ordre choisi par Ulrich : 1, 2, 3. Mesures sur accord d'Ulrich, 60 répliques en « Fiche entière » sur `sandbox-ulrich`, comparées à la [référence « avant »](eval/tics_20261129_controle_avant.json) ; règles `2026-11-28.1`, repérage par mots approximatif.

| Tic (sur 36 Max / 24 Emma) | Avant | Après 1 | Après 1 + 2 |
|---|---|---|---|
| Gabarit d'accroche, Max / Emma | 3 / 6 | 4 / 4 | 3 / 2 |
| Aveu en fin, Max / Emma | 10 / 13 | 15 / 12 | **19** / 9 |
| Suspension, Max / Emma | 34 / 21 | 25 / 17 | 24 / 14 |
| Récitation, Max / Emma | 11 / 6 | 11 / 6 | 5 / 3 |
| Répétition, les deux | 8 | 3 | 7 |
| Coût réel | 0,149 $ | 0,149 $ | 0,139 $ |

1. **Gabarit d'accroche** ([responseHook.ts](../src/agents/responseHook.ts)) : les trois phrases modèles sont retirées. Gabarit dans le bruit ; suspension en baisse (le modèle contenait « … ») ; aucune des deux autres phrases modèles n'est devenue figée ; aveu en fin de Max en hausse. Les fins « je ne sais pas comment lui parler » restent : tic de langage, lot 2a. [Rapport](eval/tics_20261129_controle_apres_gabarit.md).
2. **Déjà dit** ([alreadySaid.ts](../src/services/alreadySaid.ts)) : le personnage ne voit que 8 à 10 messages récents ; ses phrases entendues de l'appel arrivent dans une section du prompt `optimized_v3` (pas les variantes legacy / rich). Répétition dans le bruit : les répétitions des questions de contrôle sont des reprises banales (« elle est dans la cuisine ») et le contrôle n'a presque pas d'appel long ; le cas du fusil ne revient plus. Récitation en baisse, effet non démontré. [Rapport](eval/tics_20261129_controle_apres_deja_dit.md).
3. **Phrases fixes** ([characterConversationContinuity.ts](../src/services/characterConversationContinuity.ts)) : textes [proposés](proposition_phrases_fixes_tics.md) et validés par Ulrich. Sur les 62 ouvertures réelles, à fréquence égale : questions en fin de Max 28 → 10 (il reste la première réplique enregistrée d'un autre sandbox, hors code), suspension d'Emma 12 → environ 5. Le contrôle ne rejoue pas les ouvertures : effet à voir sur appels réels.

#### Correctifs structurels des tics, lot 2 (30 novembre, mesure sur appels réels, documentaire)

5 appels joués sur `sandbox-ulrich` depuis le lot 1 (deux appels longs de Max, un passage Max → Emma), variante `optimized_v3` lue en base. Ouvertures de Max terminées par une question 0 sur 12 (référence 28 sur 50) : correctif 3 confirmé. Répétition 2 sur 28 et aveu en fin de Max 13 sur 28 (46 %, référence 42 %) : dans le bruit, la hausse du contrôle n'est pas retrouvée. Recommandation : garder les trois correctifs, aucun code. Signalés hors lot : formule de première réplique « … je ne sais pas comment lui parler » (fiche, lot 2a) ; vouvoiement après « Je vous écoute. » (préexistant). Petit corpus. [Rapport](eval/tics_20261130_appels.md). Suite : lot 2b ([reprise](prompt_reprise_bible_reponses_lot_2.md)).

## Plus tard : raccrocher

Si Ulrich le veut : avertissement puis fin de ligne, traitée par l'application, Game Master aligné. La fiche demande de raccrocher à la première « allusion sentimentale » : formule à resserrer avant de la rendre active, l'appel parlant de l'amour entre Max et Emma.
