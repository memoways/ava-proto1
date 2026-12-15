# Reprise : la vidéo aussi au 2e appel d'une partie

```text
Ava (ava-proto1), un seul lot : donner sa vidéo au 2e appel d'une même partie, et adapter le quota de démarrages vidéo
pour l'équipe. Livrer jusqu'à la fusion, puis s'arrêter et donner le prompt du lot suivant (avec son explication simple
au-dessus : ce qu'il fait, pourquoi, quand, avant de le lancer, comment).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, partir de main à
jour. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, puis docs/constat_extraits_reprise_et_chronologie_20261210.md et
docs/plan_avatar_video_par_personnage.md (§9.1.3).

État vérifié le 15 décembre 2026 :
- Chez Benoît les réglages de Max sont bons : sa vidéo sort s'il est appelé en premier. Emma puis Max : Max en voix.
- src/pages/IndexPRD4.tsx, answerGridCallRef : « await activateTTSFallback('grid_call') » force la voix à chaque appel
  passé depuis la grille après le premier, dans tous les environnements. Un appel repris après rechargement est aussi en voix.
- Edge Function streaming-avatar-session : hasExternalSession répond 409 « An avatar session is already bound to this Ava
  session » à un deuxième démarrage vidéo dans la même session. Enlever grid_call sans traiter ce refus ne suffit pas.
- Quota : consume_game_rate_limit, seau streaming-avatar-start, 3 démarrages par 600 s et par compte, toutes sandbox
  confondues, refus compris. Les stations déclarées ont leur propre limite (stationStartsPer10Min).
- La raison du premier appel est écrasée dans sessions.streaming_avatar_fallback_reason par celle du deuxième.

À faire : (1) tracer l'ouverture et la fermeture d'une vidéo (salle, jeton, micro, place, mesure d'usage) et le contrat
de l'Edge ; (2) au 2e appel, fermer proprement la première salle, libérer la session externe, ouvrir celle du personnage
appelé par la même règle resolveCallVideo, avec repli en voix si elle échoue ; (3) ne jamais laisser deux salles ouvertes
(coût) ; compter correctement la place (acquire_conversation_seat) et les minutes vidéo ; (4) relever le quota pour les
comptes de l'équipe seulement, le public garde 3 ; (5) adapter les textes des deux règles dans
src/components/admin/EnvironmentVideoCard.tsx et src/services/environmentVideoHealth.ts ; (6) tests : Emma puis Max, Max
puis Max, échec de la 2e salle, quota.

Limites : le changement de personnage PENDANT un appel reste en voix (décision du 25 novembre). Aucun réglage de
production. Base Caractères Notion en lecture seule. SQL : migration dans supabase/migrations, appliquée par le chat
Lovable ; Edge Function : redéploiement explicite par Lovable, prouvé par un vrai appel ; demander l'accord d'Ulrich avant
ces deux opérations. Aucun accès au Trousseau. Gami DigiDouble exclu.

Validation : sur sandbox-ulrich, Emma puis Max puis Emma dans une même partie, trois vidéos, une seule salle ouverte à la
fois ; vérifier dans Diffusion › Comparer les environnements. Livraison : PR, CI verte sur le HEAD exact, garde
ship-pr.mjs par github-delivery-exec, docs et CHANGELOG dans la branche.
```
