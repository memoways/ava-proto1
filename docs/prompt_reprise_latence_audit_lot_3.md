# Prompt de reprise — Latence, audit du 10 décembre, lot 3 (quota en parallèle et recherche côté serveur)

À copier dans un nouveau chat Ava. Constat et chiffres : [audit_latence_2026-12-10.md](audit_latence_2026-12-10.md),
candidats A3 et A4, puis « Lot 2 ». Lot précédent : [prompt_reprise_latence_audit_lot_2.md](prompt_reprise_latence_audit_lot_2.md).

**Objectif** : retirer des fonctions serveur les attentes qui précèdent le travail utile.
- A3 : le contrôle de quota (`enforceGameRequest`, `supabase/functions/_shared/gameRequestGuard.ts`) part en
  parallèle de l'appel au modèle (`proxy-llm`) et à la voix (`proxy-tts`). Un refus annule l'appel en cours et
  renvoie toujours 429, sans rien livrer.
- A4 : dans `query-rag`, profil de recherche gardé en mémoire quelques minutes, un seul client, délai maximal sur
  Voyage (moins de recherches lentes, p90 du vecteur 666 ms).

Gain visé : environ 0,06 s sur le modèle et 0,06 s sur la voix en médiane ; moins de recherches lentes. Ce lot
seulement : ne pas commencer le lot 4 (silence de fin de parole).

**Règle de démarrage** : diagnostiquer, expliquer le mécanisme à Ulrich en langage simple avec un exemple, puis coder
après son accord.

## État au 14 décembre 2026 (lot 2)

- Lots 1 à 2 faits et fusionnés (`git log origin/main --oneline -8`). Lot 2 : la propre écriture de l'état de
  passage part en parallèle du modèle, une porte (`src/services/handoffDeliveryGate.ts`) retient toute livraison
  jusqu'à son succès.
- **Mesure réelle du lot 2 pas encore faite** (appel d'Ulrich, ≥ 10 tours, `sandbox-ulrich`, sans banc ni transfert
  de vidéos). Si un tel appel existe, la lire d'abord et l'écrire dans l'audit (section « Lot 2 ») ; sinon, le dire
  et continuer.
- Comparer seulement des appels faits sans banc ni transfert ; écarter les appels locaux `05cbcbe5` et `378d5fdf`.

## Sources à lire

- L'audit : « Dans la préparation avant le modèle », « Dans l'appel au modèle », candidats A3 et A4, « Lot 2 ».
- `supabase/functions/_shared/gameRequestGuard.ts` et ses appelants `proxy-llm`, `proxy-tts`, `query-rag` ; leurs
  tests.
- Mémoires : les fonctions ne sont redéployées que via Lovable, explicitement, puis prouvées par un appel réel.

## Périmètre

1. A3 dans `proxy-llm` et `proxy-tts` : quota et appel au fournisseur en parallèle ; refus = appel annulé, 429,
   aucun octet livré au client ; coût toujours enregistré.
2. A4 dans `query-rag` : cache court du profil, client unique, délai maximal sur Voyage avec repli identique à
   aujourd'hui.
3. Télémétrie serveur existante conservée (`control_quota`, `rag_profile`, `embedding`, …).

**Hors périmètre** : code client du tour (lots 1 et 2), silence de fin de parole (lot 4), réglages, modèle, prompt,
souvenirs choisis, production.

## Invariants et limites d'autorisation

- Un refus de quota est toujours appliqué ; aucun appel payant ajouté ; aucune réponse livrée après un refus.
- Mêmes souvenirs qu'aujourd'hui à texte égal.
- Aucune migration. Edge Functions modifiées : redéploiement **via Lovable** (projet Ava
  `1265958d-b74e-40f2-917d-182fe05163fc`), après fusion, puis preuve par un appel réel ; sandbox uniquement, aucune
  publication en production sans autorisation distincte d'Ulrich.
- Base Caractères Notion en lecture seule. Gami DigiDouble exclu.

## Validations

- Tests des fonctions touchées ; un test nouveau : refus de quota pendant un appel en cours = 429 et rien livré.
- `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` si `src/` est touché.
- Après redéploiement : un appel réel prouve que les fonctions répondent et qu'un refus reste un 429.
- Mesure réelle par Ulrich : médiane de `control_quota` hors du chemin et premier son comparé au lot 2.

## Livraison

Branche du lot depuis main à jour, même nom en local que la tête de la PR. Résultat écrit dans
`docs/audit_latence_2026-12-10.md`, `docs/etat_courant.md`, `CHANGELOG.md`. Commit, push, PR, CI complète
(`regression-gates` vert), fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`.
Vérifier `origin/main`, la synchronisation Lovable, nettoyer la branche du lot. Mettre à jour la tâche Notion latence
(Gamilab).

## Clôture

Un lot, puis stop. Livrer dans le compte rendu le prompt de reprise du lot 4 (silence de fin de parole, B1, prompt
existant `prompt_reprise_latence_conversationnelle_lot_5.md` à mettre à jour), précédé de son explication en langage
simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation.

**Première action** : `git fetch --prune && git status`, lire l'audit (« Lot 2 »), chercher un appel de mesure du
lot 2, puis `gameRequestGuard.ts`.
