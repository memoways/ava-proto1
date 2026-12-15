# Plan — Mise à jour connexion HeyGen (dépréciation v1/v2)

Date : 2026-10-10. Source : https://developers.heygen.com/endpoint-version-comparison

## État des lieux

- La page HeyGen annonce la fin des endpoints REST vidéo v1/v2 (`api.heygen.com`) au 31 octobre 2026, au profit de la v3.
- Notre intégration d'avatar en direct utilise **LiveAvatar** (`api.liveavatar.com/v1/sessions/token` et `/sessions/stop`), un produit HeyGen distinct documenté sur docs.liveavatar.com. Ses endpoints restent en v1 et ne sont **pas** dépréciés.
- Seul appel `api.heygen.com` du projet : la sonde de diagnostic `probe=1` (`heygenCore`), hors chemin de production.
- SDK navigateur `@heygen/liveavatar-web-sdk` : 0.0.18 → 0.0.19 disponible (2026-09-16).

## Changements appliqués

1. **SDK 0.0.19** : rupture d'interface — `voiceChat: false` n'existe plus ; le micro s'active par défaut non muet. Remplacé par `voiceChat: { defaultMuted: true }` dans `src/services/streamingAvatar/providers/heygen.ts` pour garantir que le micro n'est jamais publié vers HeyGen (le micro appartient au pipeline STT d'Ava).
2. **Sonde de diagnostic** : `https://api.heygen.com/v2/avatars` → `https://api.heygen.com/v3/avatars` dans `supabase/functions/streaming-avatar-session/index.ts` (la v2 disparaît le 31/10/2026).

## Vérifications

- `bunx tsgo --noEmit -p tsconfig.app.json` : propre.
- `bunx vitest run src/components/prd4/ConversationScreen.streamingAvatar.test.tsx` : 4/4 verts.
- Edge Function `streaming-avatar-session` redéployée sur Lovable Cloud.

## Hors périmètre / non requis

- Aucune migration v3 des endpoints REST vidéo : le projet n'utilise ni génération de vidéos, ni traduction, ni templates HeyGen.
- Tavus (v2) : non concerné par cette dépréciation HeyGen.
- Aucun déploiement Production.

## Addendum — 15 décembre 2026 : SDK 0.0.23 (Chrome 160)

- Message HeyGen : mettre à jour `@heygen/liveavatar-web-sdk` en **0.0.23** avant le 5 janvier 2027 (Chrome 160 change la
  gestion des pistes WebRTC ; Edge, Brave et Electron suivent). En 0.0.21 ou moins : avatar possiblement sans image ni son.
- Appliqué : 0.0.19 → 0.0.23 (la 0.0.24 n'existe qu'en préversion `visuals`, non retenue). `livekit-client` monte à 2.26.3 ;
  la copie imbriquée de Nuance (2.25.0) disparaît au profit de celle-ci.
- La note HeyGen pour les versions ≤ 0.0.18 sans voice chat (`autoStart: false`) ne s'appliquait pas telle quelle : nous
  étions en 0.0.19 avec `defaultMuted: true`, qui démarrait vraisemblablement la capture du micro, simplement coupée. Nous passons à
  `{ autoStart: false, defaultMuted: true }`, plus strict.
- `bun.lock` (géré par Lovable, registre interne) n'est pas régénéré ici : Lovable le met à jour depuis `package.json`.
- Vérifié : typecheck, lint, tests avatar. Non vérifié : une vraie session HeyGen dans Chrome (recette Ulrich).
