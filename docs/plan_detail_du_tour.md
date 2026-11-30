# Plan — Admin › Sessions › « Détail du tour »

Objectif : comprendre, tour par tour, pourquoi le personnage a répondu ce qu'il a
répondu (ce qu'il a reçu, ce qui a marché, ce qui a manqué) et voir les problèmes
sans ouvrir chaque détail. Lecture seule côté admin.

- Lot 1 (23 novembre) : conversation lisible, détail replié par tour
  (`prompt_reprise_sessions_lecture_lot_1.md`).
- Lot 2 (30 novembre) : contexte et hiérarchie visuelle, ci-dessous.
- Lot 3 (30 novembre) : deux personnages, durées voix, titres des souvenirs, ci-dessous.
- Lot 4 : proposé, non commencé ([reprise](prompt_reprise_detail_du_tour_lot_4.md)).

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

## Lot 4 — proposé

1. Lecture : rattacher chaque `voice_turn_finished` « terminé » au tour de la
   `voice_turn_completed` du même personnage écrite dans la même seconde
   (corrige 18 % des réponses, côté admin seulement).
2. Plus petit ajout de trace, à faire valider par Ulrich : écrire le résumé
   `pipeline.prompt` même sans trace de diagnostic (renvoyer depuis `maxAgent`
   le seul résumé, sans texte de prompt). Justification : c'est la seule source
   des souvenirs et sections envoyés ; le lot Souvenirs 1 le voulait toujours
   écrit ; quelques centaines d'octets par réponse, aucun texte joueur.
3. Recette d'Ulrich sur une session récente.
Voir la [reprise](prompt_reprise_detail_du_tour_lot_4.md).
