# Prompt de reprise — Souvenirs et extraits vidéo, lot 13 (publication, écoute de contrôle, deux faux positifs)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 13 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis t'arrêter. Lire
AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_validations_rejeu_calage_lot_12.md, git status, les six derniers commits
de main, le début du CHANGELOG.

État (6 décembre 2026) : lot 12 fusionné (SHA de main, PR et garde : à relire avec git et le compte rendu du lot 12). Validé par
Ulrich : « récit au passé » gardé, attente du cauchemar (deux extraits) confirmée, « après la réplique » éteint, repère tardif
validé. Rejeu payant du lot 12 (27 cas × 4, `docs/eval/extraits_rejeu_lot_12_apres.json`) : rappel 1,0, faux positifs 0,125
(`t9-ressenti` 1/4 : « Max tue un protogyne à l'hôtel » montré sur une réplique de ressenti, repère dans l'ancrage donc hors règle
du lot 11, non prouvé ; Peter `t4` 2/4 : « Max attache l'homme inconnu »). Réglages livrés **éteints** : « À la phrase repère »
(extraits silencieux, `PLACEMENT = "cue"`) et « Cinématique à la phrase repère » (`OVERLAY_CUE_ALIGNED`, chemin superposé).
**Non publié** (relire `data-commit-sha` du site), rien écouté, aucun test de bout en bout du calage des cinématiques,
« première vidéo non jouée » jamais reproduite en direct.

Objectifs :

1. Demander à Ulrich, en une seule réponse : (a) l'accord pour publier (Publish dans Lovable, puis relire `data-commit-sha`),
   (b) l'accord pour allumer « À la phrase repère » et « Cinématique à la phrase repère » sur sandbox-ulrich seul pour l'écoute,
   (c) s'il veut un correctif des deux faux positifs (ressenti, Peter) et la forme (règle en code mesurée au rejeu, ou simple
   consigne au sélecteur). Ne rien changer à l'expérience sans son accord.
2. Avec son accord : publication, puis appel d'écoute court (hôtel « raconte-moi », Peter, abri, « puis », ressenti), lire le
   journal « Décisions vidéo », reproduire en direct la lecture du premier extrait avec console et réseau ouverts si l'écoute le
   justifie.
3. Avec son accord : correctif des faux positifs sur le ressenti et sur Peter, mesuré par un rejeu payant (coût annoncé avant,
   `npm run eval:extracts -- --runs 4 --pause 2500`, environ 0,17 $), sans perdre le rappel de 1,0 (hôtel, cauchemar, abri).
4. Ajouter un test de bout en bout du chemin superposé avec « Cinématique à la phrase repère » allumé (attente, démarrage à la
   phrase, vidéo rendue si la réplique est coupée), sans régression sur interrupt, Game Master, Anam / Tavus / LemonSlice / TTS seul.

Limites : Base Caractères en lecture seule, aucune écriture dans Vidéos AVA, pas de production, pas de Supabase direct (ni requête
à la base depuis la page : refusée), pas de Trousseau. Publication et opérations Lovable seulement avec l'accord d'Ulrich ; rejeu
payant seulement avec son accord, coût annoncé. Gami DigiDouble exclu, aucun animal affiché. Préserver
docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR 24, 235, 263.

Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI `regression-gates` verte sur le HEAD exact.
Livraison selon AGENTS.md : branche de lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main,
synchronisation locale, STORY, CHANGELOG, docs/etat_courant.md, tâche Notion Ava (Gamilab) mise à jour, rien d'autre.

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 14 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
