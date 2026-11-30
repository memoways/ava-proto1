# AVA — Reprise questionnaire v2, lot 7 ter : micro ouvert du début à la fin

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant. Ce lot passe **avant** le lot 8 (questions dans le back-office).

## Demandes d'Ulrich (30 novembre, après sa recette voix)

1. **Micro activé une seule fois.** Il reste ouvert pendant tout le questionnaire : on parle, on touche « Question
   suivante », on parle à nouveau. Plus de micro à rouvrir ni à fermer à chaque question ; tant qu'on n'a pas touché
   « Question suivante », le micro écoute. Aujourd'hui il y a trop de clics.
2. **Bilan élargi.** Regrouper dans la même question « qu'avez-vous aimé, moins aimé » et les idées, propositions et
   tout autre retour : n'importe quel retour est bienvenu.

## Diagnostic (lecture du code, 30 novembre)

- `src/hooks/useDictation.ts` ouvre une session STT par pression et la ferme à « J'ai fini de parler » ;
  `VoiceAnswerField` est remonté à chaque question (clé par étape). Clics actuels par question : « Répondre à la
  voix », « J'ai fini de parler », « Valider ma réponse », puis « Question suivante » sur l'écran de note.
- La façade `src/services/stt` offre déjà `flush`, `pause`, `resume` et `setManualMode` ; l'appel en mains libres
  d'`IndexPRD4.tsx` s'en sert. Aucune nouvelle entrée STT à créer. Lire les invariants parole / mains libres en fin
  d'`AGENTS.md` avant de toucher à ces modules.
- iOS : le micro doit être demandé depuis un geste (le bouton « D'accord, je réponds de vive voix » convient).
- La transcription du bilan de `88fe2efd-8e2e-4165-b30e-aa8861ceeca7` contient des mots répétés (« la la »,
  « était, était ») : hésitation réelle ou défaut, non établi.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, le code ci-dessus. Puis expliquer
concrètement à Ulrich le parcours proposé, avec un exemple écran par écran, et obtenir sa validation avant de coder.
Points à lui faire trancher, avec recommandation :

- **Bouton unique** : « Question suivante » termine la dictée en cours (`flush`, derniers mots conservés) et valide la
  réponse ; « J'ai fini de parler » et « Valider ma réponse » disparaissent (recommandé).
- **Écran de note** : le garder, micro en pause, note proposée validée par « Question suivante » (recommandé) ; ou
  accepter la note dite à voix haute ; ou le fondre avec la question.
- **Pendant l'attente du modèle et les choix rapides** : rien n'est transcrit (pause), un indicateur montre si le micro
  écoute.
- **Correction au clavier** : toucher le texte met l'écoute en pause ; un bouton la reprend.
- **Sortie de secours** : couper le micro et répondre par écrit ; micro refusé ou coupé : repli écrit sans blocage.
- **Libellé du bilan** (proposé) : « Pour finir : qu'avez-vous aimé ou moins aimé ? Idées, propositions ou tout autre
  retour sont les bienvenus. » Les relances du bilan ne se déclenchent toujours que sur « ce qui a plu ou déplu ».

## Réalisation

Micro continu, libellé du bilan (`baseDimensionQuestions`, `COVERAGE_POINTS` à relire), description de la colonne
Notion « Bilan verbatim » (appels séparés pour tout renommage et toute description). Vérifier le coût d'une session
STT ouverte ou en pause chez le fournisseur actif et le dire à Ulrich ; fermer le micro à la synthèse, à la sortie par
la croix, à la mise en arrière-plan et à la fin.

## Limites d'autorisation

Base Caractères intouchable. Production distincte, non publiée sans accord. Aucune ligne ni colonne supprimée. Aucun
audio enregistré. Annoncer le coût de tout appel payant.

## Validations

`npm run test:quality`, `npm run test:delivery`, tests du questionnaire et de la façade STT, E2E conversationnels de
`tests/e2e/prd4-happy-path.spec.ts` (une seule ouverture du micro sur tout le parcours, aucun mot perdu au passage
d'une question) ; captures 375 px et bureau ; essai réel sandbox ; puis recette voix d'Ulrich sur iPhone (lui rappeler
de recharger la page).

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion par
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, redéploiement par Lovable si une Edge Function change,
CHANGELOG, STORY, `docs/etat_courant.md`, plan et tâche Notion « Mise à jour questionnaire »
(https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) à jour.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt du lot 8 (`docs/prompt_reprise_questionnaire_v2_lot_8.md`, à mettre à
jour), avec cette même obligation.
