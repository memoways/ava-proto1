# Reprise : répliques de référence, lot 4 (brancher les exemples en sandbox)

**Ce qu'il fait** : l'app montre à Max et Emma les répliques de Romed comme exemples de leur façon de parler, sur la sandbox d'Ulrich.
**Pourquoi** : à l'essai, ces exemples ont fait disparaître les réponses notées « Mauvais » (de 4 à 0). Il faut maintenant les entendre en
vrai appel. **Quand** : le code peut se faire tout de suite. La publication met le même site en ligne pour tout le monde, réglage éteint :
mieux vaut publier après les tests du 29 décembre. **Avant de le lancer** : rien d'obligatoire. Si Romed corrige la fin de la réplique de Max « Qu'est-ce que tu aurais pu faire autrement ? », elle servira aussi ;
sinon elle reste écartée. **Comment** : coller le texte ci-dessous dans un nouveau chat ouvert sur le Mac, dans le checkout canonique.

---

Projet Ava (dépôt memoways/ava-proto1, checkout canonique `/Users/ulrich/CodeProjects/memoways/ava-proto1`). Réalise le lot 4 du chantier
« Répliques de référence », et seulement ce lot. Tâche Notion `43c62322e595812db8afd738de987d7b` (workspace Gamilab
`7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`, [résultat de l'essai](eval/repliques_reference_20261223.md),
[plan](plan_repliques_de_reference.md), `scripts/eval-judge/referenceLines.ts`.

État vérifié le 25 décembre 2026 : l'essai est gagné par les **exemples fixes** (première version de chaque réplique du personnage, toujours
les mêmes, juste après sa fiche, avec la consigne écrite dans `referenceLines.ts`). Choisir l'exemple selon la question a perdu : ne pas le
construire. 15 lignes cochées « À synchroniser » dans la base Notion (source `43c62322-e595-8183-a6bd-000b5b7b7562`), 14 montrées à l'essai :
celle de Max « Qu'est-ce que tu aurais pu faire autrement ? » était écartée, sa dernière phrase étant incompréhensible.

À faire, dans cet ordre :

1. Pars de main à jour, sur une branche du lot ; `npm run check:deps` muet, sinon `npm ci` ; contrôles en Node 22. Relis la base Notion.
   Si la réplique écartée n'est pas corrigée, elle ne doit pas arriver au personnage : le dire à Ulrich, sans la réécrire ni la décocher.
2. Écris le plan court du lot dans `docs/plan_repliques_de_reference.md`, puis construis :
   - **Synchronisation** Notion vers une table, sur le modèle de `supabase/functions/sync-eval-items/` : admin seulement, lecture seule dans
     Notion, lignes cochées et remplies, textes tels quels. Une ligne décochée ou vidée ne sert plus. Droits de lecture de la table : les
     mêmes que `character_prompts`, rien de plus.
   - **Demande envoyée au personnage** : une section dans `src/agents/maxOptimizedPromptCompiler.ts`, entre la fiche et le cadre de l'appel,
     même texte et même place qu'à l'essai (partager le code, ne pas le recopier). Exempte du retrait des doublons, comme `already_said`.
   - **Place réservée** : au banc, les exemples (jusqu'à 4131 caractères) s'ajoutaient après le calcul de la place. Augmente le plafond
     d'autant quand ils sont présents, et prouve par un test que fiche, mémoire et souvenirs restent les mêmes avec et sans exemples.
   - **Réglage par environnement**, éteint par défaut partout, dans l'admin classique et le nouveau, avec les inventaires
     `docs/inventaire_reglages_admin.json` et `docs/inventaire_fonctions_admin.json` à jour (la CI le vérifie).
   - **Français seulement** : partie en anglais ou en allemand, aucun exemple. Table vide ou lecture ratée : la demande d'aujourd'hui, à
     l'identique, et une trace.
3. Vérifie que, réglage éteint, la demande envoyée est identique à celle d'aujourd'hui, au caractère près.
4. Livre le code, puis demande à Ulrich, **en une seule fois**, son accord pour : la migration, le déploiement de la fonction, la
   publication Lovable (à éviter juste avant les tests du 29 décembre), et l'allumage sur sandbox-ulrich. Tout passe par Lovable. Sans accord, s'arrêter là et le dire.
5. Après accord : synchroniser, allumer sur sandbox-ulrich seulement, contrôler dans la trace d'un vrai tour que les exemples sont là et que
   les souvenirs n'ont pas diminué. Puis donner à Ulrich et Romed une recette courte : un appel avec Max, un avec Emma, ce qu'il faut écouter
   (parle-t-il comme Romed ? récite-t-il ? invente-t-il ?), et comment éteindre.
6. Regarde `docs/schemas/README.md` : le tour de conversation (2) et Notion ↔ app (5) changent sans doute. Les mettre à jour, ou dire
   lesquels sont devenus faux.

Limites d'autorisation : aucune production ; aucune autre sandbox que celle d'Ulrich ; aucun appel payant au banc sans accord ; Base
Caractères et Bible en lecture seule, aucune proposition de changer les fiches avant l'écoute. Ne jamais écrire, compléter ni réécrire une
réplique. **Dépôt public : aucune réplique de Romed, aucune réponse qui en reprend une, aucun dialogue du film dans un fichier versionné, y
compris les tests** (textes inventés). Une seule demande à la fois à Ulrich.

Livraison selon CLAUDE.md et AGENTS : qualité locale, `npm run test:e2e:prepush` (le lot touche `src/`), PR, CI verte sur le HEAD exact,
fusion par la garde, SHA vérifié sur main, synchronisation Lovable. Plan, état courant, CHANGELOG et tâche Notion à jour. Distinguer code
livré, publié, et écouté. Finir par le prompt de reprise du lot suivant (lot 5, élargir, ou la correction que l'écoute demande), précédé de
son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul lot, puis arrêt.
