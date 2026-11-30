# Plan — Admin › Sessions › « Détail du tour »

Objectif : comprendre, tour par tour, pourquoi le personnage a répondu ce qu'il a
répondu (ce qu'il a reçu, ce qui a marché, ce qui a manqué) et voir les problèmes
sans ouvrir chaque détail. Lecture seule côté admin.

- Lot 1 (23 novembre) : conversation lisible, détail replié par tour
  (`prompt_reprise_sessions_lecture_lot_1.md`).
- Lot 2 (30 novembre) : contexte et hiérarchie visuelle, ci-dessous.
- Lot 3 : proposé, non commencé ([reprise](prompt_reprise_detail_du_tour_lot_3.md)).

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

## Lot 3 — proposé

Souvenirs et canon lisibles (titres des souvenirs envoyés au lieu des ids),
durées STT et voix par étape, tours à deux personnages (Max → Emma) lus par
personnage, puis recette d'Ulrich sur une session récente. Voir la
[reprise](prompt_reprise_detail_du_tour_lot_3.md).
