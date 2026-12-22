# Reprise : mise en ligne de « Fin d'appel propre et questionnaire à la bonne session »

**À lancer seulement avec l'accord d'Ulrich, avant le 25 décembre ou après le 29.**

Projet Ava, dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1` (https://github.com/memoways/ava-proto1). Réalise cette mise en
ligne, et seulement elle. Travaille en français simple.

À lire d'abord : CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, [plan](plan_fin_appel_et_questionnaire.md). Pars de main à jour et
vérifie que le lot « Fin d'appel propre » y est. Tâche Notion `43c62322-e595-8119-ad5c-c7c55e56ed9d`, points C3 et C10 (workspace Gamilab
`7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self).

À faire, dans cet ordre, par le MCP Lovable Ava `1265958d-b74e-40f2-917d-182fe05163fc` :
1. Relire la date : rien ne change en ligne du 25 au 29 décembre. Noter le SHA publié.
2. Redéployer `sync-questionnaire`.
3. Appliquer `supabase/migrations/20261223010000_questionnaire_conversation.sql` telle quelle. Vérifier les deux fonctions, les droits
   (`authenticated` seulement) et qu'aucune ligne de `sessions` n'a changé.
4. Publier le site ; relire `data-commit-sha` en ligne.
5. Sur sandbox-ulrich, avec une invitation d'essai : un appel court en français et un en anglais où l'on pousse le personnage à
   raccrocher ; puis un retour avec le même navigateur, « Terminer l'appel » aussitôt, et le questionnaire. Attendu : aucun `[END_CALL]`,
   appel non coupé, réponses sur le vrai appel en base et dans Notion.
6. Rapporter les phrases anglaise et allemande à valider, et demander à Romed s'il veut un vrai raccrochage.

Limites : production comprise dans la publication, donc accord d'Ulrich pour les étapes 2 à 4. Base Caractères en lecture seule. Aucun
Supabase direct, aucun accès au Trousseau, PR #24 préservée, Gami DigiDouble exclu, anciennes données non réécrites, aucun raccrochage
automatique. Dépôt public : aucune donnée de testeur.

Livraison selon CLAUDE.md et AGENTS : état courant, CHANGELOG et tâche Notion à jour par une PR, CI verte sur le HEAD exact, fusion par la
garde, SHA vérifié sur main. Finir par : fait, vérifié, restant, puis le prompt du lot suivant, précédé de son explication (ce qu'il fait,
pourquoi, quand, avant de le lancer, comment), avec cette même obligation. Un seul lot, puis arrêt.
