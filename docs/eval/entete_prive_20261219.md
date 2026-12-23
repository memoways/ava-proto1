# En-tête privé manquant : mesure réelle, cause et correction (lot 5)

19 décembre 2026 · `sandbox-ulrich` pour le banc · aucun réglage d'Ava modifié · [plan](../plan_comparatif_modeles_personnages.md) ·
suite du [comparatif des modèles](comparatif_modeles_20261219.md)

## Résultat

**Le défaut est fréquent en vrai : une réponse de Luna sur quatre. Corrigé par un court rappel de format : 72 en-têtes sur 72 au banc,
contre 40 sur 72.** Le gain principal est l'état de la voix, qui n'est plus perdu. Le gain de vitesse est petit.

## Vrais appels, avant correction

Journal `voice_turn_events`, du 1er au 19 décembre, toutes sandbox, réponses de Luna. Lecture seule. Un en-tête absent ou illisible laisse la
trace `character_local_salvage` ; le journal ne distingue pas les deux cas.

| Tour de l'appel | Sans en-tête |
|---|---|
| 1 et 2 | 8 sur 183 (4 %) |
| 3 à 5 | 39 sur 226 (17 %) |
| 6 à 10 | 74 sur 260 (28 %) |
| 11 à 20 | 93 sur 264 (35 %) |
| 21 et plus | 53 sur 146 (36 %) |
| **Total** | **267 sur 1079 (25 %)** |

Même part chez Max (24 %) et Emma (28 %), chez OpenAI (25 %) et Amazon Bedrock (24 %).

Retard du premier son, sortie voix en flux, tours terminés (de l'appel au modèle au premier son) :

| | Avec en-tête (650) | Sans en-tête (187) |
|---|---|---|
| Médiane | 1,83 s | 1,96 s |
| 9 fois sur 10 sous | 2,40 s | 2,64 s |

Le retard est plus faible que supposé (0,12 s de médiane) : sans en-tête, le modèle a moins à écrire et finit plus tôt, ce qui compense
presque l'attente de la réponse entière. Ces deux groupes ne sont pas les mêmes tours : c'est un constat, pas une comparaison contrôlée.

## Cause

Les répliques passées sont renvoyées au modèle sans leur en-tête ; il les imite. Banc : les deux appels de 18 tours du lot 3, trois versions
en alternance, un passage.

| 36 réponses par version | En-tête présent |
|---|---|
| Aujourd'hui | 19 |
| Répliques passées renvoyées avec leur en-tête | **36** |
| Rappel de format en fin de requête | **36** |

## Correction

Dès que le personnage a déjà parlé, la requête se termine par un rappel de format (`PRIVATE_HEADER_REMINDER`, `responseIntentStream.ts`),
après la phrase du joueur. Préféré au renvoi des en-têtes : rien à conserver ni à rejouer. La lecture de la réponse ne change pas ; si un
en-tête manque encore, le rattrapage existant s'applique.

## Avant et après, par le vrai code

Deux passages, 72 réponses par version, en alternance.

| | Avant | Après |
|---|---|---|
| En-tête présent | 40 sur 72 | **72 sur 72** |
| Première phrase, médiane | 1,26 s | 1,20 s |
| Première phrase, 9 fois sur 10 sous | 1,42 s | 1,48 s |
| Première phrase au-delà de 1,3 s | 28 sur 72 | 17 sur 72 |
| Donnée privée dans la parole | 0 | 0 |
| Mots par réponse, médiane | 36 | 33 |
| Contredit l'histoire (un passage) | 2 sur 36 | 2 sur 36 |
| Ajoute un fait, non relu (un passage) | 13 sur 36 | 8 sur 36 |

Anglais, 20 échanges par version : 12 réponses jugées natives sur 19 avec le rappel, 12 sur 17 sans. Aucune réponse du modèle en français.

## Limites

- **Confirmé sur de vrais appels** : en ligne depuis le 19 décembre, 22:16 UTC (`8e30677b`) ; jusqu'au 22 décembre, 0 réponse sans
  en-tête sur 466, contre 267 sur 1079 avant (mêmes sandbox, même requête, lue le 23 décembre).
- La qualité de la parole n'a pas été relue par Ulrich. Les réponses sont plus courtes de 3 mots environ ; ce peut être du hasard.
- Allemand non mesuré. Deux appels écrits d'avance, trois passages au total.
- Le rappel est un message `system` placé en dernier. Vérifié avec Luna seulement : un autre modèle peut le refuser, à contrôler avant
  toute bascule.
- Le modèle a dépassé 8 s sur 1 tour anglais sur 20 avec le rappel et 3 sur 20 sans. Au banc, la phrase de secours est alors sortie en
  français : non vérifié en vrai appel, hors de ce lot.

Dépense du lot : environ 2,63 $ sur 3 $ ; chantier : environ 24,4 $ sur 30 $.

## Refaire

Banc : `npm run eval:finalists -- --mode calls --stream --arms "luna-latency@header=none;luna-latency" --passes 2` (simulation par défaut ;
`header=none` rejoue la requête d'avant la correction, `header=history` renvoie les en-têtes passés).

Vrais appels, par le connecteur Lovable (changer la date pour mesurer après publication) :

```sql
WITH f AS (
  SELECT DISTINCT ON (metadata_json->>'attempt_id') metadata_json m FROM voice_turn_events
  WHERE created_at >= '2026-12-01' AND event_name = 'voice_turn_finished' AND environment_id LIKE 'sandbox%'
    AND metadata_json::text LIKE '%gpt-5.6-luna%'
  ORDER BY metadata_json->>'attempt_id', created_at DESC)
SELECT count(*) FILTER (WHERE m::text LIKE '%character_local_salvage%') AS sans_entete,
       count(*) FILTER (WHERE m::text LIKE '%character_local_salvage%' OR m->'milestones'->>'intent_ready' IS NOT NULL) AS total
FROM f;
```
