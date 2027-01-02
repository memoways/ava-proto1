# Reprise : micro ouvert d'office, lot 1 (C1 des tests de décembre)

**À lancer avant le test du 26 décembre 2026** (Benoît, sandbox-benoit), sur demande d'Ulrich.

## Ce que fait ce lot, pourquoi

Pendant la ronde de tests du 11 au 19 décembre, plusieurs testeurs ont parlé dans le vide au début de l'appel. Le micro
de l'appel démarre **fermé** et ne s'ouvre qu'au clic. Benoît a dû le dire lui-même (Mael, 17.12 : « Le micro ferme. Mais
ça, c'est un truc qu'on doit améliorer. C'est pas assez clair. » ; Cinzia, 16.12 : « Ah, je dois activer le micro » ;
Danli, 18.12 : « I will turn on the mic »). Mael l'a encore oublié au second appel. Danli coupait aussi son micro pour
parler à Benoît, puis oubliait de le rouvrir.

But : à chaque appel, le micro **s'ouvre seul** dès que le personnage a fini son accueil. Le joueur voit clairement si le
micro écoute ou s'il est coupé. Tâche Notion de la ronde : <https://app.notion.com/p/43c62322e5958119ad5cc7c55e56ed9d>
(workspace Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self), point C1.

## Prompt à coller dans un nouveau chat

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 1 du chantier « Micro ouvert d'office », et seulement ce lot.

À lire d'abord : CLAUDE.md, AGENTS.md (invariants parole et mains libres, dont `src/services/handsFreeVoice.ts`),
`docs/etat_courant.md`, git status, les six derniers commits de main, le début du CHANGELOG, puis
[plan du micro avant l'accueil](plan_micro_avant_accueil.md) et la tâche Notion ci-dessus (point C1).

État vérifié le 20 décembre 2026 (main `bea8794`), à revérifier :

- `src/pages/IndexPRD4.tsx`, `handleToggleHandsFree` (vers la ligne 3987) : seule porte d'ouverture du micro d'appel.
  Elle n'est appelée que par le bouton (`onToggleHandsFree`, vers la ligne 4766) et par la réouverture automatique
  (`rearmHandsFreeRef`) après une vidéo, un commentaire ou une perte du micro. **Aucun appel ne l'ouvre au début d'un
  appel.**
- `handsFreeEnabled` (réglage « mains libres » de l'environnement, `HANDS_FREE_DEFAULTS.enabled = false`) affiche seulement
  le bouton à bascule ; il n'ouvre pas le micro.
- `ConversationScreen.tsx` grise le bouton tant que l'accueil n'est pas enregistré (`openingPending`, lot « micro avant
  l'accueil », 7 décembre) : parler avant faisait abandonner l'ouverture.
- Sessions de la ronde : sandbox-benoit, ordinateur, Tavus ; aucune erreur de micro enregistrée
  (`voice_error_events` vide pour les sessions anglaises).

À faire, dans cet ordre :

1. Lire le réglage mains libres de sandbox-benoit, sandbox-ulrich et prod (lecture seule) et noter s'il est activé.
   S'il ne l'est pas chez Benoît, le dire à Ulrich : ce lot ne change aucun réglage d'environnement sans son accord.
2. Ouvrir le micro d'office quand le réglage mains libres est actif et que : l'accueil du personnage est enregistré
   (`openingPending` faux), aucune vidéo ni commentaire ne retient le micro (`conversationMicHold`), l'appel n'est pas
   terminé. Passer par `handleToggleHandsFree` (ou `rearmHandsFreeRef`), jamais par un second chemin d'ouverture. Un
   seul essai automatique par appel ; un échec suit le parcours existant (`describeMicStartError`, toast, relance).
3. Respecter le choix du joueur : s'il coupe le micro lui-même, ne pas le rouvrir seul dans le même appel. Un nouvel
   appel (grille, raccourci, rappel) rouvre d'office.
4. Rendre l'état visible : quand le micro est coupé, un libellé net à côté du bouton (« Micro coupé — touchez pour
   parler »), textes au catalogue traduisible (fr, en, de) ; quand il écoute, l'indicateur actuel suffit. Vérifier
   ordinateur et téléphone.
5. Télémétrie : distinguer l'ouverture automatique du clic (`beginInputTelemetry` / `trackEvent`), sans nouvelle colonne.
6. Tests : unitaires sur la règle d'ouverture (accueil en attente, vidéo, coupure volontaire, nouvel appel) et e2e du
   parcours d'appel au micro simulé, existants verts sans modification de leur intention.

Invariants : les décisions de tour restent dans `handsFreeVoice.ts` ; la façade `src/services/stt` reste la seule entrée
STT ; ne pas toucher à la langue de la reconnaissance (C2, décision d'Ulrich séparée) ; aucun changement en production ;
Base Caractères en lecture seule ; aucun animal affiché.

Validations : qualité locale (`npm run lint`, `npm run typecheck`, tests de garde), e2e du parcours d'appel, puis essai
réel sur sandbox (Lovable, après publication) : ouvrir un appel, ne rien cliquer, parler après l'accueil, vérifier la
réponse ; couper, vérifier que le micro reste coupé ; raccrocher, rappeler, vérifier qu'il se rouvre. **Recette humaine
(Ulrich, puis Benoît le 26) distincte de la livraison technique** : à dire explicitement si elle n'est pas faite.

Livraison selon CLAUDE.md et AGENTS : branche du lot depuis main à jour, PR, CI verte sur le HEAD exact, fusion par la
garde `ship-pr.mjs`, SHA vérifié sur main, publication Lovable sur sandbox, `docs/etat_courant.md`, CHANGELOG et tâche
Notion (point C1) à jour. Si les schémas d'architecture décrivent l'ouverture du micro, les mettre à jour.

Finir par le prompt de reprise du lot suivant (`docs/prompt_reprise_micro_ouvert_lot_2.md`) s'il y en a un, avec cette
même obligation ; sinon dire explicitement qu'aucun lot ne suit. Un seul lot, puis arrêt.

Première action exécutable : `git fetch origin main && git status`, puis lire `handleToggleHandsFree` et
`conversationMicHold` dans `src/pages/IndexPRD4.tsx`.
