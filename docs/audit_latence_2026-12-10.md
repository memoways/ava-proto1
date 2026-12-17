# Audit de latence et de réactivité — 10 décembre 2026

Demande d'Ulrich : chercher ce qu'on peut encore gagner, sans régression et sans baisse de qualité.
Ce document est un constat mesuré. Il ne change aucun code, aucun réglage, aucune fiche.
Suite : [prompt de reprise du lot 1](prompt_reprise_latence_audit_lot_1.md).
Historique des lots déjà faits : [plan latence conversationnelle](plan_latence_conversationnelle_llm_tts.md).

## En bref

1. **Le joueur attend environ 3,65 s** entre la fin de sa phrase et le premier son, en voix seule sur
   `sandbox-ulrich` : 0,85 s de silence voulu (réglage), puis 2,80 s mesurés (médiane, 219 tours).
2. **Le plus gros morceau restant n'est plus le modèle ni la voix : c'est la préparation avant l'appel au
   modèle, environ 1,0 s.** Elle contient la recherche de souvenirs (0,83 s) et une écriture en base (0,11 s).
   Ces deux étapes n'ont pas besoin d'attendre la fin du silence.
3. **Gain le plus important, sans toucher ni aux mots ni à la voix** : lancer la recherche de souvenirs
   pendant le silence de fin de parole. Estimation : 0,6 à 0,8 s de moins sur le premier son.
4. **Les réglages sont identiques dans les cinq environnements depuis le 8 décembre** (production comprise).
   Les gains de novembre (routage rapide du modèle, parole pendant la génération) sont donc actifs partout.
   Exception : Anam ne parle pas encore pendant la génération.
5. **L'attente de finalisation Deepgram n'est pas un problème** : 0,21 s en médiane, 0,35 s au pire (p99).
   Le plafond de 1,5 s du code n'est pas atteint.

## Ce qui a été mesuré

Source : table `voice_turn_events`, événements `voice_turn_finished`, statut `completed`, mains libres,
du 19 novembre au 10 décembre 2026. Lecture seule par le connecteur Lovable du projet Ava.
Le chronomètre démarre à la décision de fin de tour (`turn_decided`). Le silence qui précède n'y est pas.

### Premier son, par environnement et par sortie

| Environnement | Sortie | Mode | Tours | Médiane | p90 |
|---|---|---|---|---|---|
| sandbox-ulrich | voix seule | parole pendant la génération | 219 | 2,80 s | 3,72 s |
| sandbox-ulrich | Tavus | parole pendant la génération | 36 | 3,35 s | 3,75 s |
| sandbox-romed | Tavus | parole pendant la génération | 30 | 3,54 s | 4,30 s |
| sandbox-benoit | voix seule | parole pendant la génération | 22 | 2,94 s | 4,04 s |
| sandbox-benoit | Tavus | parole pendant la génération | 18 | 4,70 s | 5,73 s |
| sandbox-romed | Anam | réponse entière d'abord | 67 | 3,85 s | 4,57 s |
| sandbox-romed | voix seule | réponse entière d'abord (avant le 8 déc.) | 46 | 4,08 s | 5,03 s |

Production : aucun tour depuis le 26 octobre. Rien à mesurer.

### Découpage d'un tour (sandbox-ulrich, voix seule, 219 tours)

| Étape | Médiane | p90 | Part |
|---|---|---|---|
| Silence de fin de parole (réglage, hors chronomètre) | 850 ms | — | — |
| Finalisation de la transcription (Deepgram) | 211 ms | 264 ms | 8 % |
| **Préparation avant le modèle** | **1 019 ms** | **1 449 ms** | **36 %** |
| Modèle : demande → premiers octets | 646 ms | 1 016 ms | 23 % |
| Modèle : premiers octets → premier mot généré | 142 ms | — | 5 % |
| En-tête privé (intention) avant la parole | 193 ms | — | 7 % |
| Première phrase sûre | 60 ms | — | 2 % |
| Voix : texte envoyé → premier morceau audio | 308 ms | 381 ms | 11 % |
| Audio → son | 26 ms | 66 ms | 1 % |

Avec Tavus, la dernière ligne devient 446 ms (ulrich), 370 ms (romed), 613 ms (benoit) : attente de l'image.
Avec Tavus, l'en-tête privé coûte plus : 291 à 624 ms selon l'environnement.

### Dans la préparation avant le modèle (293 tours, sandbox-ulrich)

| Sous-étape | Médiane | p90 |
|---|---|---|
| Écriture de l'état de passage (`pre_turn_handoff_own_write`) | 108 ms | 168 ms |
| Recherche de souvenirs, vue du navigateur (`character_rag`) | 833 ms | 1 260 ms |
| — dont contrôle de quota (en parallèle du profil) | 65 ms | 112 ms |
| — dont lecture du profil de recherche | 73 ms | 124 ms |
| — dont calcul du vecteur (Voyage) | 217 ms | 666 ms |
| — dont recherche en base | 74 ms | 160 ms |
| — dont reclassement (Voyage) | 218 ms | 377 ms |
| — dont transport et démarrage de la fonction (reste) | ≈ 250 ms | — |
| Lectures de contexte (résumé, mémoire, fiche) après la recherche | 2 ms | 4 ms |
| Construction du prompt | 38 ms | 53 ms |

Sur `sandbox-benoit`, l'écriture de l'état de passage coûte 221 ms (p90 367 ms).

### Dans l'appel au modèle

Contrôle de quota : 56 ms. Fournisseur jusqu'aux premiers octets : 482 ms (p90 784 ms).
Le navigateur voit 646 ms : environ 110 ms de transport et de fonction.

### Ce qui n'est pas mesuré

- Le moment réel de fin de voix (`voice_end`) : 0 tour sur 373 le contient. Le silence est donc connu par le
  réglage (850 ms, +650 ms si la fin de phrase hésite), pas par une mesure.
- Le démarrage d'un appel (sonnerie, connexion de l'avatar, première phrase) : non mesuré dans ce lot.
- Anam avec parole pendant la génération : réglage désactivé partout, aucune mesure.
- Appuyer pour parler : trop peu de tours.

## Réglages actifs (lus dans `admin_settings` le 10 décembre)

Valeurs identiques pour `prod`, `sandbox-ulrich`, `sandbox-benoit`, `sandbox-romed`, `sandbox-julien`
(alignement du 8 décembre, 13:44 UTC). Le tableau de `configuration_campagne_tests_decembre.md`, qui décrit des
différences entre sandboxes, n'est plus à jour sur ces points.

| Réglage | Valeur |
|---|---|
| Modèle personnage et Game Master | `openai/gpt-5.6-luna` |
| Routage du fournisseur | `sort: latency` (actif) |
| Longueur maximale de réponse | 700 jetons |
| Parole pendant la génération, voix seule (`VOICE_STREAMED_LLM`) | oui |
| Parole pendant la génération, Tavus | oui (voix Ava) |
| Parole pendant la génération, Anam | **non** |
| Voix progressive Gradium (`VOICE_INCREMENTAL_OUTPUT`) | non |
| Mains libres | actif, silence 850 ms, hésitation +650 ms, interruption acoustique confirmée, 3 mots |
| Recherche de souvenirs | double recherche (fusion) activée, 30 candidats, 4 retenus |
| Reclassement | activé, modèle `rerank-3` |
| Voix | ElevenLabs `eleven_v4_turbo`, `mp3_44100_128`, normalisation `on`, `optimizeStreamingLatency` 0 |
| Sortie | avatar vidéo, fournisseur actif Tavus |

Deux écarts avec les documents : le reclassement utilise `rerank-3` (les docs citent `rerank-2.5-lite`) et
30 candidats (les docs citent 8). La mesure « reclassement gardé » du 21 novembre a été faite avant.

## Candidats, classés

