# Prompt de reprise — Fins de phrases coupées, lot 1 (le français demandé en français)

À coller dans une nouvelle conversation. Un seul lot, puis stop.

---

Ava — lot « Fins de phrases coupées, lot 1 ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (dont les invariants parole et mains libres), docs/etat_courant.md, git status, les six derniers
commits de main, le début du CHANGELOG, puis docs/constat_fins_de_phrases_coupees.md.

Objectif : sur sandbox-ulrich seulement, une session française est transcrite en français, pour que les fins de phrases du
joueur ne glissent plus au tour suivant et ne soient plus prises pour une autre langue.

État vérifié le 16 décembre 2026 (à revérifier contre origin/main) :
- `resolveDeepgramLanguage` (supabase/functions/_shared/deepgramDefaults.ts) transforme `fr` et `fr-fr` en `multi` depuis
  #276 : aucun réglage ne peut imposer le français. Décision écrite dans docs/plan_multilingue_ava.md (lot M2).
- Essai contrôlé, règle « voix » : fin reportée au tour suivant 20 fois sur 120 en `multi`, 7 sur 120 en `fr` ; mots
  retrouvés 86 % contre 94 %. Voix de synthèse : pas une preuve d'usage.
- `fr` ne corrige pas les prénoms mal compris en fin de phrase, ni les coupures pendant une pause (vues aussi en anglais).
- Banc local, s'il existe encore : output/eval-campaign/stt-bench/ (ignoré par git). Limite du relais : 30 jetons par
  60 s et par compte, partagée avec les appels réels d'Ulrich.

Périmètre :
1. Ajouter un choix explicite « français seul » à côté de la détection automatique, réglable par environnement. Défaut
   inchangé partout ; aucun effet sur l'anglais et l'allemand. Tests des deux chemins (navigateur et Edge Function).
2. Essayer `fr` avec la règle du silence « mots » sur le banc (non mesuré).
3. Dire à Ulrich quel réglage changer sur sandbox-ulrich, puis quel appel faire. Relire ensuite cet appel : fins reportées,
   mots étrangers, prénoms.
4. Ne pas traiter dans ce lot le reste de phrase collé au tour suivant : c'est le lot 2, à écrire selon l'appel.

Limites : sandbox-benoit, la campagne et la production inchangés ; aucune migration sauf nécessité expliquée et acceptée ;
Edge Function redéployée par Lovable seulement avec l'accord d'Ulrich ; ne pas lancer le banc pendant un appel ; Base
Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent
actif sur Ava. Aucun nom ni parole de testeur dans les fichiers versionnés.

Validations : npm run test:quality, npm run test:delivery, tests STT et mains libres.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde via
~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; constat, etat_courant et CHANGELOG à
jour dans la branche.
Clôture : fait, vérifié, restant, coût réel, SHA final ; puis le prompt du lot suivant précédé de son explication (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
