# Reprise — cinématiques abandonnées au chargement : vérifier en appel réel

Ava Proto 1 (`/Users/ulrich/CodeProjects/memoways/ava-proto1`). Lire `AGENTS.md`, `docs/etat_courant.md`, `git status`, les six
derniers commits de `origin/main` et la section « Lot 7 » de `docs/constat_moment_raconte_images_20261217.md`.

## Objectif

Après publication (accord d'Ulrich) et quelques appels, recompter les abandons `overlay_start_deadline` avec vidéo pas prête,
face à la mesure de départ : 10 sur 154 (18 au 31 décembre 2026).

## Faire

1. Vérifier le commit publié (MCP Lovable, projet `1265958d-b74e-40f2-917d-182fe05163fc`). Non publié : le dire et s'arrêter.
2. Lecture seule de `experience_events` depuis la publication : lancées, abandons, appareil, environnement, état de préparation,
   tampon, délai d'apparition. Signaler tout appel Safari natif ou connexion lente.
3. Dire si le lot suffit ; ne proposer une suite que si les abandons restent.

## Limites

Lecture seule : aucune écriture dans la base ni dans Notion, aucun réglage, aucune publication sans accord. Aucun accès au
Trousseau macOS. Clore par un prompt de reprise autonome précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand,
avant de le lancer, comment), avec cette même obligation, ou dire qu'aucun lot ne suit.