« Mesuré » : chiffre lu dans la table. « Estimé » : calcul à partir des mesures, à prouver par le lot.

### A. Sans effet sur les mots ni sur la voix

| # | Candidat | Gain attendu | Risque | Preuve exigée |
|---|---|---|---|---|
| A1 | **Lancer la recherche de souvenirs pendant le silence**, sur le texte provisoire resté stable ; garder le résultat si le texte final est le même, sinon refaire la recherche. `src/services/prd4Orchestrator.ts:383`, `src/services/ragQueryFusion.ts:48` | 0,6 à 0,8 s (estimé : la recherche dure 0,83 s et le silence 0,85 s) | Faible. Plus d'appels Voyage et de quota (2 par recherche avec la fusion). Aucun effet si le texte final diffère | Mêmes souvenirs qu'aujourd'hui à texte égal (test) ; médiane avant/après sur ≥ 10 tours |
| A2 | **Écriture de l'état de passage en parallèle** de la recherche, attendue avant la livraison. `src/pages/IndexPRD4.tsx:1916-1949` | 0,11 s (0,22 s chez Benoît), mesuré | Moyen : le verrou de passage doit rester exact | Tests de passage existants ; `pre_turn_handoff_wait` hors du chemin |
| A3 | **Contrôle de quota en parallèle** de l'appel au modèle et à la voix (annuler si refus). `supabase/functions/_shared/gameRequestGuard.ts:59` | 0,06 s sur le modèle + 0,06 s sur la voix, mesuré | Faible. Fonctions à redéployer via Lovable | Refus 429 toujours appliqué ; appel réel après redéploiement |
| A4 | Recherche : profil gardé en mémoire quelques minutes, un seul client, délai maximal sur Voyage. `supabase/functions/query-rag/index.ts` | Nul en médiane (déjà en parallèle) ; moins de recherches lentes (p90 vecteur 666 ms) | Faible | Appel réel |
| A5 | Transport : préconnexion aux hôtes (fonctions, voix), jeton Gradium demandé plus tôt | 0,1 à 0,25 s au premier appel de chaque service (estimé) | Faible | Mesure du reste « transport » |
| A6 | Relevés de coût à +15, +30, +60 s après chaque appel au modèle, sur le quota du tour. `src/services/llmUsageTracker.ts:340` | Pas de gain de temps ; évite des refus de quota | Faible | Coûts toujours enregistrés |
| A7 | Démarrage d'un appel : sonnerie fixe de 5 s (`src/components/prd4/CallingMaxScreen.tsx:19-21`), attentes en série après le décroché, connexion de l'avatar | À mesurer d'abord | La sonnerie est un choix d'expérience : décision d'Ulrich | Mesure dédiée |

A1 et A2 ensemble : la préparation avant le modèle passerait d'environ 1,0 s à environ 0,1-0,3 s.

### B. Réglages et décisions d'Ulrich

| # | Sujet | Constat |
|---|---|---|
| B1 | Silence de fin de parole (850 ms) | C'est la plus grande attente ressentie. Le lot 5 existant propose d'essayer 600-700 ms. Chaque 100 ms retirée est gagnée, mais le risque est de couper le joueur |
| B2 | Anam : parole pendant la génération | Désactivée partout. Jamais mesurée. À mesurer sur ≥ 10 tours avant de l'activer |
| B3 | Recherche : 30 candidats et `rerank-3` | Reclassement 218 ms. La décision « gardé » date d'avant ces valeurs. À remesurer seulement si la qualité des souvenirs est jugée en même temps (`eval:rerank-replay`) |

### C. Touche au texte ou à la voix : mesure de qualité obligatoire

| # | Candidat | Gain attendu | Condition |
|---|---|---|---|
| C1 | En-tête privé écrit avant la parole. `src/services/responseIntentStream.ts:52` | jusqu'à 0,19 s en voix seule, 0,3 à 0,6 s avec Tavus (mesuré : durée de l'en-tête) | Change le format de sortie du modèle : `eval:judge` avant et après |
| C2 | Cache de prompt (environ 5,2k jetons relus à chaque tour, 0 en cache) | Inconnu ; agit sur les 482 ms du fournisseur | Demande un début de prompt stable : ordre des sections à mesurer en qualité |
| C3 | Voix ElevenLabs : format plus léger, normalisation `auto` | Inconnu ; agit sur les 308 ms | Écoute d'Ulrich |
| C4 | Autres services : Cartesia, Fish et Inworld téléchargent l'audio entier avant de jouer ; HeyGen, LemonSlice et Nuance attendent la réponse entière | Fort sur ces services, nul sur la configuration active (ElevenLabs + Tavus) | À faire seulement si un de ces services est retenu |

### Écartés

- Libérer la dernière phrase sans attendre le mot suivant : la garde est voulue (un point peut devenir « … »).
- Changer de modèle : banc de 14 modèles du 26 novembre, décision de garder `gpt-5.6-luna`.
- Découper la voix ElevenLabs en phrases : risque de prosodie, non lancé le 31 octobre.
- Raccourcir l'attente de finalisation Deepgram : mesurée à 0,21 s, rien à gagner.

## Ordre proposé

1. **Lot 1 : A1**, recherche de souvenirs pendant le silence. Le plus gros gain, sans effet sur la qualité.
   **Codé et publié le 10 décembre ; mesuré : gain réel quand la recherche sert, mais elle sert 3 tours sur 29**
   (voir « Résultat du lot 1 »). Lot 1b avant le lot 2.
2. Lot 2 : A2, écriture de l'état de passage en parallèle. **Codé le 14 décembre, mesure réelle à faire**
   (voir « Lot 2 »).
3. Lot 3 : A3 et A4, fonctions serveur (redéploiement Lovable). **Codé le 14 décembre** (voir « Lot 3 »).
4. Lot 4 : B1, silence de fin de parole. **Codé le 14 décembre** (silence compté depuis la voix, 850 ms sur
   `sandbox-ulrich`, voir « Lot 4 »).
5. Ensuite, sur décision : C1, B2, A7, A5.

Cible réaliste après les lots 1 à 3, voix seule : premier son vers 1,9 à 2,1 s après la décision (2,80 s
aujourd'hui). C'est une estimation, pas une promesse.

## Résultat du lot 1 (10 décembre 2026)

Code client seulement : `src/services/souvenirPrefetch.ts`, `buildSouvenirSearch` et `buildLiveSouvenirSearch` dans
`src/services/prd4Orchestrator.ts`, branchement dans `src/pages/IndexPRD4.tsx`.

- En mains libres, quand le texte reconnu n'a pas bougé depuis 300 ms (plus l'attente d'hésitation si la phrase
  semble inachevée), la recherche de souvenirs du tour est lancée en avance. Délai fixé dans le code
  (`SOUVENIR_PREFETCH_STABLE_MS`), pas de réglage admin.
- Le tour la réutilise seulement si sa propre recherche serait la même : question au caractère près, deux derniers
  messages, nombre de résultats, seuil, fusion, reclassement, personnage, session. Les paramètres viennent d'une
  seule fonction, partagée avec le tour. Sinon il fait sa recherche comme avant.
- Une recherche anticipée en erreur, sans reclassement ou dont une des deux recherches fusionnées a échoué n'est
  jamais réutilisée.
- Annulée si le joueur reprend avec d'autres mots, si le micro se ferme, si une vidéo prend la main ou si la session
  change. Au plus une recherche jetée par prise de parole : 2 appels Voyage de trop au maximum avec la fusion.
- `handsFreeVoice.ts` n'est pas modifié : le moment de la décision et l'interruption ne changent pas.
- Télémétrie, sans migration : dans `metadata_json->'server'`, un élément `…:souvenir-prefetch` porte un segment
  `souvenir_prefetch_used`, `souvenir_prefetch_redone` ou `souvenir_prefetch_absent` ; sa durée est l'avance prise
  par la recherche anticipée (0 hors `used`). Le temps encore attendu par le tour reste dans `character_rag`.

