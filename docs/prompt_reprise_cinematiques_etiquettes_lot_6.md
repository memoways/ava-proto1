# Prompt de reprise : lot 6, émotions, enjeux et thèmes des cinématiques

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : un brouillon, par cinématique, de ses émotions, enjeux, thèmes et « à l'écran », dans un tableau
de `docs/` que Romed ou toi corrigez puis reportez dans Notion « Vidéos AVA ».
**Pourquoi** et **enjeu** : aujourd'hui les 49 cinématiques n'ont aucune émotion ni enjeu ; sans ces étiquettes, le
lot 7 ne peut pas proposer une vidéo d'ambiance au bon moment.
**Quand** : maintenant. Le banc (lot 5) montre toutefois que le premier frein est la règle du récit au passé
(lot 7) : le lot 6 la prépare, il ne la corrige pas.
**Avant de le lancer** : rien à faire. Si tu veux, corrige d'abord la lecture des 9 moments manqués
(`docs/eval/cinematiques_annotations.json`) et dis si les vidéos d'Emma au téléphone doivent pouvoir passer quand on
parle à Max.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 6) et docs/eval/cinematiques_ligne_de_base_20261211.md, puis
réalise le lot 6, et seulement lui : brouillon des émotions, enjeux, thèmes et « à l'écran » des cinématiques.

État au 11 décembre 2026 : lot 5 sur main (banc npm run eval:cinematics, corpus docs/eval/cinematiques_corpus.json,
annotations, ligne de base). Corpus maigre : 18 lignes de retour, 15 tours étiquetés. Constat : la règle du récit au
passé arrête tous les moments manqués rejoués ; les vidéos « Emma cherche reception » sont réservées à Emma alors que
l'appel est avec Max (champ « Personnage » de la fiche).

Dépôt : checkout canonique, remote https://github.com/memoways/ava-proto1, branche de lot depuis origin/main à jour.
Avant de coder : data-commit-sha publié, git status, branches et PR ouvertes, tâche Notion
https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f ; lire par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) video_triggers (cinématiques), video_label_vocabulary et cinematic_feedback.

Périmètre : un brouillon LLM par cinématique à partir de la description IA, du vocabulaire video_label_vocabulary
et des retours, en tableau dans docs/ (valeurs du vocabulaire seulement ; ce qui manque est listé à part), à faire
valider par Ulrich ou Romed. Signaler les champs « Personnage » qui empêchent une vidéo réclamée.

Limites : Base Caractères et Vidéos AVA en lecture seule, aucune écriture Notion sans accord explicite ; sélection,
gardes et réglages inchangés (lot 7) ; aucune migration ; coût LLM annoncé avant et rapporté.

Validations : tests des fonctions ajoutées, npm run test:quality, test:delivery, test:e2e:prepush si src/ change.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
CHANGELOG.md, docs/etat_courant.md, plan et tâche Notion à jour (case du lot 6, reçu daté).

Clôture : un lot puis stop, avec le prompt de reprise du lot 7 écrit dans docs/ et précédé de son explication en
langage simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment).
```
