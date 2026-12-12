# Cinématiques-souvenirs, lot 4 : chargement mesuré (12 décembre 2026)

## Appel d'Ulrich (sandbox-ulrich, MEMORY_LINK allumé, session 6c80fb87, Max, 12 tours)

| Tour | Choix | Par | Résultat | Décision → image |
|---|---|---|---|---|
| 2 | Max avec son fusil | sélecteur | montrée (note 5) | 2 036 ms (froid) |
| 5 | Max avec la voiture qui s'ouvre (J-4.10) | souvenir | **perdue : pas chargée en 2,5 s** | — |
| 6 | Max avec la voiture qui s'ouvre | sélecteur | montrée (note 5), un tour trop tard | 1 057 ms (déjà demandée) |
| 10 | vidéo `ec723721` (forêt) | sélecteur | **perdue : pas chargée en 2,5 s** | — |
| 11 | Max regarde le mort (J-3.16) | souvenir | **perdue : pas chargée en 2,5 s** | — |
| 12 | Max regarde le mort | souvenir | montrée, un tour trop tard | 763 ms (déjà demandée) |

Premier appel (session cae3d835, 4 tours) : une cinématique montrée en 1 938 ms (froid).

## Réseau seul (script local, poste de Zurich, même découpage que le préchargement)

Liste du flux, piste son, deux qualités d'image et leurs 4 premières secondes, vidéo jamais demandée puis aussitôt
redemandée :

| Vidéo Gumlet | Froid | Préparée |
|---|---|---|
| 6b0858ef… | 2 481 ms | 779 ms |
| 6a882422… | 1 271 ms | 675 ms |
| 6b0858dc… | 1 713 ms | 1 237 ms |
| 6ae6fc90… | 612 ms | 471 ms |

Le serveur vidéo répond « Miss from cloudfront » au premier accès. Le préchargement déplace ce coût avant le choix :
pour un souvenir, il commence quand le prompt du personnage est prêt (avant que la réplique soit écrite) ; pour le
sélecteur, pendant ses 1 à 2 s de réflexion.

## À mesurer en appel réel (lot 5)

`prewarm.state` et `prewarm.leadMs` sur chaque `cinematic_played` et chaque annulation `transition_cancelled`,
avec `PRELOAD` allumé sur sandbox-ulrich : attendu, plus aucune perte `startMissing: "media"` sur une vidéo
`warm`, et `decisionToStartMs` proche des 0,8 à 1,1 s d'une vidéo déjà vue.