### Mesure réelle (10 décembre, appel `f014f1db`, `sandbox-ulrich`)

Site publié sur `70f05a72` (`data-commit-sha` de `proto1.parle-a-ava.com`, relu le 10 décembre). Un seul site sert
la production et les quatre sandbox : le lot y est donc actif partout. Appel de 9 min, 31 tours en mains libres,
voix seule, Deepgram ; 29 tours portent le segment `souvenir_prefetch_*`.

| Recherche anticipée | Tours | Préparation avant le modèle (médiane) | Premier son (médiane) |
|---|---|---|---|
| `used` (a servi) | 3 | 0,19 à 0,26 s | 1,90 à 1,96 s |
| `redone` (jetée, refaite) | 4 | 0,89 s | 2,49 s (3 tours) |
| `absent` (jamais disponible) | 22 | 0,83 à 0,91 s | 2,85 à 2,90 s |

- **Quand elle sert, le gain est là** : environ 0,65 s de moins avant le modèle et 0,9 s de moins sur le premier son
  (3 tours seulement, à confirmer). Avance prise : 848 à 875 ms.
- **Elle ne sert que 3 fois sur 29.** Dans 22 tours, aucune recherche anticipée n'existe au moment du tour. Le critère
  du lot (0,4 s de moins en médiane) **n'est pas atteint** : la médiane de l'appel reste celle d'avant.
- **Cause non établie.** La télémétrie ne dit pas pourquoi elle est absente. Pistes relues dans le code, non
  prouvées : (1) le texte que Deepgram renvoie à la finalisation change un mot juste après la décision, ce qui remet
  la recherche à zéro (`IndexPRD4.tsx`, branche « nouvelle prise de parole ») ; (2) le texte final porte une
  ponctuation ou une casse différente du dernier provisoire (cas `redone`) ; (3) une condition de garde empêche le
  lancement. À établir avec une raison enregistrée par tour : [reprise lot 1b](prompt_reprise_latence_audit_lot_1b.md).
- Aucun tour en erreur de plus ; souvenirs inchangés à texte égal (par construction et par test).
- Les 13 tours « interrompus » sont des reprises de parole du joueur, pas des pannes.

## Lot 1b : diagnostic (11 décembre 2026, aucun code)

Essai local : six phrases de synthèse envoyées au client Deepgram de l'app, retenue de fin de parole simulée
(`say`, voix française ; pas un appel réel).

- Deepgram ne rend un texte provisoire qu'**environ une fois par seconde**. Le silence de fin de parole (850 ms) est
  plus court : le tour peut être décidé avant que la phrase entière soit apparue.
- La recherche anticipée part 300 ms après **n'importe quel** texte provisoire, donc sur un début de phrase. Le texte
  suivant l'annule, et la limite actuelle refuse ensuite **toute** nouvelle recherche pendant la prise de parole
  (`start` : un abandon, puis plus rien). Toute phrase qui produit deux textes provisoires ou plus la perd.
- Quand la fin de phrase n'arrive qu'à la finalisation, la page y voit une nouvelle prise de parole
  (`handsFreeTimerRef` déjà vide) et remet tout à zéro : le tour note `absent` au lieu de `redone`.
- Le texte provisoire et le texte final peuvent ne différer que par la ponctuation (« fois, » puis « fois. ») :
  la clé exacte refait alors la recherche.

