# Prompt de reprise — Souvenirs et extraits vidéo, lot 6 (recette humaine, vivier)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 6 de « Souvenirs et extraits vidéo » : recette humaine et vivier de
recherche. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_recherche_souvenirs_lot_5.md,
docs/plan_souvenirs_extraits_video.md, docs/recette_humaine_extraits_film_pas_vu.md, git status.

Décisions d'Ulrich acquises : préférence par défaut (Sans / Préférence / Condition) ; seuls les souvenirs envoyés
au personnage appelé pour la réplique en cours comptent ; « souvenir évoqué » ne déclenche jamais seule une
vidéo ; extraits activés, la vidéo transformée attend l'extrait ; un extrait exige un mot concret commun avec la
question ou la réplique, mots vagues exclus (5 décembre).

État au 5 décembre 2026 : lot 5 livré par PR (mesure et outil `npm run eval:replay:pool`, aucun comportement
changé). Avant ce lot, proto1.parle-a-ava.com servait c0efb28c. sandbox-ulrich : extraits activés, « Préférence »,
transcription vérifiée exigée, RAG_RETRIEVE_K 11 (vérifier s'il a été changé depuis). Mesure sur 93 vraies
questions : souvenir attendu 7/12 avec 11, 11/12 avec 30 (attendus choisis après lecture), 72/93 questions avec au
moins un souvenir différent, durée serveur médiane 443 → 505 ms, environ 0,0004 $ de plus par réplique (estimé).
Recette humaine non faite (pas de testeurs le 5 décembre). 0 extrait parlé vérifié sur 31. Rien écouté.

Périmètre : (1) recette humaine avec moi dès que j'ai des personnes n'ayant pas vu le film : commit en ligne relu,
lien d'invitation vers sandbox-ulrich, « Activer les extraits » relu ; relever Décisions vidéo, ajouter au corpus
les images hors sujet ou manquées ; (2) ma décision sur le vivier (30 sur sandbox-ulrich seulement, ou rester à
11) : ne rien changer sans mon accord ; si 30, vérifier en base, écouter, regarder la latence réelle et les
souvenirs « J-7 » ; (3) si Romed a vérifié des transcriptions, essayer un extrait parlé (pas de double parole,
entrée du joueur pendant l'attente). Constat écrit ; ce qui n'est pas fait est signalé. Si je n'ai ni testeurs, ni
décision, ni transcription vérifiée, le dire et ne pas inventer de travail.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni
Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lot de code : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates
verte sur le HEAD exact ; lot purement documentaire : exception CI personnelle. Recette humaine signalée non faite
tant qu'elle ne l'est pas. Livraison selon AGENTS.md (branche de lot, PR, garde ship-pr.mjs via
github-delivery-exec, vérification sur origin/main, synchro locale, STORY, CHANGELOG, docs/etat_courant.md).
Préserver le fichier non suivi docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes étrangères
(24, 235, 263).

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
