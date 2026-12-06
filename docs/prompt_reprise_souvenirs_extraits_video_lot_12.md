# Prompt de reprise — Souvenirs et extraits vidéo, lot 12 (écoute de contrôle, validations, cinématiques calées)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 12 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis t'arrêter. Lire
AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_cause_extrait_refuse_lot_11.md, git status, les six derniers commits
de main, le début du CHANGELOG.

État (6 décembre 2026) : lot 11 fusionné (SHA de main, PR et garde : à relire avec git et le compte rendu du lot 11). Code :
repère tardif (`parseExtractSelection` : un repère absent de l'ancrage peut venir de toute la réplique si un mot spécifique de la
**question** est porté par ce que l'extrait montre, jamais par son dialogue), réglage « À la phrase repère » (`PLACEMENT = "cue"`,
`cueAlignedStart.ts`, **éteint**, extraits silencieux seulement). Cause de la « première vidéo non jouée » : extrait de l'hôtel
refusé au tour 2 (`cue_not_in_reply`), cinématique lancée dès le premier mot pour un repère à la 4e phrase ; aucune erreur de
lecture ; **reproduction en direct non faite**. Relecture gratuite des réponses du lot 10 : `t6-hotel-bis` 0/4 → 3/4, `t9-ressenti`
toujours refusé. **Pas de rejeu payant** de la nouvelle règle. Peter (`t4`) 2/4. Non publié : relire `data-commit-sha`. Rien écouté ;
recette « film pas vu » non faite.

Objectifs :
1. Ouvrir par la question à Ulrich, en une seule réponse : (a) critère « récit au passé » (`pastRecount.ts`), (b) attente élargie
   de `souvenir-cauchemar`, (c) « extrait après la réplique », (d) la règle du repère tardif. Ne rien changer à l'expérience sans
   son accord ; reporter ses réponses dans le constat.
2. Avec son accord : rejeu payant de la règle du repère tardif (`npm run eval:extracts -- --runs 4 --pause 2500`, coût annoncé
   avant) ; garder rappel et faux positifs ; Peter reste un cas ouvert.
3. Avec son accord : publication (Publish dans Lovable, relire `data-commit-sha`), puis préparer un appel d'écoute court (hôtel
   « raconte-moi », Peter, abri, « puis », ressenti) avec « À la phrase repère » allumé dans sandbox-ulrich ; lire le journal
   « Décisions vidéo ». Reproduire en direct la lecture du premier extrait avec console et réseau ouverts si l'écoute le justifie.
4. Caler de la même façon les cinématiques d'ambiance (chemin superposé, `overlayVideoSelector`, repère `replyCue`) en réutilisant
   `cueAlignedStart.ts`, derrière un réglage éteint ; sans régression sur les chemins interrupt, Game Master et Anam / Tavus /
   LemonSlice / TTS seul.

Limites : Base Caractères en lecture seule, aucune écriture dans Vidéos AVA, pas de production, pas de Supabase direct (ni requête
à la base depuis la page : refusée), pas de Trousseau. Publication et opérations Lovable seulement avec l'accord d'Ulrich ; rejeu
payant seulement avec son accord, coût annoncé. Gami DigiDouble exclu, aucun animal affiché. Préserver
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` et les PR 24, 235, 263.

Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI `regression-gates` verte sur le HEAD exact.
Livraison selon AGENTS.md : branche de lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main,
synchronisation locale, STORY, CHANGELOG, docs/etat_courant.md, tâche Notion Ava (Gamilab) mise à jour, rien d'autre.

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 13 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
