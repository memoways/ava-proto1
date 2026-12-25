# Reprise : répliques de référence, lot 5 (corriger selon l'écoute, ou élargir)

**Ce qu'il fait** : il part de ce qu'Ulrich et Romed ont entendu. Si quelque chose sonne faux, il le corrige ; si c'est convaincant, il
élargit (autres questions, puis proposition pour la production). **Pourquoi** : l'essai portait sur 21 réponses lues, pas sur de vrais
appels ; seule l'écoute dit si Max et Emma parlent mieux. **Quand** : après la recette du lot 4. **Avant de le lancer** : Ulrich et Romed ont fait chacun
un appel avec Max et un avec Emma, réglage allumé dans leur sandbox (Personnages › Répliques), et noté ce qu'ils ont entendu. **Comment** : coller le texte ci-dessous dans un nouveau chat, en ajoutant leurs remarques
à la fin.

---

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 5 du chantier « Répliques de référence », et seulement ce lot. Tâche Notion
`43c62322e595812db8afd738de987d7b` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`, `docs/plan_repliques_de_reference.md`
(section « Lot 4 : ce qui est construit »), `src/agents/referenceLines.ts`, `src/services/characterReferenceLines.ts`.

État au 25 décembre 2026 : table et fonction en place, site publié, sandbox-ulrich et sandbox-romed (autorisée par Ulrich) synchronisées
(8 Max, 6 Emma) et allumées ; production éteinte et sans réplique. Un appel avec Max contrôlé : exemples aux 24 réponses, souvenirs inchangés.
Emma et l'avis des deux lecteurs manquent encore. L'onglet Personnages › Répliques montre et corrige les répliques
comme les fiches ; il demande la migration `20261225220000` et une publication. Vérifie en base et sur GitHub ce qui a été fait depuis.

1. **Si le lot 4 n'est pas allé au bout** (droit de corriger, publication de l'onglet, allumage ou écoute manquants) : demande à Ulrich, en une seule
   fois, l'accord pour ce qui manque, termine, contrôle un vrai tour (`conversation_log[].pipeline` : section `reference_lines` présente,
   souvenirs pas moins nombreux qu'avant), donne la recette d'écoute, puis arrête-toi. Pas de lot 5 sans écoute.
2. **Si l'écoute est faite** : relis les tours de ces appels. Mesure ce qui a été entendu : mots repris d'une réplique, faits inventés,
   longueur, première phrase. Regarde aussi si une réplique a été corrigée dans l'admin sans l'être dans Notion. Présente à Ulrich le constat en quelques lignes.
3. Choisis **une** suite selon l'écoute, et dis pourquoi :
   - il récite ou invente : corriger la consigne ou le nombre d'exemples, puis le vérifier au banc (dépense à faire approuver) ;
   - il parle mieux : proposer les questions suivantes à faire dire à Romed (celles laissées de côté dans le plan), sans écrire de réplique ;
   - aucune différence entendue : le dire, éteindre, et proposer d'arrêter ou de changer d'approche.
4. La production, une autre sandbox, Ava, Léo ou une autre langue : seulement si Ulrich le demande, chacun avec son accord.

Limites d'autorisation : aucune production ; aucune autre sandbox que celles d'Ulrich et de Romed ; aucun appel payant au banc sans accord ; Base
Caractères et Bible en lecture seule. Les retours de Romed priment sur ce qui sonne juste. Ne jamais écrire, compléter ni réécrire une
réplique. Dépôt public : aucune réplique de Romed, aucune réponse qui en reprend une, aucun dialogue du film dans un fichier versionné, y
compris les tests (textes inventés). Une seule demande à la fois à Ulrich.

Livraison selon CLAUDE.md et AGENTS : qualité locale, `npm run test:e2e:prepush` si le lot touche `src/`, PR, CI verte sur le HEAD exact,
fusion par la garde, SHA vérifié sur main, synchronisation Lovable. Plan, état courant, CHANGELOG, schémas concernés et tâche Notion à jour.
Distinguer code livré, publié, et écouté. Finir par le prompt de reprise du lot suivant, précédé de son explication (ce qu'il fait, pourquoi,
quand, avant de le lancer, comment), avec cette même obligation. Un seul lot, puis arrêt.
