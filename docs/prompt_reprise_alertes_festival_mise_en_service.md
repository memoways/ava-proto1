# Prompt de reprise — Alertes de panne festival, fin de la mise en service

À coller dans une nouvelle conversation seulement si la mise en service s'est arrêtée avant la fin. Un seul lot, puis stop.

---

Ava — lot « Alertes de panne festival : fin de la mise en service ». Un seul lot, puis stop. En français simple, une seule action
humaine à la fois.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Aucun autre agent actif sur Ava.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits, docs/plan_alertes_festival.md et la tâche
Notion Gamilab https://app.notion.com/p/39515ea2014640bb81bbca4fbe551494.

État au 19 décembre 2026 : en ligne, tables (0044), déclenchement sur erreur sans minuterie (0045), fonction incident-alerts, bot
Telegram et secrets. Panne simulée réussie sur sandbox-ulrich : un début, aucune répétition, une fin. Alertes allumées sur
sandbox-ulrich, sandbox-romed et sandbox-benoit, éteintes en production. Messages détaillés (gravité, action, cause, prompt) dans le
dépôt. Vérifier en lecture seule ce qui est déjà en ligne : la fonction private.incident_context existe-t-elle ?

À faire, chaque étape avec l'accord d'Ulrich et une preuve avant la suivante :
1. Faire appliquer par le chat Lovable supabase/migrations/20261219180000_incident_alert_context.sql, tel quel, puis redéployer la
   seule fonction incident-alerts. Preuve : fonction présente et fermée à anon et authenticated, 401 sans jeton.
2. Publication, puis data-commit-sha lu sur la page publiée.
3. Nouvel essai sur sandbox-ulrich, sans toucher à la production : trois fausses erreurs dans llm_usage rattachées à une ancienne
   session, puis une fausse réussite plus de cinq minutes après ; effacer ces lignes et la panne d'essai par leur identifiant.
   Ulrich confirme que le message se lit bien et que le prompt se copie. Puis proposer la production.
4. Mettre à jour docs/plan_alertes_festival.md, etat_courant, CHANGELOG et la tâche Notion.

Limites : aucun appel payant sans annonce du coût ; silence, interruption et demande à 480 ms inchangés ; Base Caractères Notion en
lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; aucun nom ni parole de testeur versionné.

Si du code change : npm run test:quality, test:delivery, test:e2e:prepush, puis commit, push, PR, CI regression-gates verte sur le HEAD
exact et node .github/scripts/ship-pr.mjs --pr N --head SHA --merge via ~/CodeProjects/_shared/scripts/github-delivery-exec.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation, ou dire qu'il ne reste rien.
