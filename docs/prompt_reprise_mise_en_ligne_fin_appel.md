# Reprise : recette en ligne de « Fin d'appel propre et questionnaire à la bonne session »

**À lancer après l'essai d'Ulrich ci-dessous.** Le lot est en ligne depuis le 22 décembre 2026 (site `e87db869`).

## L'essai d'Ulrich (10 minutes, avant le 25 décembre)

Avec un lien d'invitation d'essai de sandbox-ulrich, dans une fenêtre où l'on n'est pas connecté à l'admin (l'équipe n'a pas
d'invitation, la règle ne s'y applique pas) :
1. Appeler Emma, dire au moins deux phrases, puis la pousser à bout jusqu'à ce qu'elle veuille raccrocher. Attendu : ni « END CALL »
   entendu, ni marqueur à l'écran ; l'appel reste ouvert.
2. Fermer l'onglet sans répondre au questionnaire.
3. Rouvrir le même lien dans le même navigateur, appeler, terminer aussitôt et répondre au questionnaire.
4. Refaire l'étape 1 avec `?lang=en`. Attendu : phrase de fin en anglais.

## Prompt

Projet Ava, dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1` (https://github.com/memoways/ava-proto1). Travaille en français
simple. Un seul lot, puis arrêt. Objectif : contrôler, en lecture seule, l'essai qu'Ulrich vient de faire.

À lire d'abord : CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, [plan](plan_fin_appel_et_questionnaire.md). Pars de main à jour.

1. Par le MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc`, lire les sessions de l'essai : aucun `[END_CALL]` dans les répliques,
   `pipeline.end_call_signal` présent si le personnage a voulu raccrocher, tour terminé et non annulé, phrase dans la bonne langue.
2. Vérifier que le questionnaire est sur le vrai appel (`session_context.filled_from_session_id` = session vide), et que la ligne Notion
   porte l'identifiant du vrai appel (workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, vérifié par get-self).
3. Sur les appels depuis le 22 décembre, compter les demandes de raccrochage, pour que Romed décide.
4. En cas de défaut : cause, puis correction dans une branche. Rien ne change en ligne du 25 au 29 décembre, ni sans l'accord d'Ulrich.

Limites : aucun Supabase direct, aucun accès au Trousseau, Base Caractères en lecture seule, PR #24 préservée, Gami DigiDouble exclu,
anciennes données non réécrites, aucun raccrochage automatique (choix de Romed), aucune donnée de testeur dans ce dépôt public.

Livraison selon CLAUDE.md et AGENTS : plan, état courant, CHANGELOG et tâche Notion `43c62322-e595-8119-ad5c-c7c55e56ed9d` (C3 et C10) à
jour, PR, CI verte sur le HEAD exact, fusion par la garde, SHA vérifié sur main. Finir par : fait, vérifié, restant, puis le prompt du lot
suivant s'il en reste un, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même
obligation.
