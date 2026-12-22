# Micro prêt avant l'appel

Tâche Notion : [Anticiper la demande d'autorisation du micro](https://app.notion.com/p/e5362322e595838b8da3010f74858f22).
Décisions d'Ulrich (22 décembre 2026) : demande à l'accueil avant la vidéo ; test avec choix du micro ; en cas de refus,
vidéo possible mais appel en attente avant la sonnerie.

## Problème

Retour de Romed (22 décembre, Chrome sur Mac) : la demande du navigateur arrive après le bonjour, il faut cliquer sur le
bouton rouge, puis le personnage n'entend rien.

| Constat | Cause |
| --- | --- |
| Demande après le bonjour | Aucune étape micro avant l'appel. **Établi** (code). |
| Bouton rouge à cliquer | L'app abandonnait au bout de 10 s, fenêtre du navigateur encore ouverte. **Établi** : `microphone_permission timed out after 10000ms` dans 3 sessions de Romed. |
| Micro autorisé, rien d'entendu | Deux appels avec 6 à 15 s de son envoyées par essai, aucun mot, aucune erreur. **Cause non prouvée** ; piste : mauvais micro ou micro muet. Le niveau n'était pas mesuré. |

## Lot 2 : retours d'Ulrich (22 décembre 2026)

Décisions, qui remplacent celles du lot 1 quand elles les contredisent :

- **Une fois le micro entendu sur un appareil** (`ava_mic_verified`, gardé sur l'appareil), l'accueil n'affiche plus rien sur
  le micro. Si le navigateur a retiré l'autorisation : un clic sur « Autoriser le micro », sans second test.
- **Pas de démarrage sans micro qui fonctionne.** « Continuer sans micro » est retiré ; « Commencer » et « Reprendre » attendent
  qu'une voix ait été entendue. Micro silencieux : autre micro ou « Réessayer ». Exception : un navigateur incapable de mesurer
  le son n'est pas bloqué.
- **Micro ouvert dès le début de l'appel** : le bouton dit « Micro ouvert » (le toucher le coupe). Pendant le bonjour, la capture
  est ouverte mais en pause : rien de ce qui est dit alors n'est pris, pour que la voix du personnage ne devienne pas un tour.
  Le bonjour ne peut donc plus être interrompu.
- Un micro signalé sans aucun signal pendant un appel est retesté à la visite suivante.
- Textes : sonnerie en mains libres (plus de « clique sur le bouton micro ») et phrase de confidentialité sur le micro.
  Migration `20261223000000_translations_mic_from_start.sql`.

## Cas Romed (22 décembre, Chrome sur Mac)

| Fait | Statut |
| --- | --- |
| Demande du navigateur après le bonjour, abandon à 10 s (`20f5d487`) | **Prouvé** (`capture_error`). |
| Puis environ 13 s de son envoyées, aucun mot, aucune erreur (`20f5d487`) | **Prouvé**. Le niveau n'était pas mesuré. |
| À 14:05, session `ea34e3b4` de `sandbox-romed` : Chrome, autorisation `granted`, niveau `silent` sur deux ouvertures de 7 à 12 s | **Prouvé** : le micro choisi ne donnait aucun signal. |
| À 14:38, session `ffef5c76` : niveau `ok`, mots reconnus | **Prouvé**. |
| Matin et 14:05 ont la même cause (mauvais micro ou micro muet dans Chrome ou macOS) | **Supposé** ; l'appareil de ces sessions n'est pas identifié. |

À 14:05 le message « aucun son » (12 s) n'est pas apparu : le micro a été coupé avant. Le test obligatoire du lot 2 arrête ce cas
à l'accueil.

## Ce qui est fait (lot 1)

- **Accueil** : « Autoriser le micro » avant « Commencer », ou « Continuer sans micro ». Déjà autorisé : aucun clic en plus.
- **Test** : « Dis bonjour », barre de niveau, choix d'un autre micro après 6 s sans voix. Jamais obligatoire. Rien n'est
  enregistré ni envoyé ; le micro choisi reste sur l'appareil.
- **Choix du personnage** : vérification dans le clic, avant la sonnerie. Refus : « Réessayer » ou « Retour », sans place
  réservée ni temps décompté. Vaut aussi pour le raccourci d'appel, la ligne occupée et la reprise.
- **Safari et iPhone** : le micro est rouvert puis relâché à ce moment même s'il est autorisé, car WebKit oublie
  l'autorisation après une minute sans micro sur iPhone (10 min sur Mac) quand l'ouverture se fait sans clic.
- **Délai** : aucun à l'accueil ni avant la sonnerie. Pendant l'appel, 60 s au lieu de 10 quand le navigateur peut poser sa question.
- **Sonnerie** : elle utilise le son déjà débloqué par un clic, car l'écran d'appel peut s'ouvrir après la réponse au navigateur.
- **Pendant l'appel** : après 12 s sans aucun signal, un message propose un autre micro, une fois par appel.
- **Mesures** : `mic_state` (navigateur, autorisation, niveau `ok`/`faint`/`silent`/`untested`) dans `voice_turn_events`.

Inchangés : ouverture d'office après le bonjour, décisions de tour, façade STT. Le micro n'est pas gardé ouvert.

Code : `micAccess.ts`, `micLevel.ts`, `MicSetupPanel.tsx`, `withMicReady` dans `IndexPRD4.tsx`.

## Limites

- L'app ne peut pas empêcher un navigateur de redemander à chaque visite, seulement placer la demande au bon moment.
- Après un refus enregistré, seul le joueur peut rétablir l'accès ; l'écran l'explique.
- Sur Safari et iPhone, la sonnerie et le bonjour après la réponse au navigateur sont à écouter en premier.
- Avec un casque Bluetooth, relâcher le micro au moment de « Commencer » peut couper le son 1 à 2 s. Non testé.
- Depuis le lot 2, le micro s'ouvre en même temps que le bonjour : sur iPhone ou en Bluetooth, le changement de profil audio
  peut en couper le début. **Non testé, à écouter en premier.**
- Un micro branché qui n'entend que du bruit n'est pas signalé pendant l'appel ; il est noté `faint` dans les mesures.

## Recette sur appareils réels

Lot 1 publié le 22 décembre (vérifié : site et 40 lignes de traductions). Lot 2 non publié. Recette à faire. Les tests automatiques simulent la réponse du navigateur ; ils ne prouvent rien ici.

| Appareil | Première visite | Déjà autorisé | Refus | Après redémarrage |
| --- | --- | --- | --- | --- |
| Chrome, Mac de Romed | non testé | non testé | non testé | non testé |
| Safari, Mac | non testé | non testé | non testé | non testé |
| iPhone, Safari | non testé | non testé | non testé | non testé |
| iPad | non testé | non testé | non testé | non testé |
| Tablette Samsung | non testé | non testé | non testé | non testé |

Pour chaque case : à quel moment vient la demande, et le personnage répond-il au premier mot ?

Lire les mesures d'une session :

```sql
SELECT created_at, metadata_json->>'status' status, metadata_json->'mic_state' mic, metadata_json->'capture_error' err
FROM public.voice_turn_events WHERE session_id = '…' AND metadata_json ? 'mic_state' ORDER BY created_at;
```

`silent` : le micro ne donne rien. `ok` sans aucun mot reconnu : chercher du côté de la reconnaissance vocale.
