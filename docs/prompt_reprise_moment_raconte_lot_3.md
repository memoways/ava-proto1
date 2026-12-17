# Prompt de reprise — L'image suit le moment raconté, lot 3

À coller dans une nouvelle conversation, après la publication du lot 2 et un appel réel noté. Un seul lot, puis stop.

---

Ava — lot « L'image suit le moment raconté, lot 3 : textes des vidéos et note des extraits ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Partir d'une branche de lot neuve.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, puis en entier
docs/constat_moment_raconte_images_20261217.md et src/services/toldMoment.ts.

État au 17 décembre 2026 : lot 2 fusionné. Réglage TOLD_MOMENT allumé sur sandbox-ulrich seulement. Un moment raconté sans vidéo, ou
une reconnaissance qui échoue, ne montre plus d'image générale. Rejeu sur 86 notes : mauvaises vidéos gardées 8 → 1, bonnes 17 → 9,
tours sans image 12 → 48. 46 des 53 vidéos reliées à un souvenir n'ont aucun texte écrit, dont les 33 extraits. Un extrait du film ne
peut pas être noté en mode test.

À faire :
1. Lire sur la page publiée (data-commit-sha) si le lot 2 est en ligne, et le réglage réel de sandbox-ulrich. Lire l'appel noté
   depuis (lecture seule) : images montrées, notes, tours sans image, motifs overlay_told_moment_no_image et
   overlay_told_moment_unknown, citations refusées (rejectedCue). Sans appel noté, le dire et continuer.
2. Permettre de noter un extrait du film de 0 à 5 en mode test, comme une cinématique, sans rien changer à sa lecture ni à la
   conversation. Vérifier d'abord que cinematic_feedback l'accepte sans migration ; sinon, s'arrêter et le dire. Séparer extraits et
   cinématiques dans les moyennes. Mettre à jour la règle d'AGENTS.md (« never a film extract »).
3. Proposer une phrase courte et factuelle par vidéo sans texte (qui, où, ce qui se passe), tirée du souvenir relié et de la
   description de l'image. Un tableau dans docs ; Ulrich décide et l'écrit dans Notion. Ne rien écrire dans Notion.
4. Mesurer par rejeu ce que ces phrases changeraient (scripts/eval-judge/toldMomentReplay.ts), sans les mettre dans le jeu.

Limites : aucune migration, aucune Edge Function ; textes des souvenirs fermés aux joueurs ; silence, interruption et demande à 480 ms
inchangés ; publication et allumage seulement avec l'accord d'Ulrich ; pas de banc pendant un appel, un seul rejeu à la fois ; Base
Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ;
aucun nom ni parole de testeur versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush. Livrer jusqu'à la fusion par la garde
(node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, via ~/CodeProjects/_shared/scripts/github-delivery-exec), CI verte.
Constat, etat_courant, CHANGELOG et tâche Notion « Cinématiques AVA » (Gamilab) à jour.
Clôture : fait, vérifié, restant, coût, SHA, puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
