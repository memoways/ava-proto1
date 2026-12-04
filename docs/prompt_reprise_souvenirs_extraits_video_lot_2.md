# Prompt de reprise — Souvenirs et extraits vidéo, lot 2 (règle de choix)

À copier dans un nouveau chat Ava. La règle est validée par Ulrich le 4 décembre 2026
([plan, sections 4 à 7](plan_souvenirs_extraits_video.md#4-règle-de-choix)).

---

Ava (memoways/ava-proto1) — en français, lot 2 de « Souvenirs et extraits vidéo » : la règle de choix.
Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/plan_souvenirs_extraits_video.md (sections 4 à 7),
docs/prompt_reprise_souvenirs_extraits_video_lot_2.md, git status.

Validé par Ulrich le 4 décembre 2026, ne pas redemander : préférence par défaut (réglage Sans /
Préférence / Condition) ; seuls les souvenirs envoyés au personnage appelé pour la réplique en cours
comptent ; la mention « souvenir évoqué » ne déclenche jamais seule une vidéo.

État au 4 décembre 2026 : le lot 1 (synchro) ajoute `video_triggers.memory_refs` (format `max:J-1.11`),
`parseVideoMemoryRefs` dans `supabase/functions/_shared/videoMetadata.ts` et l'écriture par
`sync-notion`. Avant de coder : vérifier dans docs/etat_courant.md et en lecture seule si le lot 1 a été
vérifié sur sandbox-ulrich (SQL appliqué, `sync-notion` redéployée, 33 extraits, 70 références). S'il ne
l'est pas, le code du lot 2 reste possible (liste vide = comportement actuel) ; le dire.

Points de départ lus dans le code : `orderExtractCandidates` (`src/services/extractSelection.ts`) trie par
priorité puis position avant la coupe à 12 ; appel dans `src/pages/IndexPRD4.tsx` (sélection d'extrait) ;
`result.promptSections.souvenirs` porte les identifiants d'unités envoyées (`sentRagIds`,
`src/agents/maxOptimizedPromptCompiler.ts`), pas des références : il faut remonter depuis chaque unité la
référence lue dans son titre « ### SOUVENIR », sans se fier à l'identifiant de ligne d'embeddings, et
partager la lecture avec `parseVideoMemoryRefs` pour que les deux formats soient identiques.

Périmètre : références des souvenirs envoyés remontées par le tour ; ordre reliés (meilleur rang de
recherche), puis priorité, puis position, **avant** la coupe à 12 ; mention au sélecteur, sans identifiant
ni texte de souvenir ; réglage « Lien avec les souvenirs » (Sans / Préférence par défaut / Condition) dans
Admin › réglages des extraits ; journal (références en jeu, extrait relié ou non) ; tests « Choix » de la
section 5 ; cas avec souvenirs dans `docs/eval/extraits_selection_corpus.json`. `npm run eval:extracts` est
payant : annoncer le coût et attendre l'accord.

Hors périmètre : tout nouveau déclencheur, tout appel de modèle en plus, vidéos transformées, activation
des extraits (restent inactifs par défaut), écoute (lot 3).

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; aucun
accès direct à Supabase ni au Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression
Anam / Tavus / LemonSlice / TTS seul.
Validations : lint, typecheck, `test:regression`, `test:quality`, `test:delivery`, CI `regression-gates`
verte sur le HEAD exact. Livraison selon AGENTS.md (branche de lot, PR, garde `ship-pr.mjs` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchro locale, STORY,
CHANGELOG, docs/etat_courant.md).

Un seul lot : livrer, puis stop. Écrire et donner le prompt de reprise du lot 3 (recette sandbox, commune
avec le lot 4 des extraits), avec cette même obligation.
