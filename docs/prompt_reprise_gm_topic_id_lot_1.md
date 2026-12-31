# Prompt de reprise — le Game Master recopie « topic-id »

**Fait le 31 décembre 2026** : [constat et correction](constat_gm_topic_id_20261231.md). Ne pas relancer.

```text
Dans Ava (/Users/ulrich/CodeProjects/memoways/ava-proto1), le Game Master recopie le mot d'exemple « topic-id » dans
memory_delta.relationship.topicOpenness. Depuis le 4 décembre 2026, 148 évaluations réelles sur environ 1 530 (openai/gpt-5.6-luna) ont
vu TOUTE leur évolution de relation refusée pour « unknown_topic:topic-id ». Le palier de relation avance donc moins qu'il ne devrait.

Lire AGENTS.md, CLAUDE.md et docs/constat_gm_json_non_referme_20261231.md. Partir de main à jour, un seul agent actif.
Première action : npm run eval:gm-json -- --env sandbox-ulrich --sessions 30 --turns 41 (simulation gratuite).
Sources : src/agents/gameMasterPRD4.ts (exemple « topic-id » du prompt), src/services/relationshipEngine.ts (validateRelationshipTransition),
prompts publiés dans experience_orchestration_versions (lecture par le MCP Lovable ; les versions publiées sont immuables).

Établir : que vaudrait la relation si le seul sujet « topic-id » était ignoré, sans ouvrir aucun sujet ? Comparer deux voies : ignorer cette
clé précise dans la proposition, ou changer l'exemple du prompt. Un vrai sujet inconnu doit toujours faire refuser. Ce changement fait
avancer le palier plus souvent, donc change le jeu : mesurer combien de tours changent de palier et le dire à Ulrich avant de fusionner.

Limites : banc payant annoncé, sous 1 $, 30 appels par minute, pas pendant un appel réel ; base Caractères Notion en lecture seule ; tests
sous Node 22 ; pas de publication en production. Livrer selon AGENTS (tests, E2E, PR, CI verte, garde ship-pr.mjs), docs et tâche Notion à jour,
et donner un prompt de reprise s'il reste un lot.
```
