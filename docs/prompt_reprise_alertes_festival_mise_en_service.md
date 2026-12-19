# Prompt de reprise — Alertes de panne festival, mise en service du lot 1

À coller dans une nouvelle conversation. Un seul lot, puis stop.

---

Ava — lot « Alertes de panne festival : mise en service ». Un seul lot, puis stop. En français simple, une seule action humaine à la fois.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Aucun autre agent actif sur Ava.
Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits, docs/plan_alertes_festival.md et la tâche
Notion Gamilab https://app.notion.com/p/39515ea2014640bb81bbca4fbe551494.

État au 19 décembre 2026 : le code du lot 1 est fusionné (PR « Telegram outage alerts »), éteint partout. Rien n'est en ligne : ni
tables, ni fonction, ni bot, ni minuterie.

À faire, chaque étape avec l'accord d'Ulrich et une preuve avant la suivante :
1. Vérifier en lecture seule que rien n'existe déjà (tables private.incident_alert*, extensions pg_cron et pg_net).
2. Faire appliquer par le chat Lovable supabase/migrations/20261219120000_incident_alerts.sql, tel quel. Vérifier tables, droits, et
   que public.admin_incident_alerts refuse un non-admin.
3. Faire déployer la fonction incident-alerts par Lovable. Preuve : un appel sans jeton répond 401.
4. Guider Ulrich pour créer le bot avec BotFather, lui écrire une fois, trouver l'identifiant de la conversation. Il saisit lui-même
   TELEGRAM_BOT_TOKEN et TELEGRAM_ALERT_CHAT_ID dans Lovable. Jamais dans le chat ni dans le dépôt.
5. Publication, puis data-commit-sha lu sur la page publiée. Ulrich envoie le message d'essai depuis Admin › Qualité › Alertes.
6. Faire appliquer supabase/migrations/20261219120100_incident_alerts_schedule.sql. Preuve : « dernier passage » avance chaque minute,
   et durée d'un passage mesurée.
7. Allumer sur sandbox-ulrich. Provoquer une panne sans toucher à la production, avec l'accord d'Ulrich sur le moyen : un message de
   début, un de fin, pas de répétition. Puis proposer la production.
8. Mettre à jour docs/plan_alertes_festival.md, etat_courant, CHANGELOG et la tâche Notion.

Limites : aucun appel payant sans annonce du coût ; silence, interruption et demande à 480 ms inchangés ; Base Caractères Notion en
lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; aucun nom ni parole de testeur versionné.

Si du code change : npm run test:quality, test:delivery, test:e2e:prepush, puis commit, push, PR, CI regression-gates verte sur le HEAD
exact et node .github/scripts/ship-pr.mjs --pr N --head SHA --merge via ~/CodeProjects/_shared/scripts/github-delivery-exec.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation, ou dire qu'il ne reste rien.
