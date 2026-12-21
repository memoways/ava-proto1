# Essai de charge d'Ava — lot A2 (21 décembre 2026)

Suite du [rapport d'audit A1](audit_technique_20261222.md). Essai réel sur **sandbox-ulrich**, jamais en production, avec des
joueurs simulés qui jouent le vrai code d'un tour, plus deux appels humains en vidéo au dernier palier.

## Verdict

**Ava tient à 10 personnes simultanées (8 voix + 2 vidéos) avec l'abonnement ElevenLabs actuel. Le palier 20 n'a pas été joué,
sur décision d'Ulrich : à 20, la limite de 5 voix simultanées d'ElevenLabs ferait perdre des phrases (≥ 1,5 % estimé).**

- 276 tours joués de 1 à 10 joueurs : **aucun tour en échec, aucun repli**, premier son médian 1,8 à 2,4 s, p95 sous 2,9 s.
- Le délai ne monte pas avec la charge : il baisse légèrement de 1 à 10 joueurs (caches chauds).
- La base ne bronche pas : écritures `sessions` en 90 à 110 ms vues du joueur (p95 ≤ 210 ms), 3 à 8 ms côté base,
  21 à 22 connexions stables sur 60.
- Seul goulot vu : **ElevenLabs, 5 demandes de voix simultanées** sur le forfait actuel, toutes Edge Functions confondues et
  **partagées avec la production**. Le réessai unique de l'app rattrape presque tout jusqu'à 10 joueurs.
- Deux défauts trouvés en route (F1, F2 ci-dessous), dont un qui fausse le suivi des coûts de tous les joueurs anonymes.

## Paliers

| Palier | Joueurs | Durée | Tours | Échecs | Premier son médiane / p95 | Personnage p95 | Souvenirs p95 | GM p95 | Voix refusées puis réessayées | Phrases perdues | Places refusées |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 simulé | 8 min | 20 | 0 | 2,39 / 2,91 s | 1,97 s | 1,39 s | 5,8 s | 0 / 89 | 0 | 0 |
| 5 | 5 simulés | 4 min | 59 | 0 | 1,98 / 2,81 s | 1,62 s | 1,42 s | 5,3 s | 2 / 216 | 2 ¹ | 0 |
| 10 | 10 simulés | 4 min | 117 | 0 | 1,83 / 2,65 s | 1,91 s | 1,12 s | 5,6 s | 12 / 439 | 1 | 0 |
| 10v | 8 simulés + 2 appels humains | 4 min | 80 | 0 | 1,97 / 2,73 s | 1,96 s | 1,27 s | 5,2 s | 2 / 287 | 0 | 1 joueur en trop (attendu) + 1 simulé ² |
| 20 | — | — | non joué | | | | | | | | |

¹ Avant l'ajout au joueur simulé du réessai unique de l'app (`services/tts/index.ts`), donc perdues ici, rattrapées dans l'app.
² Voir « Vidéo » : un appareil humain n'a pas été reconnu comme station et a pris une place voix.

« Premier son » = premier octet de voix reçu depuis la fin de parole du joueur. « Personnage » = premier morceau de réponse du
modèle. Les 12 refus du palier 10 tombent presque tous dans les 3 secondes où les 10 joueurs ont commencé ensemble (24-27 s).

### Projection au-delà de 10 (calcul, pas mesure)

Rejeu des 439 phrases mesurées au palier 10 (durée médiane d'une phrase 0,49 s, p95 0,79 s), décalées au hasard, avec la règle
d'ElevenLabs et le réessai de l'app. Le calcul **sous-estime** d'un facteur 2 environ (il donnait 1,3 % de refus à 10, mesuré 2,7 %).

| Joueurs | Limite 5 (forfait actuel) : refus / perdues | Limite 10 | Limite 20 |
|---|---|---|---|
| 12 | 2,0 % / 0,3 % | 0 % | 0 % |
| 15 | 3,5 % / 0,6 % | 0 % | 0 % |
| 20 | 6,4 % / 1,5 % | 0,05 % / 0 % | 0 % |

Une phrase refusée arrive environ 1 s plus tard ; une phrase perdue fait un trou dans la réponse.

## ElevenLabs : la limite et les choix

Le message de refus le dit : « maximum of 5 concurrent requests ». La [page d'aide ElevenLabs](https://elevenlabs.io/docs/help-center/technical/how-many-text-to-speech-requests-can-i-make-and-can-i-increase-it)
donne, par forfait, Flash v2/v2.5 puis « tous les autres modèles » : Creator 10 / 5, Pro 20 / 10, Scale et Business 30 / 15.
Le modèle des sandboxes, `eleven_v4_turbo`, compte donc dans la colonne « autres » (5 sur Creator). Au-delà de Business :
offre Enterprise sur mesure ; aucune concurrence supplémentaire à l'achat n'est indiquée.

Choix, du moins cher au plus cher :
1. **Limiter à 10 personnes (8 voix + 2 vidéos)** : rien à payer, mesuré ici. Recommandé.
2. **Passer la voix en Flash v2.5** : 10 simultanées sur le même forfait, assez pour 20 d'après la projection ; la voix change,
   à écouter avant toute décision.
3. **Pro annuel** (990 $/an) : [upgrade annuel → annuel possible en cours d'année](https://elevenlabs.io/docs/help-center/account/payment-billing/can-i-upgrade-my-annual-subscription),
   remise au prorata, nouvelle année qui démarre ; pas de passage annuel → mensuel.
4. **Second compte Pro mensuel pour le festival** (99 $) : à vérifier que les voix de Max et Emma y sont utilisables.

## Vidéo (palier 10v)

- Un appel sur station a bien eu sa place vidéo : Max en Tavus, connexion 6,6 s, première image 6,6 s, première parole 7,7 s.
- L'autre appareil a demandé la vidéo **sans être reconnu comme station** (`seat_not_station`) : il a reçu une place voix,
  ce qui a fait refuser le 8ᵉ joueur simulé (`voice_full`), puis deux autres essais ont été refusés `seats_full`.
  Comportement conforme à la règle des places, mais il montre la fragilité de l'installation des stations :
  - le lien de station de l'admin ouvre `/`, donc la **production** pour un visiteur ; pour un test, il faut
    `/test/<invitation>?station=<code>` dans une fenêtre privée (un navigateur connecté en admin refuse l'invitation) ;
  - le code n'est retenu sur l'appareil qu'au moment de l'appel (`readStationCode`), pas à l'ouverture du lien.
- Non mesuré : qualité de l'image, synchronisation des lèvres, effet d'une 2ᵉ vidéo simultanée.

## Points demandés par le lot

| Point | Résultat |
|---|---|
| Premier son | Voir tableau ; stable de 1 à 10. |
| Erreurs, 429 | Seuls 429 : ElevenLabs (16 au total). Aucun 429 de nos quotas (`proxy-llm`, `query-rag`, `proxy-stt`, `summarize-session`). Une erreur réseau ponctuelle Deepgram sur le jeton d'écoute. |
| Replis | Aucun. |
| Places refusées | Le joueur en trop est refusé au bon nombre (8 voix pleines) ; voir Vidéo. |
| Charge de la base | Stable ; écritures `sessions` 3 à 8 ms côté base ; journal de conversation 2,7 ko en moyenne, 5,6 ko au plus (I7 pas encore gênant à cette durée). |
| Déclencheur d'alertes (G3) | Pas de ralentissement visible des insertions (`voice_turn_events` p95 ≤ 190 ms, `audio_latencies` ≤ 130 ms). **Aucune alerte envoyée** (aucun appel sortant dans `net._http_response` après 19:40 UTC). Non testé : une panne fournisseur, qui est le cas à risque. |
| Coûts différés (I4) | **Jamais déclenchés pour les joueurs anonymes**, à cause de F1. Le risque I4 reviendra quand F1 sera corrigé. |
| Plafond `summarize-session` (5 / 10 min) | Non atteint : 5 résumés en 8 min pour le joueur seul, aucun refus. Il faudrait 6 résumés en 10 min. |

## Défauts trouvés

- **F1 — Aucun coût IA des joueurs anonymes n'est enregistré (grave pour le budget festival).** `llmUsageTracker.ts:145`
  insère dans `llm_usage` puis relit l'id (`.select("id")`) ; la relecture exige un droit de lecture que seuls les admins ont,
  donc chaque insertion répond 403 et rien n'est écrit. En base, sur 8 semaines : **0 ligne de coût pour toutes les parties
  anonymes**, des centaines pour les comptes connectés. Conséquences : budget festival et coûts sous-évalués, coûts différés
  jamais demandés. Le rapport A1 (G3) croyait l'écriture ouverte : elle l'est, mais la relecture échoue. Correction S
  (id généré côté client ou insertion sans relecture), à faire avec G3.
- **F2 — Le lien de station n'est pas un lien de jeu.** Voir Vidéo. Correction S : lien d'admin qui garde le code à l'ouverture,
  ou page qui le confirme.
- **À vérifier** : 152 tours (sur 276) marqués `severity = error`, `blocker_step = rag`, dans `voice_turn_events`. Sans doute
  une conséquence de l'essai (aucune lecture audio simulée, donc des horodatages manquants), à confirmer avant d'en tirer quoi
  que ce soit.

## Coût

**Environ 16 $ estimés** sur un plafond de 40 $. Le compteur de l'essai a affiché 13,86 $ (paliers 1 + 5 : 3,19 $ ; 10 : 4,73 $ ;
10v : 3,14 $ + 2,80 $ de vidéo réservés, une seule vidéo ayant vraiment tourné), **sans les appels au modèle** : à cause de F1,
leur ligne de coût était refusée et l'essai ne les voyait pas (793 appels, environ 2,1 $ à 0,0077 $ par tour). Défaut corrigé
après l'essai : le script compte désormais chaque appel au modèle, ligne enregistrée ou non. Le coût réel est à lire dans les
tableaux de bord des fournisseurs (OpenRouter, ElevenLabs, Tavus) pour le 21 décembre entre 19:46 et 21:03 UTC.

## Ce qui a été changé, puis remis

- `admin_settings` `concurrency_limits` de **sandbox-ulrich** seulement : places allumées (`voiceMax` 18 puis 8) pendant l'essai,
  puis remises à `enabled: false`, `voiceMax: 6`, autres valeurs d'origine. **Différence voulue avec l'état d'origine :** la
  station « Station 2 », ajoutée par Ulrich, est gardée (éteinte avec le reste).
- Production : rien changé (`concurrency_limits` prod relu, inchangé depuis le 14 décembre ; aucune partie de production pendant l'essai).
- Traces laissées dans sandbox-ulrich : 27 parties (`game_over_reason = load_test_done` ou `seats_full`), 26 identités anonymes,
  23 résumés, l'invitation « Tests de charge automatique » (valable jusqu'au 28 décembre, à révoquer quand elle ne sert plus).

## Limites de l'essai

- Ni micro ni flux de transcription Deepgram ouvert (seul le jeton est demandé), ni lecture audio, ni avatar simulé.
- Toutes les requêtes simulées partent d'une seule machine et d'une seule IP.
- Coûts RAG, résumé et modèle estimés (F1) ; pendant l'essai, le plafond de 40 $ ne voyait pas les appels au modèle (corrigé depuis).
- Corrigés après la relecture, après l'essai : coût vidéo réservé dès le début du palier, joueur dont le processus s'est arrêté
  remplacé au palier suivant, place libérée avant la sortie d'un joueur, Ctrl+C à la question « oui », réessai de voix limité aux
  mêmes codes d'erreur que l'app. Rien de cela n'a joué pendant l'essai (aucun processus perdu, aucun arrêt forcé).
- Les fournisseurs vidéo (Tavus, Anam) n'ont été chargés que par un appel.

## Rejouer

`npm run load:plan -- --paliers 1,5,10` (plan et coût, sans réseau), puis `npm run load:run -- --paliers 10 --invitation <id>`
dans un terminal : le mot de passe de l'invitation est demandé masqué, chaque palier est confirmé à la main, arrêt automatique
avant 40 $. Palier mixte : `--paliers 10v`. Places simultanées à allumer sur la sandbox avant, à éteindre après.
Résultats dans `output/load/` (ignoré par git). Code : `scripts/load/`, tests : `src/services/loadTestCore.test.ts`.
