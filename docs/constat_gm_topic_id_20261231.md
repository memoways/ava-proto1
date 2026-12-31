# Constat — le Game Master recopie « topic-id » (31 décembre 2026)

Suite du [constat sur les évaluations perdues](constat_gm_json_non_referme_20261231.md). Le prompt du Game Master montre
`"topicOpenness": { "topic-id": … }` ; le modèle (`openai/gpt-5.6-luna`) recopie parfois `topic-id` tel quel. Ce n'est le nom d'aucun
sujet, donc toute l'évolution de relation du tour était refusée (`unknown_topic:topic-id`), environ 150 fois depuis début décembre.

## L'hypothèse de départ était fausse

On pensait que le palier de relation avançait moins qu'il ne devrait. La mesure ne le montre pas.

**Rejeu** des 119 tours refusés rejouables (Ulrich 66, Romed 35, Benoît 18 ; 118 lisibles par la mesure), prompt publié du moment :

| | Prompt actuel | Exemple `{}` dans le prompt |
| --- | --- | --- |
| « topic-id » recopié | 23 | 0 |
| Palier différent si « topic-id » est ignoré | **0** | 1 (contact → lien) |
| Tours qui ouvrent davantage un vrai sujet | 8 | 4 |
| Vrais sujets nommés par le modèle (surtout des rappels) | 163 | 35 |

Dans les 23 recopies, « topic-id » est toujours **seul** : aucun vrai sujet n'était perdu avec lui.

**Vrais appels**, au contact : après un refus, le tour suivant accepté monte de palier 3 fois sur 22 ; après un tour ordinaire, 75 fois sur 650.
Même ordre de grandeur (14 % et 12 %) : pas de montée retenue qui se rattraperait au tour d'après.

Limites : le journal ne garde pas la proposition refusée, le rejeu est donc un nouveau tirage, pas la réponse d'origine. Zéro sur 117 laisse
possible un taux réel d'environ 3 % au plus sur ces tours (12 % si l'on ne garde que les 23 recopies). Les refus tombent surtout au palier « lien » ; 28 seulement au contact.

## Ce que le refus coûtait vraiment

L'état émotionnel, la justification et les preuves de la relation restaient ceux d'un tour plus ancien.

## Les deux voies — A choisie par Ulrich (31 décembre 2026)

- **A. Ignorer cette seule clé** (`EXAMPLE_TOPIC_ID`, `relationshipEngine.ts`) : aucun sujet ouvert, le reste de la proposition suit toutes les
  règles habituelles. Un vrai sujet inconnu, même à côté, fait toujours refuser. Le journal compte les recopies : `example_topic_ignored`
  (toutes, même si la relation est refusée pour une autre raison).
- **B. Changer l'exemple du prompt** : supprime la recopie, mais le modèle nomme alors beaucoup moins les vrais sujets, et il faut
  republier une version du Game Master dans les cinq environnements, production comprise.

Banc : `npm run eval:gm-json -- --env sandbox-ulrich --refused topic-id --sessions 1000 [--example empty]`. Coût : environ 0,66 $ (238 appels, estimation).

## Reste

Publication (accord d'Ulrich), puis recompter `example_topic_ignored` et `unknown_topic` sur les appels réels.
