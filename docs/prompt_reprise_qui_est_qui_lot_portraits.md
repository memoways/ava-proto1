# Reprise : panneau « Qui est qui ? », lot portraits

```txt
Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique, main). Lis AGENTS.md, CLAUDE.md, docs/etat_courant.md et docs/plan_panneau_qui_est_qui.md.

Objectif : ajouter les douze portraits au panneau « Qui est qui ? », sans gêner l'appel.

État au 27 décembre 2026 : panneau en texte sur main, éteint par défaut (ava_gameplay_settings › SHOW_WHO_IS_WHO), mention « protogyne » affichée. Code : src/components/prd4/WhoIsWhoPanel.tsx. État en ligne, réglage du bac à sable et traductions : tâche https://app.notion.com/p/ebd62322e59583f19fbf0106c10f26ce

À faire :
1. Première action : relire la tâche et demander à Ulrich où sont les douze images et le résultat de son essai (téléphone, ordinateur). Demander aussi la réponse de Romed : Mona, Lise et Karine, avant ou après leur transformation ? S'il manque des images, dire lesquelles et s'arrêter. Ne générer aucune image sans son accord.
2. Contrôler les images : format, cadrage et style du plan. Signaler les écarts à Ulrich.
3. Ajouter les vignettes rondes, avec une version légère de chaque image. Le panneau reste lisible sur téléphone debout et couché, et ne couvre aucun bouton de l'appel. Une image absente laisse le nom seul.
4. Tests, captures sans fenêtre visible, relecture par un sous-agent, PR, CI, fusion par la garde.
5. Demander l'accord d'Ulrich pour publier via Lovable (1265958d-b74e-40f2-917d-182fe05163fc), puis vérifier data-commit-sha en ligne.

Publication, réglages et production : accord distinct d'Ulrich. Base Caractères Notion en lecture seule. Aucun Supabase direct. gh uniquement via ~/CodeProjects/_shared/scripts/github-delivery-exec. Tests sous Node 22.

Clôture : mettre à jour le plan, docs/etat_courant.md et la tâche Notion. Dire ce qui est fait, vérifié et restant. S'il reste un lot, livrer son prompt de reprise expliqué, avec cette même obligation.
```
