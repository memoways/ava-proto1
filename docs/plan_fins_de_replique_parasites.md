# Fins de réplique parasites — constat et correction (20 décembre 2026)

## Constat (lecture seule, Lovable Ava, table `sessions`, `conversation_log`)

Le modèle de parole (`openai/gpt-5.6-luna` par OpenRouter) ajoute parfois, après la dernière phrase, un seul
« mot » sans rapport, suivi de « … ». Max ou Emma le prononçaient.

| Date | Session | Fin de réplique | Filtré avant ce lot ? |
|---|---|---|---|
| 20 déc. | `b08afb08`, tour 9 (Emma) | « …nous laissera l’approcher. unerquicklich… » | non (espace avant le mot) |
| 20 déc. | `b08afb08`, tour 10 (Emma) | « …elle espérait la retrouver._RGCTX… » | non (tiret bas) |
| 16 déc. | — | « …pointé ce fusil sur elle. qa… » | non (espace avant le mot) |
| 15 déc. | `88112d78` | « …la clé sans chercher. geschniegelt… » | non (espace avant le mot) |
| 3 déc. | `fcd2eb8a` | « …pour protéger Louise.cuntegn… » | oui depuis le lot 7 du 3 déc. |

Décembre : 1283 réponses de Max et Emma, dont 1158 de Luna ; 5 fins parasites (4 après le premier filtre).
Tout l'historique : 9 fins parasites sur 3398 réponses (les 4 plus anciennes, en écriture cyrillique, thaïe ou
gujarati, étaient déjà filtrées).

## Où le texte part vers la voix

- Un seul chemin : `ResponseIntentParser` (`src/services/responseIntentStream.ts`). En flux, chaque phrase sûre est
  envoyée à la voix dès qu'elle est finie (`onSegment`). Une fin en « … » n'est jamais envoyée avant la fin du flux :
  le mot parasite reste en attente jusqu'à `finish()`, qui appelle `stripTrailingGarble` avant de l'envoyer.
- Reprises : `validateRecoverySpeech` passe par le même parseur (relance, récupération locale).
- Seul chemin sans ce filtre : la réponse sans en-tête privé ni limite de tour (`maxAgent.ts`,
  `!privateProtocol`). Corrigé aussi.
- Enregistrement : `content`, `delivery.generated` et `delivery.delivered` portaient le parasite, identiques au texte
  prononcé. Après correction, la queue retirée n'est ni prononcée ni enregistrée (même comportement que le lot 7).

## Cause du raté

`stripTrailingGarble` ne retirait un mot latin que s'il était en minuscule **et collé** au point
(« Louise.cuntegn »). « approcher. unerquicklich » a une espace ; « _RGCTX » commence par un tiret bas.

## Correction (code seulement ; aucun réglage, consigne ni fiche modifié)

En toute fin de réplique, en plus des cas déjà retirés :
- (c) un seul mot en minuscule, après un point simple et une espace, suivi de « … » ou sans ponctuation. Une phrase ne
  recommence jamais en minuscule en français, anglais ou allemand ; « Je… », « Mais... » gardent leur majuscule et
  « … c'est vide » suit des points de suspension, pas un point simple. Après « ? » ou « ! », rien de nouveau n'est
  retiré.
- (d) un seul « mot » contenant « _ ».
- Un marqueur entre crochets (`[END_CALL]`) n'est jamais touché par ce filtre. Depuis le 22 décembre, il est retiré à part :
  [fin d'appel propre](plan_fin_appel_et_questionnaire.md).

## Vérification

- Tests (`responseIntentStream.test.ts`) : les quatre cas réels, à chaque découpage possible du flux, plus anglais et
  allemand ; contre-exemples réels (« Je... », « Mais... », « c'est vide. Je... »), « Peut-être… », « Maybe… »,
  « Vielleicht… », « non… » après une question, et `[END_CALL]`.
- Corpus réel : les 45 fins de forme « ponctuation + un seul mot » de tout l'historique passées dans la fonction :
  les 9 parasites retirés, aucune des 36 autres touchée.

## Limites

- Non écouté ; actif seulement après publication Lovable (accord d'Ulrich requis).
- Un parasite en majuscule, ou de plusieurs mots, ou terminé par un point simple passerait encore : aucun cas observé.
- La cause côté modèle n'est pas établie ; la queue retirée n'est pas tracée à part.
- Aucun lot de code prévu : surveiller les nouvelles fins avec la requête ci-dessous après publication ([reprise](prompt_reprise_fins_de_replique_parasites.md)).

```sql
-- fins « ponctuation + un seul mot » d'une période (lecture seule, MCP Lovable Ava)
with r as (select e->>'content' c from sessions s, jsonb_array_elements(s.conversation_log) e
  where s.started_at >= '2026-12-21' and jsonb_typeof(s.conversation_log)='array' and e->>'role' in ('max','emma'))
select right(c, 60) from r where c ~ '[.!?…»”"“]\s?[^\s.!?…]+[.!?…]*\s*$';
```
