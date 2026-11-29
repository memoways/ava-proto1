# AVA — Reprise questionnaire v2, lot 4 : corrections après la recette voix d'Ulrich

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant, ou la mention qu'aucun lot ne suit.

Sources :

- Tâche Notion « Mise à jour questionnaire » (Gamilab, vérifier get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) :
  https://app.notion.com/p/42362322e5958036bdb0e6de216610fb (« Principes », « Questions », points à couvrir).
- Plan : `docs/plan_questionnaire_conversationnel.md`, « Exécution lot 3 bis ».
- Code : `src/components/prd4/ConversationalQuestionnaire.tsx` (en-tête « Votre retour », accueil « D'accord »,
  « Passer le questionnaire », note proposée, boutons), `src/components/prd4/ConversationalReview.tsx` (synthèse,
  email, opt-ins), `src/services/conversationalQuestionnaire.ts` (questions et points à couvrir),
  `src/services/settingsService.ts` (`DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`). Aucune surcharge admin du
  questionnaire en base (relu le 29 novembre).
- Base Notion « Questionnaire AVA » (data source `collection://31d62322-e595-8036-af64-000b1236aaf2`) : **ne pas
  modifier le schéma**. Base Caractères en lecture seule.

## État vérifié au départ (29 novembre)

- Lot 3 bis sur main (`281500cb`) : essai technique conforme (lignes `245e38bf…` complète, `bb4ddab7…` abandonnée).
- **Recette voix d'Ulrich faite** sur iPhone, Session ID `a8dd3b1f-6510-489a-820e-9b2a667dc9dc`
  ([ligne](https://app.notion.com/42762322e59581fdb957f8dcb91125ed)), complétée. Notes proposées justes 5 fois
  sur 6 (Démarrage : IA 2, Ulrich 3). Les verbatims montrent les relances jugées mauvaises (lire la ligne).

## Retour d'Ulrich (29 novembre), à appliquer tel quel

### 1. Relances : presque jamais

Verdict d'Ulrich : « les questions de relance, c'est une catastrophe » ; elles pinaillent, cherchent la petite bête,
reposent la même question autrement, et donnent envie d'arrêter. Cas observés dans `a8dd3b1f` :

- Démarrage : relance sur ce qui « semblait bizarre » dans le rôle de bénévole ; sujet délicat, il ne savait pas
  quoi répondre.
- Interface : « À quel moment avez-vous hésité ? » alors qu'il avait dit que tout était clair ; la réponse
  contenait déjà l'information.
- Personnages : demande d'un exemple précis ; jugé pinailleur.
- Technique : relance alors qu'il avait déjà répondu.

À faire :

- Relance **seulement si une information importante manque vraiment**. Jamais pour approfondir, demander un
  exemple, creuser un point délicat ou étrange, ni reformuler la question. Une réponse qui dit « rien à signaler »
  ou « tout était clair » couvre le point.
- Une relance doit ressembler à une **nouvelle question courte**, pas à une insistance.
- Réécrire `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT` dans ce sens, avec par défaut `{"follow_up": null}`. Retirer
  des points à couvrir ce qui pousse à pinailler (par ex. « crédibilité, avec un exemple », « moment d'hésitation
  (relance prioritaire) », « malaise et pourquoi »). Signaler à Ulrich que la tâche Notion décrit encore ces points :
  il décide s'il la met à jour (ne pas la réécrire soi-même au-delà du point daté).
- Vérifier sur un petit banc reproductible (les réponses de `a8dd3b1f`, celles de `245e38bf`, plus quelques
  réponses vraiment lacunaires) : aucune relance sur les quatre cas ci-dessus, une relance seulement quand une
  information importante manque. Annoncer le coût avant (≈ 0,01 $).

### 2. Questions plus courtes

- La question 3 (Personnages) est trop longue : trop d'éléments à lire. Faire une question initiale **simple et
  courte**. Les autres éléments (rythme, scènes du film, découverte) ne reviennent que si la réponse laisse manquer
  une information importante, sous forme de nouvelle question.
- Relire les questions 1, 2, 4 et 5 avec la même règle : une idée principale par question.

### 3. Note proposée : validation implicite

- « Question suivante » (ou le bouton principal) doit être actif dès qu'une note est proposée et **valider la note
  proposée** sans clic sur « C'est correct ». « C'est correct » disparaît ou devient inutile. − / + et « Je préfère
  ne pas noter » restent possibles. Garder la source (`ai_confirmed` si inchangée) et la note IA à part.

### 4. Moins de boutons

- Trop de boutons rouges de même taille ; on ne sait pas où cliquer. N'afficher un bouton que quand il sert.
- « Valider ma réponse » n'apparaît **qu'une fois la dictée terminée et le texte présent** (pas un bouton grisé à
  côté du micro pendant qu'on parle).
- Hiérarchie nette : une seule action principale visible à la fois.

### 5. Sortie du questionnaire

- Accueil : retirer « Passer le questionnaire » de la première page. Le bouton principal devient explicite, par ex.
  « D'accord, je réponds de vive voix ». Le bouton principal reste ancré en bas (utile quand on doit défiler).
- Ensuite : remplacer le lien « Passer le questionnaire » par une **croix discrète en haut à droite** (libellé
  accessible « Quitter le questionnaire »), pour qu'on ne clique pas dessus par erreur. La ligne déjà enregistrée
  reste « En cours ».

### 6. En-tête et progression

- Retirer « Votre retour » (rouge, en haut).
- Mettre à la place le **nom de la dimension en grand** (Démarrage et rôle, Interface, …, Bilan) avec une **barre de
  progression** qui avance, en gardant « X/7 ». Plus compact et plus soigné.

### 7. Synthèse et email

- Le texte de l'email dit clairement ce qu'on obtient en le donnant : recevoir la synthèse de ses réponses, des
  nouvelles du projet, et accepter d'être recontacté pour un retour plus détaillé. Garder des opt-ins explicites et
  séparés (consentement), sauf décision contraire d'Ulrich ; si l'envoi de la synthèse par email n'existe pas
  encore, ne pas le promettre : le dire à Ulrich et proposer le lot qui l'ajoute.

## Invariants

- Une note vide = non évalué, jamais 0. Note IA toujours à part de la note validée.
- Le mapping n'écrit que des colonnes existantes ; enregistrement progressif inchangé (une ligne par Session ID).
- La relance ne cite aucune mesure de session. Vouvoiement partout.
- Lignes Notion de test : noter leur Session ID ; ne rien supprimer sans accord d'Ulrich.

## Validations

- `npm run test:quality` et `npm run test:delivery` verts ; E2E conversationnels de `tests/e2e/prd4-happy-path.spec.ts`
  mis à jour (accueil, note validée sans « C'est correct », croix de sortie, bouton n'apparaissant qu'après la dictée).
- Captures téléphone (375 px) et bureau regardées : accueil, une étape avec note proposée, synthèse.
- Essai réel sur sandbox (voir lot 3 bis : serveur local, Browser pane, micro simulé, réponses écrites) avec les
  réponses de `a8dd3b1f` : aucune relance attendue. Annoncer le coût avant.
- Ne pas présenter la nouvelle recette voix comme faite : Ulrich réessaie lui-même ensuite.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion
par `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` (via
`~/CodeProjects/_shared/scripts/github-delivery-exec`), CHANGELOG, STORY, `docs/etat_courant.md` et plan à jour,
tâche Notion mise à jour (point daté). Le prompt de relance est côté client (`settingsService.ts`) : vérifier qu'aucune
Edge Function ne demande de redéploiement, sinon le dire.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant
(`docs/prompt_reprise_questionnaire_v2_lot_<id>.md`, par ex. nouvelle recette d'Ulrich et réglages fins) ou dire
explicitement qu'aucun lot ne suit, avec cette même obligation.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, puis la ligne Notion
`a8dd3b1f-6510-489a-820e-9b2a667dc9dc` (lecture seule) avant de toucher au code.
