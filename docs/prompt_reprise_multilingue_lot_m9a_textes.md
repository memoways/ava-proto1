# Prompt de reprise — Multilingue, lot M9a suite « Textes allemands pour les testeurs »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : Ulrich remplit les deux lignes « Décisions ». Sans elles, l'agent ne génère ni ne valide
rien et repose la question.

---

Ava — lot « Multilingue M9a suite : textes allemands pour les testeurs » (un seul lot, puis stop).

Décisions d'Ulrich : validation en bloc de l'allemand = … (oui / non) ;
registre allemand = … (« suivre le français » : « du » sur le parcours, « Sie » au questionnaire à la voix /
« du » partout / « Sie » partout).
Sans ces deux réponses : ne générer ni valider aucun texte, reposer la question, s'arrêter.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (« Exécution lot M10c »,
« Exécution lot M9a, partie code ») et src/services/finishLanguage.ts.

## État vérifié le 9 décembre 2026 (à revérifier)

- Lexique allemand sur main (lot M9a, partie code ; SHA dans le CHANGELOG et la tâche Notion M) : le moteur lit
  l'allemand, « du » et « Sie ». Relire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation
  de publication.
- Allemand « Sandbox » en production et dans les sandboxes ; **aucune traduction allemande validée connue** : écrans,
  répliques scriptées, questions et textes vidéo s'affichent en français, Max et Emma répondent en allemand.
- Registre français relevé dans le catalogue : parcours au tutoiement (38 textes), questionnaire à la voix et relecture
  au vouvoiement (33), remerciements mêlés (1 / 2) ; personnages selon leur fiche.
- Outils : Expérience › Langues › « Porte de publication et validation » : « Brouillons des textes manquants » (coût
  estimé affiché et confirmé) puis « Tout valider », par langue. Vérifier comment le registre choisi est transmis aux
  brouillons (consignes du brouillon LLM, notes du catalogue) **avant** de générer.
- Campagne de tests du 11 au 26 décembre (sandbox-benoit) : rien ne doit changer pour une session française ou
  anglaise. Chantier « fidélité des faits » (F4b attend Romed) : ne pas y toucher.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif

1. Si le registre choisi n'est pas celui que les brouillons produiraient d'eux-mêmes : le transmettre aux brouillons
   allemands (code client seulement), français et anglais inchangés.
2. Depuis la session admin locale (sandbox-ulrich, Browser pane déjà connecté) : « Brouillons des textes manquants »
   en allemand (**annoncer le coût estimé avant**), puis, si la validation en bloc est confirmée, « Tout valider » ;
   relire le bilan dans les cinq environnements (questions différentes selon l'environnement).
3. Relire quelques textes du parcours et du questionnaire à la voix pour le registre ; mettre à jour le message aux
   testeurs du plan (section M9a) et dire ce qui bloque encore (voix DE, STT, teaser, sous-titres), sans le régler.

## Limites

Français et anglais inchangés ; aucun changement de statut de langue ni publication production sans accord explicite
d'Ulrich ; toute dépense annoncée avant ; aucune migration, Edge Function, base Notion ou réglage sans accord ; Base
Caractères Notion en lecture seule (interdiction formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas
d'accès au Trousseau.

## Validations et livraison

S'il y a du code : npm run test:quality, npm run test:delivery, npm run test:e2e:prepush ; branche du lot depuis main
à jour, PR, CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main. Sinon (données seules), une PR de documentation suit le même chemin. État courant, CHANGELOG et plan à jour ;
SHA final consigné dans la tâche Notion M.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise du
lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.
