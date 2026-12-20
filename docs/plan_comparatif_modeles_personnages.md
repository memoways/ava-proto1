# Comparatif des modèles et des réglages pour la parole de Max et Emma

Tâche Notion : [Comparer les modèles et les réglages pour une parole moins répétitive et moins « IA »](https://app.notion.com/p/43b62322e595818fa94cec14ae463da5).
Statut : **clos le 20 décembre 2026, lots 0 à 5 faits.** Ni le modèle ni les consignes ne rendent la parole plus crédible : l'objectif passe
au chantier [Répliques de référence](plan_repliques_de_reference.md). Correction du lot 5 en ligne. Dépense : environ 24,4 $ sur 30 $.

## Contexte

Ulrich constate que les conversations tournent en rond : Max et Emma redisent les mêmes genres de phrases, se
ressemblent trop, et sonnent « IA ». Le respect des faits est bon et doit le rester. Il veut savoir si un autre
modèle (dont les Mistral sortis le 17 décembre) ou un autre réglage (température) rend la parole plus
surprenante, plus subjective et plus crédible, sans perdre en vitesse. Ordre des critères : qualité et
crédibilité, puis vitesse, puis prix.

Réponses d'Ulrich (19 décembre) : première phrase jusqu'à **1,3 s** ; plafond **30 $** ; point de départ mesuré
sur **toutes les sandbox** ; finalistes départagés par une **lecture à l'aveugle**, puis un appel réel.

### Ce que l'exploration a établi

- **Luna ignore la température.** `openai/gpt-5.6-luna` refuse `temperature` et `top_p` ; le proxy les retire
  (`supabase/functions/proxy-llm/payload.ts`, `supabase/functions/_shared/llmModels.ts`). Le réglage
  `LLM_TEMPERATURE = 1,4` n'a donc aucun effet aujourd'hui. Changer la température suppose de changer de modèle.
- **Les nouveaux Mistral refusent aussi la température** (catalogue OpenRouter lu le 19 décembre) :
  `mistralai/mistral-5-flash` et `mistral-5-nano` acceptent `top_p`, `frequency_penalty`, `presence_penalty`,
  pas `temperature`. Claude et toute la famille GPT récente : aucun réglage d'échantillonnage. La température
  reste réglable sur Mistral Large 4, Gemini, Meta Muse, DeepSeek, Grok.
- **Le proxy ne transmet pas** `frequency_penalty` ni `presence_penalty` : à ajouter pour tester ces réglages.
- **Le banc de novembre** (`docs/eval/banc_llm_latence_20261126.md`) a gardé Luna pour la vitesse et le respect
  du format ; il n'a mesuré ni la répétition, ni la surprise, ni le côté « IA ».
- **Outils déjà là, à réutiliser** : `eval:llm-latency` (vitesse, format, coût), `eval:judge --candidate-json`
  (qualité au juge), `eval:judge:sequences` et `eval:llm-recall` (conversations de plusieurs tours),
  `eval:bench` (scénarios figés), `eval:facts` (respect des faits, variante de température déjà prévue),
  `eval:tics` et `src/services/replyTics.ts` (tics par réplique).
- **Ce qui manque** : une mesure de la répétition sur un appel entier et entre appels, de la ressemblance entre
  Max et Emma, et une note du juge sur le naturel.
- **Tâches Notion liées** : « Bible des réponses : éviter les réponses qui sonnent IA » (active) ;
  « Rendre les dialogues moins écrits et moins lisses » (archivée le 4 décembre).

Limite à dire d'avance : la répétition vient peut-être autant des consignes, des souvenirs et du Game Master
que du modèle. Le comparatif mesure la part du modèle et des réglages ; le lot 5 traite le reste.

## Démarche recommandée

Un lot par conversation, puis arrêt avec prompt de reprise (règle d'Ulrich). Tout se joue sur les sandbox ;
production refusée par les scripts.

### Lot 0 — cadrage (fait le 19 décembre, documentation seulement)

- Tâche Notion dans « Tâches Storygami » (workspace Gamilab, vérifié par get-self) : partie humaine courte,
  partie agents détaillée, liée à « Bible des réponses ». Lien donné dans le compte rendu.
- Ce plan, entrée dans `docs/etat_courant.md`, CHANGELOG,
  `docs/prompt_reprise_comparatif_modeles_lot_1.md`.
- PR de documentation, fusion par la garde (pas de CI attendue sur une PR de docs seule).

### Lot 1 — point de départ chiffré et outils de mesure (code, coût ≈ 2 $)

- Nouveau module pur `src/services/conversationVariety.ts` (+ test), à côté de `replyTics.ts` :
  - débuts de réplique identiques dans un appel ;
  - suites de mots redites d'une réplique à l'autre, dans l'appel et d'un appel à l'autre ;
  - ressemblance entre les répliques de Max et celles d'Emma ;
  - formules « IA » comptées à partir de la liste de la Bible des réponses (`docs/bible_reponses_matiere.md`).
- `scripts/eval-judge/tics.ts`, mode « appels » : ajoute ces mesures sur les appels de toutes les sandbox
  depuis le 1er décembre (lecture seule). Rapport `docs/eval/variete_<date>_appels.md`.
- Juge du naturel : nouveau prompt sur le modèle de `src/services/evalJudgeFactuality.ts` (un juge qui ne note
  qu'une chose), quatre notes de 0 à 5 : sonne humain, surprend, point de vue propre au personnage, voix
  distincte de l'autre personnage. Il lit la conversation entière, pas une réplique isolée. Juge : Claude
  Sonnet 5.5, comme aujourd'hui.
- Contrôle du juge : dix répliques notées par Ulrich (bon / mauvais), comparées aux notes du juge avant de s'y fier.
- `proxy-llm` : transmettre `frequency_penalty` et `presence_penalty` (filtrés, bornés), et retirer
  `temperature` pour `mistral-5-*` sans retirer `top_p`. Le payload des appels d'Ava reste identique (test).
  **Edge Function à faire redéployer par Lovable, sur accord d'Ulrich.**
- Catalogue : ajouter les candidats à `BENCH_CANDIDATES` (`src/services/llmLatencyBench.ts`).

**Fait le 19 décembre.** [Variété](eval/variete_20261219_appels.md) · [naturel](eval/naturel_20261219_appels.md) ·
[dix répliques à noter](eval/controle_juge_naturel_20261219.md).

- Le défaut est visible, surtout d'un appel à l'autre : 34 % des répliques de Max et 26 % de celles d'Emma redisent 5 mots de suite
  d'un de leurs cinq appels précédents ; 11 % et 15 % dans l'appel. Les mots de Max et d'Emma sont proches à 82 % (87 % pour un même
  personnage comparé à lui-même). Lot validé.
- Juge (`eval:naturalness`) : 2,1 pour Max, 2,0 pour Emma sur 5, stable, mais presque tout à 2. **À contrôler et à étalonner avant
  de classer des modèles.**
- Contrôle par Ulrich (19 décembre) : **accord sur 8 répliques sur 10**, juste au seuil. Les deux écarts (5 et 10) vont dans le même
  sens : le juge dit « mauvais » (« trop littéraire », « chute grave ») là où Ulrich trouve la réplique naturelle. Il est trop sévère
  sur les fins hésitantes de Max. L'étalonnage reste à faire au lot 2.
- Candidats essayés une fois chacun sur le proxy en ligne. Répondent : Luna, Haiku 5.5, Gemini 3.7 Flash, DeepSeek, GPT-6.2 Sol,
  Gemini Helium. Attendent le redéploiement : Mistral 5 Flash et Nano, Muse Glimmer.
- **Écart avec ce plan, sur preuve** : Mistral 5 refuse aussi `top_p` (« controlled by reasoning_effort »). Le proxy retire donc les
  deux.
- **`proxy-llm` redéployé le 19 décembre** par Lovable depuis `7142b960`, avec l'accord d'Ulrich. Un vrai appel chacun : Luna comme
  avant, Mistral 5 Flash et Nano et Muse Glimmer répondent, en-tête privé valide.
- **Mistral 5 n'a aucun réglage de tirage** : `frequency_penalty` et `presence_penalty` sont aussi refusées (400, « controlled by
  reasoning_effort »), et la réflexion est obligatoire (291 et 452 jetons en effort `low`). Ne jamais lui envoyer ces réglages : le
  proxy les laisse encore passer. Sans levier de variété, ces deux modèles ne valent que par leur comportement par défaut.
- Pénalités **acceptées** (200, un appel chacun, effet non mesuré) : Muse Glimmer, Gemini 3.7 Flash, DeepSeek, Haiku 5.5, GPT-6.2 Sol,
  Gemini Helium. Dépense du chantier : environ 0,44 $ sur 30 $.
- **Mistral Large 4** refuse de couper sa réflexion : en effort `low`, deux essais, 700 jetons de réflexion, 7,5 s et aucune parole.
  Proposé à l'élimination.
- `meta/` ajouté à la liste des modèles autorisés de `proxy-llm`, sans quoi Muse Glimmer est refusé.

### Lot 2 — présélection (≈ 10 $)

Candidats (catalogue du 19 décembre, prix par million entrée / sortie) :

| Modèle | Prix | Température |
|---|---|---|
| `openai/gpt-5.6-luna` + routage latence (référence) | 0,20 / 1,20 | non |
| `mistralai/mistral-5-flash` (17 déc.) | 0,08 / 0,24 | non, aucun réglage |
| `mistralai/mistral-5-nano` (17 déc.) | 0,04 / 0,12 | non, aucun réglage |
| `mistralai/mistral-large-4-0` (muet au lot 1) | 0,70 / 2,10 | oui |
| `google/gemini-3.7-flash` | 0,75 / 3,75 | oui |
| `meta/muse-glimmer-1.5` (18 déc.) | 0,30 / 1,20 | oui |
| `deepseek/deepseek-v4.1-flash-1214` | 0,15 / 0,60 | oui |
| `anthropic/claude-haiku-5.5` | 0,10 / 0,50 | non |
| `openai/gpt-6.2-sol` | 2,00 / 10,00 | non |
| `google/gemini-helium` (18 déc.) | 1,50 / 7,50 | oui |

1. Vitesse et format : `npm run eval:llm-latency` sur 10 vrais prompts × 3. Sortent : première phrase au-delà
   de 1,3 s, en-tête privé valide sous 97 %, réponses vides.
2. Qualité sur les restants : scénarios figés (`eval:bench`) et juge du naturel, réglages par défaut. Restent
   3 finalistes au plus, Luna toujours gardée comme témoin.

**Fait le 19 décembre.** [Présélection](eval/preselection_modeles_20261219.md).

- Finalistes : DeepSeek V4.1 Flash et GPT-6.2 Sol, préférés à Luna par le juge deux fois sur trois. Témoin : Luna.
- Éliminés : les trois Mistral, Gemini 3.7 Flash, Gemini Helium et Muse Glimmer (trop lents, deux Mistral souvent muets) ; Haiku 5.5 (71
  réponses propres sur 74, seuil 97 %), à revérifier au début du lot 3.
- **Le juge n'est pas encore fiable** : 90 % d'accord avec Ulrich deux par deux, mais 68 % sur le film (seuil 70 %). Il n'a éliminé personne.
- Aucun modèle n'a nettement moins de formules « IA » que Luna : indice que les consignes comptent beaucoup (lot 5).

### Lot 3 — finalistes et réglages (≈ 13 $)

- Par finaliste, deux ou trois réglages selon ce que le modèle accepte : température 0,7 / 1,0 / 1,3, ou
  `top_p` et pénalités de répétition. Réglages joués en alternance, jamais l'un après l'autre (bruit).
- Conversations entières de 15 à 20 tours (`eval:judge:sequences`), 3 passages : mesures de variété + juge du
  naturel + `eval:facts` pour vérifier que les faits tiennent. Un modèle qui invente sort, quelle que soit sa note.
- Même question posée 5 fois : écart entre les réponses (c'est là que la température se voit).
- Feuille de lecture à l'aveugle pour Ulrich : mêmes questions, réponses côte à côte, modèles masqués.
- Rapport `docs/eval/comparatif_modeles_<date>.md` : tableau qualité / vitesse / prix, recommandation.

**Fait le 19 décembre.** [Comparatif](eval/comparatif_modeles_20261219.md).

- Lecture d'Ulrich : 7 réponses bien dites, 18 moyennes, 14 mauvaises sur 39 ; les trois modèles à égalité. Personne ne sort sur les faits.
- Luna reste. Remplaçant possible : DeepSeek à température 1,0, aussi bon, plus rapide, moins cher. Sol et Haiku écartés.
- Découverte : en conversation, l'en-tête privé manque souvent (Luna 45 fois sur 108, DeepSeek 101) et la voix attend la réponse entière.

**Ordre changé après ce résultat** : les consignes (ancien lot 5) passent avant la bascule (ancien lot 4), faute de gagnant.

### Lot 4 — consignes (≈ 6 $)

Partir des 39 réponses notées, proposer deux ou trois changements de texte pour la fiche des personnages ou le Game Master, les rejouer sur
le même banc avec Luna et DeepSeek, puis lecture à l'aveugle. Rien n'est écrit dans la Base Caractères : Ulrich valide et écrit dans Notion.

**Fait le 19 décembre.** [Essai et lecture](eval/consignes_parole_20261219.md).

- Trois changements de fiche essayés en mémoire : 13 mauvaises sur 22, contre 8 sur 21 aujourd'hui. Les tics baissent, la parole ne s'améliore pas.
- Les faits tiennent (6 contradictions sur 96, contre 10 sur 95). Rien à coller dans Notion.

### Lot 5 — en-tête manquant (≈ 3 $)

- Vérifier le défaut sur de vrais appels, le corriger s'il y est fréquent, mesurer le gain sur la première phrase.

**Fait le 19 décembre.** [Mesure et correction](eval/entete_prive_20261219.md).

- Vrais appels : 267 réponses de Luna sur 1079 sans en-tête (25 %), de 4 % aux deux premiers tours à 36 % après le vingtième.
- Cause confirmée : le modèle imite ses répliques passées, renvoyées sans en-tête. Un rappel de format en fin de requête suffit.
- Au banc : 72 en-têtes sur 72, contre 40. Première phrase 1,20 s contre 1,26 s : petit gain. L'état de la voix n'est plus perdu.
- En ligne le 19 décembre à 22:16 UTC (`8e30677b`). Reste la mesure sur de vrais appels, reprise par le nouveau chantier.

### Lot 6 — remplacé par [Répliques de référence](plan_repliques_de_reference.md)

Idée de départ :

- Ulrich dit ou réécrit quelques répliques comme Max ou Emma les diraient. Elles servent de modèle, à la place de nouvelles règles, puis
  passent par le même banc et la même lecture à l'aveugle.

### Plus tard — bascule éventuelle et écoute

- Seulement si un autre modèle gagne : réglage sur `sandbox-ulrich` (Admin › LLM), un appel réel, verdict d'Ulrich.
- Puis alignement des autres environnements sur décision d'Ulrich. **Production : accord explicite.**

## Fichiers touchés

- Nouveau : `src/services/conversationVariety.ts`, son test, un juge du naturel dans `src/services/`.
- Modifiés : `scripts/eval-judge/tics.ts`, `scripts/eval-judge/sequences.ts`, `src/services/llmLatencyBench.ts`,
  `supabase/functions/proxy-llm/payload.ts`, `supabase/functions/_shared/llmModels.ts`,
  `src/services/llmModelCapabilities.ts`.
- Documentation : `docs/plan_comparatif_modeles_personnages.md`, `docs/etat_courant.md`, `CHANGELOG.md`,
  rapports dans `docs/eval/`, un prompt de reprise par lot.

## Vérification

- Tests unitaires des nouveaux modules ; test existant du payload : les appels d'Ava ne changent pas.
- `npm run check:openrouter-models` : tous les candidats présents au catalogue.
- Chaque script payant en simulation d'abord, puis avec `--confirm-cost --max-cost-usd` ; total suivi contre 30 $.
- Bancs lancés hors des appels d'Ulrich (quota partagé : sinon erreurs 429 dans ses appels).
- Lot 1 validé si le défaut ressenti par Ulrich apparaît dans les chiffres des appels réels.
- Lots 3 et 4 tranchés par la lecture à l'aveugle ; lot 5 par les vrais appels.
- Livraison de chaque lot : PR, CI verte sur le HEAD exact, `ship-pr.mjs --merge`, SHA vérifié sur main.
