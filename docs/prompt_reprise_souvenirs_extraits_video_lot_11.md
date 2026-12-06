> **Fait au lot 11** (cause de l'extrait refusé établie, repère tardif traité, calage livré éteint) ; reste l'écoute et les validations d'Ulrich, voir le [lot 12](prompt_reprise_souvenirs_extraits_video_lot_12.md).

# Prompt de reprise — Souvenirs et extraits vidéo, lot 11 (écoute de contrôle, cause de la vidéo non jouée)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 11 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis t'arrêter.
Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_ecoute_chronologie_extraits_lot_10.md, git status, les six
derniers commits de main, le début du CHANGELOG.

État (6 décembre 2026) : lot 10 fusionné (SHA de main, PR et garde : à relire avec git et le compte rendu du lot 10).
Code : `pastRecount.ts` (cinématique retenue pendant un récit au passé), chronologie des extraits (`J-n`), lien par mémoire
sans mot commun, réglage `PLACEMENT` (« après la réplique », éteint). **Non publié** : relire `data-commit-sha`. Rien
écouté. Rejeu lot 10 : rappel 0,882 (0,941 avec l'attente élargie de `souvenir-cauchemar`, jugement à faire confirmer par
Ulrich). Restent faux : `call2-20261206-t6-hotel-bis` 0/4 (`cue_not_in_reply`) et `call-20261206-t4-peter` 2/4.

Objectifs :
1. Établir **pourquoi la première vidéo ne s'est pas jouée** (non établi au lot 10 : le journal ne montre aucun échec de
   lecture ; hypothèse : extrait refusé par `weak_link`). Reproduire en local avec console et réseau ouverts.
2. Demander à Ulrich de **valider ou corriger** : le critère « récit au passé » (`pastRecount.ts`), l'attente élargie
   du cauchemar, et s'il veut « extrait après la réplique ». Ne pas changer l'expérience sans son accord.
3. Traiter `t6-hotel-bis` : le repère cité n'est ni dans la question ni dans les deux premières phrases ; décider
   d'élargir l'ancrage quand un extrait est relié à un souvenir en jeu, ou de documenter la limite.
4. Caler le démarrage de la vidéo sur la phrase repère (décalage d'une à deux phrases), si faisable sans régression.

Limites : Base Caractères en lecture seule, aucune écriture dans Vidéos AVA, pas de production, pas de Supabase direct,
pas de Trousseau. Publication (bouton Publish de Lovable) et opérations Lovable seulement avec l'accord d'Ulrich. Rejeu
payant (`npm run eval:extracts -- --runs 4 --pause 2500`) seulement avec son accord, coût annoncé. Gami DigiDouble exclu,
aucun animal affiché. Pas de régression Anam / Tavus / LemonSlice / TTS seul. La recette « film pas vu » n'est pas faite.
Préserver `docs/prompt_reprise_ci_fiabilite_tous_projets.md` et les PR 24, 235, 263.

Validations : lint, typecheck, test:regression, test:quality, test:delivery, CI `regression-gates` verte sur le HEAD exact.
Livraison selon AGENTS.md : branche de lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main,
synchronisation locale, STORY, CHANGELOG, docs/etat_courant.md, tâche Notion Ava (Gamilab) mise à jour, rien d'autre.

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 12 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