Part de chaque cause dans les appels réels : non établie (rien n'enregistre la raison).

### Codé le 11 décembre (accord d'Ulrich sur les trois corrections)

1. **Raison par tour**, sans migration : à côté de `souvenir_prefetch_used|redone|absent`, un segment
   `souvenir_prefetch_why_<code>` quand la recherche n'a pas servi. Codes : `mismatch_words`, `mismatch_punctuation`,
   `mismatch_context`, `mismatch_count`, `mismatch_other`, `failed`, `text_changed`, `replaced`, `cancelled`,
   `not_stable`, `voice_active`, `busy`, `no_context`, `build_error`, `no_text`.
2. **Lancement seulement voix arrêtée** : texte stable 300 ms (comme avant) et détecteur local silencieux depuis
   200 ms. Elle part avec le texte reconnu le plus récent, ponctuation comprise. Sans détecteur, comme avant.
3. **Pas de remise à zéro pendant la finalisation** : la fin de phrase appartient à la même prise de parole.

Inchangés : décision de fin de tour, comparaison au caractère près, au plus une recherche jetée par prise de parole.
En réserve, selon la mesure : demander la fin de phrase à Deepgram dès l'arrêt de la voix ; tolérer la ponctuation
finale (accord explicite requis).

**Mesure réelle : à faire** (au moins 15 tours en mains libres après publication, « Mode test cinématiques » éteint).

## Mesure du lot 1b (11 décembre 2026, aucun code)

Lecture seule de `voice_turn_events` (`voice_turn_finished`) et `sessions` via Lovable. La présence des segments
`souvenir_prefetch_why_*` prouve que le code du lot 1b tournait pendant ces trois appels.

| Appel | Environnement | Sortie | Mode test cinématiques | Tentatives de tour (terminées) | A servi | Premier son médian |
|---|---|---|---|---|---|---|
| `a289d757` | `sandbox-ulrich` | Anam (voix de l'avatar) | allumé (note « en direct » à 09:44 UTC) | 8 (6) | 1 sur 8 | 3,02 s |
| `e92dd47b` | `sandbox-romed` | voix seule (rappel depuis la grille) | allumé (réglage de 09:01 UTC) | 23 (8) | 3 sur 21 | 2,59 s |
| `e9b8233e` | `sandbox-romed` | Tavus | allumé (réglage et 2 commentaires) | 75 (19) | 5 sur 69 | 2,97 s |

Communs : Max, `locale` français, mains libres sur tous les tours, Deepgram, ordinateur. (La colonne
`sessions.modalite_voix` dit « push_to_talk » : elle est fausse pour ces appels.) Une « tentative » est une décision
de fin de tour ; 8 des 106 n'ont pas atteint la recherche et ne portent aucun segment.

### Pourquoi la recherche anticipée n'a pas servi (98 tentatives mesurées)

| Cas | Nombre | Part | En clair |
|---|---|---|---|
| a servi (`used`) | 9 | 9 % | prête quand le tour en a besoin |
| `mismatch_words` | 40 | 41 % | la question du tour contient d'autres mots que celle cherchée en avance |
| `text_changed` | 25 | 26 % | un texte plus long est arrivé avant la décision ; recherche jetée, pas de seconde |
| `voice_active` | 22 | 22 % | jamais lancée : le détecteur n'avait pas vu 200 ms de silence avant la décision |
| `mismatch_punctuation` | 2 | 2 % | mêmes mots, ponctuation différente |

Exemple (inventé : la télémétrie ne garde pas le texte cherché). Le joueur dit « Et comment tu t'es senti à ce
moment-là ? ». Deepgram n'a encore rendu que « Et comment tu t'es » ; la voix marque un blanc, la recherche part sur
ce début. La fin arrive ensuite : la question n'est plus la même, la recherche est refaite.

### Résultat contre le critère

- Reprise : 9 sur 98 (critère : plus de 50 %) ; avant le lot, 3 sur 29. **Manqué.**
- Premier son, 33 tours terminés : médiane **2,92 s** (référence 2,85 s, critère 2,45 s). **Manqué.**
- Quand elle sert : 0,38 s de préparation avant le modèle contre environ 1,02 s, et un premier son médian de 2,36 s
  (6 tours) contre 2,8 à 3,1 s. Le gain reste réel, il est rarement obtenu.
- Réserve : les conditions diffèrent de la référence (`sandbox-ulrich`, voix seule, mode test à éteindre). La seule
  partie voix seule (`e92dd47b`, 2,59 s) n'a que 8 tours terminés : aucun gain n'en est annoncé.

### Cause (lue dans le code, non prouvée tour par tour)

- La recherche part sur un texte **provisoire**, en retard sur la voix (environ un texte par seconde chez Deepgram).
  Cela explique `mismatch_words` et `text_changed`, 65 cas sur 98.
- `voice_active` : si le dernier texte date de plus que le délai de fin de parole, le tour est décidé dès que le
  détecteur redevient silencieux (nouvel essai toutes les 100 ms), avant les 200 ms exigées par la recherche. La fin
  de voix n'est pas enregistrée (`voice_end` vide) : la part de ce cas ne peut pas être chiffrée plus finement.

### Proposition (à valider, rien de codé)

**Lot 1d : demander à Deepgram la phrase complète dès que la voix s'arrête, pour la recherche seulement** (message
`Finalize` à environ 200 ms de silence, sans décider le tour), et ne plus lancer de recherche sur un texte provisoire.

1. D'abord un essai local avec des phrases de synthèse : délai de réponse, phrase complète ou non, avance qui reste
   avant la décision. Coder seulement si l'avance mesurée dépasse environ 300 ms.
2. Dans le même lot, enregistrer la fin de voix, pour savoir combien de tours n'ont aucune avance possible.

Plafond, pas promesse : 67 tentatives sur 98 pourraient en profiter ; les 22 `voice_active` ne gagneraient rien.
Risques : découper la reconnaissance en pleine phrase si le joueur reprend ; le client Deepgram ignore aujourd'hui
une réponse `Finalize` non demandée par la fin de tour (nouveau chemin à écrire, derrière la façade `stt`).
La décision de fin de tour reste dans `handsFreeVoice.ts`.

Écartées pour l'instant : accepter une question « presque pareille » (change les souvenirs, et l'écart n'est pas
enregistré) ; permettre une seconde recherche (n'aide que `text_changed`, ajoute des appels Voyage).

Observation hors lot : 73 tentatives sur 106 n'ont pas été menées au bout (56 sur 75 pour `e9b8233e`). Cause non
examinée.

## Lot 1d : phrase complète dès l'arrêt de la voix (11 décembre 2026, code client, aucune migration)

### Essai local avant de coder

Huit phrases de synthèse (`say`, voix française), vrai client de reconnaissance Deepgram, vrai détecteur de voix,
règle de fin de tour de l'app (850 ms, +650 ms), `Finalize` à 200 ms de silence détecté. Navigateur local, micro
simulé. Ce ne sont pas des voix humaines.

- Réponse au `Finalize` : médiane 219 ms, maximum 286 ms. Quand il part après la dernière parole, la phrase rendue
  est identique au texte final (ponctuation comprise).
- Avance restante avant la décision, sur les passages utilisables (10 sur 19) : médiane **852 ms**, minimum 725 ms
  sur le tour complet. Seuil de 300 ms franchi : on code.
- 9 passages sur 19 sans avance : le tour est décidé avant que 200 ms de silence aient été vus, parfois en pleine
  phrase (creux du détecteur au moment où le délai expire). Ce découpage existe aussi sans `Finalize`.
- Une pause au milieu d'une phrase puis la suite : texte final identique avec et sans `Finalize`.
- La phrase complète arrive plus tôt et **réarme le délai de fin de tour** (règle inchangée : silence après le
  dernier mot reconnu). La décision tombe de 0 à 0,5 s plus tôt, sauf sur la phrase très courte « Tu habitais où »
  (mot « hésitant » : +650 ms) : **1,3 s plus tard** qu'avant, où le tour était décidé sur un texte incomplet.

### Ce qui change

- À chaque arrêt de la voix (200 ms), la page demande à Deepgram la phrase entendue (`requestPhraseSoFar`, façade
  `stt`) ; la recherche de souvenirs part sur cette réponse seulement, plus sur un texte provisoire. La demande ne
  crée aucun tour ; la capture continue.
- Si le tour est décidé pendant que la réponse est attendue, son propre `Finalize` attend cette réponse (0,6 s au
  plus), pour ne pas la prendre pour la sienne.
- Autres services de reconnaissance, ou détecteur de voix absent : comportement du lot 1b.
- Mesure : le jalon `voice_end` est enregistré (dernière voix entendue, 120 ms de traîne retirés) ; nouvelle raison
  `awaiting_phrase`. `t_turn_voice_ready_ms` (V2) se remplit donc.
- Inchangés : décision dans `handsFreeVoice.ts`, comparaison au caractère près, au plus une recherche jetée par
  prise de parole.

Vérification d'intégration : un appel local avec Emma (voix seule, micro simulé, `sandbox-ulrich`, vers 16:35-16:40
UTC, **à écarter des mesures**) : la recherche anticipée a servi sur les 2 tours enregistrés, avec 521 et 417 ms
d'avance, une seule recherche par tour.

> **16 décembre 2026 : délai porté de 200 à 480 ms.** À 200 ms, la demande coupait la phrase avant un dernier mot court, qui
> était perdu ; l'essai ci-dessus ne contenait pas ce cas. [Constat](constat_fins_de_phrases_coupees.md).

### Limites connues

- La première recherche d'une prise de parole peut partir sur une pause au milieu de la phrase ; si le joueur
  reprend, elle est jetée et la limite actuelle interdit la suivante. Levier si `text_changed` reste élevé.
- Quand la phrase complète n'apporte aucun mot nouveau, le délai n'est pas réarmé et l'avance est plus courte (cas
  de l'appel local).

**Mesure réelle : faite au lot 1e** (section suivante).

## Mesure du lot 1d (lot 1e, 14 décembre 2026, aucun code)

Lecture seule de `voice_turn_events` (`voice_turn_finished`) et `cinematic_feedback` via Lovable. Le site publié
porte `ef3c9eb5`, après le lot 1d. Aucun code de la reconnaissance, de la fin de tour ni de la recherche n'a changé
depuis le lot 1d (les changements suivants de `IndexPRD4.tsx` touchent la vidéo).

### Appels retenus

Cinq appels voix seule, Max, mains libres, `sandbox-ulrich`, le 12 décembre. Deux sans note du mode test
cinématiques : `e978faa1` (celui du prompt, 11:11 UTC) et `cae3d835` (17:32 UTC). Trois avec des notes du mode test
(`6c80fb87`, `3e99cccb`, `ab50af53`) : comptés à part. Les trois appels Tavus du 13 décembre ne servent qu'à la
recherche de la cause plus bas. L'appel local du 11 décembre (`05cbcbe5`, micro simulé) est écarté.

| Groupe | Tentatives (terminées) | A servi | Avance médiane | Premier son médian | p90 |
|---|---|---|---|---|---|
| Sans mode test (`e978faa1`, `cae3d835`) | 22 (13) | **15 sur 19** | 858 ms | **2,99 s** | 3,45 s |
| Mode test allumé (3 appels) | 52 (33) | 21 sur 38 | 1 264 ms | 3,52 s | 4,95 s |
| Les cinq | 74 (46) | 36 sur 57 | 1 153 ms | 3,36 s | 4,65 s |

Une tentative sans segment de recherche (17 sur 74) n'est pas allée jusqu'à la recherche.

### Résultat contre le critère

- Reprise : **15 sur 19 (79 %) sans mode test, 36 sur 57 (63 %) sur les cinq appels.** Critère (plus de 50 %)
  **atteint** ; 9 % au lot 1b. Raisons des autres, sur les cinq appels : `voice_active` 15, `text_changed` 4,
  `mismatch_words` 2.
- Quand elle sert, la recherche ne coûte plus que 5 à 120 ms au tour, contre 810 ms sinon : **le gain de
  préparation prévu, environ 0,7 s, est obtenu.**
