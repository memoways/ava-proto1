# Prompt de reprise — Souvenirs et extraits vidéo, lot 3 (recette sandbox)

Commune avec le [lot 4 des extraits](prompt_reprise_extraits_film_lot_4.md). À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 3 de « Souvenirs et extraits vidéo » : recette sandbox, commune avec
le lot 4 des extraits. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/plan_souvenirs_extraits_video.md,
docs/prompt_reprise_souvenirs_extraits_video_lot_3.md, docs/prompt_reprise_extraits_film_lot_4.md, git status.

Validé par Ulrich le 4 décembre 2026, ne pas redemander : préférence par défaut (réglage Sans / Préférence /
Condition) ; seuls les souvenirs envoyés au personnage appelé pour la réplique en cours comptent ; la mention
« souvenir évoqué » ne déclenche jamais seule une vidéo.

État au 5 décembre 2026 : lot 2 (règle de choix) livré en code ; vérifier le SHA sur origin/main. Aucune
Edge Function ni migration. Rien d'écouté, aucun rejeu payant lancé, aucune publication faite par ce lot.
`video_triggers.memory_refs` : 33 extraits sur 37, 70 références (vérifié le 4 décembre) ; table commune à tous
les environnements. Relevé du 4 décembre : aucun extrait parlé en ligne n'a « Transcription vérifiée », donc
seuls les silencieux sont montrables avec le réglage actuel. La référence `max:J-2.03` de « Anne pense que Peter
la protège pour lui » était probablement fausse (J-2.04, Romed). L'admin local sur sandbox-ulrich affichait
« Activer les extraits » activé le 5 décembre (non modifié, origine base ou navigateur non vérifiée).

Avant d'activer : relire en lecture seule les extraits « En ligne », leurs transcriptions vérifiées, le réglage
des extraits de sandbox-ulrich et la variante de prompt (`optimized_v3` obligatoire, sinon aucun lien).

Périmètre : (1) avec mon accord, annoncer puis lancer `npm run eval:extracts` (payant : environ 0,03 $ pour les
5 cas avec souvenirs, 10 appels, `--only souvenir-hotel,souvenir-abri,souvenir-cauchemar,souvenir-tu,souvenir-derobade` ;
environ 0,10 $ au plus pour les 17 cas ; les 12 anciens visent des extraits archivés, à remplacer) ; (2) sur
sandbox-ulrich seulement, parcours « film pas vu » : appeler Max, « Qu'est-ce qui s'est passé dans la cuisine de
l'hôtel ? » (`max:J-2.08`, extrait silencieux) ; lire dans Admin › Expérience › Décisions vidéo la ligne
« Souvenirs en jeu », vérifier qu'une question sans lien ne montre rien, comparer Sans / Préférence / Condition ;
(3) écouter et mesurer selon le lot 4 des extraits (latence `prd4_extract_selection`, motifs `extract_*`,
superposition, parlé sans double parole s'il existe un parlé vérifié, reprise du tour suivant, changement de
personnage, interruption, média en erreur) ; (4) corriger ce qui en sort ; (5) préparer la recette avec des
personnes n'ayant pas vu le film (pas Benoît). Constat écrit ; ce qui n'est pas fait est signalé.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication,
opérations Lovable et dépenses payantes seulement avec mon accord ; ni Supabase direct ni Trousseau ; Gami
DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul.
Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte sur le HEAD
exact ; recette humaine signalée non faite tant qu'elle ne l'est pas. Livraison selon AGENTS.md (branche de lot,
PR, garde ship-pr.mjs via github-delivery-exec, vérification sur origin/main, synchro locale, STORY, CHANGELOG,
docs/etat_courant.md). Préserver le fichier non suivi docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR
ouvertes étrangères (24, 235, 263).

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec
cette même obligation.
