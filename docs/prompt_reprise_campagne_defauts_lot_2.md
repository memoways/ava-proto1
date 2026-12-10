# Prompt de reprise — Campagne : relevé des défauts, lot 2 (premiers tests réels)

À coller dans une nouvelle conversation, après les tests du **11 décembre 2026** (trois testeurs,
sandbox-benoit). Un seul lot, puis stop.

---

Ava — lot « Campagne : relevé des défauts, lot 2 » (après les tests du 11 décembre 2026). Un seul lot, puis stop.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, en français.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, le début du CHANGELOG,
puis docs/plan_banc_conversation.md (section « Lot 3 — relevé de campagne ») et docs/eval/campagne_decembre_defauts.md.

Objectif : relever les défauts des appels réels de la campagne déjà passés, remplir la synthèse versionnée (comptes
seulement) et dire, sans rien corriger, ce que les premiers tests montrent.

État vérifié le 10 décembre 2026 (à revérifier contre origin/main) :
- `npm run eval:campaign` existe (lot 3 de S1, PR du 10 décembre) : `--list`, `--session`, `--latest N`, `--synthesis` ;
  mesures S1 gratuites, juge des faits d'`eval:facts` sur `--confirm-cost --max-cost-usd` ; rapports dans
  output/eval-campaign/ (ignoré par git).
- Essai sur deux appels allemands de sandbox-ulrich (`127dcdc9`, `8e3053fc`) : réel 0,176 $ pour 12 répliques
  (≈ 0,015 $ par réplique) ; premiers défauts : points de suspension, faits inventés selon le juge.
- Données manquantes pour un rejeu fidèle (relevées, non corrigées) : `conversation_turn_traces` vide, mémoire
  « approchée » par la fenêtre de 1,5 s, résumé de session écrasé après le tour 4.

Périmètre :
1. `npm run eval:campaign -- --env sandbox-benoit --list` ; retenir les appels de la campagne (à partir du
   11 décembre, au moins 3 répliques). Annoncer le coût (passe sans `--confirm-cost`), plafond 2 $ pour tout le lot.
2. Un rapport par appel avec le juge ; relire chaque citation « fait contredit » et « prémisse acceptée » contre la
   fiche avant d'en parler ; noter les faux positifs.
3. `--synthesis`, puis recopier les deux tableaux (comptes seulement) dans docs/eval/campagne_decembre_defauts.md et
   écrire une « Lecture provisoire » de 5 lignes au plus.
4. Si un défaut de l'outil empêche la lecture (tic mal compté, juge illisible), le corriger dans l'outil seulement,
   avec test.

Limites : aucun changement du jeu (prompts, filtres, réglages, fiches) ; aucune migration ; aucune Edge Function ;
aucune production ni publication ; Base Caractères Notion en lecture seule ; seule la tâche Notion de campagne reçoit
un compte rendu (Gamilab vérifié par get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2) ; aucun accès au Trousseau ; GitHub
par la voie directe d'AGENTS.md (gh et garde via ~/CodeProjects/_shared/scripts/github-delivery-exec) ; Gami
DigiDouble exclu ; un seul agent actif sur Ava. Données des testeurs : pas de nom ni de contenu personnel dans les
fichiers versionnés (préfixes de session et comptes seulement).

Validations : lot documentaire si seul docs/ change (relire contenu, liens, diff ; citer la dernière CI verte) ;
si l'outil change : npm run test:quality, npm run test:delivery, tests unitaires du relevé.
Livraison : branche du lot, commit, push, PR, CI regression-gates verte sur le HEAD exact, garde
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge, nettoyage de notre branche ; etat_courant, CHANGELOG et le
plan à jour dans la branche.
Clôture : fait, vérifié, restant, coût réel, SHA final ; puis le prompt du lot suivant précédé de son explication
(ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'il ne reste rien.
