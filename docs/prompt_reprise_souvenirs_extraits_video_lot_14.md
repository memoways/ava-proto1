# Prompt de reprise — Souvenirs et extraits vidéo, lot 14 (publication et écoute de contrôle)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 14 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis t'arrêter. Lire
AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_questions_sans_extrait_lot_13.md, git status, les six derniers commits
de main, le début du CHANGELOG.

État (6 décembre 2026) : lot 13 fusionné (SHA de main, PR et garde : à relire avec git, GitHub et la tâche Notion). Aucun extrait
sur une question de ressenti ni sur « C'est qui <prénom> » seul (`extractQuestionBlock`). Rejeu payant 27 × 4 : rappel 1,0, faux
positifs 0,0. Calage des cinématiques couvert par trois e2e simulés. Sur sandbox-ulrich : « À la phrase repère » et « Cinématique
à la phrase repère » **allumés**. Lot 12 publié ; règles du lot 13 **non publiées** à la clôture (relire `data-commit-sha`).
Rien écouté, « première vidéo non jouée » jamais reproduite en direct.

Objectifs :

1. Relire `data-commit-sha` de https://proto1.parle-a-ava.com ; si les règles du lot 13 n'y sont pas, demander à Ulrich de
   publier (bouton Publish dans Lovable), puis relire.
2. Appel d'écoute court par Ulrich sur sandbox-ulrich, parcours « film pas vu » : hôtel (« raconte-moi »), « C'est qui Peter »,
   abri, « puis », « qu'est-ce que ça te fait ». Une action à la fois.
3. Lire le journal « Décisions vidéo » de cet appel : moment de démarrage ressenti contre phrase repère, raisons
   `extract_feeling_question`, `extract_identity_question`, `overlay_cue_wait_lost`, `overlay_reply_over`, `overlay_reply_too_short`.
   Si le premier extrait ne se joue pas, reproduire en direct avec console et réseau ouverts.
4. Avec Ulrich : garder ou éteindre les deux réglages de calage. Toute correction se propose avant d'être codée.

Limites : Base Caractères en lecture seule, aucune écriture dans Vidéos AVA, pas de production, pas de Supabase direct (ni requête
à la base depuis la page), pas de Trousseau. Publication et opérations Lovable seulement avec l'accord d'Ulrich ; rejeu payant
seulement avec son accord, coût annoncé. Gami DigiDouble exclu, aucun animal affiché. Préserver les PR 24, 235, 263 et le chantier
« fiabilité de la CI » (docs/prompt_reprise_fiabilite_ci_lot_2.md).

Validations : lot de code : lint, typecheck, test:regression, test:quality, test:delivery, CI `regression-gates` verte sur le HEAD
exact ; lot purement documentaire : relecture du diff et dernière CI verte citée. Livraison selon AGENTS.md : branche de lot, PR,
garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main, synchronisation locale, STORY, CHANGELOG,
docs/etat_courant.md, tâche Notion Ava (Gamilab) mise à jour, rien d'autre.

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 15 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
