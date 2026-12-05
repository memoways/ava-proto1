# Prompt de reprise — Souvenirs et extraits vidéo, lot 4 (justesse, puis recette humaine)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 4 de « Souvenirs et extraits vidéo » : justesse des extraits.
Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_recette_souvenirs_extraits_lot_3.md,
docs/plan_souvenirs_extraits_video.md, docs/recette_humaine_extraits_film_pas_vu.md, git status.

Décisions d'Ulrich acquises : préférence par défaut (Sans / Préférence / Condition) ; seuls les souvenirs envoyés
au personnage appelé pour la réplique en cours comptent ; « souvenir évoqué » ne déclenche jamais seule une
vidéo ; extraits activés, la vidéo transformée attend l'extrait et ne passe que s'il n'y en a pas (5 décembre).

État au 5 décembre 2026 : recette sandbox au micro simulé faite et corrections livrées ; vérifier le SHA sur
origin/main et Lovable. Rien écouté à l'oreille, rien publié. sandbox-ulrich remis en Préférence. 0 extrait
parlé vérifié.

Périmètre : (1) faux positifs du rejeu (question vague → abri ; météo et disputes → « Emma attaque… ») :
diagnostiquer, proposer la règle et son exemple, corriger après mon accord ; (2) pourquoi « Qu'est-ce qui s'est
passé dans la cuisine de l'hôtel ? » ne retrouve pas `max:J-2.08` (`npm run eval:replay:souvenirs`, lecture
seule) : constat et proposition, aucun changement de recherche sans accord ; (3) titres au lieu d'identifiants
pour les vidéos écartées dans Décisions vidéo ; (4) si Romed a vérifié des transcriptions, essayer un extrait
parlé (pas de double parole, entrée du joueur pendant l'attente) ; (5) organiser avec moi la recette humaine
(publication seulement avec mon accord). Constat écrit ; ce qui n'est pas fait est signalé.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni
Trousseau ; Gami DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte sur le HEAD
exact ; recette humaine signalée non faite tant qu'elle ne l'est pas. Livraison selon AGENTS.md (branche de lot,
PR, garde ship-pr.mjs via github-delivery-exec, vérification sur origin/main, synchro locale, STORY, CHANGELOG,
docs/etat_courant.md). Préserver le fichier non suivi docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR
ouvertes étrangères (24, 235, 263).

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
