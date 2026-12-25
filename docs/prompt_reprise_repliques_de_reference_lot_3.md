# Reprise : répliques de référence, lot 3 (lancer l'essai)

**Fait le 25 décembre 2026 : ne pas relancer.** [Résultat](eval/repliques_reference_20261223.md) · suite :
[lot 4](prompt_reprise_repliques_de_reference_lot_4.md).

**À lancer quand `.env.eval.local` est à la racine du checkout** (deux lignes, `AVA_EVAL_EMAIL=` et `AVA_EVAL_PASSWORD=`, compte admin
d'Ava). Ne jamais demander ces valeurs en chat.

Projet Ava (dépôt memoways/ava-proto1, checkout canonique). Termine le lot 3 du chantier « Répliques de référence », et seulement ce lot.
Tâche Notion `43c62322e595812db8afd738de987d7b` (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À lire d'abord : CLAUDE.md, AGENTS.md (dont les invariants parole), `docs/etat_courant.md`,
[constats, règle et commandes](eval/repliques_reference_20261223.md), [plan](plan_repliques_de_reference.md).

État au 23 décembre 2026 : 15 répliques sur 15 dans Notion (source `43c62322-e595-8183-a6bd-000b5b7b7562`), comparées aux fiches et aux
souvenirs. Banc, conversations et règle de décision livrés et testés en simulation. Aucune réponse produite, aucune dépense. Pars de main
à jour, sur une branche du lot ; `npm run check:deps` doit rester muet, sinon `npm ci`. Contrôles locaux en Node 22, comme la CI :
Node 26 fait échouer quatre tests sans rapport.

À faire, dans cet ordre :

1. Vérifier que `.env.eval.local` existe. Sinon : le dire et s'arrêter.
2. Relire la base Notion et refaire l'export dans `output/eval-judge/repliques.json` : textes tels quels, y compris les corrections de
   Romed. Regarder dans la tâche Notion les points signalés. Si la réplique de Max « Qu'est-ce que tu aurais pu faire autrement ? » a
   toujours une phrase incompréhensible, la retirer de l'export et mettre `null` à sa place dans `closest`, et le dire dans le rapport.
3. Simulation gratuite, puis les 156 réponses, le juge des faits et la relecture des phrases signalées, avec les commandes du rapport.
   Le banc affiche « exemples N car. » à chaque réponse qui en a reçu : le vérifier dès les premières.
4. Mesures, puis lecture à l'aveugle des 21 réponses fixées dans le rapport, par Ulrich et Romed. **Ne pas changer la règle.**
5. Écrire le résultat. Si une version gagne, proposer le lot 4 et dire si les fiches, qui demandent une autre façon de parler, sont à revoir
   par Romed. Sinon, dire ce que l'essai apprend et ce qu'il faudrait demander à Romed.

Limites d'autorisation : plafond payant 5 $ pour tout l'essai ; sandbox seulement ; aucun réglage d'Ava modifié ; Base Caractères et
Bible en lecture seule ; aucune publication ni redéploiement sans accord d'Ulrich ; bancs hors de ses appels. Ne jamais écrire ni réécrire
une réplique. **Dépôt public : aucune réplique ni dialogue du film dans un fichier versionné** ; les sorties restent dans `output/`, y
compris les réponses de l'essai qui reprendraient une réplique. Une seule demande à la fois.

Livraison selon CLAUDE.md et AGENTS : qualité locale, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main, plan, état
courant, CHANGELOG et tâche Notion à jour. Finir par le prompt de reprise du lot suivant, précédé de son explication (ce qu'il fait,
pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul lot, puis arrêt.
