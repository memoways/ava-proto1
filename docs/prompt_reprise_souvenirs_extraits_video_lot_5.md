# Prompt de reprise — Souvenirs et extraits vidéo, lot 5 (recette humaine, recherche)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 5 de « Souvenirs et extraits vidéo » : recette humaine et recherche.
Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_justesse_extraits_lot_4.md,
docs/plan_souvenirs_extraits_video.md, docs/recette_humaine_extraits_film_pas_vu.md, git status.

Décisions d'Ulrich acquises : préférence par défaut (Sans / Préférence / Condition) ; seuls les souvenirs envoyés
au personnage appelé pour la réplique en cours comptent ; « souvenir évoqué » ne déclenche jamais seule une
vidéo ; extraits activés, la vidéo transformée attend l'extrait ; un extrait exige un mot concret commun avec la
question ou la réplique, mots vagues exclus (5 décembre).

État au 5 décembre 2026 : lot 4 livré par PR ; publication autorisée après fusion. Vérifier le SHA sur
origin/main, Lovable, et `data-commit-sha` sur la page publiée. Rejeu : 16/16 attendus, 0 faux positif sur 16
(réponses rejugées). Rien écouté à l'oreille. 0 extrait parlé vérifié sur 31.

Périmètre : (1) recette humaine avec moi : site publié à jour, lien d'invitation vers sandbox-ulrich, « Activer les
extraits » relu, testeurs n'ayant pas vu le film ; relever Décisions vidéo, ajouter au corpus les images hors sujet
ou manquées ; (2) mesurer la recherche des souvenirs, 11 contre 30 candidats (`RAG_RETRIEVE_K`), sur de vraies
questions en lecture seule (`npm run eval:replay:souvenirs`) : souvenirs trouvés, durée, coût ; proposer, ne rien
changer sans mon accord (point de départ : `max:J-2.08` 25e au vecteur à cause du contexte récent) ; (3) si Romed a
vérifié des transcriptions, essayer un extrait parlé (pas de double parole, entrée du joueur pendant l'attente).
Constat écrit ; ce qui n'est pas fait est signalé.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni
Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte sur le HEAD
exact (lot de code) ; recette humaine signalée non faite tant qu'elle ne l'est pas. Livraison selon AGENTS.md
(branche de lot, PR, garde ship-pr.mjs via github-delivery-exec, vérification sur origin/main, synchro locale,
STORY, CHANGELOG, docs/etat_courant.md). Préserver le fichier non suivi
docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes étrangères (24, 235, 263).

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
