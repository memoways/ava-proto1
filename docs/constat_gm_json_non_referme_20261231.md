# Constat — évaluations du Game Master perdues (31 décembre 2026)

Suite du [constat trois langues](constat_trois_langues_20261231.md) : une évaluation d'après-tour sur 45 environ était perdue
(`invalid_json`, `truncated`, `finish_reason: stop`). Le personnage répondait, mais la consigne et la mémoire du tour disparaissaient.

## Cause

Le modèle du Game Master depuis début décembre (`openai/gpt-5.6-luna`) fait une petite faute de ponctuation dans un JSON par ailleurs complet.
35 pertes sur ~1 600 évaluations réelles avec lui, aucune avec `gemini-2.5-flash` (235 évaluations fin novembre et début décembre).
Ce n'est ni le budget de jetons, ni la langue. 11 sorties illisibles capturées sur 461 évaluations rejouées :

| Faute | Vu | Traitement |
| --- | --- | --- |
| Une accolade manque à la fin de la mémoire ou de l'objet (`next_speech_state` se retrouve alors dans la mémoire) | 8 | relue : une accolade ajoutée, le champ remis à sa place |
| Un `,"` en trop juste avant une accolade | 2 | relue : ces deux caractères retirés |
| Un guillemet manque au milieu d'une phrase | 1 | **refusée** : la fin du texte serait devinée |

## Correction

`restoreSlippedGmJson` (`src/agents/gmJsonOutput.ts`) ne sert que si la lecture normale échoue et si le modèle a fini de lui-même
(`stop`). Elle ne crée ni champ ni valeur. Elle refuse si un champ requis manque à la racine, si la mémoire contient une clé inconnue
ou n'a pas son `lastExchange`, si un champ est dit deux fois, ou s'il y a deux fautes. Un test retire chaque accolade tour à tour : seules les deux
dernières sont rétablies, avec un résultat identique à l'original. Les contrôles suivants (vidéo, relation, état) sont inchangés.
Le journal du tour porte `json_syntax_restored` : les fautes du modèle restent comptables.

Relecture indépendante avant fusion : la première version pouvait laisser un champ facultatif (`next_speech_state`, évolution d'état) avalé en silence
par l'objet voisin, dans des ordres de champs absents des sorties capturées. Elle refuse maintenant dès qu'un objet contient un champ qui appartient à un
objet plus large. Contrôle : un signe retiré ou ajouté partout dans 450 sorties réelles et 88 fabriquées (3,1 millions d'essais), aucune lecture fausse.

## Mesure (`npm run eval:gm-json`, évaluation seule, sur de vrais tours des bacs à sable)

| Lot de sorties | Évaluations | Perdues avant | Perdues après |
| --- | --- | --- | --- |
| Tours déjà perdus en vrai, rejoués (prompt actuel) | 160 | 5 | 0 |
| Tours ordinaires, jamais utilisés pour écrire la règle (prompt actuel) | 141 | 2 | 1 |
| Mêmes 160, avec l'ordre des champs modifié (essai abandonné) | 160 | 4 | 0 |

Avant et après sont lus sur les **mêmes** sorties : 7 pertes sur 301 → 1 avec le prompt actuel. Coût total : 0,84 $.
Pour relire un passage gardé, sans payer : `npm run eval:gm-json -- --reread FICHIER`.

**Essai abandonné** : demander `memory_delta` en dernier. Autant de fautes (4 contre 5), donc aucun gain : le prompt du Game Master n'a pas changé.
**Non essayé** : la sortie structurée stricte. Elle interdirait les clés libres de `topicOpenness` et imposerait tous les champs.

## Trouvé en chemin, traité ensuite

Le modèle recopie le mot d'exemple `topic-id` dans `topicOpenness`. Depuis le 4 décembre, **148 évaluations réelles sur ~1 530** ont
vu leur évolution de relation refusée pour cela (`unknown_topic:topic-id`) ; le reste de leur mémoire est gardé.
[Constat et correction](constat_gm_topic_id_20261231.md).

## Reste

Publication (accord d'Ulrich), puis recompter `invalid_json` et `json_syntax_restored` sur les appels réels.
