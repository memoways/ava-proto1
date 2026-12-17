# Prompt de reprise — L'image suit le moment raconté, lot 2

À coller dans une nouvelle conversation, après un appel réel noté avec le réglage allumé. Un seul lot, puis stop.

---

Ava — lot « L'image suit le moment raconté, lot 2 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, puis en entier
docs/constat_moment_raconte_images_20261217.md.

Objectif : savoir si la règle du lot 1 améliore les images en appel réel, et préparer les textes qui manquent aux vidéos.

État au 17 décembre 2026 : réglage TOLD_MOMENT livré, éteint par défaut. Rejeu : 17 mauvaises vidéos sur 23 écartées, 30 bonnes sur
44 perdues ; rien de prouvé. 46 des 53 vidéos reliées à un souvenir n'ont aucun texte écrit, dont les 33 extraits.

À faire :
1. Vérifier sur la page publiée que le lot 1 est en ligne et lire le réglage réel de sandbox-ulrich. S'il est éteint ou si aucun
   appel n'a été noté depuis, le dire et passer au point 3.
2. Lire l'appel noté (lecture seule) : moment reconnu à chaque tour, vidéo montrée, note, extraits attendus et perdus, attentes
   d'extrait, vitesse. Comparer aux 81 notes rejouées. Dire ce que le nombre de notes permet de conclure, ou non.
3. Proposer une phrase courte et factuelle par vidéo sans texte (qui, où, ce qui se passe), tirée du souvenir relié et de la
   description de l'image. Un tableau pour Ulrich dans docs ; il décide et l'écrit dans Notion. Ne rien écrire dans Notion.
4. Mesurer par rejeu ce que ces phrases changeraient (scripts/eval-judge/toldMomentReplay.ts), sans modifier le jeu.

Limites : aucun code du jeu dans ce lot ; aucune migration ; aucune Edge Function ; textes des souvenirs toujours fermés aux
joueurs ; allumage et publication seulement avec l'accord d'Ulrich ; pas de banc pendant un appel, un seul rejeu à la fois ; Base
Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif
sur Ava ; aucun nom ni parole de testeur versionné.

Validations et livraison : docs seulement, donc pas de CI sur la PR ; garde node .github/scripts/ship-pr.mjs --pr N --head SHA
--merge (gh et garde via ~/CodeProjects/_shared/scripts/github-delivery-exec) ; si le banc change, npm run test:quality et
npm run test:delivery. Constat, etat_courant, CHANGELOG et tâche Notion « Cinématiques AVA » (Gamilab) à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication, ou dire qu'il ne reste rien.
