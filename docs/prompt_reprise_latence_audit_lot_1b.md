# Prompt de reprise : latence, lot 1b (la recherche anticipée sert trop rarement)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

```
Lis docs/prompt_reprise_latence_audit_lot_1b.md et docs/audit_latence_2026-12-10.md (« Résultat du lot 1 »), puis
réalise ce lot, et seulement ce lot : faire servir la recherche anticipée de souvenirs dans la majorité des tours.

Objectif : sur un appel réel d'au moins 15 tours en mains libres, la recherche anticipée est reprise (`used`) dans
plus de la moitié des tours, et la médiane du premier son baisse d'au moins 0,4 s par rapport à 2,85 s.

État vérifié le 10 décembre 2026 : origin/main contient le lot 1 (commit 70f05a72, PR #463), publié
(data-commit-sha de https://proto1.parle-a-ava.com). Appel de mesure f014f1db-8069-4af9-88c7-3542307420dd
(sandbox-ulrich, Deepgram, voix seule) : 3 tours `used` (premier son 1,90 à 1,96 s), 4 `redone` (2,49 s),
22 `absent` (2,85 à 2,90 s). La cause des `absent` n'est pas établie.

Depuis : lots 18 à 21 puis lots 19 et 19b (docs/plan_replique_coupee_non_recopiee.md : réplique coupée non entendue plus
recopiée) fusionnés. Le lot 19b n'a pas encore été essayé en réel : au démarrage, vérifier data-commit-sha, demander
à Ulrich s'il a appelé et dire en trois lignes si une réplique coupée a encore été recopiée.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot à créer depuis origin/main à jour.

Sources : src/services/souvenirPrefetch.ts, src/pages/IndexPRD4.tsx (handsFreeTranscriptRef, minuteur de la
recherche anticipée, stopSouvenirPrefetchRef), src/services/prd4Orchestrator.ts (buildLiveSouvenirSearch, take),
src/services/deepgramSTT.ts (flush, textes provisoires), src/services/voiceTurnTelemetryV2.ts.

Règle de démarrage : diagnostiquer d'abord, m'expliquer la cause en langage simple avec un exemple, puis coder après
mon accord. Étape 1 obligatoire avant tout correctif : enregistrer par tour pourquoi la recherche anticipée est
absente ou refaite (jamais lancée et quelle garde l'a empêchée, remise à zéro par un texte modifié, clé différente
et quel champ diffère). Pistes non prouvées : texte modifié par Deepgram à la finalisation ; ponctuation ou casse
différente entre le dernier provisoire et le final ; garde isProcessing ou contexte personnage ; délai de 300 ms
trop long face au minuteur de fin de parole.

Périmètre : code client seulement. Limites : les souvenirs donnés au personnage restent identiques à texte final
égal ; la décision de fin de tour reste dans handsFreeVoice.ts ; au plus une recherche jetée par tour ; aucune
Edge Function, aucune migration, aucun réglage admin changé, aucune écriture dans la Base Caractères Notion.

Validations : npm run test:quality, test:delivery, test:e2e:prepush ; puis mesure réelle sur au moins 15 tours
(requête sur voice_turn_events, segments souvenir_prefetch_*), résultat écrit dans l'audit.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md et docs/etat_courant.md dans la branche.

À la clôture : un lot puis stop. Donner le prompt de reprise du lot suivant (lot 2,
docs/prompt_reprise_latence_audit_lot_2.md), précédé de son explication en langage simple : ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment.
```
