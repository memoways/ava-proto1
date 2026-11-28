# Plan — Compression de la fiche personnage

Statut au 28 novembre 2026 : **lot 1 livré, banc avec le modèle fait aux trois niveaux, limite de `proxy-llm` relevée à 120 000 caractères et publiée** (décision d'Ulrich) ; lot 2 qualité à faire ([reprise lot 2](prompt_reprise_compression_fiche_lot_2.md)).

## Demande

Ulrich découvre que Max et Emma ne reçoivent qu'environ 15 % de leur fiche Notion à chaque réplique. Pour lui, tout ce qui est écrit dans Notion et synchronisé doit servir.

Il veut :

- vérifier que l'application a bien tout le texte de Notion ;
- pouvoir réduire la compression, voire la couper, depuis le back-office, sans créer de nouvelle version ;
- comparer ensuite réactivité, coût et qualité des réponses.

## Constat (mesuré le 28 novembre, `optimized_v3`, fiches de sandbox-ulrich)

| | Max | Emma |
|---|---|---|
| Fiche synchronisée, tous champs | 54 027 car. | 52 072 car. |
| Noyau envoyé à chaque tour (médiane) | 7 249 car. | 7 151 car. |
| Canon trié envoyé en plus (médiane) | 636 car. | 743 car. |
| Prompt système complet (médiane, 605 questions) | 16 498 car. | 15 306 car. |

Taille des champs (Max) :

| Champ | Taille |
|---|---|
| Timeline | 13 206 |
| Références intellectuelles | 8 489 |
| Dynamique de la conversation | 7 756 |
| Ce que tu sais sur l'utilisateur | 5 622 |
| Sujets sensibles | 4 983 |
| Ce que tu ne fais jamais | 4 111 |
| Identité fondamentale | 4 033 |
| Manière de parler | 2 793 |
| Qui tu es | 2 284 |
| Présent | 750 |

**Comment le tri marche aujourd'hui.** Ni le Game Master ni une recherche sémantique ne trient. Le compilateur (`selectStaticUnits` dans [maxOptimizedPromptCompiler.ts](../src/agents/maxOptimizedPromptCompiler.ts)) envoie toujours le présent, les faits établis, le moteur, la Manière de parler et « Ce que tu cherches dans cet appel ». Pour le reste, il compte les mots communs entre la question (plus la mémoire) et chaque morceau de la fiche, dans environ 650 caractères.

Conséquence : une consigne valable pour tout l'appel (« tu te fermes si… », « une question hors sujet te déroute ») ne partage aucun mot avec les questions et ne passe presque jamais ([diagnostic, lot 1 du cadre de l'appel](plan_cadre_appel.md)). Seuls les souvenirs (recherche `query-rag`) font revenir une partie de la Timeline.

## Décisions d'Ulrich (28 novembre)

