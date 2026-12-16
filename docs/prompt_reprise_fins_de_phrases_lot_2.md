# Prompt de reprise — Fins de phrases coupées, lot 2 (le reste de phrase collé au tour suivant)

À coller dans une nouvelle conversation. Un seul lot, puis stop.

---

Ava — lot « Fins de phrases coupées, lot 2 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (dont les invariants parole et mains libres), docs/etat_courant.md, git status, les six derniers
commits de main, le début du CHANGELOG, puis docs/constat_fins_de_phrases_coupees.md.

Objectif : quand le joueur fait une pause au milieu d'une phrase, la fin ne doit plus partir au début de la phrase suivante.

État vérifié le 16 décembre 2026 :
- Décision d'Ulrich : le joueur parle la langue qu'il veut dans toutes les parties (Deepgram `multi`, indices fr, en, de,
  src/services/stt/localeRequest.ts) ; le personnage répond toujours dans la langue choisie au départ. Ne pas revenir dessus.
- Mesure du 16 décembre, voix de synthèse, règle « voix », 48 passages par ligne, fin reportée au tour suivant : français
  8 (2 en `fr` seul), anglais 6 (6 en `en` seul), allemand 8 (6 en `de` seul). En français, les 8 cas viennent de « Ouais,
  peut-être. [pause] … » et « D'accord. [pause] … » ; en anglais et en allemand, surtout des mêmes phrases.
- Cause restante, lue dans le code et non isolée par un essai : le tour est clos pendant une pause (endOfTurnStep,
  src/services/handsFreeVoice.ts), puis l'audio retenu est rejoué dans le tour suivant (src/services/deepgramSTT.ts) ; un mot
  entendu pendant que le personnage réfléchit ou parle, et refusé comme interruption, précède aussi la phrase suivante.
- continueCancelledPlayerTurn recolle déjà une phrase reprise avant que la réponse ait commencé.
- Banc local, s'il existe encore : output/eval-campaign/stt-bench/ (ignoré par git ; bench.js, fr1..8, en1..8, de1..8 × trois
  voix ; `groups(listes, 8)` dans la page locale). Limite du relais :
  30 jetons par 60 s et par compte, partagée avec les appels réels d'Ulrich.

Périmètre :
1. Relire le dernier appel d'Ulrich s'il est postérieur à la publication (data-commit-sha) : fins reportées, petits mots mal
   compris, prénoms. Sans nouvel appel, partir du banc, qui reproduit déjà le défaut.
2. Corriger : recoller la fin à son tour si la réponse n'a pas commencé ; sinon
   ne pas la coller devant la phrase suivante. Tests, et même mesure
   avant et après, dans les trois langues.
3. Ne pas changer la durée du silence ni les réglages d'interruption sans l'accord d'Ulrich.

Limites : aucune migration sauf nécessité expliquée et acceptée ; Edge Function redéployée par Lovable seulement avec l'accord
d'Ulrich ; publication du site séparée ; ne pas lancer le banc pendant un appel ; Base Caractères Notion en lecture seule ;
aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava. Aucun nom ni parole de
testeur dans les fichiers versionnés.

Validations : npm run test:quality, npm run test:delivery, tests STT et mains libres.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde via
~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; constat, etat_courant et CHANGELOG à
jour dans la branche.
Clôture : fait, vérifié, restant, coût réel, SHA final ; puis le prompt du lot suivant précédé de son explication (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
