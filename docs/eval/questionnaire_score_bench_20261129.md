# Banc d'essai — note inférée du questionnaire v2 (29 novembre 2026)

Lot 2 de la tâche Notion « Mise à jour questionnaire ». But : choisir le modèle qui propose la note 1–5 à partir de
la réponse (« Je dirais 4/5 — est-ce correct ? »), toujours validée ensuite par la personne.

- **Corpus** : 24 réponses réelles `conversational-v1` (6 sessions de test) notées par les participants eux-mêmes,
  lues à l'exécution dans `sessions` (lecture seule) ; aucun verbatim versionné. Dimension v1 rapprochée de l'étape v2
  la plus proche (`corpusFromV1`).
- **Méthode** : `npm run eval:questionnaire-score` sur `sandbox-ulrich`, prompt par défaut
  `DEFAULT_QUESTIONNAIRE_SCORE_PROMPT`, température 0, réflexion coupée, un passage. Le schéma JSON est envoyé mais
  ignoré tant que `proxy-llm` n'est pas redéployé : la sortie JSON vient du seul prompt (aucune sortie mal formée).
  Note proposée = score valide et confiance ≥ 0,6 (`SCORE_CONFIDENCE_THRESHOLD`).
- **Coût** : accord d'Ulrich le 29 novembre (annoncé ≈ 0,02 $, plafond 0,20 $), réel ≈ 0,014 $ pour 120 appels. Un
  premier passage a buté sur la limite `proxy-llm` (60 appels par minute) pour trois modèles, sans coût ; ils ont été
  relancés avec un espacement de 1,1 s (`--pace-ms`).

| Modèle | Note proposée | Exacte (sur proposées) | ±1 (sur proposées) | Écart moyen | Latence médiane | Coût (24 appels) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| google/gemini-2.5-flash-lite | 21/24 (88 %) | 7 (33 %) | 19 (90 %) | 0,83 | 442 ms | 0,0013 $ |
| **google/gemini-2.5-flash** | 22/24 (92 %) | 9 (41 %) | 21 (95 %) | 0,68 | 421 ms | 0,0042 $ |
| openai/gpt-4.1-mini | 21/24 (88 %) | 9 (43 %) | 20 (95 %) | 0,68 | 803 ms | 0,0049 $ |
| openai/gpt-5.6-luna | 20/24 (83 %) | 9 (45 %) | 18 (90 %) | 0,70 | 868 ms | 0,0026 $ |
| mistralai/mistral-small-2603 | 21/24 (88 %) | 11 (52 %) | 18 (86 %) | 0,67 | 577 ms | 0,0012 $ |

## Décision

`google/gemini-2.5-flash` devient le modèle par défaut (`DEFAULT_QUESTIONNAIRE_SCORE_MODEL`). Il a le meilleur taux
de propositions à un point près (95 %) et la latence la plus basse. Son écart moyen est parmi les plus bas, et son coût
est négligeable (≈ 0,0002 $ par note). Comme la personne corrige d'un geste (− / +), une proposition à un point près
compte plus qu'une proposition exacte. Mistral est exact plus souvent, mais il se trompe de plus d'un point plus
souvent.

## Limites

Petit corpus (24 réponses d'une équipe de test), questions v1 et non v2, un seul passage : aucun écart entre les
modèles n'est significatif. La note exacte n'est trouvée qu'une fois sur deux au mieux, ce qui confirme que la note
doit rester validée par la personne. À remesurer sur les premières réponses v2 réelles, en comparant « note IA » et
note validée dans Notion. Le seuil de confiance 0,6 n'a pas été réglé sur ce corpus.

## Suite du 2 décembre 2026 : modèles retirés, secours, seuil

- `google/gemini-2.5-flash`, choisi ci-dessus, est retiré d'OpenRouter (404) : il est absent du catalogue le 2 décembre. La note n'était plus proposée et rien ne le montrait.
- Nouveau défaut `openai/gpt-5.6-luna` (au catalogue ; 83 % de notes proposées, exacte 45 % et à un point près 90 % sur les proposées, écart moyen 0,70, latence médiane 868 ms), secours `google/gemini-2.5-flash-lite` (autre fournisseur, 88 %). Un échec du principal passe au secours, puis plus rien ; chaque échec est enregistré (Admin › Alertes).
- Seuil de confiance 0,6 → 0,75 : sur « Oui. » seul, Luna renvoie 4 avec 0,72. **Provisoire** : une seule mesure, banc non relancé pour ce changement (appel payant sans accord d'Ulrich). À remesurer avec `npm run eval:questionnaire-score -- --candidates gpt-5.6-luna,gemini-flash-lite` et des réponses courtes ajoutées au corpus.
- `gemini-flash` reste dans `SCORE_BENCH_CANDIDATES` comme trace du banc d'origine ; il répondrait 404 si on le relançait.
