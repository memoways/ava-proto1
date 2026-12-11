# Prompt de reprise : diagnostic vidéo des avatars, lot 1

**Ce qu'il fait** : pour chaque session et chaque réplique, enregistre la qualité vidéo réellement reçue et les
problèmes du flux, et les montre dans un repli « Flux vidéo » de Admin › Sessions.
**Pourquoi** et **enjeu** : aujourd'hui rien ne dit quelle résolution est arrivée ; une image floue ou saccadée ne
peut pas être expliquée.
**Quand** : maintenant.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_diagnostic_video_avatar.md, puis réalise le lot 1, et seulement le lot 1 : mesure du flux vidéo des
avatars dans le navigateur, enregistrement dans voice_turn_events, repli « Flux vidéo » (session et tour) dans
Admin › Sessions.

État au 11 décembre 2026 : main contient le plan (lot 0, docs), aucun code de diagnostic. Les diagnostics actuels
(onMediaDiagnostics) partent seulement vers PostHog ; avatar_av_sync (recordAvatarAvSync dans
src/services/voiceTelemetry.ts) est le modèle d'écriture et d'affichage (AvatarSyncByLine dans
src/components/admin/SessionsTab.tsx). Code : src/services/streamingAvatar/ (avSync.ts, networkPath.ts,
providers/anam.ts, tavus.ts, lemonslice.ts, heygen.ts).

Limites : aucune migration, aucune Edge Function, aucun changement des réglages vidéo envoyés aux services, base
Caractères Notion en lecture seule. Le diagnostic ne doit jamais bloquer ni ralentir une réplique. Jamais d'IP, d'URL
de salle, de jeton ni de texte dit dans les mesures. Valeur absente = « non disponible », jamais zéro.

Preuves : tests unitaires des agrégats et des bornes ; un appel réel local Anam et un Tavus (recette
« ava-local-video-recipe » de la mémoire : session connectée dans le panneau navigateur, micro simulé, 3 démarrages
de salle par 10 min) ; lignes relues en base et repli vu à l'écran.

Livraison selon CLAUDE.md et AGENTS.md (commit, PR, CI, garde ship-pr), CHANGELOG et docs/etat_courant.md à jour,
puis donner le prompt de reprise du lot 2.
```
