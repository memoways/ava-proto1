# Prompt de reprise — Souvenirs et extraits vidéo, lot 7 (souvenirs et extraits à l'heure)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 7 de « Souvenirs et extraits vidéo » : que le bon souvenir et le bon
extrait arrivent au tour de la question. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md,
docs/constat_recette_souvenirs_extraits_lot_6.md, docs/constat_recherche_souvenirs_lot_5.md,
docs/plan_souvenirs_extraits_video.md, git status.

Décisions d'Ulrich acquises : préférence par défaut (Sans / Préférence / Condition) ; seuls les souvenirs envoyés
au personnage appelé pour la réplique en cours comptent ; « souvenir évoqué » ne déclenche jamais seule une
vidéo ; extraits activés, la vidéo transformée attend l'extrait ; un extrait exige un mot concret commun avec la
question ou la réplique, mots vagues exclus ; vivier 30 sur sandbox-ulrich seulement ; le 5 décembre, « ne rien
changer » à l'exigence de transcription vérifiée ni à l'écart entre extraits. Son souhait : beaucoup plus
d'extraits, surtout parlés, entre les tours de parole, et plus réactifs.

État au 5 décembre 2026 (appel bc87b3f6, 10 répliques avec Max) : extraits silencieux jugés satisfaisants ; aucun
parlé (24 écartés « transcription non vérifiée », 0 vérifié sur 31) ; scène de l'abri manquée au tour 4
(espacement) puis au tour 5 (overlay_start_deadline à 2,5 s), montrée au tour 6 ; souvenirs du sujet demandé souvent
envoyés au tour suivant (cause probable non mesurée : la recherche porte sur la question suivie des deux messages
précédents) ; recherche en appel : médiane 958 ms à 30 (10 répliques) contre 781 ms à 11 (26), non concluant.
Recette humaine « film pas vu » non faite. Site relu à 5637cc5d à la clôture.

Périmètre du lot : (1) mesurer, en lecture seule, la recherche sur la question seule, ou question favorisée, contre
la requête actuelle, sur des appels réels dont bc87b3f6 (prolonger scripts/eval-judge/poolReplay.ts ; appels de
recherche payants, coût annoncé avant) ; proposer un changement, ne rien changer sans mon accord, relances courtes
(« et puis après ») comprises ; (2) diagnostiquer le démarrage des extraits silencieux : distinguer média et voix pas
prêts, proposer préchargement ou délai, avec test ; (3) extraits parlés : si Romed a vérifié des transcriptions,
essayer un parlé (pas de double parole, entrée du joueur pendant l'attente) ; sinon lui préparer la liste à vérifier,
dans docs, parlés liés aux sujets les plus demandés d'abord, sans écrire dans Notion ; me proposer le réglage
d'écart entre extraits ; (4) si j'ai des testeurs n'ayant pas vu le film, la recette passe devant tout
(docs/recette_humaine_extraits_film_pas_vu.md). Si le lot devient trop gros, livrer (1) seul et le dire.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni
Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lot de code : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates
verte sur le HEAD exact ; lot purement documentaire : exception CI personnelle. Recette humaine signalée non faite
tant qu'elle ne l'est pas. Livraison selon AGENTS.md (branche de lot, PR, garde ship-pr.mjs via
github-delivery-exec, vérification sur origin/main, synchro locale, STORY, CHANGELOG, docs/etat_courant.md).
Préserver le fichier non suivi docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes étrangères
(24, 235, 263).

Première action : git status et lecture du constat du lot 6, puis annoncer le coût de la mesure (1).

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
