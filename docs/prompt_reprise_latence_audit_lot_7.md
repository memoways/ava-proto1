# Prompt de reprise — Latence, audit du 10 décembre, lot 7 (mesure réelle du lot 6, lenteurs de Voyage)

À coller dans une nouvelle conversation, après publication du lot 6 et un appel réel. Un seul lot, puis stop.

---

Ava — lot « Latence, lot 7 : mesurer le lot 6, comprendre les lenteurs de Voyage ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md (invariants parole, mains libres), docs/etat_courant.md, git status, les six derniers commits de
main, le début du CHANGELOG, puis docs/audit_latence_2026-12-10.md (« Lot 3 » et « Lot 6 »).

Objectif : vérifier en réel le gain du lot 6, puis savoir pourquoi la recherche de souvenirs est parfois 0,4 s plus lente.

État au 17 décembre 2026 :
- Lot 6 fusionné : la recherche anticipée repart après une pause (SOUVENIR_PREFETCH_MAX_DISCARDED = 3). Banc, phrases avec
  pause : servie 13 sur 32 → 34 sur 34 ; souvenirs prêts 0,70 → 0,46 s après la décision. Pas encore mesuré en réel.
- Voyage répond en deux temps : vecteur 0,19 ou 0,62 s, reclassement 0,25 ou 0,58 s. Cas lent : 5 vecteurs et
  8 reclassements sur 17 dans l'appel f8419587 ; 18 et 13 sur 140 le 16 décembre. Cause non établie (nouvelle connexion à
  chaque appel ? lenteur du service ?).
- Écarté au lot 6 : chercher sur les mots affichés avant la réponse de Deepgram (gain trop faible).

Périmètre :
1. Vérifier la version publiée (data-commit-sha) et lire l'appel réel suivant (voice_turn_events, lecture seule) :
   souvenir_prefetch_why_text_changed doit être presque absent ; comparer context_ready et le premier son à f8419587.
   Sans appel valable : le dire et passer au point 2.
2. Établir la cause du cas lent de Voyage par un essai hors appel, puis proposer à Ulrich une seule piste expliquée avec un
   exemple. Coder après son accord.
3. Mesurer avant et après, ancien et nouveau mélangés ; mêmes souvenirs trouvés, ou le dire.

Limites : silence, interruption et demande à 480 ms inchangés ; aucune migration ; Edge Function (query-rag) et publication
seulement avec l'accord d'Ulrich ; pas de banc pendant un appel ; Base Caractères Notion en lecture seule ; aucun accès au
Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; un seul agent actif sur Ava ; aucun nom ni parole de testeur versionné.

Validations : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush si src/ est touché, tests souvenirs.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge (gh et garde via
~/CodeProjects/_shared/scripts/github-delivery-exec), nettoyage de notre branche ; audit, etat_courant, CHANGELOG à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
