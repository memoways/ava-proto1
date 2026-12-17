# Prompt de reprise — Latence, audit du 10 décembre, lot 6 (attente des souvenirs)

À coller dans une nouvelle conversation. Un seul lot, puis stop. Passe avant les candidats du
[lot 5](prompt_reprise_latence_audit_lot_5.md), qui restent ouverts.

---

Ava — lot « Latence, lot 6 : attente des souvenirs ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (invariants parole, mains libres), docs/etat_courant.md, git status, les six derniers commits de
main, le début du CHANGELOG, docs/audit_latence_2026-12-10.md (« Candidats, classés ») et
docs/constat_fins_de_phrases_coupees.md (lots 2 et 3).

Objectif : gagner sur l'attente avant la réponse, sans couper le joueur. Ulrich juge la dynamique bonne (17 décembre) :
tout gain doit la préserver.

État au 17 décembre 2026 :
- Appel f8419587 (sandbox-ulrich, voix seule, version 64d41427), 9 réponses complètes, temps après la décision : souvenirs
  prêts 0,90 s (médiane, de 0,49 à 1,61) ; modèle 0,42 s jusqu'aux en-têtes ; voix 0,21 s jusqu'au premier son. Premier son
  2,4 s sur 12 réponses, contre 2,17 s le 14 décembre (appel 05587ec8).
- Cause connue d'une partie : depuis le lot « Fins de phrases 2 », la recherche anticipée part à 480 ms de silence au lieu
  de 200 (PHRASE_ASK_SILENCE_MS). Ne pas revenir à 200 : cela faisait perdre le dernier mot.
- Côté serveur, reclassement 0,23 à 0,59 s, vecteur 0,19 s mais 0,6 s une fois sur trois. Recherche anticipée utilisée
  6 fois sur 9.

Périmètre :
1. Lire les derniers appels réels (voice_turn_events, lecture seule) : où passent les 0,9 s, et pourquoi la recherche
   anticipée n'est pas utilisée une fois sur trois.
2. Proposer à Ulrich une seule piste, expliquée simplement avec un exemple (par exemple : chercher sur les mots provisoires
   sans demander à Deepgram de figer la phrase ; borner le reclassement). Coder après son accord.
3. Mesurer avant et après, ancien et nouveau mélangés ; mêmes souvenirs trouvés, ou le dire.

Limites : durée du silence, règles d'interruption et demande à 480 ms inchangées ; aucune migration ; Edge Function et
publication seulement avec l'accord d'Ulrich ; pas de banc pendant un appel ; Base Caractères Notion en lecture seule ;
aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ; aucun nom ni parole de
testeur versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush, tests souvenirs et mains libres.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde via
~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; audit, etat_courant, CHANGELOG à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
