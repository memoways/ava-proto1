# Prompt de reprise — Souvenirs et extraits vidéo, lot 17 (souvenirs dépliables dans l'onglet Extraits)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, simplement, lot 17 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis
t'arrêter. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_case_apres_replique_lot_16.md, git status, les six
derniers commits de main, le début du CHANGELOG. Tâche Notion Ava (Gamilab) : 10162322-e595-83bb-b825-816717ee18ca.
Base : main après la fusion du lot 16 (SHA à relire). Dépôt : https://github.com/memoways/ava-proto1, branche de lot.

D'abord vérifier l'état du lot 16 (constat, § 5) : migration `after_reply` appliquée, `sync-notion` redéployée, site publié
(`data-commit-sha`), appel d'écoute fait. Dire ce qui manque avant de coder.

Objectif : dans l'onglet Extraits, sous chaque vidéo, ses souvenirs (`memory_refs`, propriété « Timeline ») avec un volet
dépliant le texte du souvenir lu dans `embeddings` (en-tête « ### SOUVENIR », voir `src/services/memoryReferences.ts`).
Prévoir : souvenir découpé en plusieurs fragments, référence sans texte indexé, lecture bloquée par les droits (zéro ligne
sans erreur). Pas de migration attendue.

Au passage, proposer à Ulrich de corriger le texte d'aide « À la phrase repère » (il dit encore qu'un repère introuvable
démarre tout de suite).

Limites : Base Caractères et Vidéos AVA en lecture seule ; pas de production, pas de Supabase direct, pas de Trousseau.
Publication et opérations Lovable avec l'accord d'Ulrich ; aucun appel payant sans accord. Gami DigiDouble exclu, aucun
animal affiché. Préserver les PR 24, 235, 263, docs/prompt_reprise_ci_fiabilite_tous_projets.md et le chantier CI.

Validations : lint, typecheck, test:regression, test:quality, test:delivery, `npm run test:e2e:prepush` avant push, CI
`regression-gates` verte sur le HEAD exact.

Livraison selon AGENTS.md : branche de lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur
origin/main, synchronisation locale, STORY, CHANGELOG, docs/etat_courant.md, tâche Notion.

Clôture : s'il reste du travail, donner le prompt autonome du lot suivant avec cette même obligation, précédé de son
explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment) ; sinon dire qu'il n'y en a pas.
