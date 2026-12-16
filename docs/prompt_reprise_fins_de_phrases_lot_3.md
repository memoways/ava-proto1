# Prompt de reprise — Fins de phrases, lot 3 (vérifier sur un appel réel, puis les mots mal compris)

À coller dans une nouvelle conversation, après la publication du lot 2 et un appel réel. Un seul lot, puis stop.

---

Ava — lot « Fins de phrases, lot 3 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (invariants langue, parole, mains libres), docs/etat_courant.md, git status, les six derniers commits
de main, le début du CHANGELOG, puis docs/constat_fins_de_phrases_coupees.md.

Objectif : savoir si les derniers mots du joueur arrivent maintenant dans un vrai appel, puis réduire les mots mal compris
(prénoms, « Ouais », « D'accord »).

État au 16 décembre 2026 :
- Lot 2 : demande anticipée à Deepgram à 480 ms (PHRASE_ASK_SILENCE_MS), mot affiché gardé (keepShownEnding), fin de phrase
  recollée avant la réponse (continuesUnheardTurn). Banc : dernier mot correct 55 → 63 sur 72. Aucun appel réel mesuré.
- Décision d'Ulrich, ne pas revenir dessus : toutes les langues sont écoutées ; réponse dans la langue du départ.
- Banc local ignoré par git : output/eval-campaign/stt-bench/ (bench2.js, bench3.js, sons q* : dernier mot isolé).

Périmètre :
1. Vérifier data-commit-sha sur le site publié, puis relire le dernier appel d'Ulrich postérieur : mots perdus, fins
   reportées, recollages à tort (bruit pris pour un mot), délai avant la réponse. Sans appel postérieur, le dire et s'arrêter.
2. Mots mal compris : mesurer au banc l'effet des mots donnés en indice à Deepgram (dictionnaire) sur les prénoms et les
   petits mots du début, en fr, en et de, avant de changer quoi que ce soit.
3. Corriger seulement ce que la mesure justifie, avec tests et mesure avant et après.

Limites : durée du silence et réglages d'interruption inchangés sans l'accord d'Ulrich ; aucune migration ; Edge Function et
publication seulement avec son accord ; pas de banc pendant un appel ; Base Caractères Notion en lecture seule ; aucun accès
au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ; aucun nom ni parole de testeur versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush, tests STT et mains libres.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde via
~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; constat, etat_courant, CHANGELOG à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
