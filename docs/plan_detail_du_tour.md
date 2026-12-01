# Plan — Admin › Sessions › « Détail du tour »

Objectif : comprendre, tour par tour, pourquoi le personnage a répondu ce qu'il a
répondu (ce qu'il a reçu, ce qui a marché, ce qui a manqué) et voir les problèmes
sans ouvrir chaque détail. Lecture seule côté admin.

- Lot 1 (23 novembre) : conversation lisible, détail replié par tour
  (`prompt_reprise_sessions_lecture_lot_1.md`).
- Lot 2 (30 novembre) : contexte et hiérarchie visuelle, ci-dessous.
- Lot 3 (30 novembre) : deux personnages, durées voix, titres des souvenirs, ci-dessous.
- Lot 4 (1er décembre) : télémétrie lue au bon tour, souvenirs enregistrés, ci-dessous.
- Lot 5 (1er décembre) : télémétrie écrite au bon tour, ci-dessous. Aucun lot ne suit.

## Lot 2 (30 novembre 2026) — contexte et lisibilité

### Ce que la base contient déjà (session de référence)

Session Benoît 24.11.26 00:21, `1c0e5fe8-070d-4537-b221-eb29e7852640`, lue en
lecture seule par le MCP Lovable. `voice_turn_events` y contient, pour les 28
tours, `voice_turn_finished` (statut du tour, mode d'entrée, services
effectifs STT et modèle avec repli, premier son estimé, erreur micro, mode de
sortie) et, pour les 13 tours répondus, `voice_turn_completed` (déclencheur de
fin de parole, sévérité, étape bloquante, type d'erreur, repli, nombre de
souvenirs RAG trouvés, morceaux de voix en échec). Rien de cela n'était affiché.
Le « Tour N » de l'admin et le `turn_index` de la télémétrie coïncident (un
message joueur par tour).

**Aucun champ de trace ajouté** : tout ce qui est affiché est déjà enregistré.
Le pipeline de jeu et l'enregistrement sont inchangés.

### Informations ajoutées (proposition retenue et faite)

| Groupe | Information | Source |
|---|---|---|
| Écoute | statut du tour (terminé, interrompu, annulé, échec…) | `voice_turn_finished.status` |
| Écoute | entrée : mains libres / appui / texte, et déclencheur (silence, bouton) | `input_mode`, `stt_trigger` |
| Écoute | transcription : fournisseur · modèle (repli) | `services[stt]` |
| Écoute | erreur micro | `capture_error` |
| Game Master | exécution (statut, raison, durée, modèle), GM → personnage, conseil, sujets | `gm_post_turn_log` (déjà là, regroupé) |
| Reçu | prompt : taille / limite, souvenirs entiers, sections retirées | `pipeline.prompt` (Souvenirs lot 1) |
| Reçu | souvenirs RAG trouvés | `voice_turn_completed.rag.matches_count` |
| Reçu | état joué | `character_state_used` (déjà là) |
| Réponse | modèle effectif (fournisseur · modèle, repli) | `services[llm]` |
| Réponse | émotion, parole TTS, voix, visage (déjà là), mode de sortie | `audio_latencies`, `output_stream` |
| Temps | premier son, étapes, étape la plus longue en clair | `durations`, `pipeline`, `blocker_step` |
| Détail fin (replié) | sections envoyées et retirées, ids des souvenirs envoyés, chunks et recherche (sessions tracées) | `pipeline.prompt`, `conversation_turn_traces` |

Alertes en couleur à côté du numéro de tour (et en tête du détail) :
rouge pour échec ou délai dépassé avec sa cause (avatar vidéo, voix…), erreur
micro, GM de secours, morceaux de voix en échec ; ambre pour GM invalide ou en
échec, transcription ou modèle de repli, sections retirées faute de place,
modération ; gris pour « interrompu / annulé avant la réponse ». Un tour sans
problème n'a aucune pastille.

Non retenu : « texte reçu par le GM » (c'est la phrase du joueur, déjà affichée ;
l'entrée complète du GM n'est pas enregistrée) ; seuils de lenteur (aucun seuil
validé : la sévérité `critical` de `voice_turn_completed` compte la lecture
audio et marquerait presque tous les tours).

### Réalisation

- `src/services/turnDetailReading.ts` : lecture pure des deux événements
  vocaux, libellés français, alertes ; testé (`turnDetailReading.test.ts`).
- `src/components/admin/TurnDetailPanel.tsx` : cinq groupes (Écoute, Game
  Master, Ce que le personnage a reçu, Réponse, Temps), libellés à gauche,
  valeurs à droite, groupes vides masqués, détail fin replié.
- `SessionsTab.tsx` : deux lectures étroites de `voice_turn_events` (chemins
  JSON), pastilles à côté de « Tour N », tour interrompu dit comme tel.
