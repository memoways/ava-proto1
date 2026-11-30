# Prompt de reprise — Admin › Sessions › « Détail du tour », lot 3 (souvenirs, durées, deux personnages)

À coller dans une nouvelle conversation, dépôt `memoways/ava-proto1`, checkout canonique, branche de lot depuis `main` à jour.

---

**Objectif.** Finir de rendre « Détail du tour » explicatif là où le lot 2 s'est arrêté : (1) ce que disent les souvenirs envoyés (extrait ou titre, pas seulement leur identifiant), (2) durées par étape côté voix (transcription, premier octet de voix, vidéo) en plus des durées du journal, (3) tours où Max et Emma répondent tous les deux, lus par personnage. Puis faire relire l'écran par Ulrich sur une session récente.

**État vérifié (30 novembre).** Lot 2 livré ([plan](plan_detail_du_tour.md#lot-2-30-novembre-2026--contexte-et-lisibilité)) : `src/services/turnDetailReading.ts` lit `voice_turn_finished` et `voice_turn_completed` (statut, entrée, STT, modèle, premier son, erreurs, souvenirs trouvés) ; `src/components/admin/TurnDetailPanel.tsx` range le détail en cinq groupes avec pastilles d'alerte à côté de « Tour N ». Aucun champ de trace ajouté. Les ids des souvenirs envoyés viennent de `conversation_log[].pipeline.prompt.souvenirs` ; les durées `t_stt_total_ms`, `t_tts_first_byte_ms`, `t_video_wait_ms` existent dans `voice_turn_completed.metadata_json` mais ne sont pas lues ; `indexVoiceTurns` fusionne les lignes d'un tour sans distinguer le personnage (`metadata_json.character`). Session de référence : Benoît 24.11.26 00:21 (`1c0e5fe8-070d-4537-b221-eb29e7852640`) ; prendre aussi une session Max → Emma récente (filtre « personnages »).

**Périmètre.** Lecture seule côté admin. Vérifier d'abord où lire le texte d'un souvenir à partir de son id (table RAG lisible par l'admin, RLS) ; si aucune source lisible n'existe, le dire et proposer, avec justification, le plus petit ajout de trace. Pas de changement du pipeline de jeu. Garder le détail fin replié.

**Limites.** Pas de Base Caractères Notion (lecture seule, aucune écriture). Pas de production. Un seul lot, puis s'arrêter avec le prompt du suivant.

**Validations.** `npm run typecheck`, `npm run lint`, `SessionsTab.*.test.tsx`, `sessionTurnReading.test.ts`, `turnDetailReading.test.ts`, `npm run test:quality`, `npm run test:delivery`, capture avant/après en local (serveur de dev, compte admin sandbox). Recette humaine distincte : Ulrich relit l'écran.

**Livraison.** Contrat du dépôt : commit, push, PR, CI verte sur le HEAD exact, `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge`, `gh` via `~/CodeProjects/_shared/scripts/github-delivery-exec`. Mettre à jour `docs/plan_detail_du_tour.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Fin de lot : si du travail reste, écrire `docs/prompt_reprise_detail_du_tour_lot_4.md` avec cette même obligation ; sinon dire qu'aucun lot ne suit.

**Première action.** Lire `src/services/turnDetailReading.ts` et chercher dans `supabase/migrations` la table qui porte les souvenirs RAG et sa politique de lecture admin.
