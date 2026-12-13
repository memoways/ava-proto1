# Reprise — schémas techniques et architecture, lot 3 : un tour de conversation

Lis `docs/plan_schemas_architecture_notion.md` et `docs/schemas/README.md` dans `~/CodeProjects/memoways/ava-proto1`.
Avant de commencer, vérifie que main est à jour (lot 2 fusionné ou plus récent), puis regarde `git status`, les
branches et les PR ouvertes. Fais **le lot 3, et seulement lui**. Réponds en français simple.

## Objectif

Remplir la sous-page Notion « 2. Un tour de conversation » (`43562322e595818ea91ef21187610e86`) avec son schéma en
deux niveaux.

## État vérifié (13 décembre 2026, fin du lot 2)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- Hub `43562322e595804e95c8e61f8cbcd33d` et sous-page 1 remplis ; sous-pages 2 à 8 encore « À venir ».
- Gabarit dans `docs/schemas/_gabarit.html` ; rendu `outils/rendu.mjs` (options `css` et `notes`) ; modèle à suivre :
  `outils/schema_01.mjs` (viewBox de 480 × 415 environ, aucun texte sous 11 px à 510 px de large, hauteur 500 px).
- Versement : `notion-create-file-upload`, puis un POST multipart du fichier (`curl -F file=@…;type=text/html`), puis
  `<embed source="file-upload://…">` dans l'heure.
- Contrôle : captures à 510 × 500 en servant `docs/schemas/` sur 127.0.0.1, puis la page Notion dans le Browser pane
  (connecté). Le premier affichage d'un bloc HTML prend une dizaine de secondes.
- Relecture par Ulrich des onglets « En clair » (hub et sous-page 1) : en attente. Tenir compte de ses remarques.
- Connu : le schéma 0 (hub) a des textes trop petits en colonne étroite (viewBox de 728). À corriger au lot 7, ou plus
  tôt si Ulrich le demande.

## Étapes

1. **Lire le code** sur main : `src/services/prd4Orchestrator.ts`, `streamedVoiceTurn.ts`, `src/agents/gameMasterPRD4.ts`,
   `src/services/handsFreeVoice.ts`, `src/services/stt/`, `src/services/tts/`, `supabase/functions/query-rag` et `proxy-llm`,
   la télémétrie (`voiceTurnTelemetryV2.ts`). Vérifier l'ordre réel des étapes, ce qui est en parallèle et ce qui
   arrive après la réponse.
2. **« En clair »** (`02_tour_de_conversation_en_clair.html`, `.mmd`) : « Ce qui se passe quand vous parlez à Max »,
   6 étapes animées, avec IA, règle ou humain sur chacune. L'animation doit rester compréhensible sans elle
   (réglage « réduire les animations » respecté).
3. **« Technique »** (`02_tour_de_conversation_technique.html`, `.mmd`) : diagramme de séquence micro → STT → fin de
   tour → recherche de souvenirs → prompt → LLM en flux → TTS → Tavus → choix vidéo → maître du jeu après le tour →
   traces. Le scinder en deux vues s'il ne tient pas. SHA de main en pied.
4. **Générateur** `outils/schema_02.mjs`, inventaire `README.md`.
5. **Sous-page Notion** : texte d'intention court ; onglets « En clair » et « Technique » ; toggle « Source pour les
   agents » ; lien retour vers le hub.
6. **Vérification** : relire avec `notion-fetch`, voir les onglets dans le Browser pane.

## Limites

- Écrire seulement dans la sous-page 2. **Base Caractères en lecture seule.** Aucun code applicatif, aucune migration,
  aucune publication, aucun appel LLM payant. Aucun accès au Trousseau. Pas de traduction anglaise.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` ; une PR ; fusion par la garde
`ship-pr.mjs` via `~/CodeProjects/_shared/scripts/github-delivery-exec` ; vérification sur `origin/main` ;
synchronisation. Mettre à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrêtez-vous et donnez le prompt de reprise du lot 4 (Algorithmes vidéo), précédé de son explication simple : ce
qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant de le lancer, comment le lancer. Le lot suivant
porte la même obligation.
