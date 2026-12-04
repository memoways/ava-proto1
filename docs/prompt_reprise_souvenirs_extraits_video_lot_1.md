# Prompt de reprise — Souvenirs et extraits vidéo, lot 1 (synchro des références)

À copier dans un nouveau chat Ava. Ulrich a validé les 4 points du
[plan](plan_souvenirs_extraits_video.md#7-validé-par-ulrich-4-décembre-2026) le 4 décembre 2026.

---

Ava (memoways/ava-proto1) — en français, lot 1 de « Souvenirs et extraits vidéo » (tâche Notion
Gamilab d4962322-e595-82c0-92cc-01275deaf40d). Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md,
docs/plan_souvenirs_extraits_video.md, git status.

Validé par Ulrich le 4 décembre 2026, ne pas redemander : colonne `video_triggers.memory_refs text[]
not null default '{}'` au format `max:J-1.11` ; propriété « Timeline » présente et vide = liste vidée
(exception à la règle de synchro sans effacement) ; pour le lot 2, préférence par défaut (réglage Sans /
Préférence / Condition), limitée aux souvenirs envoyés au personnage appelé pour la réplique en cours.

État vérifié le 4 décembre 2026 (code lu sur fa52a07c ; reprendre depuis origin/main à jour) : base
Vidéos AVA collection://009ca428-f888-43f4-a1ef-6c8dbefd6967, champ texte « Timeline » ; 37 extraits
« En ligne », 33 remplis, 70 références (39 Max, 31 Emma), aucune absente des pages personnages ;
écart probable « Anne pense que Peter la protège pour lui » (J-2.03 au lieu de J-2.04, à corriger par
Romed, jamais d'ici). Ni `sync-notion` ni `video_triggers` ne portent ces références.

Périmètre : fonction pure de lecture dans `supabase/functions/_shared/videoMetadata.ts` ; migration
additive dans `supabase/migrations/` ; `sync-notion` (écriture hors `withoutEmptyValues` quand la
propriété existe, propriété absente = colonne non écrite, lignes illisibles signalées dans le
résultat, repli si la colonne manque) ; types ; `VideoTriggerRow` ; tests de la section 5 « Synchro »
du plan. Hors périmètre : règle de choix (lot 2), tout nouveau déclencheur, tout changement de ce que
voit le joueur.

Après fusion, seulement avec l'accord d'Ulrich dans la conversation (crédits Lovable) : coller le SQL
dans le chat Lovable du projet 1265958d-b74e-40f2-917d-182fe05163fc, faire redéployer `sync-notion`,
resynchroniser les vidéos sur sandbox-ulrich, relire en base en lecture seule (33 extraits, 70
références, aucune absente des titres « ### SOUVENIR » des embeddings du même personnage) et prouver
la fonction par cet appel réel. Sans accord : le dire et laisser le lot marqué non vérifié en sandbox.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ;
aucun accès direct à Supabase ni au Trousseau ; Gami DigiDouble exclu ; aucun animal affiché.
Validations : lint, typecheck, `test:regression`, `test:delivery`, CI `regression-gates` verte sur le
HEAD exact. Livraison selon AGENTS.md (branche de lot, PR, garde `ship-pr.mjs`, vérification sur
origin/main, STORY, CHANGELOG, docs/etat_courant.md).

Un seul lot : livrer, puis stop. Écrire et donner le prompt de reprise du lot 2 (règle de choix,
déjà validée), avec cette même obligation.
