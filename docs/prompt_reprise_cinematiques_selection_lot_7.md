# Prompt de reprise : lot 7, sélection plus juste et plus variée

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : le choix des cinématiques change, derrière des réglages éteints par défaut : la règle du récit au
passé n'arrête plus les moments qui réclament une vidéo, un lien d'ambiance (émotion, enjeu, thème) s'ajoute au lien
concret, et les mêmes vidéos reviennent moins. Chaque changement est mesuré au banc.

**Pourquoi** et **enjeu** : au lot 5, aucun des moments manqués rejoués n'a eu de vidéo « comme en appel ». Sans ce
lot, tu continueras à voir peu de cinématiques, et toujours les mêmes.

**Quand** : maintenant. Il n'attend pas la validation des étiquettes pour la règle du passé et la variété. Le lien
d'ambiance, lui, ne vaudra en jeu qu'une fois les étiquettes reportées dans Notion et synchronisées.

**Avant de le lancer** : rien d'obligatoire. Utile : corriger le [brouillon des étiquettes](eval/cinematiques_etiquettes_brouillon.md)
et dire si les deux vidéos « Emma cherche reception » doivent pouvoir passer quand on parle à Max.

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 7), docs/eval/cinematiques_ligne_de_base_20261211.md et
docs/eval/cinematiques_etiquettes_brouillon.md, puis réalise le lot 7, et seulement lui : sélection des
cinématiques plus juste et plus variée, derrière des réglages éteints par défaut, mesurée au banc.

État au 11 décembre 2026 : lots 5 et 6 sur main. Banc npm run eval:cinematics (corpus
docs/eval/cinematiques_corpus.json, 15 tours étiquetés). La règle du récit au passé arrête tous les moments manqués
rejoués ; la lever telle quelle remplit aussi les moments sans bonne vidéo. Étiquettes : brouillon seulement
(docs/eval/cinematiques_etiquettes_brouillon.md et .json), à vérifier si Ulrich ou Romed l'ont reporté dans Notion
« Vidéos AVA » et synchronisé (au 11 décembre, ni Émotions, ni Enjeux, ni « À l'écran » n'y existent). 8 vidéos sur
49 n'ont ni émotion ni enjeu au brouillon. « Emma cherche reception » reste réservée à Emma.

Dépôt : checkout canonique, remote https://github.com/memoways/ava-proto1, branche de lot depuis origin/main à jour.
Avant de coder : data-commit-sha publié, git status, branches et PR ouvertes, tâche Notion
https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f ; lire par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) video_triggers, video_label_vocabulary, cinematic_feedback et le journal.

Périmètre : celui du lot 7 du plan. Un réglage par correction (rien ne change tant qu'il est éteint), effet de chacun
mesuré au banc contre la ligne de base, sur au moins deux passages. Pas de vidéo plutôt qu'une mauvaise. Si Notion
n'a pas les étiquettes, le banc peut les lire dans le JSON du brouillon, sans rien écrire en base, et le dire.

Limites : Base Caractères et Vidéos AVA en lecture seule ; aucun réglage de sandbox ou de production changé sans
accord ; aucune migration sans la signaler d'abord ; coût LLM annoncé avant et rapporté.

Validations : tests des règles ajoutées, npm run test:quality, test:delivery, test:e2e:prepush.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
CHANGELOG.md, docs/etat_courant.md, plan et tâche Notion à jour (case du lot 7, reçu daté).

Clôture : un lot puis stop, avec le prompt de reprise du lot 8 écrit dans docs/ et précédé de son explication en
langage simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment).
```
