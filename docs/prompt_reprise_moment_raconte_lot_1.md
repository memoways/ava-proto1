# Prompt de reprise — L'image suit le moment raconté, lot 1

À coller dans une nouvelle conversation. Le coller vaut accord d'Ulrich sur la piste décrite. Un seul lot, puis stop.

---

Ava — lot « L'image suit le moment raconté, lot 1 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, git status, les six derniers commits de
main, le début du CHANGELOG, puis docs/constat_moment_raconte_images_20261217.md en entier.

Objectif : extraits et cinématiques suivent ce que le personnage raconte, plus un mot commun.

État au 17 décembre 2026 (aucun code du jeu modifié) :
- Appel 91d34773, « pas vu » : 1 extrait au dernier tour ; cinématiques notées 0, 0, 0, 4, 0, 0, 0, 3.
- Cause : extraits et lien « souvenir » partent des souvenirs envoyés au personnage, pas du souvenir raconté ; un mot commun
  suffit ; une cinématique à l'écran bloque l'extrait suivant.
- Rejeu (scripts/eval-judge/toldMomentReplay.ts, 81 notes) : vidéo du moment raconté 4,23 de moyenne (13 notes), vidéo d'un
  autre moment 3,07 (15), vidéo d'un moment alors que rien n'est raconté 2,00 (7). Une règle stricte retire aussi 23 bonnes
  vidéos (4 ou 5).

Règle à coder, derrière un réglage par environnement, éteint par défaut :
1. Une question au modèle par réplique : quel moment raconte-t-il (deux au plus), parmi tous les souvenirs du personnage qui ont
   une vidéo, ou aucun. Réutiliser l'identification des extraits (src/services/extractSelection.ts) : pas un appel de plus.
2. Film pas vu et extrait relié pas encore montré : l'extrait d'abord. Sinon la cinématique du moment.
3. Aucun moment : aucune vidéo reliée à un moment ; l'ambiance garde ses règles actuelles.
4. Le mot commun ne décide plus ; le jour de l'histoire vient du moment raconté.
5. Une cinématique à l'écran ne fait plus perdre l'extrait : proposer à Ulrich « il attend la fin » ou « il la remplace », avec
   un exemple, avant de coder ce point.

Périmètre : extractSelection.ts, cinematicMemoryLink.ts, overlayVideoSelector.ts, cinematicSelectionRules.ts,
videoTurnPriority.ts, leur appel dans IndexPRD4.tsx, le réglage et le journal des décisions vidéo.
Mesure : rejeu avant et après sur l'appel 91d34773 et sur les notes (eval:cinematics, eval:extracts). Compter aussi les bonnes
vidéos perdues. Vérifier que le choix n'est pas plus lent. Ne rien annoncer sur la qualité avant un appel réel noté.

Limites : silence, interruption et demande à 480 ms inchangés ; aucune migration ; aucune Edge Function ; réglage allumé et
publication seulement avec l'accord d'Ulrich ; pas de banc pendant un appel ; Base Caractères Notion en lecture seule ; aucun
accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ; aucun nom ni parole de testeur
versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush. Livraison : branche du lot, commit, push,
PR, CI regression-gates verte sur le HEAD exact, garde node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde
via ~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; constat, etat_courant, CHANGELOG et
tâche Notion « Cinématiques AVA » (Gamilab) à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
