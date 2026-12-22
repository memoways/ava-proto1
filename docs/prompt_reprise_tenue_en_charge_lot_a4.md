# Prompt de reprise — Audit technique d'Ava, lot A4 : tenue en charge, premier paquet (I1 + I2)

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le
lot A3c « quotas anonymes et surface HTTP »). Réalise ce lot, et seulement ce lot : **I1 (places à 2 vidéos et au moins 18
voix, décision « échec ouvert ») et I2 (délai maximum sur tous les appels sortants des fonctions)**, sans changer le jeu.

Si Ulrich a coché autre chose (S1 une seule table d'admin, I3, I7, I8/I9, A6 ménage, B1 maquette de l'admin), fais celui-là
à la place, avec le même cadre et la même clôture.

## À lire d'abord

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG, puis dans
`docs/audit_technique_20261222.md` : I1, I2, « Capacité », « Lots de correction » ; `docs/constat_essai_de_charge_lot_a2.md` ;
`docs/plan_quotas_et_surface_http_lot_a3c.md`.

## État au 22 décembre 2026 (fin du lot A3c, à revérifier en ligne au début)

- A3c : plafonds dans `private.edge_rate_caps`, RPC `consume_edge_rate_limit`, enveloppe `_shared/httpSurface.ts` sur toutes
  les fonctions sauf `mcp`. Relire ce qui est **non vérifié** dans le compte rendu du lot et l'entrée d'`etat_courant.md`.
- A2 : Ava tient à 10 (8 voix + 2 vidéos) ; palier 20 non joué, ElevenLabs limite le forfait à 5 voix simultanées.
- I1 : relire les places en production en SELECT ; tout changement de réglage de production demande l'accord d'Ulrich.
- Site publié le 22 décembre avec main jusqu'à `db9b43b1` (donc A3a à A3c compris).

## À faire

1. Cadrage d'environ 10 lignes ; main propre, branches et PR ouvertes vérifiées.
2. I2 : `fetchWithTimeout` partagé dans `_shared/` (reprendre celui de `proxy-llm`), 8 s pour les jetons STT, 20 à 30 s pour
   la TTS ; erreur générique en cas de délai dépassé.
3. I1 : proposer les valeurs (`videoMax 2`, `voiceMax ≥ 18`) et la conduite quand le compteur échoue, les tester sur
   sandbox-ulrich, ne toucher la production qu'avec l'accord d'Ulrich. Dire si les forfaits fournisseurs le permettent.
4. Tests selon l'existant, redéploiement par le chat Lovable, preuve en ligne.

## Limites

Aucune action en production ni publication Lovable sans accord explicite d'Ulrich ; migrations et Edge Functions via la
chaîne Lovable seulement (MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`), aucun Supabase direct ; aucune lecture ni
écriture de secret ; base Caractères Notion en lecture seule ; Gami DigiDouble exclu ; un seul agent sur Ava.

## Validations et livraison

Branche du lot, `npm run test:quality` et `npm run test:delivery` sous Node 22 (`mise exec node@22 -- …`), E2E avant push si
`src/` change (`npm run test:e2e:prepush`), relecture par un sous-agent à contexte neuf, PR, CI verte, fusion par
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`,
vérification sur origin/main, nettoyage de la branche du lot. Entrée dans `docs/etat_courant.md` et le CHANGELOG.

## Clôture obligatoire

Compte rendu (fait, vérifié, non vérifié). Écrire le prompt du lot suivant, l'expliquer juste au-dessus du bloc à copier (ce
qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), puis s'arrêter : le lot suivant démarre dans un nouveau
chat. Ce prompt porte cette même obligation.
