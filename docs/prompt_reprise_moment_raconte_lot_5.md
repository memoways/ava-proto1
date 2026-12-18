# Prompt de reprise — L'image suit le moment raconté, lot 5

À coller dans une nouvelle conversation, après un ou deux appels « film pas vu » avec le nouveau réglage allumé. Un seul lot, puis stop.

---

Ava — lot « L'image suit le moment raconté, lot 5 : régler l'équilibre extraits / cinématiques d'après les appels ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Partir d'une branche de lot neuve.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, puis la section « Lot 4 » de
docs/constat_moment_raconte_images_20261217.md et src/services/unseenCinematicBalance.ts.

État au 18 décembre 2026 : lot 4 fusionné. Réglage UNSEEN_BALANCE « Film pas vu : les extraits d'abord » éteint partout à la fusion
(1 cinématique d'avance, 2 tours après toute vidéo). Rejeu sur 3 appels : 17 cinématiques → 10, 12 extraits inchangés. Notes après
coup en mode test (`structured.late`). Liste « Moments racontés sans image » dans l'admin.

À faire :
1. Lire sur la page publiée (data-commit-sha) si le lot 4 est en ligne, et les réglages vidéo réels de sandbox-ulrich (lecture seule).
   Si le réglage n'est pas allumé ou s'il n'y a aucun appel depuis, le dire et s'arrêter : rien à mesurer.
2. Sur les appels « film pas vu » depuis l'allumage : nombre et tours des cinématiques et des extraits, notes à part (après coup
   comprises), cinématiques retenues par `unseen_extracts_first` et `unseen_after_video`, commentaires d'Ulrich. Comparer aux trois
   appels du lot 4.
3. Proposer les valeurs d'après ces chiffres, avec ce que chacune change. Corriger le code seulement si un défaut est prouvé.
4. Mettre à jour la liste des moments sans image et nommer les trois souvenirs à produire en premier.

Limites : aucune migration, aucune Edge Function ; textes des souvenirs fermés aux joueurs ; silence, interruption et demande à 480 ms
inchangés ; publication, allumage et changement de réglage seulement avec l'accord d'Ulrich ; pas de banc pendant un appel, un seul
rejeu à la fois ; Base Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un
seul agent actif sur Ava ; aucun nom ni parole de testeur versionné.

Validations si le code change : npm ci si les dépendances locales sont en retard, npm run test:quality, npm run test:delivery,
npm run test:e2e:prepush. Livrer jusqu'à la fusion par la garde (node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, via
~/CodeProjects/_shared/scripts/github-delivery-exec), CI verte. Lot de documentation seul : pas de CI, garde directe.
Constat, etat_courant, CHANGELOG et tâche Notion « Cinématiques AVA » (Gamilab) à jour.
Clôture : fait, vérifié, restant, coût, SHA, puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
