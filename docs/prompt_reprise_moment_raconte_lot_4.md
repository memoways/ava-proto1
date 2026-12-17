# Prompt de reprise — L'image suit le moment raconté, lot 4

À coller dans une nouvelle conversation, après la publication du lot 3. Un seul lot, puis stop.

---

Ava — lot « L'image suit le moment raconté, lot 4 : la liste des moments qui manquent d'image ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Partir d'une branche de lot neuve.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, puis la section « Lot 3 » de
docs/constat_moment_raconte_images_20261217.md, src/services/toldMoment.ts et src/services/cinematicMissedExplanation.ts.

État au 17 décembre 2026 : lot 3 fusionné (note des extraits en mode test, phrases proposées sans effet mesurable au rejeu).
TOLD_MOMENT allumé sur sandbox-ulrich seulement. Appel `12d11035` : images notées 4,6 de moyenne, mais 10 tours sur 23 où le moment
raconté n'a aucune vidéo (J-1.02 cinq fois). Chaque fois, le journal écrit `overlay_told_moment_no_image` avec les souvenirs reconnus.

À faire :
1. Lire sur la page publiée (data-commit-sha) si le lot 3 est en ligne. Lire les appels notés depuis (lecture seule), notes des
   extraits comprises, à part de celles des cinématiques. Sans appel noté, le dire et continuer.
2. Dans l'admin (panneau des retours cinématiques), une liste « Moments racontés sans image » : pour chaque souvenir reconnu sans
   vidéo à montrer, sur les jours choisis, le nombre de tours et d'appels, le personnage, le titre du souvenir, et si une vidéo
   existe mais était déjà montrée. Triée par nombre de tours. Copiable (CSV ou Markdown) pour Ulrich et Romed. Lecture seule ;
   aucun texte de souvenir montré au-delà de son titre.
3. Tests unitaires du calcul et du panneau ; E2E seulement si le panneau change de structure.

Limites : aucune migration, aucune Edge Function ; textes des souvenirs fermés aux joueurs ; silence, interruption et demande à 480 ms
inchangés ; publication et allumage seulement avec l'accord d'Ulrich ; pas de banc pendant un appel, un seul rejeu à la fois ; Base
Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ;
aucun nom ni parole de testeur versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush. Livrer jusqu'à la fusion par la garde
(node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, via ~/CodeProjects/_shared/scripts/github-delivery-exec), CI verte.
Constat, etat_courant, CHANGELOG et tâche Notion « Cinématiques AVA » (Gamilab) à jour.
Clôture : fait, vérifié, restant, coût, SHA, puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
