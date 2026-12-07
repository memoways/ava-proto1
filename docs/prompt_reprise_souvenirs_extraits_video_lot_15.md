# Prompt de reprise — Souvenirs et extraits vidéo, lot 15 (publier et réécouter le calage « après la phrase »)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 15 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis t'arrêter. Lire
AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_ecoute_calage_apres_repere_lot_14.md, git status, les six derniers
commits de main, le début du CHANGELOG. Tâche Notion Ava (Gamilab) : 10162322-e595-83bb-b825-816717ee18ca.

État (7 décembre 2026) : lot 14 fusionné (SHA de main, PR et garde : à relire avec git, GitHub et la tâche Notion). Appel
d'écoute d'Ulrich du 07.12 09:51 : mieux, abri juste, hôtel montré **trop tôt** (repère en première phrase, vidéo avant la
voix). Correction approuvée et codée (`src/services/cueAlignedStart.ts`) : les calages « À la phrase repère » et « Cinématique à
la phrase repère » visent la **fin** de la phrase repère, jamais avant que la voix soit audible ; sans repère, fin de la
première vraie phrase ; avancée seulement pour garder le temps d'écran minimal. Les deux réglages restent allumés sur
sandbox-ulrich seul. Site publié à `13c4ac35` à l'ouverture du lot 14 : **la correction n'est pas publiée**, rien réécouté.
Règle d'Ulrich : « mieux vaut une vidéo un peu après que trop tôt ».

Objectifs :

1. Relire `data-commit-sha` de https://proto1.parle-a-ava.com ; si le SHA du lot 14 n'y est pas, demander à Ulrich de publier
   (bouton Publish dans Lovable), puis relire.
2. Appel d'écoute court par Ulrich sur sandbox-ulrich, même parcours « film pas vu » : hôtel (« raconte-moi »), « C'est qui
   Peter », abri, « puis », « qu'est-ce que ça te fait ». Une action à la fois. Question à lui poser : la scène arrive-t-elle
   après ce que Max raconte, sans trop de retard ?
3. Lire le journal « Décisions vidéo » de l'appel (admin locale `npm run dev` si le site demande la connexion) : extraits
   joués ou écartés, `waitedForCueMs`, `overlay_cue_wait_lost`, `overlay_reply_over`, `overlay_reply_too_short` (une réplique
   courte peut désormais perdre sa vidéo).
4. Avec Ulrich : garder le calage, régler l'écart (fin de phrase, marge) ou l'étendre au-delà de sandbox-ulrich. Peter : s'il
   reste confus, c'est la réplique, pas la vidéo ; noter, ne rien coder sans proposition approuvée.

Limites : Base Caractères en lecture seule, aucune écriture dans Vidéos AVA, pas de production, pas de Supabase direct (ni
requête à la base depuis la page), pas de Trousseau. Publication, réglages d'autres environnements et opérations Lovable
seulement avec l'accord d'Ulrich ; rejeu payant seulement avec son accord, coût annoncé. Gami DigiDouble exclu, aucun animal
affiché. Préserver les PR 24, 235, 263, docs/prompt_reprise_ci_fiabilite_tous_projets.md et le chantier fiabilité de la CI
(docs/prompt_reprise_fiabilite_ci_lot_2.md).

Validations : lot de code : lint, typecheck, test:regression, test:quality, test:delivery, CI `regression-gates` verte sur le
HEAD exact ; lot purement documentaire : relecture du diff et dernière CI verte citée. Livraison selon AGENTS.md : branche de
lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main, synchronisation locale, STORY,
CHANGELOG, docs/etat_courant.md, tâche Notion mise à jour, rien d'autre.

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 16 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