- Premier son médian : **2,99 s sans mode test** (référence 2,85 s, critère 2,45 s). **Manqué.** Le gain est mangé
  par un ralentissement apparu en même temps, décrit ci-dessous.

### Ralentissement apparu le 11 décembre après-midi (cause non tranchée)

**Lot 1f (14 décembre) : pas le code.** Voir « Lot 1f » plus bas.

Depuis l'appel local du 11 décembre à 16:36 UTC, **tous les allers-retours du navigateur ont ralenti**, quel que soit
le cas de la recherche et dès le premier tour d'un appel. Le travail côté serveur, lui, ne change pas : le
fournisseur du modèle répond même un peu plus vite (466 ms contre 499 ms).

| Aller-retour depuis le navigateur (`sandbox-ulrich`) | Avant (417 tentatives, 3-11 déc.) | Après (98, 11-13 déc.) |
|---|---|---|
| Accusé de fin de phrase Deepgram | 206 ms | 298 ms |
| Écriture de l'état de passage (base) | 112 ms | 318 ms |
| Recherche de souvenirs : temps hors serveur | 120 ms | 181 ms |
| Modèle : temps hors fournisseur (demande → premiers octets, moins le fournisseur) | 120 à 240 ms | 400 à 580 ms |
| Voix : texte envoyé → premier morceau audio | 302 ms | 454 ms |

Effet sur un tour terminé, voix seule : de la demande au modèle jusqu'au premier son, 1,53 s avant contre 2,12 s le
12 décembre (+0,59 s). À ce surcoût près, les tours où la recherche a servi seraient autour de 2,4 s, au niveau du
critère. C'est une estimation.

Le dernier appel normal est celui de `sandbox-benoit` (11 décembre, 14:22 UTC). Entre lui et le premier appel lent,
seuls le lot 1d (#490) et le partage de quota des bancs (#491) ont été fusionnés ; #491 n'installe aucune attente dans
l'app. Deux hypothèses, à départager par un essai :

1. **La page** : un effet du lot 1d sur le fil principal du navigateur ou sur la connexion. Rien de lourd n'est
   visible à la lecture du code (une demande `Finalize` par arrêt de la voix).
2. **La machine ou la connexion d'Ulrich chargée pendant les appels** : les bancs `eval:*` tournent en parallèle sur le
   même ordinateur depuis le 11 décembre, et les 12-13 décembre ont vu des générations, téléchargements et dépôts de
   cinématiques. Un réseau ou un processeur occupé ralentit tous les allers-retours de façon constante, Deepgram
   compris, ce qui correspond à la mesure. Le 14 décembre, machine au repos, le réseau est rapide (8 ms vers Supabase).

Aucun appel d'un autre environnement après le 11 décembre 14:22 UTC : la mesure ne peut pas les départager.

### Silence réel avant la décision (fin de voix enregistrée sur 73 tentatives sur 74)

- Silence entre la fin de la voix et la décision : médiane **1,11 s sur les tours terminés**, 0,23 s sur les tours
  interrompus. Les 850 ms du réglage se comptent après le dernier mot reconnu, pas après la voix : d'où les écarts.
- **43 tentatives sur 74 décidées avant 850 ms de vrai silence, dont 14 avant 200 ms.**
- **26 tentatives sur 74 (35 %) interrompues**, souvent parce que le joueur parlait encore (silence médian 0,23 s) :
  un tour lancé trop tôt, puis repris. C'est aussi la cause des `voice_active` (15 cas) : le tour est décidé avant que
  200 ms de silence aient été vues.

### Proposition (à valider, rien de codé)

**Lot 1f : départager les deux hypothèses avant tout nouveau gain.** C'est le gain le plus sûr qui reste : environ
0,3 à 0,5 s sur chaque tour, sans toucher aux mots, à la voix ni à la fin de tour.

1. Machine au repos (aucun banc, aucun téléchargement), un court appel local en voix seule sur la version publiée,
   micro simulé, phrases de synthèse : lire les mêmes allers-retours. Revenus aux valeurs d'avant : cause = machine
   chargée, rien à corriger dans le code ; l'écrire et le dire.
2. Sinon, même minute, même machine : la même version sans le lot 1d, en local seulement. Si l'écart disparaît, chercher
   la ligne fautive et la corriger dans le même lot, sans perdre la reprise de la recherche.

Ensuite, dans l'ordre déjà prévu : lot 2 (écriture de l'état de passage en parallèle, 0,1 à 0,2 s), puis les tours
décidés trop tôt (35 % interrompus), à traiter avec la durée du silence (B1) car ils touchent la fin de tour.

## Lot 1f : le ralentissement ne vient pas du code (14 décembre 2026, aucun code)

### Essai

Appel local `378d5fdf` (**à écarter des mesures**), 14 décembre 07:48-07:53 UTC : version `origin/main` `4e43131d`
(lot 1d compris, la même que le site publié), `npm run dev` dans le panneau navigateur de Claude, Max en voix seule,
mains libres, `sandbox-ulrich`. Voix seule et mode test éteint réglés dans la mémoire du navigateur seulement, aucun
réglage changé en base ; le serveur a remis l'affichage du mode test, aucune note donnée. Micro simulé : douze
phrases de synthèse (`say`, voix Thomas) sur un bruit léger. 15 tentatives, 12 terminées.

Machine **pas au repos** : redémarrée une heure avant, sauvegarde Time Machine en cours, charge moyenne 55 à 86 pour
10 cœurs, processeur occupé à 50-70 %. Réseau calme : 4 ms vers Supabase. Aucun banc `eval` ni transfert.

### Résultat

| Aller-retour depuis le navigateur | Avant (3-11 déc.) | Après (11-13 déc.) | Essai du 14 déc. (médiane) |
|---|---|---|---|
| Accusé de fin de phrase Deepgram | 206 ms | 298 ms | **192 ms** (15 sur 15 entre 184 et 204) |
| Écriture de l'état de passage | 112 ms | 318 ms | **115 ms** (un tour isolé à 2,9 s) |
| Modèle : temps hors fournisseur | 120 à 240 ms | 400 à 580 ms | **184 ms** |
| Voix : texte envoyé → premier morceau audio | 302 ms | 454 ms | **306 ms** |

**Tous les allers-retours sont revenus aux valeurs d'avant, avec le lot 1d et sur une machine chargée.** L'hypothèse 1
(effet du lot 1d dans la page) est écartée : l'essai sans le lot 1d (étape 2 du lot) n'avait plus d'objet et n'a pas
été fait. Rien n'est à corriger dans le code.

Ce que l'essai dit aussi :

- **Un processeur occupé ne suffit pas** à reproduire le ralentissement : la charge de ce matin était forte, les
  valeurs sont normales.
- **Aucun banc côté serveur pendant les appels lents** : `llm_usage` ne montre aucune requête d'un autre appel ni de
  banc (`eval_*`) pendant les sept appels lents du 12 et 13 décembre. Les bancs du 11 décembre (`eval_cinematic_selection`,
  13:27 UTC) tombaient pendant un appel encore rapide.
- Reste ce qui ne se voit pas dans la base : **la connexion ou le navigateur d'Ulrich pendant ces appels**, sur le
  site publié (générations, téléchargements et dépôts de cinématiques les 12 et 13 décembre). Une connexion montante
  saturée allonge tous les allers-retours, Deepgram compris, ce qui correspond à la mesure. **Probable, non prouvé.**

Recherche anticipée pendant l'essai : 3 sur 15 (voix de synthèse, serveur de développement), sans valeur pour le
critère, qui se mesure sur un appel réel.

### Conseil

Pour un appel de mesure : aucun banc, aucun téléchargement ni dépôt (vidéos, sauvegarde en ligne) pendant l'appel,
navigateur sans autre onglet lourd. Le prochain appel réel d'Ulrich dans ces conditions dira si le premier son médian
descend vers 2,4 s, comme l'estimation du lot 1e le laisse attendre.

