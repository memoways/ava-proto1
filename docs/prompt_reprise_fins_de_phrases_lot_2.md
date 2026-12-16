# Prompt de reprise — Fins de phrases coupées, lot 2 (le reste de phrase collé au tour suivant)

À coller dans une nouvelle conversation, après un appel réel d'Ulrich fait avec la langue verrouillée. Un seul lot, puis stop.

---

Ava — lot « Fins de phrases coupées, lot 2 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (dont les invariants parole et mains libres), docs/etat_courant.md, git status, les six derniers
commits de main, le début du CHANGELOG, puis docs/constat_fins_de_phrases_coupees.md.

Objectif : quand le joueur fait une pause au milieu d'une phrase, la fin ne doit plus partir au début de la phrase suivante.

État vérifié le 16 décembre 2026 :
- La langue de la partie est verrouillée (src/services/locale/languageLock.ts) : Deepgram reçoit toujours la langue choisie.
  Sur voix de synthèse, la fin était reportée 20 fois sur 120 avec la détection, 7 sur 120 en français.
- Cause restante, lue dans le code et non isolée par un essai : le tour est clos pendant une pause (endOfTurnStep,
  src/services/handsFreeVoice.ts), puis l'audio retenu est rejoué dans le tour suivant (src/services/deepgramSTT.ts) ; un mot
  entendu pendant que le personnage réfléchit ou parle, et refusé comme interruption, précède aussi la phrase suivante.
- continueCancelledPlayerTurn recolle déjà une phrase reprise avant que la réponse ait commencé.
- Banc local, s'il existe encore : output/eval-campaign/stt-bench/ et lang-bench/ (ignorés par git). Limite du relais :
  30 jetons par 60 s et par compte, partagée avec les appels réels d'Ulrich.

Périmètre :
1. Vérifier que le site publié contient le verrou (data-commit-sha), puis relire le dernier appel d'Ulrich : fins reportées,
   mots étrangers, prénoms, « Non » dit seul, événements prd4_language_lock_shown. Si le défaut a disparu, le dire et s'arrêter.
2. Sinon, reproduire le report sur le banc, puis corriger : recoller la fin à son tour si la réponse n'a pas commencé ; sinon
   ne pas la coller devant la phrase suivante. Tests, et même mesure avant et après.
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
