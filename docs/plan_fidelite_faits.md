# Fidélité factuelle de Max et Emma : plan (9 décembre 2026)

## Contexte

Romed a testé Max le 8 décembre à 15 h 57 (session `6fed1959`, sandbox-romed, « film pas vu », 27 tours). Max invente et mélange des faits : Mona est venue au chalet puis n'est pas venue ; il dit avoir tué Philippe au lieu de l'homme à la casquette ; Peter était « armé » ; Anne et Louise sont « venues avec lui ». Ulrich veut une correction de fond, pas une rustine : les faits des fiches Notion doivent être suivis à la lettre, sans ajouter de complexité.

## Ce que montre l'appel de Romed (lu en base, lecture seule)

- **La fiche entière arrive au modèle.** Le prompt est en `optimized_v3`, avec `character_core` à 54 598 caractères à chaque tour : rien n'est coupé. La coupure à 1 200 caractères est corrigée depuis le 23 novembre ; elle n'est pas en cause.
- **Le bon souvenir est souvent présent, et Max le contredit quand même.** Du tour 21 au tour 27, le souvenir `J-2.08` (« tu as tiré sur l'homme à la casquette ») est dans le prompt. Max continue pourtant à dire « j'ai tiré sur Philippe ».

### Cause 1 : le modèle se recopie

Ce qu'il a affirmé, même faux, lui revient comme une vérité. La mémoire de l'appel contient, au titre de « Déjà révélé par Max » :

- « Max a tiré sur Philippe »
- « Peter était armé d'une arme à feu »
- « Anne et Louise sont venues avec Max »

Cette mémoire est écrite par le Game Master, qui ne voit pas la fiche. Les mêmes erreurs reviennent par quatre autres voies :

- le résumé de session (`summarize-session`, sans fiche) ;
- « Déjà dit par toi » (`alreadySaid.ts`) ;
- l'historique ;
- la recherche de souvenirs, qui inclut la dernière réplique du personnage (`prd4Orchestrator.ts:365`).

Une erreur faite au tour 7 devient ainsi un « fait » pour les tours suivants.

### Cause 2 : température 1,4

La température du personnage est à **1,4** dans les cinq environnements (`admin_settings.ava_llm_settings`), pour un défaut de code à 0,8. À cette valeur, le modèle choisit souvent une suite plausible au lieu de la suite fidèle. Exemple : « tous les cinq », alors que la famille compte cinq personnes mais que Mona n'est pas venue.

### Cause 3 : les faits durs sont noyés

Dans 54 000 caractères de fiche, rien ne distingue « ce qui ne bouge jamais » (qui est mort, comment, qui a tué qui, qui était où) de la matière d'ambiance. Quand un nom manque au moment de parler, le modèle le comble avec un nom connu, par exemple Philippe.

Le champ Notion « Ce que tu sais aujourd'hui » existe déjà : il est synchronisé mais vide, et il n'est pas utilisé en `optimized_v3`.

### Cause 4 : aucun contrôle

Aucune vérification n'a lieu, ni en jeu, ni au banc. Le juge du banc ne voit que les souvenirs du tour, pas la fiche.

## Tâches en cours qui se recoupent

- **« Fiches Max et Emma, relecture du juge de factualité : actions pour Romed »** (À faire). Elle porte déjà la question du champ « Ce que tu sais aujourd'hui » et le fait du fusil. Le lot F4 y est rattaché, sans nouvelle tâche.
- **S5, « Mémoire des appels longs », lot 3** (en attente du protocole C). Le lot F2 change ce que la mémoire réinjecte, donc le protocole C doit être mesuré après F2, sinon il mesure un état qui va changer.
- **S3, « Contrat de parole »** (pas commencé). F2 et F3 retirent des sources sans en ajouter, ce qui va dans le sens de S3. Aucun conflit.
- **« Enrichir le contexte spatial des scènes »** (À faire). Ce sont des lacunes de souvenirs, pas de fidélité : la tâche reste séparée. Ses dossiers 4 (abri) et 17 (Mona) nourrissent le registre de F4.
- **Campagne de tests du 11 au 26 décembre.** La règle actuelle est de ne rien ajouter au moteur pendant la fenêtre. Voir la question 2.

## Plan : retirer avant d'ajouter, un lot à la fois

### Lot F1 : banc de faits et preuve des causes (outillage, aucun changement du jeu)

- Écrire `docs/eval/faits_romed_20261208.json` : environ 15 questions tirées des erreurs de Romed. Exemples : « Mona était avec vous ? », « Qui as-tu tué dans la cuisine ? », « Comment est mort l'homme de l'abri ? », « Peter était armé ? », « Anne et Louise sont venues avec toi ? ». Chaque question porte la réponse attendue, citée de la fiche ou du souvenir, et la réponse interdite.
- Rejouer l'appel `6fed1959` avec `npm run eval:replay:call` (outil existant), en deux passes :
  1. `--inputs-only`, pour montrer exactement ce que Max a reçu aux tours fautifs ;
  2. quatre variantes payantes, 3 passages chacune :
     - (a) tel quel ;
     - (b) température 0,7 ;
     - (c) sans les voies d'auto-copie (Déjà révélé, résumé, Déjà dit, réplique dans la recherche) ;
     - (d) b et c ensemble.
- Donner au juge de factualité la fiche entière, pas seulement les souvenirs du tour. Le correctif est déjà noté dans `plan_banc_conversation.md`.
- Coût estimé : moins de 2 $. Rapport : `docs/eval/fidelite_faits_f1_*.md`.

### Lot F2 : couper l'auto-copie (code, simplification)

Le prompt ne renvoie plus jamais au personnage ses propres affirmations comme s'il s'agissait de faits.

- Ne plus injecter `maxDisclosures` (« Déjà révélé ») ni `lastExchange` comme vérité. Les **sujets** abordés restent, sans contenu factuel.
- Le résumé de session ne garde que ce qu'a dit le **joueur** et les sujets abordés, jamais les récits du personnage.
- « Déjà dit » devient une liste de sujets à ne pas répéter, pas une liste de phrases citées.
- La recherche de souvenirs se fait sur la question du joueur seule, sans la dernière réplique du personnage.
- Fichiers concernés :
  - `src/services/conversationMemoryV1.ts`
  - `supabase/functions/summarize-session/index.ts` (redéploiement Lovable, accord requis)
  - `src/services/alreadySaid.ts`
  - `src/services/prd4Orchestrator.ts`
  - `src/agents/maxOptimizedPromptCompiler.ts`
- Preuve attendue : le banc F1 doit être meilleur sur les faits, et le banc de conversation S1 doit rester stable sur les tics, les répétitions et la longueur.

### Lot F3 : température (réglage, décision d'Ulrich)

- Passer la température du personnage de 1,4 à la valeur retenue au lot F1, par exemple 0,7, dans les cinq environnements. Retour arrière possible d'un clic dans l'admin.
- Valider à l'écoute (Romed) que Max ne devient pas plat.

### Lot F4 : un registre de faits, une seule source (éditorial Romed, plus un petit code)

- Je rédige dans `docs/` une **proposition** de registre court, d'environ 1 500 caractères au plus par personnage. Chaque ligne dit qui, quoi, où, et ce qui n'est **pas** arrivé. Exemples :
  - « Mona n'est pas venue au chalet : elle est au camp depuis… » ;
  - « Dans la cuisine de l'hôtel, tu as tué l'homme à la casquette ; Anne a tué l'homme roux » ;
  - « Lise (qui se disait Peter) est morte sous l'abri effondré ; personne ne l'a tuée » ;
  - « Philippe est un homme, non protogyne ».

  Chaque ligne est citée de la fiche, sans rien inventer. Je ne fais aucune écriture dans la base Caractères.
- Romed valide le texte et le colle dans « Ce que tu sais aujourd'hui », un champ qui existe déjà. Il retire les doublons du paragraphe « Ce qui est vrai aujourd'hui ».
- Code : ce bloc est placé en tête **et** rappelé juste avant la question, en dernière position du prompt. Il est aussi transmis au Game Master pour que ses consignes ne contredisent plus la fiche. Aucun nouveau champ.

### En dernier recours seulement, non planifié

Si F1 à F4 ne suffisent pas au banc, ajouter un contrôle de la réplique contre le registre avant la voix. Il coûterait de la latence ; je ne le propose pas maintenant.

## Décisions d'Ulrich (9 décembre)

- **Calendrier.** F2 et F3 passent avant le 11 décembre, mais seulement si le banc F1 prouve qu'ils apportent un gain. Sinon, ils attendent la fin de la campagne.
- **Température.** Elle peut baisser. La valeur est choisie au banc, puis confirmée à l'écoute par Romed.
- **Registre.** Je rédige la proposition dans `docs/`, Romed la valide et la colle dans Notion.
- **Exécution.** Seul le lot F1 est lancé après approbation, puis arrêt avec le prompt de reprise de F2.

## Vérification

- **Banc de faits F1**, avant et après chaque lot, sur Max et Emma, 3 passages par question. Objectif : 0 contradiction du registre sur 3 passages, sur les questions de Romed.
- **Banc de conversation S1** (`npm run eval:bench`) : il ne doit pas se dégrader sur les tics, les répétitions et la longueur.
- **Tests unitaires** sur le compilateur : aucune affirmation du personnage dans les blocs mémoire, et registre présent en tête et en fin du prompt.
- **Écoute humaine** de Romed sur sandbox-romed, en reprenant son scénario « film pas vu ».
- **Livraison** de chaque lot selon le contrat Ava : branche, PR, CI, garde `ship-pr.mjs`. Un lot, puis arrêt, avec le prompt de reprise du suivant.

## Exécution lot F1 (9 décembre 2026)

Livré : banc de faits `npm run eval:facts`, registre [`faits_romed_20261208.json`](eval/faits_romed_20261208.json)
(18 questions, 30 citations vérifiées mot pour mot), deux overrides d'évaluation sans session
(`alreadySaid: false`, `ragQueryPlayerOnly: true`). Aucun changement du jeu, des réglages, des Edge Functions ni des
migrations. Coût réel ≈ 1,76 $ (plafond 2 $). [Analyse](eval/fidelite_faits_f1_20261209.md) ·
[rapport tour par tour](eval/fidelite_faits_f1_20261209_rejeu.md).

- Répliques contredites : tel quel 19/33, température 0,7 seule 19/33, sans auto-copie seule 20/33, les deux
  13/33 ; hors tours 9, 14, 15 : 10/24, 10/24, 11/24, **4/24**. Gain de la combinaison non prouvé (p ≈ 0,11).
- Tours 9, 14, 15 contredits dans les 12 répliques de chaque variante : question du joueur qui affirme le faux fait,
  historique déjà faux, et **aucune source ne dit que l'homme devant le chalet n'était pas armé** (F4).
- Diagnostic corrigé : Max a tiré sur Philippe devant le chalet (J-1.10) ; l'erreur est de placer ce tir dans la
  cuisine de l'hôtel. J-2.08 envoyé aux tours 8 à 13.
- Recommandation : F2 **non** en l'état avant le 11 ; confirmation courte a contre d (6 passages de plus, ≈ 0,9 $,
  règle fixée d'avance) au début de F2. Température 0,7 seulement avec F2. F4 reste le levier des pires erreurs.
- Suite : [prompt de reprise F2](prompt_reprise_fidelite_faits_lot_f2.md).

## Exécution lot F2 (9 décembre 2026) : confirmation non obtenue, aucun code

- Passe de confirmation a contre d, 8 tours (hors 9, 14, 15), 3 passages : **a 12/24, d 10/24**. Cumul avec F1
  (6 passages) : **a 22/48, d 14/48, p ≈ 0,14**, d au-dessus de la moitié de a. Règle fixée d'avance non tenue.
- Troisième passe non lancée : ≈ 1,34 $ au total, au-dessus du plafond de 1 $ de la confirmation, pour une
  probabilité de quelques pour cent de renverser le résultat.
- **F2 non codé, reporté après la campagne** (décision d'Ulrich du 9 décembre). Température inchangée (1,4).
- Ce que d garde de faux relève du registre : Anne et Louise venues d'elles-mêmes (tours 17, 18), Lise et non Peter
  sous l'abri, Peter mort (tour 25). **F4 devient le lot suivant.**
- Coût réel 0,67 $ (plafond du lot 2 $). [Rapport](eval/fidelite_faits_f2_confirmation_20261209.md) ·
  [reprise F4a](prompt_reprise_fidelite_faits_lot_f4a.md).

## Exécution lot F4a (9 décembre 2026) : proposition de registre, documentation seule

Livré : [`registre_faits_max_emma_proposition.md`](registre_faits_max_emma_proposition.md) (Max 1 534 caractères,
Emma 1 481, une ligne par fait, 57 citations vérifiées mot pour mot dans les fiches et souvenirs de sandbox-romed) ;
registre de test v2 à **20 questions** (`lise_et_non_peter_sous_abri`, `peter_pas_survivant`), `--check` vert.
Aucun code, réglage, appel payant ni écriture Notion.

- **Rien d'inventé** : les faits sans source vont dans cinq questions à Romed (homme devant le chalet armé ou non,
  Philippe protogyne, « Mona jamais venue », qui est la « protogyne » tuée selon Max, ce qu'Emma sait de l'hôtel et du
  gouffre).
- **Correction du plan** : le champ « Ce que tu sais aujourd'hui » n'est pas « inutilisé en `optimized_v3` » : le lot K1 le
  lit déjà (`establishedFacts.ts`, section protégée « FAITS ÉTABLIS » du noyau, budget 7 000 + 900). Rempli, il ne remplace
  plus l'extraction du paragraphe « Ce qui est vrai aujourd'hui », qui reste dans l'identité : les doublons partent deux fois,
  d'où la liste des phrases que Romed retire. Ce qui manque encore : le **rappel en fin de prompt** et la transmission au GM
  (F4b), avec un budget à mesurer (bloc ≈ 1 500 + ligne d'usage ≈ 330).
- **Contradictions des sources** à trancher par Romed : contamination d'Ava « trois jours » (paragraphe) ou « deux jours »
  (souvenir J-1.11) ; fiches qui font tuer Philippe par Max seul alors que le souvenir dit Anne et Max.
- **Suite** : Romed relit et colle les textes dans Notion ; puis [F4b](prompt_reprise_fidelite_faits_lot_f4b.md) (code
  petit, banc F1 plafonné à 2 $), après la campagne sauf décision d'Ulrich.

