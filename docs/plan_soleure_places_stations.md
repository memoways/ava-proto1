# Soleure — places simultanées et stations vidéo

Tâche Notion : [Soleure : limiter les accès simultanés en production](https://app.notion.com/p/43462322e595810fb857faba9b3cb239).
Plan court du lot 1 (section 6 B), écrit le 14 décembre 2026 sur main `4c7b07c8`.

## Écarts relevés avant le code (14 décembre)

- main est à `4c7b07c8` (lot 4 latence), pas `54b18488` ni `91fbfb3a` : aucun changement sur les places.
- Production, lue en base : Desktop et Tablette suivent le réglage global (vidéo), Smartphone en voix ;
  réglage global « Avatar vidéo » ; Max sur Tavus, Emma « Pas de vidéo » ; `TIMEOUT_SECONDS` 900.
  Aucune limite de places. Conforme à la page du 12 décembre.
- `consume_game_rate_limit` en production = définition du dépôt (démarrage vidéo 3 par 10 min).
- Tarifs relevés le 14 décembre : Tavus Builder 59 $/mois, 175 min, 0,35 $/min, 3 simultanés, 15 min
  par appel. Anam Explorer 49 $, 250 min, 3 simultanés, **10 min** ; Anam Growth 299 $, 2 000 min,
  0,12 $/min, 5 simultanés, **2 h** (la page Notion ne citait pas cette durée). ElevenLabs Creator 22 $
  (121 000 crédits), Pro 99 $ (600 000), Scale 299 $ (1,8 M). Rien qui change ce lot.

## Ce que fait le lot

1. **Places côté serveur** : table privée `private.conversation_seats`, une place par session.
   `acquire_conversation_seat` décide sous verrou par environnement : vidéo si la demande vient d'une
   station déclarée et qu'il reste une place vidéo, sinon voix s'il reste une place voix, sinon refus.
   Chaque décision est notée dans `private.conversation_admissions` (refus comptés pour le lot 2).
2. **Bail** : le navigateur confirme sa place toutes les 20 s ; sans nouvelle pendant le bail (90 s par
   défaut : onglet fermé, réseau coupé), la place se libère à la demande suivante. Raccrocher ou finir
   l'expérience la libère tout de suite. Une conversation en cours n'est jamais coupée.
3. **Stations** : le back-office crée un lien `?station=CODE` ; la tablette garde le code. La base ne
   garde que l'empreinte SHA-256. `?ecran=tablette` ou une tablette quelconque n'ouvre plus la vidéo
   quand les limites sont actives. Une station qui relance un appel remplace sa place précédente.
4. **Démarrage vidéo** : quand les limites sont actives, `streaming-avatar-start` refuse une session sans
   place vidéo ; une station passe de 3 à 30 démarrages par 10 min. Aucun changement d'Edge Function.
5. **Joueur** : 3e vidéo → l'appel part en voix ; 11e voix → « [personnage] est occupé, réessaie dans
   quelques minutes », retour au choix du personnage. Vidéo coupée (10 min Anam Explorer) → la suite en
   voix, par le repli existant.
6. **Back-office, Conversation › Orchestration** : activer, places vidéo et voix, bail, démarrages par
   station, stations (créer, renommer, retirer), occupation en direct et refus du jour. Réglage par
   environnement (clé `concurrency_limits`, lisible par les administrateurs seulement).

**Désactivé par défaut** : sans réglage enregistré, rien ne change. Si la fonction SQL manque ou échoue,
l'appel part comme avant (le compteur ne bloque jamais par panne).

## Hors lot

Budget et vue « Festival » (6 C), durée par mode, essai réel à 12, choix Anam/Tavus, vidéo d'Emma.
