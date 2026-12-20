# Reprise : page Admin › Diffusion › Langues claire et à jour, lot 1

**Demande d'Ulrich, 20 décembre 2026**, après la livraison « Écoute dans la langue de la session » (PR #580) : en ouvrant
« Services par langue », il trouve la page « incompréhensible ». Elle doit être claire, simple, à jour et hiérarchisée,
pour lui, Romed et Benoît, et pour quelqu'un qui arrive : on comprend ce qui se passe et ce qu'il faut faire pour changer
quelque chose. Rien d'important noyé en petit au même niveau que le reste.

## Ce que fait ce lot, pourquoi

Constaté le 20 décembre 2026 (main `f128c768`) :

- **Scories** : textes de chantier à l'écran (« Les personnages parlent encore français : leurs textes arrivent au lot
  M4 », alors que M4 est livré ; « personnages au lot M4 » dans l'en-tête ; « migration du lot M3c à faire appliquer par
  le chat Lovable » dans Traductions, à vérifier).
- **Jargon** : STT, TTS, « celui de STT Config », « Un champ vide hérite : appareil × langue, puis langue, puis appareil
  (Diffusion › Appareils), puis réglage global », « rewrite rules », codes ISO sans explication.
- **Exemples grisés pris pour des valeurs** : « en seul » dans « Code de langue » se lit comme une valeur saisie alors
  que le champ est vide.
- **Tout au même niveau** : en-tête de la carte « Langues » en un seul paragraphe de 8 lignes ; aide de l'écoute en
  une phrase qui mêle quatre règles ; réglages rares (modèle, dictionnaire, prononciations, moteur par personnage,
  par appareil) au même niveau que l'essentiel.
- **Mauvais nom dans les docs** : le CHANGELOG, `docs/etat_courant.md`, `docs/constat_fins_de_phrases_coupees.md` et la
  tâche Notion (C2) écrivent « Admin › Expérience › Langues » ; le vrai chemin est **Admin › 📡 Diffusion › Langues**
  (`/admin/diffusion/langues`).

But : la page répond d'abord aux questions qu'on se pose vraiment, dans cet ordre :
1. Quelles langues les joueurs peuvent-ils choisir ici ? (statut par langue : fermée, sandbox, publique)
2. Une langue peut-elle devenir publique ? Qu'est-ce qui manque ? (porte de publication)
3. Que faut-il traduire ou relire ? (écrans, répliques, questionnaire, vidéos)
4. Comment le jeu écoute et parle dans chaque langue ? (écoute, voix, avatar ; le plus souvent : rien à toucher)

## Prompt à coller dans un nouveau chat

