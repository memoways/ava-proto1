# Prompt de reprise — Souvenirs et extraits vidéo, lot 9 (choix d'extrait au sujet de la question)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, lot 9 de « Souvenirs et extraits vidéo » : corriger la sélection d'extraits, qui
choisit à tort environ la moitié des vidéos. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md,
docs/constat_ecoute_extraits_lot_8.md, docs/constat_requete_et_demarrage_lot_7.md, git status.

État (6 décembre 2026) : site publié `f3cefcac`. Sandbox-ulrich seul : fusion activée, vivier 30, écart 1, 4 s. Appel
`176f605c` : hôtel → extrait de l'abri (faux, lien dans la fin de la réplique), abri → raté (déjà montré), Peter → « attache
l'homme inconnu » (faux). Deux essais abandonnés : règle en code (perd des extraits justes, rappel 0,4) et règle de prompt
seule (rappel 0,6, hôtel et Peter non corrigés). Rejeu : `npm run eval:extracts -- --runs 2` (payant, environ 0,015 $ le
passage de 19 cas, estimé ; annoncer le coût), corpus étendu aux 3 cas de l'appel.

Périmètre : essayer les pistes (a) classement des candidats par la question seule avant le sélecteur, (b) `replyCue` pris dans
la question ou les deux premières phrases, (c) un extrait refusé après coup n'est pas compté « déjà montré » ; élargir le
corpus avant de régler (bruit du rejeu : 2 passages ne suffisent pas, viser 3 à 4) ; garder le rappel de 16/16 du lot 4.
Ensuite, nouvel appel d'écoute d'Ulrich (page rechargée) ; premier extrait parlé et recette « film pas vu »
(docs/recette_humaine_extraits_film_pas_vu.md) toujours non faits. Défauts à signaler : relance « raconte plus » avec
souvenirs hors sujet ; Max qui répète le tour 6 au tour 8 ; trace de session non enregistrée.

Limites : base Caractères en lecture seule ; aucune écriture dans Vidéos AVA ; aucune production ; publication, opérations
Lovable et dépenses payantes seulement avec mon accord (coût annoncé avant) ; ni Supabase direct ni Trousseau ; Gami
DigiDouble exclu ; aucun animal affiché ; pas de régression Anam / Tavus / LemonSlice / TTS seul. Validations : lint,
typecheck, test:regression, test:quality, test:delivery, CI regression-gates verte sur le HEAD exact. Livraison selon
AGENTS.md (branche de lot, PR, garde ship-pr.mjs via github-delivery-exec, vérification sur origin/main, synchro locale,
STORY, CHANGELOG, docs/etat_courant.md) ; tâche Notion Ava mise à jour. Préserver
docs/prompt_reprise_ci_fiabilite_tous_projets.md et les PR ouvertes étrangères (24, 235, 263).

Première action : git status, lecture du constat du lot 8, puis data-commit-sha du site publié.

Un seul lot : livrer, puis stop. S'il reste du travail, écrire et donner le prompt de reprise du lot suivant, avec cette même obligation.
