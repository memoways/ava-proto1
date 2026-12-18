# Prompt de reprise — Questionnaire contextuel, lot 2

À coller dans une nouvelle conversation, après un ou deux appels avec le lot 1 publié. Un seul lot, puis stop.

---

Ava — lot « Questionnaire contextuel, lot 2 : questions sur les moments de la discussion ». Un seul lot, puis stop. En français simple.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1. Branche de lot neuve depuis
origin/main. Aucun autre agent actif sur Ava.
Lire CLAUDE.md, AGENTS.md (invariants du questionnaire), docs/etat_courant.md, git status, les six derniers commits,
docs/plan_questionnaire_contextuel.md, src/services/questionnaireVideoQuestions.ts et la tâche Notion Gamilab
https://app.notion.com/p/42862322e59581748ad5fb61d4478dba.

État au 18 décembre 2026 : lot 1 fusionné. Curseur « Questions sur les vidéos vues » (0 à 4, défaut 1), posées à l'étape Immersion à la
place de la relance ; aucune question sur les vidéos si aucune n'a été vue ; textes fermés, aucun titre montré.

À faire :
1. Lire sur la page publiée (data-commit-sha) si le lot 1 est en ligne. Relire en lecture seule les questionnaires reçus depuis :
   questions vidéo posées, réponses utiles ou vagues, « Passer ». Corriger seulement un défaut prouvé.
2. Lister les moments d'un appel déjà connus du navigateur ou de session_context (changement de personnage, réplique coupée, silence
   long, réponse lente, sujet), et dire pour chacun s'il permet une question claire, sans inventer et sans révéler l'histoire.
   Le passage direct entre personnages a été supprimé le 2 décembre : réévaluer ce moment. Citer des paroles de l'appel demande
   d'abord de vérifier la page Confidentialité.
3. Expliquer à Ulrich le mécanisme proposé, avec un exemple par moment, et lui faire choisir avant de coder.
4. Coder le choix retenu : la question prend la place d'une relance, elle ne s'ajoute pas ; nombre réglable dans le même onglet ;
   six thématiques, notes et radar inchangés ; question réellement posée enregistrée sans nouvelle colonne ; fr, en, de.
5. Mettre à jour docs/plan_questionnaire_contextuel.md.

Limites : aucune migration ni Edge Function ; aucun appel payant sans annonce du coût ; publication seulement avec l'accord d'Ulrich ;
Base Caractères Notion en lecture seule ; aucun accès au Trousseau ; PR 24 préservée ; Gami DigiDouble exclu ; aucun nom ni parole de
testeur versionné.

Validations : npm ci si les dépendances locales sont en retard, npm run test:quality, npm run test:delivery, npm run test:e2e:prepush.
Livraison : commit, push, PR, CI regression-gates verte sur le HEAD exact, puis
node .github/scripts/ship-pr.mjs --pr N --head SHA --merge via ~/CodeProjects/_shared/scripts/github-delivery-exec.
etat_courant, CHANGELOG et tâche Notion à jour.
Clôture : fait, vérifié, restant, coût, SHA ; puis le prompt du lot suivant précédé de son explication (ce qu'il fait, pourquoi et
enjeu, quand, avant de le lancer, comment), avec cette même obligation, ou dire qu'il ne reste rien.
