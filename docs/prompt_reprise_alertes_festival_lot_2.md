# Prompt de reprise — Alertes festival, lot 2 : surveillance extérieure

À coller dans une nouvelle conversation. Un seul lot, puis stop.

---

Ava — lot 2 « Alertes festival : surveillance extérieure du site et de la base ». Un seul lot, puis stop. En français simple, une seule
action humaine à la fois.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Vérifier qu'aucun autre agent
n'est actif sur Ava. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits,
docs/plan_alertes_festival.md et la tâche Notion Gamilab https://app.notion.com/p/39515ea2014640bb81bbca4fbe551494.

Objectif : Ulrich reçoit un message quand le site ou la base d'Ava ne répond plus du tout. Aujourd'hui, les alertes Telegram sont
calculées dans la base : si Lovable ou la base tombe, rien ne part.

État au 19 décembre 2026 : lot 1 terminé. Alertes Telegram sans minuterie, allumées en production et sur les sandbox Ulrich, Romed et
Benoît. Messages détaillés : gravité de 1 à 5, action, cause probable, prompt de debug. Deux essais simulés réussis.

À faire :
1. Diagnostic en lecture seule : adresses publiques à surveiller (dont www.experience.ou-est-ava.com : nom de domaine introuvable le 19 décembre),
   et ce qui prouve que la base répond sans réveiller un service payant.
2. Comparer au plus trois solutions extérieures à Lovable : gratuites d'abord, alerte vers le même Telegram, fréquence, coût exact.
   Ulrich refuse tout passage régulier payant. Recommander une solution, puis attendre son choix.
3. Guider la création du compte : Ulrich la fait lui-même et saisit lui-même tout secret, jamais dans le chat ni dans le dépôt.
4. Essai sans toucher à la production : surveiller une adresse qui n'existe pas, recevoir une alerte, puis la retirer.
5. Mettre à jour docs/plan_alertes_festival.md, etat_courant, CHANGELOG et la tâche Notion.

Limites : aucun appel payant sans annonce du coût ; silence, interruption et demande à 480 ms inchangés ; Base Caractères Notion en
lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; aucun nom ni parole de testeur versionné.

Si du code change : npm run test:quality, test:delivery, test:e2e:prepush, puis commit, push, PR, CI regression-gates verte sur le HEAD
exact (aucune CI si la PR ne touche que la documentation) et node .github/scripts/ship-pr.mjs --pr N --head SHA --merge via
~/CodeProjects/_shared/scripts/github-delivery-exec.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation, ou dire qu'il ne reste rien.
