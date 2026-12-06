> **Fait au lot 10** (autre périmètre : appel `6e7526f7`, chronologie et récit au passé) ; Peter reste ouvert, voir le [lot 11](prompt_reprise_souvenirs_extraits_video_lot_11.md).

# Prompt de reprise — Souvenirs et extraits vidéo, lot 10 (écoute de contrôle, Peter)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 10 de « Souvenirs et extraits vidéo » : vérifier à l'oreille la sélection
corrigée au lot 9, puis traiter le cas Peter. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md,
docs/constat_selection_extraits_lot_9.md, docs/constat_ecoute_extraits_lot_8.md, git status.

État (6 décembre 2026) : lot 9 fusionné (SHA de main à relire avec git, PR et garde dans le compte rendu du lot 9) :
le lien extrait ↔ réplique vient de la question ou des deux premières phrases, avec des mots portés par peu d'extraits,
et les candidats sont classés par la question (`extractRelevance`). Rejeu 19 cas × 4 : rappel 0,6 → 1,0, hôtel corrigé,
abri gardé, **Peter encore faux 3/4** (« celui que j'avais attaché » en 2e phrase → « Max attache l'homme inconnu »).
**Non publié** : le site sert `f3cefcac` (lire `data-commit-sha` avant d'affirmer). Sandbox-ulrich seul : fusion de
recherche, vivier 30, écart 1, 4 s. Rien écouté ; premier extrait parlé et recette « film pas vu »
(docs/recette_humaine_extraits_film_pas_vu.md) non faits.

Périmètre : (1) demander mon accord pour publier (Publish dans Lovable, vérifier `data-commit-sha`), puis préparer un appel
d'écoute court (hôtel, abri, Peter, « raconte plus », « je devenais comme mon père »), page rechargée ; (2) lire son
journal : extrait au bon tour, mots du lien, souvenirs ; (3) Peter : pistes (i) écarter un mot de la 2e phrase pris dans
une relative (« celui que… »), (ii) juger la question seule par un second appel (coût en latence à mesurer), (iii) autre,
au rejeu 4 passages, en gardant le rappel 1,0 (annoncer le coût, mon accord avant) ; (4) défauts du lot 8 non traités :
relance « raconte plus » avec souvenirs hors sujet, Max qui répète le tour 6 au tour 8, trace de session non enregistrée ;
(5) tâche Notion Ava (Gamilab, tâches seulement).

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication, opérations
Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni Trousseau ; Gami
DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul. Validations : lint,
typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte sur le HEAD exact. Livraison selon
AGENTS.md (branche de lot, PR, garde ship-pr.mjs via github-delivery-exec, vérification sur origin/main, synchro locale,
STORY, CHANGELOG, docs/etat_courant.md). Préserver docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes
étrangères (24, 235, 263). Le proxy LLM répond 429 après environ 76 appels : `npm run eval:extracts -- --pause 2500`.

Première action : git status, `data-commit-sha` du site publié, lecture du constat du lot 9.

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec cette même obligation.
