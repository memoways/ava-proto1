# Prompt de reprise — Souvenirs et extraits vidéo, lot 8 (activation et appel d'écoute)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 8 de « Souvenirs et extraits vidéo » : activer sur sandbox-ulrich ce
que le lot 7 a livré, puis l'éprouver à l'oreille. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md,
docs/constat_requete_et_demarrage_lot_7.md, docs/plan_souvenirs_extraits_video.md, git status.

État au 5 décembre 2026 (lot 7 ; SHA de main à relire avec git) : réglage « Recherche fusionnée » (`RAG_QUERY_FUSION`)
livré, désactivé partout ; extraits silencieux : 4 s pour démarrer (vidéo transformée : 2,5 s), journal `startMissing` ;
31 transcriptions parlées cochées dans Notion, 0 vérifiée en base tant que la synchronisation des vidéos n'est pas
faite (quelques textes cochés contiennent des erreurs visibles) ; vivier 30 sur sandbox-ulrich seul. Rien écouté,
latence en jeu de la fusion non mesurée, parlé jamais essayé, recette humaine « film pas vu » non faite.

Accords déjà donnés par Ulrich (5 décembre), à exécuter dans cet ordre si ce n'est pas fait : il synchronise lui-même
les vidéos dans Admin (vérifier ensuite en lecture) ; puis écart entre extraits 1 sur sandbox-ulrich seulement
(`ava_extract_settings`, `MIN_TURNS_BETWEEN` ; retour : 2) ; fusion activée sur sandbox-ulrich seulement, après
publication (`ava_gameplay_settings`, `RAG_QUERY_FUSION` ; retour : false). N'écrire que ces clés, relire. La
publication demande son accord ; vérifier data-commit-sha avant toute affirmation.

Périmètre du lot : (1) faire les activations ci-dessus ; (2) préparer un appel d'écoute court (questions hôtel, abri,
Peter, « et puis après », « je devenais comme mon père »), puis lire son journal : souvenirs au bon tour, durée de
recherche, extraits silencieux démarrés ou non et pourquoi, premier extrait parlé (pas de double parole, entrée du
joueur pendant l'attente) ; (3) proposer les corrections, ne rien changer sans mon accord ; (4) si j'ai des testeurs
n'ayant pas vu le film, la recette passe devant tout (docs/recette_humaine_extraits_film_pas_vu.md) ; (5) mettre à
jour les tâches Notion Ava (Gamilab, tâches seulement), non faites aux lots 6 et 7 sauf mention contraire.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni
Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lot de code : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte
sur le HEAD exact ; lot purement documentaire : exception CI personnelle. Recette humaine signalée non faite tant
qu'elle ne l'est pas. Livraison selon AGENTS.md (branche de lot, PR, garde ship-pr.mjs via github-delivery-exec,
vérification sur origin/main, synchro locale, STORY, CHANGELOG, docs/etat_courant.md). Préserver le fichier non suivi
docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes étrangères (24, 235, 263).

Première action : git status, lecture du constat du lot 7, puis relire en base si les transcriptions sont vérifiées.

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
