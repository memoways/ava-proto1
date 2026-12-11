# Prompt de reprise : diagnostic vidéo des avatars, lot 2

**Ce qu'il fait** : ajoute dans le repli « Flux vidéo » un bouton qui charge le rapport d'Anam ou de Tavus sur l'appel
(raison de fin, région, latences, avertissements).
**Pourquoi** et **enjeu** : le navigateur dit ce qui est arrivé, pas ce que le service a vu de son côté ; sans cela, la
cause d'une coupure reste une supposition.
**Quand** : facultatif ; utile surtout après un appel qui s'est mal passé.
**Avant de le lancer** : rien à faire. Un redéploiement de la fonction par Lovable fera partie du lot.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_diagnostic_video_avatar.md, puis réalise le lot 2, et seulement le lot 2 : dans le repli « Flux vidéo »
de Admin › Sessions, un bouton « Charger le rapport du service » qui appelle une action admin d'une Edge Function (clé
côté serveur) lisant Anam sessions/{id} et analytics, ou Tavus conversations/{id}?verbose=true.

État au 11 décembre 2026 : lot 1 livré (mesure dans le navigateur, voice_turn_events avatar_video_session,
avatar_video_line, avatar_video_event ; src/services/streamingAvatar/videoDiagnostics.ts,
src/services/avatarVideoReading.ts, src/components/admin/AvatarVideoDiagnostics.tsx). L'identifiant externe de la
salle est enregistré par updatePRD4StreamingAvatar (streaming_avatar_session_id, appelé dans
src/pages/IndexPRD4.tsx) : vérifier la colonne et qu'une session à plusieurs salles ne garde que la dernière.
La fonction existante des services vidéo est supabase/functions/streaming-avatar-session.

Limites : aucune migration, aucun changement des réglages vidéo, base Caractères Notion en lecture seule. La fonction
ne renvoie ni transcription, ni URL, ni jeton, ni IP ; accès réservé aux admins, vérifié côté serveur. Valeur absente
= « non disponible ».

Preuves : tests de la fonction (filtrage des champs, refus sans admin) ; redéploiement par Lovable (merge et
publication ne redéploient pas les fonctions) puis un appel réel : rapport chargé sur une session récente, pour Anam
et pour Tavus.

Livraison selon CLAUDE.md et AGENTS.md (commit, PR, CI, garde ship-pr), CHANGELOG et docs/etat_courant.md à jour.
S'il reste un lot, donner son prompt de reprise avec son explication ; sinon, le dire.
```
