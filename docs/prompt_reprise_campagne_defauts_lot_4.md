# Prompt de reprise — Campagne : relevé des défauts, lot 4 (appels suivants)

À coller dans une nouvelle conversation **quand de nouveaux tests de la campagne ont eu lieu** dans sandbox-benoit
(après le 16 décembre 2026). Un seul lot, puis stop.

---

Ava — lot « Campagne : relevé des défauts, lot 4 ». Un seul lot, puis stop. En français.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, le début du CHANGELOG,
puis docs/plan_banc_conversation.md (section « Lot 3 — relevé de campagne ») et docs/eval/campagne_decembre_defauts.md.

Objectif : relever les défauts des nouveaux appels réels de la campagne, mettre à jour la synthèse versionnée (comptes
seulement) et la « Lecture provisoire », sans rien corriger dans le jeu.

État vérifié le 16 décembre 2026 (à revérifier contre origin/main) :
- Trois appels relevés : `a09519cf`, `94ba33ff`, `86bdaa75` (70 répliques). Rapports JSON dans output/eval-campaign/ du
  checkout principal (ignoré par git) : les garder, `--synthesis` les cumule.
- Faux positifs connus du juge : « cellule de soutien » (ouverture envoyée par l'app) et, surtout, les « faits inventés »
  qui viennent des souvenirs. Le juge ne reçoit que la fiche et le registre : relire chaque signal contre les souvenirs.
- En anglais, les tics et les souvenirs répétés sont sous-comptés : ne pas comparer les taux entre langues.
- Données de rejeu toujours incomplètes (traces vides, mémoire approchée, résumé écrasé).

Périmètre :
1. `npm run eval:campaign -- --env sandbox-benoit --list` (ajouter `--min-turns 0` pour voir les appels courts) ;
   retenir les appels postérieurs au 15 décembre 16:37 UTC, au moins 3 répliques. Annoncer le coût (passe sans
   `--confirm-cost`), plafond 2 $ pour tout le lot. S'il n'y a aucun nouvel appel : le dire et s'arrêter sans livrer.
2. Un rapport par appel avec le juge ; relire chaque « fait contredit » et « prémisse acceptée » contre la fiche ;
   noter les faux positifs (dont celui de la cellule de soutien).
3. `--synthesis`, recopier les deux tableaux dans docs/eval/campagne_decembre_defauts.md, réécrire la « Lecture
   provisoire » (5 lignes au plus).
4. Seulement si Ulrich le demande : donner au juge les souvenirs et l'ouverture « cellule de soutien » (outil seul, avec test, prompt
   du banc F1 inchangé à l'octet près).

Limites : aucun changement du jeu (prompts, filtres, réglages, fiches) ; aucune migration ; aucune Edge Function ;
aucune production ni publication ; Base Caractères Notion en lecture seule ; seule la tâche Notion de campagne reçoit
un compte rendu (Gamilab vérifié par get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2) ; aucun accès au Trousseau ; GitHub
par la voie directe d'AGENTS.md (gh et garde via ~/CodeProjects/_shared/scripts/github-delivery-exec) ; Gami
DigiDouble exclu ; un seul agent actif sur Ava. Pas de nom ni de contenu personnel des testeurs dans les fichiers
versionnés (préfixes de session et comptes seulement).

Validations : lot documentaire si seul docs/ change (relire contenu, liens, diff ; citer la dernière CI verte) ;
si l'outil change : npm run test:quality, npm run test:delivery, tests unitaires du relevé.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact (aucune CI pour une PR
docs seule : garde directe), node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, nettoyage de notre branche ;
etat_courant, CHANGELOG et le plan à jour dans la branche.
Clôture : fait, vérifié, restant, coût réel, SHA final ; puis le prompt du lot suivant précédé de son explication
(ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
