# Plan : diagnostic du flux vidéo des avatars

11 décembre 2026. Demande d'Ulrich : voir, pour chaque session et chaque tour, la qualité vidéo réellement reçue,
si elle est restée stable, la latence réseau, les problèmes signalés et les messages du service vidéo (Anam, Tavus et
autres). Dans un repli, jamais au premier niveau.

## Ce qui existe

| Donnée | Où elle va | Visible dans l'admin |
| --- | --- | --- |
| Pistes, lecture bloquée, préchauffage (images/s, chemin réseau, région demandée), qualité réseau Daily, CPU | PostHog `prd4_streaming_avatar_media` seulement (`IndexPRD4.tsx`) | non |
| Synchro lèvres Anam par réplique | `voice_turn_events` `avatar_av_sync` | oui (Sessions) |
| Balise d'émotion par réplique | `voice_turn_events` | oui (Sessions) |
| Résolution reçue, débit, images perdues, gels, codec | nulle part | non |
| Avertissements serveur Anam (`SERVER_WARNING`), détails de coupure | non écoutés | non |

## Ce que les services donnent (documentation lue le 11 décembre)

- **Aucun** d'Anam, Tavus ou Daily ne renvoie après coup la résolution, le débit ou les images/s mesurés. Il faut les
  mesurer dans le navigateur, pendant l'appel.
- **Anam** : `GET /v1/sessions/{id}` (statut de fin, région, version du moteur) et `/v1/sessions/{id}/analytics`
  (latences par tour, interruptions, nombre d'avertissements et d'erreurs). Côté SDK : `SERVER_WARNING`,
  `CONNECTION_CLOSED` avec détails. À la demande, la session accepte `videoQuality` (nous envoyons `high` par défaut)
  et une taille `videoWidth` × `videoHeight` (non envoyée).
- **Tavus** : `GET /v2/conversations/{id}?verbose=true` (arrivée du visage, raison d'arrêt, transcription). Rien sur
  la vidéo.
- **Daily** (transport de Tavus et LemonSlice) : `getNetworkStats()` en direct (débit, pertes, gigue, aller-retour).
  Les journaux serveur d'une salle appartenant à Tavus ne nous sont probablement pas accessibles.

## Lots

### Lot 1 : mesurer dans le navigateur et afficher (aucune migration, aucune Edge Function)

- Un échantillonneur commun à tous les fournisseurs (nouveau module dans `src/services/streamingAvatar/`), toutes les
  secondes tant que la vidéo joue : élément `<video>` (`videoWidth`/`videoHeight`, événement `resize`,
  `getVideoPlaybackQuality()`), et quand la connexion WebRTC est accessible (Anam) `getStats()` : `frameWidth`,
  `frameHeight`, images/s, images perdues, gels et leur durée, paquets perdus, gigue, NACK/PLI, codec, débit calculé.
  Pour Tavus et LemonSlice : `getNetworkStats()` de Daily. HeyGen : élément vidéo.
- Écritures dans `voice_turn_events` (politique d'insertion existante : session de moins de 4 h) :
  `avatar_video_session` (fournisseur, modèle, réglages demandés, préchauffage, chemin réseau),
  `avatar_video_line` (une par réplique : résolution min/max, débit, images/s, gels, pertes, aller-retour),
  `avatar_video_event` (changement de résolution, gel, avertissement serveur, coupure et sa raison, qualité réseau
  dégradée, lecture bloquée). Volume borné par session ; jamais d'adresse IP, d'URL de salle, de jeton ni de texte dit.
- Écouter `SERVER_WARNING` et les détails de `CONNECTION_CLOSED` (Anam).
- Admin › Sessions : un repli fermé « Flux vidéo » (résumé : résolution stable ou variable, débit, gels, coupures,
  puis chronologie), et un repli par tour dans la conversation. Une valeur que le fournisseur ne donne pas
  s'affiche « non disponible », jamais zéro. Réutiliser la même source pour l'export de session s'il existe.
- Preuve : un appel réel Anam et un appel réel Tavus en local, repli relu, tests du calcul (agrégats, bornes).

État du lot 1 : fait le 11 décembre 2026, essayé en réel (Anam et Tavus). Observé : Daily ne donne ni gels, ni codec,
ni chemin réseau ni préchauffage ; avant sa première mesure il répond des zéros, écartés. Les rappels depuis la grille
sont en voix seule.

### Lot 2 : rapport du service après l'appel (Edge Function, redéploiement Lovable)

- Dans le repli, bouton « Charger le rapport du service » : action admin d'une Edge Function (clé serveur) qui lit
  Anam `sessions/{id}` + `analytics` ou Tavus `conversations/{id}?verbose=true` avec l'identifiant externe de la
  session. Ne renvoyer ni transcription ni URL.
- Preuve : redéploiement puis appel réel (rapport chargé sur une session récente).

### Plus tard, sur décision

- Réglage de la taille vidéo demandée à Anam (`videoWidth`/`videoHeight`), à décider d'après les mesures du lot 1.
- Même diagnostic pour les cinématiques préenregistrées (Gumlet) : hors de cette demande.