- **Trois niveaux par nature de texte**, pas un pourcentage : monter le pourcentage avec le même tri ferait passer plus de morceaux, mais pas les bons.
- **Réglage par personnage**, dans Réglages personnages, enregistré par sandbox, sans nouvelle version d'orchestration ni du Game Master, effet au prochain appel.
- Le bloc « Comment tu réponds » (lot 2 du cadre de l'appel) **n'est pas à coller** : il devient inutile dès le niveau « Consignes entières ». Le code reste, inactif sans bloc.
- La Bible des réponses attend la fin de ce chantier. Elle sera écrite sur un personnage qui reçoit sa fiche.

## Les trois niveaux

| Niveau | Envoyé en entier | Trié selon la question | Part de la fiche (Max, estimée) |
|---|---|---|---|
| **Actuel** (défaut) | présent, faits établis, moteur, Manière de parler, « Ce que tu cherches » | tout le reste, ≈ 650 car. | ≈ 15 % |
| **Consignes entières** | en plus : Identité fondamentale, Qui tu es, Dynamique, Ce que tu ne fais jamais, Ce que tu sais sur l'utilisateur | Timeline, Sujets sensibles, Références (et souvenirs) | ≈ 50 % |
| **Fiche entière** | tous les champs | rien | 100 % |

Principes :

- Les souvenirs restent en plus, sans doublon avec ce qui est déjà envoyé.
- Mémoire, cadre, directive relationnelle, état et parole du tour gardent leur place.
- Sur le niveau Actuel, le prompt reste identique à aujourd'hui (vérifié par rejeu).
- Le texte fixe va en tête du prompt, pour profiter de la mise en cache par le fournisseur.

## Lots

1. **Lot 1 : vérifier, régler, mesurer sans modèle.**
   - Notion et l'application ont-elles le même texte, champ par champ ?
   - Réglage à trois niveaux par personnage, et aperçu « Voir ce que reçoit le personnage » par niveau.
   - Rejeu des 605 questions : taille du prompt et place de chaque section par niveau.
   - Si Ulrich donne son accord sur le coût annoncé : un petit banc avec le modèle sur sandbox-ulrich (délai de la première phrase, part en cache, coût).
2. **Lot 2 : qualité.**
   - Juge automatique sur un même jeu de questions, à chaque niveau : respect des limites, hors-sujet, tests, approbation, faits.
   - Appels de recette d'Ulrich.
   - Décision du niveau par défaut : **« Fiche entière »** (28 novembre).
3. **Ensuite :** reprise de la [Bible des réponses](plan_cadre_appel.md#bible-des-réponses) sur le niveau retenu.

## Lot 1 — livré le 28 novembre (mesure sans modèle)

### Notion et l'application ont le même texte

Pages Max et Emma lues dans Notion Gamilab (lecture seule), comparées champ par champ à `character_prompts` de sandbox-ulrich, sandbox-romed et sandbox-benoit :

- les 9 champs synchronisés sont **identiques mot pour mot** dans les trois sandboxes ;
- les retours à la ligne sont gardés ; seul le gras de Notion est perdu (les sous-titres deviennent des lignes simples), sans effet pour le personnage ;
- « Ce que tu sais aujourd'hui » est vide dans Notion comme dans l'application ;
- le corps de page (≈ 114 000 caractères par personnage) n'entre pas dans la fiche : il alimente les souvenirs (`query-rag`).

Aucune correction de synchronisation n'est nécessaire.

### Ce qui est codé

- Réglage **« Fiche envoyée »** par personnage dans Admin › Réglages personnages, enregistré par environnement dans `admin_settings` (clé `ava_character_sheet_compression`, sans migration), lu une fois à la préparation de l'appel ; noté dans la trace du tour (`budget.sheetCompression` : niveau, champs entiers, place).
- Dans `optimized_v3` ([maxOptimizedPromptCompiler.ts](../src/agents/maxOptimizedPromptCompiler.ts), niveaux dans [sheetCompression.ts](../src/agents/sheetCompression.ts)) :
  - les champs du niveau partent **en entier dans le noyau**, en tête du prompt, dans l'ordre de la fiche, sans ce que portent déjà les sections protégées ;
  - noyau et limite de contexte grandissent exactement de leur taille ;
  - au-dessus d'« Actuel », la Manière de parler ne cède plus de paragraphes aux faits établis ;
  - les sections du tour (mémoire, cadre, directive, état, parole) ne sont plus dédoublonnées contre les champs entiers ni contre le noyau entier (un texte aussi long contient presque tous les mots et faisait tomber des phrases au hasard) ; les souvenirs restent dédoublonnés contre toute la fiche envoyée, mais seulement sur un passage recopié (cinq mots de suite).
- « Voir ce que reçoit le personnage » montre le niveau choisi, la taille du prompt et la part de la fiche envoyée, champ par champ.
- Rejeu généralisé : `npm run eval:replay:compression` (reconstitution des tours dans `scripts/eval-judge/turnReplay.ts`, partagée avec `eval:replay:reply-block`).

### Mesure (605 questions réelles depuis le 19 novembre, sans modèle, sans souvenirs)

| | Actuel | Consignes entières | Fiche entière |
|---|---|---|---|
| Prompt médian Max (p90) | 16 498 (17 192) | 37 436 (38 092) | 63 522 (64 225) |
| Prompt médian Emma (p90) | 15 306 (16 438) | 38 171 (39 184) | 60 445 (61 485) |
| Part de la fiche, Max / Emma | 14 % / 14 % | 52 % / 57 % | 100 % / 100 % |
| Sections évincées | 0 | 0 | 0 |
| Alertes | Emma 14 (`canon_squeezed`) | 0 | 0 |

- **Niveau Actuel identique à `main`** : même empreinte du prompt sur 605 questions sur 605 (rejeu avec le compilateur de `main`).
- Mémoire : plus complète aux niveaux supérieurs (151 tours de Max, 77 d'Emma gardent une phrase qu'« Actuel » retirait à tort comme doublon). Aucune phrase perdue ; un seul cas chez Emma (« Mona est dans un camp ») est un vrai doublon, déjà envoyé dans le canon.
- Le défaut de doublon à tort reste en « Actuel » (prompt inchangé par décision) ; il ne grossit pas avec le noyau.
- Part de la fiche en « Actuel », champ par champ (médiane, Max) : présent 100 %, Manière de parler 90 %, Identité 36 %, Dynamique 25 %, Sujets sensibles 8 %, Ce que tu ne fais jamais 4 %, Timeline 2 %, Qui tu es et Références 0 %.

### Pas fait dans ce lot

- Banc avec le modèle (délai de la première phrase, part en cache, coût) : il attend l'accord d'Ulrich sur le coût, au début du lot 2.
- Aucun réglage enregistré, aucun appel réel, écran non regardé dans l'aperçu Lovable.

## Banc avec le modèle (28 novembre, accord d'Ulrich, 0,09 $ dépensés)

`npm run eval:llm-latency -- --sheet-compression <niveau>` compile les prompts réels du corpus du juge au niveau choisi (en mémoire, sans réglage enregistré), puis les joue en flux par `proxy-llm`, comme en jeu (`gpt-5.6-luna`, routage par latence, Amazon Bedrock). 19 questions (10 Max, 9 Emma) × 3 niveaux, deux passages, sandbox-ulrich, 115 appels.

| | Actuel | Consignes entières | Fiche entière |
|---|---|---|---|
| Jetons envoyés (médiane) | ≈ 5 000 | ≈ 10 000 (Max) / 10 500 (Emma) | ≈ 17 100 |
| Première phrase, 1er passage (médiane) | 735 ms | 782 ms | 1 097 ms |
| Premier jeton, 1er passage (médiane) | 506 ms | 588 ms | 917 ms |
| Coût par réplique, sans cache | 0,0013 $ | 0,0027 $ | 0,0042 $ |
| Coût par réplique, prompt identique rejoué | 0,0002 $ | 0,0003 $ | 0,0005 $ |
| Appel de 30 répliques, sans cache | ≈ 0,04 $ | ≈ 0,08 $ | ≈ 0,13 $ |

- **« Consignes entières » ne ralentit presque pas** : + 47 ms sur la première phrase, + 82 ms sur le premier jeton, dans le bruit d'un appel à l'autre.
- **Coût doublé** sans cache : ≈ 0,08 $ par appel de 30 répliques au lieu de ≈ 0,04 $.
- **Le cache ne sert qu'au même prompt rejoué** (2e passage : presque tout en cache, coût divisé par 8). D'une question à l'autre, il ne s'active pas, même avec 33 500 caractères de tête commune (0 appel sur 19 au 1er passage, 1 sur 19 en « Actuel »). Les 420 répliques jouées ces 10 jours n'ont jamais eu de cache. En jeu, il faut donc compter le coût sans cache.
- **« Fiche entière » est refusée par `proxy-llm`** : la fonction refuse tout message de plus de 60 000 caractères (`messages payload too large`, [proxy-llm](../supabase/functions/proxy-llm/index.ts)), et le prompt fait 63 000 à 67 000 caractères. 38 appels sur 38 refusés, non facturés. En jeu, ce niveau ferait répondre le personnage par la réplique de secours. Aucun niveau n'étant enregistré, aucun appel réel n'est touché.

« Fiche entière » mesurée après la publication de la limite relevée (39 appels, 0,09 $, aucun refus) : **+ 360 ms** sur la première phrase par rapport à « Actuel » et coût **multiplié par 3,2**. Total du banc : ≈ 0,18 $.

**Décision d'Ulrich (28 novembre) : relever la limite.** `proxy-llm` accepte maintenant 120 000 caractères par requête (constante partagée [proxyLlmLimits.ts](../supabase/functions/_shared/proxyLlmLimits.ts)), assez pour « Fiche entière » avec l'historique (≈ 70 000). Le compilateur ajoute l'alerte `proxy_limit_exceeded` (trace et aperçu) quand un tour dépasserait cette limite, au lieu d'un refus silencieux. La limite reste un garde-fou contre les requêtes trop coûteuses. Publiée par Lovable le 28 novembre (fonction `proxy-llm` seule, à la demande d'Ulrich ; partagée par tous les environnements) et vérifiée par un vrai prompt « Fiche entière » de 68 600 caractères.

## Première recette d'Ulrich (28 novembre, deux appels avec Max)

Un appel par niveau sur sandbox-ulrich (`ffe45068` en « Consignes entières », 15 tours ; `9d8b42a5` en « Fiche entière », 13 tours), comparés aux 6 appels « Actuel » des 27 et 28 novembre (52 tours, mêmes réglages de voix).

Ressenti d'Ulrich :
- « Consignes entières » est **mieux qu'« Actuel »**, de façon subtile.
- **Pas de différence nette** entre « Consignes entières » et « Fiche entière » (conversations différentes, même tenue d'ensemble).
- Un peu plus lent, sans gêne marquée.

Mesuré dans `voice_turn_events` et `llm_usage` (lecture seule) :

| | Actuel (52 tours) | Consignes entières (15) | Fiche entière (13) |
|---|---|---|---|
| Premier son, médiane (p90) | 2,58 s (3,41) | 2,91 s (3,49) | 2,82 s (3,17) |
| Réponse prête, médiane | 2,36 s | 2,57 s | 2,71 s |
| Appel au modèle, médiane | ≈ 0,72 s | 0,87 s | 0,81 s |
| Jetons envoyés par tour | ≈ 6 100 | ≈ 11 700 | ≈ 18 600 |
| Coût par réplique | 0,0016 $ | 0,0029 $ | 0,0047 $ |

- Environ **+ 0,3 s** sur le premier son aux deux niveaux. C'est de l'ordre de l'écart entre deux appels « Actuel » (médianes de 2,39 à 2,94 s), donc à confirmer sur plus de tours.
- Dans ces deux appels, « Fiche entière » n'est pas plus lente que « Consignes entières ». Au banc, l'écart était de + 315 ms sur la première phrase.
- Un appel par niveau, des conversations différentes : indicatif, pas une preuve. Le lot 2 doit trancher.

## Juge de qualité (lot 2, 28 novembre, accord d'Ulrich, 4,18 $ mesurés)

`npm run eval:judge` accepte maintenant `sheetCompression` dans `--reference-json` / `--candidate-json` (`current`, `guidelines`, `full`), appliqué en mémoire au tour rejoué, sans réglage enregistré ([evalJudgePipeline.ts](../src/services/evalJudgePipeline.ts)). Le juge compare deux côtés à la fois : deux runs, chacun « Actuel » contre un niveau long, 21 questions du corpus (Max et Emma) × 2 passages, sandbox-ulrich, juge Claude Sonnet 5.5, plafond 3 $ par run.

```
npm run eval:judge -- --reference optimized_v3 --candidate optimized_v3 \
  --reference-json '{"sheetCompression":"current"}' --candidate-json '{"sheetCompression":"full"}' --repeats 2 --max-cost-usd 3
```

| Note pondérée /10 | Actuel | Niveau long | Δ | Bruit entre passages | Questions en hausse / baisse |
|---|---:|---:|---:|---:|---|
| Consignes entières (run `f77b400b`) | 4,74 | 5,00 | **+ 0,26** | ± 0,64 | 10 / 4 |
| Fiche entière (run `07d44ab6`) | 4,48 | 5,22 | **+ 0,73** | ± 0,52 | 15 / 2 |

Critères qui répondent à la question d'Ulrich (sur 5, écart avec « Actuel » du même run) :

| Critère | Consignes entières | Fiche entière |
|---|---:|---:|
| Interdits de la fiche respectés (`must_not`) | + 0,04 | **+ 0,42** |
| Exactitude des faits (`canon_timeline`) | + 0,26 | **+ 0,71** |
| Éléments exigés (`must_include`) | − 0,01 | **+ 0,50** |
| Fidélité à la réponse visée | + 0,07 | + 0,34 |
| Pas méta (sortir du personnage) | + 0,07 | + 0,09 |
| Longueur | − 0,49 | − 0,13 |

Par personnage : Consignes entières Max + 0,15, Emma + 0,42 ; Fiche entière Max + 0,58, Emma + 0,93.

- **« Consignes entières » : gain dans le bruit.** Les deux runs jouent le même « Actuel » et le notent 4,74 puis 4,48 : l'écart entre deux runs identiques (0,26) vaut le gain mesuré. Les réponses tendent à s'allonger (longueur − 0,49).
- **« Fiche entière » : seul gain au-dessus du bruit**, porté par les faits (Peter, Mona au chalet, la police, Ava contaminée) et les interdits respectés. Deux questions baissent un peu chez Max (« famille réunie » − 0,67, « des morts là-haut » − 0,34).
- Le juge note par critères, pas selon les cinq points de la demande : limites de la fiche et approbation trop facile se lisent surtout dans `must_not`, l'exactitude dans `canon_timeline`, la tenue face aux questions hors sujet et aux tests du joueur dans `not_meta` et `gold_fidelity` des questions concernées (cellule de bénévoles, « attendre demain », « rester près d'Ava »).
- Réponses et notes : Admin › Qualité › LLM as judge, runs `f77b400b-68a3-482f-8704-dbbb17734912` et `07d44ab6-056d-4411-bd0f-cb7bc28d61f0`.

### Synthèse pour le choix d'Ulrich

| | Actuel | Consignes entières | Fiche entière |
|---|---|---|---|
| Coût par réplique (banc, sans cache) | 0,0013 $ | 0,0027 $ | 0,0042 $ |
| Appel de 30 répliques | ≈ 0,04 $ | ≈ 0,08 $ | ≈ 0,13 $ |
| Première phrase (banc) | 735 ms | 782 ms | 1 097 ms |
| Premier son en recette (médiane) | 2,58 s | 2,91 s | 2,82 s |
| Qualité (juge, écart avec Actuel) | — | + 0,26, dans le bruit | + 0,73, au-dessus du bruit |

**Recommandation** : « Fiche entière » comme niveau par défaut de Max et Emma, à confirmer à l'oreille. C'est le seul niveau dont le gain dépasse le bruit, sur les faits et les interdits, pour ≈ 0,09 $ de plus par appel et ≈ + 0,3 s mesurés au banc (pas d'écart net en recette). « Consignes entières » ne justifie pas son coût au juge. La décision et l'enregistrement du réglage restent à Ulrich.

## Décision d'Ulrich : « Fiche entière » par défaut (28 novembre)

- **Toute la fiche part par défaut**, pour chaque personnage et chaque environnement où rien n'est enregistré. Le réglage par personnage reste dans Réglages personnages › « Fiche envoyée » pour baisser le niveau (délai, coût, essai), même si cela dégrade la qualité.
- Raison : c'est le seul niveau dont le gain dépasse le bruit au juge, et tout ce qui est écrit dans Notion doit servir. L'optimisation passe désormais par l'écriture : raccourcir les champs dans Notion plutôt que trier le texte dans le code.
- Code : `DEFAULT_SHEET_COMPRESSION = "full"` ([sheetCompression.ts](../src/agents/sheetCompression.ts)) est le niveau d'un personnage sans réglage enregistré ; un appel direct du compilateur sans niveau (tests, scripts hors ligne) garde l'ancien assemblage (`COMPILER_FALLBACK_SHEET_COMPRESSION = "current"`). L'enregistrement ne stocke que les niveaux différents du défaut.
- État lu le 28 novembre (`admin_settings`, lecture seule) : seule sandbox-ulrich a un réglage, `max: full` (enregistré par Ulrich), désormais égal au défaut. Max et Emma jouent donc « Fiche entière » partout après la synchronisation Lovable ; production non publiée.
- Garde-fou : `proxy-llm` accepte 120 000 caractères ; un tour qui dépasserait (très longue conversation) déclenche l'alerte `proxy_limit_exceeded` dans la trace.
- Pourquoi la fiche était aussi compressée au départ : `optimized_v3` visait un prompt court (≈ 16 500 caractères) pour la vitesse et le coût, avec un tri par mots communs avec la question. Le prix en qualité n'avait pas été mesuré ; le banc montre que le délai coûté par la fiche entière est modeste (+ 360 ms sur la première phrase), et le cache du fournisseur ne joue pas d'une question à l'autre.

## Risques connus

- **Délai** : le prompt passe d'environ 16 500 à environ 37 500 caractères (Consignes entières) ou environ 63 500 (Fiche entière), mesuré au lot 1. Le cache peut en absorber une partie : la tête du prompt (règles et noyau) ne dépend plus de la question au-dessus d'« Actuel ». À mesurer avec le modèle.
- **Coût** par tour : jusqu'à 3 à 4 fois plus sans cache.
- **Personnage noyé** dans un prompt long : c'est l'objet du lot 2.
- **Dédoublonnage de la mémoire** contre les mots du noyau entier : constaté au lot 1 sur un essai, corrigé avant mesure (voir ci-dessus).
