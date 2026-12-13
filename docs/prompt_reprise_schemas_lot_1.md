# Reprise — schémas techniques et architecture, lot 1 : gabarit et vue d'ensemble

Lis `docs/plan_schemas_architecture_notion.md` dans `~/CodeProjects/memoways/ava-proto1`. Avant de commencer, vérifie que main est à jour, puis regarde `git status`, les branches et les PR ouvertes. Fais **le lot 1, et seulement lui**. Réponds en français simple.

## Objectif

Poser le gabarit visuel commun, puis remplir la page hub Notion « Schémas techniques et architecture » avec la vue d'ensemble en deux niveaux (« En clair » et « Technique »). Créer aussi les 8 sous-pages, vides, avec leur titre.

## Étapes

1. **Vérifier ce que Notion permet** : versez un petit fichier HTML d'essai (`notion-create-attachment`, `.html`), placez-le dans une sous-page d'essai, ouvrez-le dans le Browser pane. Points à vérifier :
   - JavaScript s'exécute-t-il ?
   - Le survol et le clic marchent-ils ?
   - Quelle largeur et quelle hauteur l'aperçu donne-t-il ? Le bloc se redimensionne-t-il ?
   - Que devient le schéma en mode sombre ?

   Selon le résultat, choisissez entre un schéma interactif en JavaScript et un schéma statique qui réagit en CSS (`:hover`, `details`, `:target`). Notez la conclusion dans le plan. Supprimez la page d'essai si l'essai l'a créée.
2. **Créer le gabarit** dans `docs/schemas/_gabarit.html` : code couleur, typographie, légende, pied « vérifié le JJ/MM sur main `SHA` ». Le fichier doit rester autonome, sans ressource externe. Ajoutez `docs/schemas/README.md` qui fait l'inventaire : schéma, sous-page Notion, fichiers de code qui le fondent.

   Le code couleur à appliquer :
   - IA en violet ;
   - règle en bleu ;
   - humain en orange ;
   - service externe en gris ;
   - données en vert.
3. **Schéma 0 : vue d'ensemble**. Deux fichiers :
   - `docs/schemas/00_vue_ensemble_en_clair.html` : qui fait quoi. Joueur, Max et Emma, Notion éditorial, app, IA, vidéos, équipe.
   - `00_vue_ensemble_technique.html` : la carte des systèmes. Front `IndexPRD4.tsx`, Lovable et Supabase (fonctions, familles de tables), OpenRouter, Voyage, Deepgram, ElevenLabs, Tavus, Gumlet, PostHog, GitHub et la CI.

   Ajoutez le Mermaid équivalent. Contre-vérifiez chaque fait dans le code de main : liste de `supabase/functions`, `src/services/stt`, `src/services/tts`, `streamingAvatar/registry.ts`, `settingsService.ts`.
4. **Page hub** (`43562322e595804e95c8e61f8cbcd33d`), dans cet ordre :
   1. un court texte d'intention ;
   2. la légende des couleurs ;
   3. les onglets « En clair » et « Technique », chacun avec son embed HTML ;
   4. un toggle « Source pour les agents » : Mermaid, plus la liste des fichiers et des tables ;
   5. le sommaire des 8 sous-pages.

   Les 8 sous-pages sont celles de l'inventaire du plan : Production des cinématiques, Un tour de conversation, Algorithmes vidéo, Latence, Notion ↔ app, Données, sessions et usages, Qualité et livraison, IA, règles et écriture humaine. Chacune reçoit une phrase « à venir, lot N ».

   Un fichier versé expire au bout d'une heure : placez chaque embed juste après son envoi.
5. **Vérification** :
   - relisez la page avec `notion-fetch` (les sous-pages doivent être conservées) ;
   - faites une capture dans le Browser pane des deux onglets ;
   - faites relire le niveau « En clair » par Ulrich.

## État vérifié (13 décembre 2026)

- Notion Gamilab : get-self doit répondre `7e1a9a09-09cb-4deb-a306-83a29b831bc2`.
- La page hub est vide, sous Storygami Home / AVA.
- Le lot 0 (le plan) est fusionné sur main.
- Inventaire du code au lot 0 :
  - 28 fonctions Edge ;
  - LLM par OpenRouter (`proxy-llm`) ;
  - souvenirs : Voyage, embedding et rerank (`query-rag`) ;
  - STT Deepgram actif ;
  - TTS ElevenLabs ;
  - avatar Tavus ;
  - vidéos Gumlet (lecture HLS, `import-gumlet-videos`) ;
  - PostHog (`posthogService.ts`, `posthog-latency-stats`).

  Revérifiez tout cela sur main avant de dessiner.

## Limites

- Écrire seulement dans la page hub et ses sous-pages.
- **Base Caractères en lecture seule.** Ne rien écrire dans Sources, Plans, Essais ni « Vidéos AVA ».
- Aucun code applicatif, aucune migration, aucune publication.
- Aucun accès au Trousseau.
- Pas de traduction anglaise dans ce lot.

## Livraison

Livrez selon CLAUDE.md et AGENTS.md :
1. `npm run test:quality` et `npm run test:delivery` ;
2. une PR ;
3. la fusion par la garde `ship-pr` via `github-delivery-exec` ;
4. la vérification sur `origin/main` ;
5. la synchronisation.

Mettez à jour `docs/etat_courant.md`, le CHANGELOG et le plan (section « Fait »).

Puis arrêtez-vous et donnez le prompt de reprise du lot 2 (Production des cinématiques). Faites-le précéder de son explication simple : ce qu'il fait, pourquoi et l'enjeu, quand, ce qu'il faut faire avant de le lancer, comment le lancer. Le lot suivant porte la même obligation.
