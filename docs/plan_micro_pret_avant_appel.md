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

## Ce qui est fait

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
- Un micro branché qui n'entend que du bruit n'est pas signalé pendant l'appel ; il est noté `faint` dans les mesures.

## Recette sur appareils réels

Site publié le 22 décembre, textes anglais et allemands appliqués. Recette à faire. Les tests automatiques simulent la réponse du navigateur ; ils ne prouvent rien ici.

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