## Lot 2 : écriture de l'état de passage en parallèle (14 décembre 2026, code client, aucune migration)

### Ce qui change

Avant : au début d'un tour, `processTurn` attendait l'écriture précédente, lisait l'état de passage, **puis attendait
sa propre écriture** (108 ms en médiane, 221 ms sur `sandbox-benoit`) avant d'appeler le modèle.

Maintenant (`src/pages/IndexPRD4.tsx`, bloc `if (sid) { … }`) :

- L'attente de l'écriture précédente et la lecture restent en série : l'ordre des écritures ne change pas.
- La propre écriture du tour part, puis le modèle est appelé tout de suite.
- Une porte (`src/services/handoffDeliveryGate.ts`) retient tout ce que le modèle produit (intention, phrases, fin)
  tant que l'écriture n'a pas réussi, puis le livre dans l'ordre. La réponse non diffusée (livraison en bloc), les
  reçus, les cinématiques et le transfert vers un autre personnage viennent après `await handoffGate.ready`.
- Écriture refusée (`HandoffConflictError`) ou en échec : le tour est arrêté (`handoff-write-failed`), le modèle
  aussi, rien n'est entendu, et le joueur voit le même message d'erreur qu'avant. Un tour qui se termine avant la
  fin de l'écriture ne livre jamais ce qu'il retenait.

Exemple : « Max, tu te souviens de la ferme ? ». Le modèle démarre pendant l'écriture ; il met plus d'une demi-seconde
à écrire sa première phrase, l'écriture est presque toujours finie avant, la porte est donc déjà ouverte.

### Mesures

- `pre_turn_handoff_wait` couvre seulement l'attente avant le modèle (écriture précédente et lecture).
- `pre_turn_handoff_own_write` est mesuré à part, hors du chemin du modèle (statut `failed` si l'écriture échoue).
- Nouveau : `pre_turn_handoff_delivery_hold`, temps pendant lequel une phrase prête a attendu l'écriture. Attendu :
  absent sur presque tous les tours.

### Preuve

- Test `src/services/handoffDeliveryGate.test.ts` : livraison retenue puis dans l'ordre ; refus = rien livré ;
  tour terminé = rien livré ; dans la page, le modèle est appelé sans attendre la propre écriture et la livraison
  en bloc attend la porte.
- Tests de passage existants verts (`handoffCoordinator`, `sessionHandoffWrite`).

### À faire (Ulrich)

- Mesure réelle sur `sandbox-ulrich` après publication de la preview : ≥ 10 tours mains libres, voix seule, sans banc
  ni transfert de vidéos. Critère : `pre_turn_handoff_wait` ne contient plus `pre_turn_handoff_own_write` ; médiane
  `llm_request - transcript_final` comparée au lot 1e. Gain attendu : environ 0,11 s.
- Recette humaine : un changement de personnage (Max vers Emma) joué en réel.

### Mesure réelle (relue le 14 décembre, au lot 3)

Pas encore d'appel valable. Le seul appel après la fusion, `102516b4` (14 décembre, 09:12 UTC, `sandbox-ulrich`,
Tavus), est écarté : 16 notes du mode test cinématiques (transferts de vidéos) et 13 tours terminés seulement.
Il montre quand même que le lot 2 est en ligne : `pre_turn_handoff_wait` vaut 0 ms en médiane (365 et 277 ms sur les
appels du 13 décembre), `pre_turn_handoff_own_write` (118 ms) est mesuré à part, aucune phrase n'a attendu la porte
(`pre_turn_handoff_delivery_hold` absent). La mesure chiffrée reste à faire.

**Mesure du 14 décembre (au lot 4), appel `05587ec8`** : 10:33-10:38 UTC, `sandbox-ulrich`, Max, voix seule
(ElevenLabs), mains libres, 17 tentatives dont 14 terminées, aucune note du mode test cinématiques. Valable pour les
lots 2 et 3, comparé aux deux appels sans mode test du lot 1e (`e978faa1`, `cae3d835`, 12 décembre) :

| Médiane, tours terminés | 12 décembre | 14 décembre |
|---|---|---|
| Décision → premier son | 2,98 à 3,00 s | **2,17 s** |
| Fin de phrase reconnue → premier son (p90) | 2,63 à 2,71 s (2,84 à 2,96 s) | **1,97 s** (2,65 s) |
| Fin de phrase reconnue → demande au modèle | 0,56 à 0,65 s | 0,51 s |
| Modèle : demande → premiers octets | 0,90 à 1,00 s | 0,50 s |
| Voix : texte envoyé → premier morceau audio | 0,44 à 0,46 s | 0,24 s |
| Accusé de fin de phrase Deepgram | 284 à 292 ms | 189 ms |

**Critère du lot 1 (premier son 2,45 s après la décision) atteint.** Le gain dépasse ce que les lots 2 et 3 peuvent
apporter seuls (environ 0,2 s) : les allers-retours du navigateur sont revenus aux valeurs d'avant le 11 décembre
(Deepgram 189 ms), ce qui confirme le lot 1f (connexion chargée pendant les appels lents). La part de chaque lot
ne se sépare pas sur un appel.

## Lot 3 : quota à côté du fournisseur, recherche côté serveur (14 décembre 2026, Edge Functions, aucune migration)

Accord d'Ulrich le 14 décembre sur l'option A : le quota part à côté de l'appel payant, recherche comprise.

### Ce qui change

Avant : `proxy-llm`, `proxy-tts` et `query-rag` attendaient la réponse du quota (environ 55 ms) avant d'appeler
OpenRouter, ElevenLabs ou Voyage.

Maintenant (`supabase/functions/_shared/quotaOverlap.ts`, `besideQuota`) :

- Le contrôle de quota et l'appel au fournisseur partent en même temps. Rien ne sort de la fonction avant que le
  quota ait dit oui. Le quota répond presque toujours avant le fournisseur (55 ms contre 480 ms pour le modèle).
- Refus (429), identité refusée (401) ou service de quota indisponible (503) : l'appel au fournisseur est coupé, la
  réponse déjà reçue est abandonnée, la fonction rend le refus tel qu'avant. Un refus passe toujours avant une autre
  réponse (400, 500).
- Restent en série, comme avant : la recherche de coût (`get_generation_cost`), le mode diagnostic (admin) et la liste
  des modèles de voix.
- **Contrepartie acceptée par Ulrich** : sur un refus, l'appel payant est déjà parti depuis environ 55 ms. OpenRouter
  arrête la facturation d'un flux coupé chez la plupart des fournisseurs ; quelques jetons ou caractères peuvent rester
  facturés sans être enregistrés. Chaque cas laisse une ligne `[quota-overlap] … aborted after quota refusal` dans
  les journaux de la fonction.
- `query-rag` : un seul client par processus chaud, profil de recherche gardé 2 minutes (une lecture en échec n'est
  jamais gardée), calcul du vecteur à côté du quota.
