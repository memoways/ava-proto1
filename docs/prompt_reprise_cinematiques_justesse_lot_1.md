# Prompt de reprise : lot 1, cinématiques jouées en entier

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

```
Lis docs/plan_cinematiques_justesse_notation.md (diagnostic et lot 1), puis réalise ce lot, et seulement ce lot :
une cinématique en superposition doit être jouée jusqu'à sa fin, même quand la réplique du personnage se termine
avant elle.

État au 10 décembre 2026 : main contient le lot 0 du chantier (plan et diagnostic, aucun code). Mesuré dans
experience_events (30 à 40 jours) : 74 fins de cinématique en superposition sur 178 (42 %) ont l'issue reply_ended,
vues à 70 % en médiane. Cause dans le code : src/services/cinematicTransition.ts, état overlay_showing, où
reply_ended, conversation_idle, turn_abandoned et turn_started mènent à close("reply_ended") ; puis
src/pages/IndexPRD4.tsx passe le lecteur à active=false pendant overlay_closing, ce qui met la vidéo en pause tout de
suite et remet le teaser (GumletVideoPlayer.tsx).

Décision d'Ulrich (10 décembre) : la vidéo va jusqu'au bout avec un fondu doux, micro ouvert ; si le joueur parle,
la vidéo continue jusqu'à sa fin, puis retour au personnage.

Périmètre :
1. Machine d'état : en overlay_showing, fin de réplique, inactivité, nouveau tour et parole du joueur ne ferment
   plus la vidéo ; elle finit seule et se ferme sur video_ended. cancel reste pour raccroché, fin de session,
   changement de personnage, erreur média. Le micro n'est jamais retenu. Aucune nouvelle sélection tant qu'elle
   joue. Mettre à jour l'invariant superposition dans AGENTS.md.
2. Fermeture en fondu (opacité et volume) au lieu de la pause immédiate ; vérifier iPhone (gain Web Audio,
   videoGain.ts) et le retour à l'avatar.
3. Journal : visibleMs et mediaDurationMs (durée réelle du média) dans cinematic_completed, pour la superposition
   et l'interruption ; issue played_after_reply quand la vidéo a dépassé la réplique. Libellés dans
   videoDecisionLog.ts.
4. sync-notion : lire « Durée (s) » de Vidéos AVA vers video_triggers.duration_seconds. Edge Function : la
   redéployer explicitement via Lovable et le prouver par un appel réel ; si l'accord manque, le dire et laisser
   cette partie au lot suivant.

Avant de coder : vérifier data-commit-sha publié, git status, branches et PR ouvertes ; relire la tâche Notion
https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Données en lecture par le MCP Lovable Ava
1265958d-b74e-40f2-917d-182fe05163fc ; Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Limites : sélection des cinématiques inchangée (lots 3 à 5) ; Base Caractères et Vidéos AVA en lecture seule ;
aucune migration ; aucun réglage admin ni production modifié ; pas de latence ajoutée avant le premier son.

Validations : tests unitaires de cinematicTransition (réplique finie avant la vidéo, joueur qui parle pendant,
nouveau tour, raccroché, erreur média) ; npm run test:quality, test:delivery, test:e2e:prepush ; puis un appel réel
d'Ulrich en sandbox-ulrich et une requête experience_events : part reply_ended proche de 0, vu / durée réelle ≥ 0,95.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md, docs/etat_courant.md, le plan, et la tâche Notion (case du lot 1, reçu daté).

À la clôture : un lot puis stop, avec le prompt de reprise du lot 2 (mode test cinématiques et note en direct 0 à 5,
voir le plan) écrit dans docs/ et précédé de son explication en langage simple.
```
