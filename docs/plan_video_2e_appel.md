# Vidéo à chaque appel d'une partie, quota de l'équipe

Lot unique du 15 décembre 2026, issu de [la reprise](prompt_reprise_video_2e_appel.md).

## Règle

- Chaque appel d'une partie suit la même règle (`resolveCallVideo`) : Emma, puis Max, puis Emma ont chacun leur vidéo.
- **Une seule salle vidéo ouverte à la fois.** La salle précédente est fermée avant l'ouverture de la suivante.
- Changer de personnage **pendant** un appel continue en voix (décision du 25 novembre, inchangée).
- Un appel repris après un rechargement de page reste en voix (inchangé).
- Démarrages vidéo par 10 minutes : 3 pour un joueur, 30 pour un membre de l'équipe (`admin_users`). Une station déclarée
  garde son propre réglage.

## Comment

| Étape | Où |
|---|---|
| La salle du 2e appel s'ouvre pendant la sonnerie | `startGridPreparation`, `openCallOutput` (`IndexPRD4.tsx`) |
| Attente de la fermeture précédente, 8 s au plus, sinon voix (`previous_room_open`) | `callRoomGate.ts` |
| Raccrocher pendant la connexion ne laisse aucune salle derrière lui | `providers/{anam,heygen,lemonslice,nuance}.ts` (Tavus le faisait déjà) |
| Le serveur ferme lui-même la salle précédente avant d'en créer une ; s'il n'y arrive pas, il refuse (409) | `_shared/previousAvatarSession.ts` |
| Deux démarrages simultanés : un seul gagne, l'autre est fermé | `bindExternalSession` (écriture conditionnelle) |
| Place demandée à chaque appel, libération tardive prise en compte | `conversationSeats.ts` |
| Quota de l'équipe ; fermer une salle n'est jamais refusé (12 → 120) | `20261215230000_team_avatar_start_quota.sql` |

Le serveur ne sait fermer lui-même que Tavus et LemonSlice. HeyGen, Anam et Nuance vivent dans la connexion du
navigateur, qui la ferme avant de demander la suivante.

Minutes vidéo : chaque salle a son propre compteur, plusieurs salles s'additionnent.

## Ce qui est enregistré

Un événement `call_video` par appel dans `experience_events` (personnage, vidéo affichée, voix, échec ou raccroché avant
l'image, délai, raison). Les colonnes `streaming_avatar_*` de `sessions` décrivent le **dernier appel vidéo** seulement.
« Comparer les environnements » montre le dernier appel et la liste : « 1. Emma : vidéo en 5,2 s · 2. Max : voix ».

## Mise en service

Dans n'importe quel ordre, sans casse : tant que l'Edge Function n'est pas redéployée, le 2e appel reçoit un refus et
part en voix, comme avant. Il faut les trois : migration (chat Lovable), redéploiement de `streaming-avatar-session`,
publication du site.

## Validation

Sur `sandbox-ulrich`, dans une même partie : Emma, Max, Emma. Trois vidéos, puis vérification dans Diffusion › Comparer
les environnements.