- `replyContextLine` remplacé par `emotionLabel` (même rendu de l'émotion).

### Vérifications

Typecheck, lint, tests Sessions et lecture, `npm run test:quality`,
`npm run test:delivery`. Captures avant/après sur la session de référence en
local (serveur de dev, compte admin sandbox) : tours 1–7, 12–14, 17, 22–24
« Interrompu avant la réponse », tour 27 « Échec · avatar vidéo », tour 28
« Annulé avant la réponse ».

## Lot 3 (30 novembre 2026) — souvenirs, durées, deux personnages

### Ce que la base contient (lu en lecture seule par le MCP Lovable)

- **Texte des souvenirs** : la table `embeddings` (politique « Public read
  access », lisible par l'admin). L'id d'un souvenir envoyé est `embeddings.id`
  (`query-rag` → `ragCandidates` → `sentRagIds`). Le contenu commence par
  « Personnage… », puis `### SOUVENIR MAX J-4.04 — titre`.
- **Ids des souvenirs envoyés** : **jamais enregistrés en pratique**. Aucune
  session des 30 derniers jours n'a de `conversation_log[].pipeline.prompt`.
  Cause : `src/agents/maxAgent.ts` ne renvoie `promptTrace` que si la trace de
  diagnostic est active (`promptTrace: opts?.diagnosticTrace ? promptTrace :
  undefined`), et aucune session récente n'est tracée. Le résumé « toujours
  écrit » du lot Souvenirs 1 ne l'est donc pas.
- **Durées voix** : chaque réponse porte déjà `pipeline.stt_ms` /
  `stt_service_ms`, `tts_ms` / `tts_first_playback_ms` (premier son) et
  `video_ms`, par personnage. `voice_turn_completed` porte `t_stt_total_ms`,
  `t_tts_first_byte_ms`, `t_video_wait_ms` (souvent vides pour la voix et la
  vidéo).
- **Deux personnages** : 4 tours sur 30 jours où Max et Emma ont tous deux une
  ligne au même `turn_index` (ex. `ab76a0c9-9d18-4786-a5e8-de5e9ddbafd1`, tour
  11 : Max passe l'appel, Emma salue). `audio_latencies` ne nomme pas le
  personnage.
- **Décalage de tour dans la télémétrie** (constat, non corrigé) : sur 14 jours,
  92 réponses sur 499 (24 sessions) ont leur `voice_turn_finished` « terminé »
  enregistré au `turn_index` suivant celui de leur `voice_turn_completed`
  (souvent après une première tentative interrompue). Le statut, le premier son
  et le modèle de ces réponses s'affichent donc au tour d'après (déjà vrai au
  lot 2). Lot 4.

  Mesure : pour chaque `voice_turn_completed` des 14 derniers jours, chercher un
  `voice_turn_finished` du même `session_id`, `metadata_json->>'status' =
  'completed'`, écrit à moins de 3 s, au même `turn_index` (406) ou au suivant
  (92).

### Réalisation

- Tours à deux personnages : un « Détail du tour · Max » et un « Détail du tour ·
  Emma », chacun avec son entrée GM, son journal, son visage, ses traces et la
  télémétrie de son seul personnage (`voiceForCharacter`, strict dans ce cas :
  rien plutôt que les données de l'autre). Pastilles préfixées « Max · » /
  « Emma · ». Émotion et voix (`audio_latencies`, sans personnage) masquées
  dans ces tours. Épinglage RAG sur le premier détail seulement.
- Durées : « Étapes » dans l'ordre du tour — transcription, RAG, GM, modèle,
  voix (1er son), vidéo (avec « échec » / « annulée »), total. Journal de la
  réponse d'abord ; la télémétrie du même personnage comble une étape absente
  (« voix (1er octet) » quand elle vient de `t_tts_first_byte_ms`).
- Souvenirs : dans le détail replié, liste numérotée des souvenirs envoyés avec
  leur titre lu dans `embeddings` (une lecture par session, ids du journal),
  l'id en petit ; « Introuvable dans l'index actuel (réindexé depuis) » sinon.
  Inopérant tant que les ids ne sont pas enregistrés (voir ci-dessus).
- Aucun champ de trace ajouté, pipeline de jeu inchangé.

### Vérifications

Typecheck, lint (0 erreur), tests Sessions et lecture (nouveaux cas : Max →
Emma, durées, titres), `npm run test:quality`, `npm run test:delivery`.
Captures avant/après en local, session `ab76a0c9…` tour 11 : avant, un seul
détail (Max), étapes « RAG 581 ms · modèle 962 ms · total 4456 ms », émotion
non attribuable affichée ; après, deux détails, étapes « transcription 21 ms ·
RAG 581 ms · modèle 962 ms · voix (1er son) 550 ms · total 4456 ms ». Titres
des souvenirs vérifiés par tests seulement (aucune session réelle n'a d'ids).
Le statut « interrompu » de Max à ce tour vient du décalage de télémétrie.

## Lot 4 (1er décembre 2026) — bon tour pour la télémétrie, souvenirs enregistrés

### Réalisation

1. **Décalage de tour corrigé à la lecture** (`alignFinishedTurns`,
   `turnDetailReading.ts`) : chaque `voice_turn_finished` est rattaché au tour de
   la `voice_turn_completed` du même personnage écrite à moins d'une seconde (la
   plus proche) ; sinon il garde son `turn_index`. `created_at` ajouté aux deux
   lectures étroites de `SessionsTab.tsx` ; le visage (avatar_cue) suit la même
   correction. L'écriture de la télémétrie vocale n'est pas modifiée.
2. **Résumé du budget toujours écrit** (accord d'Ulrich, 1er décembre) :
   `simulateMaxResponse` renvoie toujours `promptSections`
   (`buildPromptSectionsDigest`), sans texte de prompt ni texte joueur ;
   `prd4Orchestrator` s'en sert quand la trace de diagnostic est absente, et
   `IndexPRD4` l'écrit comme `pipeline.prompt`. Ce que reçoit le personnage ne
   change pas.

### Vérifications

Typecheck, lint (0 erreur), `turnDetailReading.test.ts` (cas `ab76a0c9…` tours
10 à 14, cas sans rapprochement), `maxAgent.richV2.test.ts` (résumé sans trace,
sans texte du souvenir ni du joueur), tests Sessions, `prd4Orchestrator.test.ts`,
`npm run test:quality` (289 fichiers), `npm run test:delivery`.

Local, session `ab76a0c9…` tour 11 · Max : avant, « Statut du tour :
interrompu » et le premier son de Max (4,5 s) affiché au tour 12 ; après,
« terminé », premier son 4,5 s au tour 11, le tour 12 ne garde que la tentative
interrompue d'Emma. Session sandbox locale `d3f0a292-7f2f-4fa5-9881-875d5c1e2a7a`
(1er décembre, micro simulé, sans trace de diagnostic) : « 3 souvenirs envoyés »
nommés (J-3.10, J-3.12, J-1.01). Rien en production.

### Reste

- Recette d'Ulrich : relire `ab76a0c9…` tour 11 et une nouvelle session après
  publication.
- La cause reste à la source (le `voice_turn_finished` d'une réponse reprise
  après interruption est écrit avec le `turn_index` suivant) ; les autres
  lectures par tour de `voice_turn_events` ne bénéficient pas de la correction.
  Voir la [reprise lot 5](prompt_reprise_detail_du_tour_lot_5.md).

## Lot 5 (1er décembre 2026) — télémétrie écrite au bon tour

### Cause

Le numéro de tour de la tentative est pris à l'ouverture de l'écoute (messages du
joueur + 1). Quand le joueur reprend la parole pendant que le personnage
réfléchit, le message annulé est encore compté ; il est ensuite fusionné avec la
suite (`continueCancelledPlayerTurn`) et le tour traité reprend son numéro, alors
que la tentative gardait le suivant. Base relue (`ab76a0c9…` tour 11) :
`started` et `finished` au tour 12, `completed` au tour 11. Mesure sur 14 jours :
406 réponses au bon tour, 93 au suivant.

### Réalisation

- `bindTurn(turnId, turnIndex)` (`voiceTurnTelemetryV2.ts`), appelé par
  `processTurn` (`IndexPRD4.tsx`) : `voice_turn_finished` et `voice_turn_gm`
  portent le `turn_id` et le `turn_index` du tour traité. Sans effet après la
  clôture. Aucun champ ajouté, supprimé ou renommé ; aucune décision de parole
  ni de mains libres modifiée.
- `voice_turn_started`, déjà écrit à l'ouverture de l'écoute, garde le numéro
  pris à ce moment : pour une reprise, joindre `started` et `finished` par
  `attempt_id`. Un filtre `turn_id` sur `get-voice-latencies` ne remonte donc pas
  ce `started`.
- `alignFinishedTurns` reste pour les sessions déjà enregistrées (sans effet sur
  les lignes justes).
- Lectures par tour vérifiées : `AlertsTab.tsx` (comptes par gravité),
  `LatencyTelemetryTab.tsx` (`voice_turn_completed` et `turn_id`),
  `voiceTurnQuery.ts` / `voiceTurnProjection.ts` (regroupement par
  `attempt_id`). Aucune ne dépend de l'ancien décalage.
- Inchangé : les erreurs STT (`getTelemetryContext`) gardent le numéro pris à la
  création de l'écoute.

### Vérifications

Typecheck, lint (0 erreur), tests de télémétrie vocale, MCP et
`turnDetailReading.test.ts`, `npm run test:quality` (289 fichiers ; au premier
passage, 2 tests d'un fichier ont échoué, verts au second sans changement),
`npm run test:delivery` (36). Local, session sandbox
`963cfd55-0b11-4555-a469-ccc1c5059b61` (micro simulé, parole reprise pendant la
réflexion de Max) : tentative interrompue au tour 1, nouvelle tentative `started`
au tour 2, `completed`, `finished` « completed » et `gm` au tour 1. Rien en
production.

