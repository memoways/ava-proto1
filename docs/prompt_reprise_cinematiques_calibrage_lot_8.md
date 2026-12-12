# Prompt de reprise : lot 8, calibrage et production

> **Caduc depuis le 12 décembre 2026** : la règle du récit au passé est retirée et le cap a changé (décision d'Ulrich). Ce lot 8 est remplacé par le [plan cinématiques-souvenirs](plan_cinematiques_souvenirs.md) ; prochain lot : [lot 1](prompt_reprise_cinematiques_souvenirs_lot_1.md).

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : après une série d'appels en mode test, rejoue les tours, compare à la ligne de base, ajuste les
réglages et dresse pour Romed la liste des cinématiques à produire ou à refaire.

**Pourquoi** et **enjeu** : le lot 7 a été mesuré sur 15 tours seulement. Sans de nouveaux retours, impossible de dire
quels réglages allumer, ni quelles vidéos manquent.

**Quand** : plus tard, quand de nouveaux appels notés existent. Le lancer maintenant redonnerait les mêmes chiffres.

**Avant de le lancer** : publier, allumer « Lien exact pendant un récit » et « Faux passés corrigés » dans
sandbox-ulrich, faire quelques appels en mode test et noter les vidéos. Utile : valider le
[brouillon des étiquettes](eval/cinematiques_etiquettes_brouillon.md) et le reporter dans « Vidéos AVA ».

**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 8), docs/eval/cinematiques_lot_7_20261211.md et
docs/eval/cinematiques_ligne_de_base_20261211.md, puis réalise le lot 8, et seulement lui : calibrage à partir des
nouveaux retours.

État au 12 décembre 2026 : l'écran Vidéo › Cinématiques ne garde qu'un choix de sélection (« pendant que le
personnage raconte le passé » : aucune vidéo, ou lien exact si film vu). Rotation et notes sont retirées du code (les
notes ne changent jamais le choix, décision d'Ulrich) ; les faux passés sont toujours ignorés ; l'ambiance reste dans
le code, éteinte et sans réglage à l'écran. Une vidéo choisie encore en chargement à la fin de la réplique est
désormais montrée. Vérifie le réglage enregistré par environnement avant de conclure.
Étiquettes thèmes / émotions / enjeux : brouillon seulement, à vérifier si elles sont dans Notion et synchronisées.

Dépôt : checkout canonique, remote https://github.com/memoways/ava-proto1, branche de lot depuis origin/main à jour.
Avant de coder : data-commit-sha publié, git status, branches et PR ouvertes, tâche Notion
https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f ; lire par le MCP Lovable Ava
(1265958d-b74e-40f2-917d-182fe05163fc) video_triggers, cinematic_feedback et le journal. S'il n'y a pas de nouveaux
retours depuis le 11 décembre, le dire et s'arrêter.

Périmètre : rejeu des nouveaux tours étiquetés, comparaison à la ligne de base, réglages proposés avec leurs mesures,
liste « à produire / à refaire » pour Romed. Pas de vidéo plutôt qu'une mauvaise.

Limites : Base Caractères et Vidéos AVA en lecture seule ; aucun réglage de sandbox ou de production changé sans
accord ; aucune migration sans la signaler d'abord ; coût LLM annoncé avant et rapporté.

Validations : tests des règles ajoutées, npm run test:quality, test:delivery, test:e2e:prepush.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par node .github/scripts/ship-pr.mjs --pr NUMERO
--head SHA_COMPLET --merge (via github-delivery-exec), sans demander. CHANGELOG.md, docs/etat_courant.md, plan et
tâche Notion à jour (case du lot 8, reçu daté).

Clôture : un lot puis stop ; recette humaine (Ulrich, Romed) avant toute production.
```
