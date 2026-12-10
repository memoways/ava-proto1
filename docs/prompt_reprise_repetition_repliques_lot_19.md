# Prompt de reprise : lot 19, Max répète mot pour mot sa réplique

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

```
Lis docs/prompt_reprise_repetition_repliques_lot_19.md et docs/constat_extraits_hors_sujet_20261210.md, puis
réalise ce lot, et seulement ce lot : comprendre pourquoi un personnage redit mot pour mot sa réplique précédente,
et l'empêcher.

État au 10 décembre 2026 : sur l'appel f014f1db-8069-4af9-88c7-3542307420dd (sandbox-ulrich, Max, français), la
réplique est répétée deux fois (messages 23 et 25, 29 et 31 de sessions.conversation_log). Cause non cherchée.
Le lot 21 (souvenirs du jour demandé, src/services/souvenirDay.ts) est fusionné depuis : son appel réel est à
confirmer avec Ulrich ; il peut changer les souvenirs reçus à ces tours.
Le lot 18 (un souvenir, un code, ses extraits) est fusionné ; avant de commencer, vérifier la publication
(data-commit-sha) et regarder s'il y a eu un appel d'Ulrich depuis : si oui, dire en trois lignes quels extraits
sont sortis et pour quel souvenir (experience_events, champs memoryRefs et memoryTold).

Règle de démarrage : diagnostiquer d'abord, en lecture seule (messages, tours coupés ou relancés, bloc
already_said, consignes envoyées). Puis m'expliquer la cause et la correction en langage simple avec un exemple,
ce qui est réglable et ce qui est figé. Coder après mon accord.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Données par le MCP Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc.

Limites : Base Caractères Notion et Vidéos AVA en lecture seule ; aucun texte de personnage écrit par
l'application ; aucune Edge Function, migration ou réglage admin changé sans accord ; rejeu payant seulement avec
mon accord ; pas de latence ajoutée avant le premier son.

Validations : test qui reproduit la répétition ; npm run test:quality, test:delivery, test:e2e:prepush ; puis un
appel réel d'Ulrich.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md et docs/etat_courant.md.

À la clôture : un lot puis stop, avec le prompt de reprise suivant précédé de son explication en langage simple.
```
