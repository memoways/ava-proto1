# Reprise : micro ouvert d'office, lot 2 — le micro du questionnaire à la voix (C1 des tests de décembre)

**À lancer seulement si Ulrich le demande**, après la recette du lot 1 (Ulrich, puis Benoît le 26 décembre).

## Pourquoi

Le point C1 de la tâche Notion <https://app.notion.com/p/43c62322e5958119ad5cc7c55e56ed9d> (workspace Gamilab
`7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self) cite le micro à ouvrir à la main « au début de l'appel
**et du questionnaire** » (deux questionnaires sur six). Le lot 1 (20 décembre) ne traite que l'appel.

État vérifié le 20 décembre 2026 (branche du lot 1, à revérifier sur main) :

- `src/components/prd4/ConversationalQuestionnaire.tsx` : le micro n'est ouvert qu'au clic sur « Activer le micro »
  (`questionnaire-mic-enable`, `setMicChosen(true); mic.enable()`), proposé à la première question
  (`questionnaire-mic-invite`). C'est un choix délibéré : le test e2e « questionnaire à micro ouvert » vérifie que
  « Je réponds » n'ouvre aucun micro (`__captureAttempts` = 0). Ouvrir d'office change cette intention : **décision
  d'Ulrich requise** avant tout code.
- Une fois ouvert, le micro reste ouvert d'une question à l'autre (une seule ouverture).

## Prompt à coller dans un nouveau chat

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 2 du chantier « Micro ouvert d'office », et seulement ce lot.

À lire d'abord : CLAUDE.md, AGENTS.md (invariants parole, questionnaire conversationnel), `docs/etat_courant.md`,
git status, les six derniers commits de main, le début du CHANGELOG, `docs/plan_micro_ouvert_d_office.md` (règle et
exécution du lot 1) et la tâche Notion ci-dessus (point C1).

Commence par **écrire le plan du lot dans `docs/plan_micro_ouvert_d_office.md` et le soumettre à Ulrich avant tout
code**. Questions à lui poser : ouvrir le micro du questionnaire d'office à la première question, ou seulement rendre
l'invitation plus visible ; le faire seulement si le micro de l'appel était ouvert à la fin de l'appel ; même règle au
clavier et à la voix.

Après accord : une ouverture automatique au plus par questionnaire, par la même porte que le bouton (`mic.enable()`),
jamais un second chemin ; un refus du micro garde le parcours au clavier ; « Je réponds » n'ouvre toujours rien avant
la première question si Ulrich le veut ainsi. Textes au catalogue traduisible (fr, en, de ; traductions comme au lot 1).
Télémétrie qui distingue l'ouverture automatique du clic, sans nouvelle colonne.

Invariants : façade `src/services/stt` seule entrée STT ; questionnaire enregistré dans Notion par
`createConversationalNotionSync` inchangé ; langue de la reconnaissance inchangée (C2, décision séparée) ; Base
Caractères en lecture seule ; aucun animal affiché.

Validations : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` ; test e2e du questionnaire à
micro ouvert mis à jour seulement selon la décision d'Ulrich. Livraison selon CLAUDE.md et AGENTS : branche du lot,
PR, CI verte sur le HEAD exact, fusion par `ship-pr.mjs`, SHA vérifié sur main ; publication Lovable sur accord
d'Ulrich (le site est unique : elle touche aussi la production). `docs/etat_courant.md`, CHANGELOG, plan et tâche
Notion (C1) à jour. Recette humaine distincte de la livraison technique, à dire si elle n'est pas faite.

Finir par le prompt de reprise du lot suivant s'il y en a un, avec cette même obligation ; sinon dire explicitement
qu'aucun lot ne suit. Un seul lot, puis arrêt.

Première action exécutable : `git fetch origin main && git status`, puis lire `micInvite` et `mic.enable` dans
`src/components/prd4/ConversationalQuestionnaire.tsx`.