```
Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 1 du chantier « page Admin › Diffusion › Langues claire et à
jour », et seulement ce lot.

À lire d'abord : CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, le début du
CHANGELOG, docs/plan_admin_lisibilite.md (principes communs : gabarit Essentiel / Réglages fins / Expert, une ligne
d'aide par section, pas de phrase d'architecture interne à l'écran), docs/prompt_reprise_admin_langues_lot_1.md
(constat et but).

État vérifié le 20 décembre 2026 (main f128c768), à revérifier :
- Page : src/components/admin/LocalesTab.tsx (carte « Langues » + sections repliables LocalesSection), panneaux
  PublicationGatePanel, TranslationsPanel, CharacterLinesPanel, QuestionnaireLinesPanel, VideoTextsPanel,
  LocaleServicesPanel (écoute, voix, avatar, par appareil), LocaleAvatarSyncPanel. Navigation :
  src/services/adminNavigation.ts (onglet « Langues » du groupe « 📡 Diffusion », /admin/diffusion/langues).
- Règle d'écoute en vigueur (PR #580) : code d'écoute vide = la langue de la partie seulement ; variante régionale
  (en-GB) gardée ; multi, auto ou any = le fournisseur devine la langue (moins fiable, surtout en français) ; autre code
  ignoré. Le personnage répond toujours dans la langue de la partie. Réglages lus le 20 décembre : code vide partout.

À faire, dans cet ordre :
1. Inventaire écrit (dans le plan ou la PR) de chaque texte visible de la page : garder, réécrire, replier ou retirer.
   Signaler toute mention de lot (M1…M10), tout état de chantier périmé (vérifier dans le code et, en lecture seule
   par le MCP Lovable, si la table des traductions existe dans chaque environnement avant de retirer l'alerte M3c),
   tout jargon (STT, TTS, STT Config, hérite, rewrite rules, codes ISO non expliqués).
2. Hiérarchie : ordre des sections selon les quatre questions du prompt (statut, publication, traductions, écoute et
   voix) ; chaque section a un titre en question ou en action et un résumé d'état sur sa ligne repliée (ex. « Anglais :
   sandbox · 3 textes à valider »). L'essentiel déplié ; le rare replié dans « Réglages fins » ou « Expert ».
3. Carte « Langues » : une phrase d'usage, puis le statut des langues. Le reste de son paragraphe actuel part dans une
   aide « ? » ou disparaît s'il est périmé.
4. « Services par langue » : renommer en français courant (« Écoute » = ce que le jeu comprend quand le joueur parle ;
   « Voix du personnage » ; « Avatar »). En tête, une ligne qui dit quand y toucher (« En général, rien à changer »).
   Écoute : un seul champ visible « Langue écoutée », vide par défaut, avec l'effet en clair sous le champ selon la
   valeur (vide : « Le jeu comprend seulement l'anglais. » ; multi : « Le jeu devine la langue du joueur ; il comprend
   moins bien, surtout en français. »). Plus d'exemple grisé qui ressemble à une valeur. Fournisseur, modèle et
   dictionnaire dans « Réglages fins ». Voix, prononciations, moteur par personnage et par appareil : repliés, avec le
   nombre de réglages modifiés.
5. Aucun changement de données : mêmes clés admin_settings, mêmes valeurs, mêmes URL, data-testid gardés si des tests
   en dépendent. Pas de nouvelle fonctionnalité.
6. Corriger le chemin « Admin › Expérience › Langues » en « Admin › Diffusion › Langues » dans CHANGELOG (entrée
   « Écoute dans la langue de la session, lot 1 »), docs/etat_courant.md, docs/constat_fins_de_phrases_coupees.md, et
   dans la tâche Notion Gamilab https://app.notion.com/p/43c62322e5958119ad5cc7c55e56ed9d (point C2).
7. Tests : mettre à jour LocaleServicesPanel.test.tsx et les tests de la page sans en perdre l'intention ; ajouter un
   test qui vérifie qu'aucun texte visible de la page ne contient « lot M », « STT Config » ni « hérite ».
8. Captures avant/après de la page entière (Playwright, deviceScaleFactor 2), jointes à la PR.

Invariants : aucun réglage d'environnement ni de production modifié ; Base Caractères en lecture seule ; aucun animal
affiché ; la façade src/services/stt reste la seule entrée STT ; aucun changement de comportement du jeu.

Validations : npm run test:quality, npm run test:delivery, npm run check:deps muet, npm run test:e2e:prepush (le lot
touche src/), captures relues. Puis, après publication Lovable, relecture de la page sur sandbox-ulrich. **Recette
humaine distincte de la livraison technique** : Ulrich, puis Romed et Benoît, disent s'ils comprennent la page sans
aide ; à dire explicitement si elle n'est pas faite.

Livraison selon CLAUDE.md et AGENTS : branche du lot depuis main à jour, PR, CI verte sur le HEAD exact, fusion par la
garde ship-pr.mjs, SHA vérifié sur main, publication Lovable seulement avec l'accord d'Ulrich (la production change
aussi), docs/etat_courant.md, CHANGELOG et tâche Notion à jour.

Finir par le prompt de reprise du lot suivant s'il y en a un (par exemple la même remise à plat pour Diffusion ›
Appareils), avec cette même obligation ; sinon dire explicitement qu'aucun lot ne suit. Un seul lot, puis arrêt : ne
jamais enchaîner sur un autre lot dans le même fil.

Première action exécutable : git fetch origin main && git status, puis lire src/components/admin/LocalesTab.tsx.
```