- Délais maximaux sur Voyage, qui n'en avait aucun : vecteur coupé 4,4 s après l'arrivée de la demande (même erreur
  qu'un échec Voyage aujourd'hui), reclassement coupé à 4,8 s (ordre de la recherche simple, comme un reclassement
  en échec aujourd'hui). Le budget le plus long d'un appelant est 5 s (`ragService`, 3,5 s dans un tour) : seule une
  réponse que plus personne n'attendait est touchée. Mêmes souvenirs à texte égal.

Exemple : « Max, tu te souviens de la ferme ? ». La recherche calcule son vecteur dès l'arrivée de la demande, Max
commence à réfléchir 55 ms plus tôt, et chaque phrase de sa voix part 55 ms plus tôt chez ElevenLabs.

Limite : après un changement de profil de recherche (réindexation), un processus chaud peut garder l'ancien profil
jusqu'à 2 minutes.

### Mesures attendues

- `proxy-llm` : `upstream_headers` commence vers 0 ms au lieu de 57 ms, en même temps que `control_quota`.
- `query-rag` : `embedding` commence vers 0 ms au lieu de 55 ms ; `rag_profile` proche de 0 ms sur un processus chaud.
- `proxy-tts` n'a pas de segments serveur : `tts_text_sent → first_audio_chunk` côté navigateur (308 ms avant).
- Gain attendu : environ 0,05 s sur la préparation quand la recherche n'a pas été anticipée, 0,06 s sur le modèle,
  0,06 s sur chaque phrase de voix.

### Preuve

- `src/services/quotaOverlap.test.ts` : appel lancé avant la réponse du quota ; **refus pendant un appel en cours :
  appel coupé, 429 rendu, rien livré** ; refus après les en-têtes : flux du fournisseur abandonné ; quota en erreur :
  appel coupé ; départ du navigateur : appel coupé ; profil gardé puis relu, échec jamais gardé ; délais ; dans les
  trois fonctions, aucun `await` du quota avant le fournisseur, refus prioritaire, chemins en série conservés.
- Redéploiement via Lovable et appel réel : voir la clôture du lot (CHANGELOG, `etat_courant.md`).

### Mesure réelle (14 décembre, appel `05587ec8`)

Voir le tableau de « Lot 2 » : modèle 0,50 s de la demande aux premiers octets (0,90 à 1,00 s le 12 décembre), voix
0,24 s jusqu'au premier morceau (0,44 à 0,46 s). Le lot 3 n'y est qu'une petite part (environ 0,06 s par appel) ; le
reste vient de la connexion revenue normale.

## Lot 4 : silence compté depuis la fin réelle de la voix (14 décembre 2026, code client, aucune migration)

Accord d'Ulrich le 14 décembre : **850 ms comptées depuis la fin de la voix**, essayées sur `sandbox-ulrich`.

### Diagnostic (appels mains libres depuis le 12 décembre, hors `05cbcbe5`, `378d5fdf`, `102516b4`)

| Environnement | Appels | Tentatives | Interrompues | Silence réel médian, terminées | Silence réel médian, interrompues |
|---|---|---|---|---|---|
| `sandbox-ulrich` | 9 | 112 | 39 (35 %) | 1,21 s | 0,23 s |
| `sandbox-romed` | 1 | 55 | 29 (53 %) | 1,36 s | 0,28 s |

Appel `05587ec8` seul : 3 interrompues sur 17, silence réel 1,21 s sur presque chaque tour terminé.

**Réglage lu le 14 décembre** : `sandbox-ulrich` est à **700 ms** depuis le 12 décembre 11:30 UTC (les autres
environnements, production comprise, à 850 ms). Les 1,21 s de vrai silence viennent donc de 700 ms comptées après le
dernier mot reconnu, qui s'affiche environ 0,5 s après la fin de la voix.

Deux défauts, une cause : le compteur part du dernier mot affiché.

1. **Fin de phrase : attente trop longue.** Exemple : « Max, tu te souviens de la ferme ? », puis silence. Le dernier
   mot s'affiche environ 0,5 s plus tard, le compteur démarre seulement alors.
2. **Pause au milieu d'une phrase : tour lancé trop tôt.** Exemple : « Je me souviens… (pause) …de la grange ».
   Aucun mot nouveau pendant la durée du compteur alors que la voix continue : la garde retenait la décision
   tant que la voix était entendue, puis la lâchait **dès** l'arrêt de la voix, après environ 0,25 s de silence.
   Le joueur reprend, le tour est interrompu.

### Ce qui change

- `src/services/handsFreeVoice.ts` : nouveau réglage `VOICE_HANDS_FREE.endOfSpeechFrom` (`words` par défaut, absent =
  comportement d'avant ; `voice`), et une seule règle de fin de tour, `endOfTurnStep`, appelée par la page.
  - `words` : identique à avant (compteur depuis le dernier mot, voix entendue = attente, au plus 4 s).
  - `voice` : le silence (`endOfSpeechMs`, plus l'attente d'hésitation) se compte depuis la fin réelle de la voix
    entendue par le détecteur local. Une pause plus courte ne lance jamais le tour. Même garde contre le bruit : au
    plus 4 s de voix entendue après le délai compté depuis les mots.
  - Repli sur `words` si le détecteur ne tourne pas, n'a rien entendu, ou si la voix entendue s'est arrêtée plus de
    1,5 s avant les derniers mots (écho, phrase précédente).
- `src/pages/IndexPRD4.tsx` : retient l'heure et le texte des derniers mots, demande la décision à
  `endOfTurnStep` (au premier mot et à chaque relance), sans autre changement (recherche anticipée, continuation d'un
  bloc de parole, interruption, passage de personnage inchangés).
- Télémétrie (`voice_turn_events`, JSON, sans migration) : `end_of_speech = { from, needed_ms, forced }` sur chaque
  tentative décidée en mains libres.
- Admin, réglages de test mains libres : « Silence compté depuis » (dernier mot reconnu / fin réelle de la voix) ;
  comparaison d'environnements : ligne « Silence compté depuis ».

Attendu sur `sandbox-ulrich` (estimation) : décision vers 0,85 s de vrai silence au lieu de 1,21 s, soit environ
**0,35 s de moins par tour**, et moins de tours interrompus.

### Preuve

- `src/services/handsFreeVoice.test.ts` : réglage absent = règle d'avant ; exemple chiffré (voix arrêtée à 600, mots à
  1 000 : décision à 1 450 au lieu de 1 850) ; pause courte jamais décidée ; hésitation ; repli sans détecteur, sans
  voix entendue ou avec une voix trop ancienne ; garde contre le bruit dans les deux règles.
- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` verts.

### À mesurer (adoption)

Sur ≥ 20 tours mains libres, `sandbox-ulrich`, voix seule, sans banc ni transfert : `end_of_speech.from = 'voice'`
sur presque toutes les tentatives ; silence réel `-milestones.voice_end` vers 0,85 s ; part des tentatives
interrompues sous 35 % (référence ci-dessus) ; Ulrich ne se sent pas coupé. Sinon, revenir à `words` dans l'admin.
Rien n'est changé ailleurs ni en production.

## Lot 6 : relancer la recherche après une pause (17 décembre 2026, code client, aucune migration)

Accord d'Ulrich le 17 décembre, après diagnostic.

### Où passe l'attente des souvenirs

Lecture seule de `voice_turn_events`. Appel `f8419587` (9 réponses complètes) : souvenirs prêts 0,90 s après la décision.

- La recherche complète dure environ 1 s vue du navigateur. Deux recherches partent ensemble, la plus lente compte.
- Elle part environ 0,26 s avant le moment où le tour en a besoin : 480 ms de silence, puis 0,16 s de réponse de Deepgram.
- Voyage répond en deux temps bien séparés : vecteur 0,19 s ou 0,62 s, reclassement 0,25 s ou 0,58 s. Dans cet appel le cas
  lent est fréquent (5 vecteurs et 8 reclassements sur 17) ; le 16 décembre, 18 et 13 sur 140. **Cause non établie.**

Pourquoi elle ne servait pas, réponses complètes depuis le 14 décembre, hors essais locaux :

| Silence compté depuis | Réponses | A servi | Le joueur a repris après une pause | Décidé trop tôt (`voice_active`) | Autre |
|---|---|---|---|---|---|
| la voix (`sandbox-ulrich`) | 77 | 52 (68 %) | **20 (26 %)** | 3 | 2 |
| les mots (autres sandbox) | 101 | 47 (47 %) | 11 (11 %) | **32 (32 %)** | 11 |

Quand le joueur fait une pause puis continue, la première recherche est jetée. **La limite du lot 1 (une recherche jetée par
prise de parole) interdisait d'en relancer une.** Exemple : « Max, tu te souviens… (pause) …de la ferme ? » : la recherche
sur « Max, tu te souviens » était jetée, la bonne ne partait qu'après la décision.

### Ce qui change

`SOUVENIR_PREFETCH_MAX_DISCARDED` passe de 1 à 3 (`src/services/souvenirPrefetch.ts`). Rien d'autre : même demande à
Deepgram à 480 ms, même silence, même interruption, même comparaison au caractère près avant de servir un souvenir.

### Mesure (vrai Deepgram, vraie recherche de souvenirs de Max)

Phrases écrites pour l'essai, avec une ou deux pauses, fr, en, de, plusieurs voix de synthèse. Ancien et nouveau mélangés au
hasard, 96 passages ; on compte ceux dont la phrase entière est restée dans le tour.

| Phrases avec pause | Ancien (32) | Nouveau (34) |
|---|---|---|
| Recherche anticipée utilisée | 13 | **34** |
| Souvenirs prêts après la décision, médiane | 0,70 s | **0,46 s** |
| Recherches par phrase | 1,59 | 1,62 |

- **Presque aucune recherche en plus** : celle qui est relancée remplace celle que le tour faisait après coup.
- **Phrases sans pause : aucun changement attendu.** Le gain touche environ une réponse sur quatre sur `sandbox-ulrich` ;
  la médiane d'un appel bougera donc peu, ce sont les réponses les plus lentes qui raccourcissent.
- **Mêmes souvenirs** : une recherche anticipée ne sert que pour la même question. Refaite à l'identique, la recherche rend
  les mêmes souvenirs 14 fois sur 16 (variation du service) ; au banc, 44 sur 48 avec le nouveau code, 46 sur 48 avec l'ancien.

### Essayé et écarté

Chercher dès 200 ms de silence sur les mots affichés, sans attendre Deepgram. Deepgram n'affiche un texte qu'environ une fois
par seconde. Sur tout texte affiché : deux fois plus de recherches. Sur les seules phrases qui semblent finies : 0,07 à 0,09 s
de plus en moyenne sur la première série (96 passages), mais 0,01 à 0,02 s sur des phrases et des voix nouvelles
(76 passages). Trop peu pour toucher la page.

Limites : voix de synthèse. Une série a été jetée (le navigateur ralentissait les minuteries de la page cachée) ; le banc a
maintenant une horloge à part. Coût non mesuré : environ 400 passages Deepgram, estimé à moins de 1 $, et environ
1 400 appels à la recherche de souvenirs (Voyage).

**Mesure réelle : faite**, voir « Lot 7 ».

## Lot 7 : mesure réelle du lot 6, lenteurs de Voyage (17 décembre, aucun code du jeu)

### Le lot 6 en réel

Appels d'Ulrich sur `sandbox-ulrich`, voix seule, mains libres, réponses complètes, temps comptés après la décision :

| | Avant, `f8419587` (9 réponses) | Après, `91d34773` (14 réponses, site `8faea367`) |
|---|---|---|
| Recherche perdue après une pause (`why_text_changed`) | 4 | **0** |
| Recherche anticipée utilisée | 5 | **12** |
| Souvenirs prêts, médiane | 0,90 s | 0,87 s |
| Contexte prêt après plus de 1 s | 4 | **1** |
| Premier son, médiane | 2,27 s | 2,10 s |
| Premier son, le plus lent | 4,38 s | **2,75 s** |

Le défaut visé a disparu et les réponses les plus lentes ont raccourci ; la médiane bouge peu, comme prévu. Un seul appel de
chaque côté : une part de l'écart peut venir du modèle. Avis d'Ulrich : les pauses marchaient bien la plupart du temps.

### Voyage : d'où viennent les lenteurs

521 vraies recherches depuis le 14 décembre, puis 140 recherches hors appel (`scripts/eval-judge/ragTiming.ts`), rythmes
mélangés. Lent = 430 ms ou plus.

| Rythme hors appel | Recherches | Vecteur lent | Reclassement lent |
|---|---|---|---|
| l'une après l'autre, sans repos | 56 | 11 | 9 |
| deux en même temps | 56 | 10 | 7 |
| après 20 s de repos | 21 | 3 | 6 |
| après 60 s de repos | 7 | 2 | 3 |
| **Total** | 140 | **26 (19 %)** | **25 (18 %)** |

- **Ce n'est pas une connexion endormie** : sans aucun repos, le cas lent revient aussi souvent.
- **Ce n'est pas la seule ouverture de connexion** : le profil a été relu 140 fois sur 140, signe d'un processus neuf à chaque
  recherche ; pourtant 4 sur 5 sont rapides.
- **Les deux étapes sont lentes indépendamment** : les deux à la fois 5 fois sur 140 (10 sur 521 en réel).
- Le retard est presque fixe, environ + 0,43 s pour le vecteur et + 0,32 s pour le reclassement. Cela ressemble à une requête
  servie par un chemin plus long, chez Voyage ou sur la route. **Non prouvé** : nos temps ne séparent pas les deux.

**Conclusion : rien à corriger dans notre code.** Seul contournement vu : envoyer une deuxième demande identique après 0,3 s
sans réponse et garder la première arrivée. Gain estimé : 0,1 à 0,15 s, sur une étape lente sur cinq, et souvent caché par la
recherche anticipée ; il faudrait modifier `query-rag`. **Pas proposé.** Lecture refaisable si les lenteurs deviennent plus
fréquentes (11 à 12 % en réel depuis le 14 décembre).

Suite choisie pour le prochain lot : les images, pas la latence
([constat](constat_moment_raconte_images_20261217.md)).

## Garde-fous

- Un gain n'est annoncé que mesuré : médiane sur ≥ 10 tours comparables, avant et après, même environnement.
- Qualité : `npm run test:quality`, `eval:bench` contre la base ; `eval:judge` dès que le prompt change ; écoute
  d'Ulrich pour la voix.
- Invariants de fin d'`AGENTS.md` : décision de fin de tour dans `handsFreeVoice.ts` seulement ; le post-tour du
  Game Master n'est jamais annulé ; Base Caractères Notion en lecture seule.
- Edge Functions : la fusion ne redéploie pas. Redéploiement explicite via Lovable, puis preuve par un appel réel.

## Requêtes utilisées

Toutes sur `public.voice_turn_events`, `event_name = 'voice_turn_finished'`,
`metadata_json->>'status' = 'completed'`, `created_at > now() - interval '21 days'`.

- Premier son et étapes : différences entre jalons de `metadata_json->'milestones'` (`transcript_final`,
  `llm_request`, `llm_headers`, `first_token`, `intent_ready`, `safe_phrase`, `tts_text_sent`,
  `first_audio_chunk`, `output_estimated`), groupées par `environment_id`, `output_stream.output`,
  `output_stream.mode`, `input_mode` ; `percentile_cont(0.5)` et `(0.9)`.
- Sous-étapes : durée (`end_ms - start_ms`) de chaque élément de `metadata_json->'server'[].spans`, par nom, tours
  en mode `feed`.
- Finalisation : `flush_acknowledged - flush_sent`.
- Lot 1e : temps hors serveur = `llm_headers - llm_request` moins le segment serveur `upstream_headers` ;
  silence réel = `-milestones.voice_end` ; recherche par segment `souvenir_prefetch_*` ; mode test par la présence de
  lignes `cinematic_feedback` pour la session.
- Lot 1f : les mêmes allers-retours en médiane par session (`percentile_cont(0.5)`, groupés par `session_id`,
  `environment_id`, `output_stream.output`) ; autres appels du modèle pendant un appel : `public.llm_usage` entre la
  première et la dernière tentative, `session_id` différent.
- Réglages : `public.admin_settings`, clés `ava_gameplay_settings`, `ava_llm_settings`, `ava_tts_settings`,
  `ava_tts_active_provider`, `ava_output_settings`, `ava_streaming_avatar_settings`.
