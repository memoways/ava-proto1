# Reprise — batterie de génération de cinématiques : construire le plan avec Ulrich (lot 0, plan seulement)

Ce chat ne code rien et ne crée rien. Il sert à **construire, avec Ulrich et en plusieurs allers-retours, le plan
complet** de la chaîne de production des cinématiques : des conversations jusqu'à la vidéo jouée dans l'expérience.
Le plan se découpe en lots ; chaque lot sera réalisé plus tard, un par conversation. Réponds en français simple, avec
le vocabulaire du tournage et de la production.

## Pourquoi un plan d'abord (demande d'Ulrich, 12 décembre 2026, soir)

Le chantier « cinématiques-souvenirs » est fini côté jeu : à l'appel du 12 décembre 21 h 51 (session `ab50af53`,
version publiée `b149abfc`), 5 cinématiques montrées sur 7 choisies, toutes notées 5. Ulrich : quand la bonne
cinématique arrive au bon moment, c'est troublant, cinématographique. Il faut maintenant **en produire beaucoup plus**,
avec un jeu d'acteur maîtrisé et des micro-narrations qui font sens. Un premier prompt de reprise allait trop vite
(prompts du lot pilote sans le flux complet). Ulrich veut d'abord une architecture globale qui tienne compte de :

1. **Une base de référence des sources** : Ulrich a exporté des images fixes du film ; il faut une base Notion pour
   elles. Elle doit sans doute accueillir aussi de **courts extraits vidéo du film**, parce qu'une génération à partir
   d'une image fixe, sur une dizaine de secondes, invente un jeu peu crédible et incohérent avec le film. Un extrait
   montre au service comment l'acteur a réellement joué (référence de jeu, de mouvement, de lumière). Base « photo et
   vidéo » à concevoir ; à distinguer des 37 extraits déjà dans « Vidéos AVA » (ceux joués dans l'expérience).
2. **Un prompt par source**, nourri des retours de conversation et d'un **travail éditorial** avant envoi (Ulrich,
   Romed). Avis de Romed (11 décembre) : ne pas laisser l'IA inventer un jeu (pas de pleurs non joués) ; plutôt vent,
   fumée, ralenti, zoom, avec une mise en scène et des prompts précis, validés artistiquement.
3. **L'envoi aux services de génération** (Magnific, Higgsfield, d'autres à comparer : Grok a été essayé),
   **un par un depuis Notion**, puis en lot : automatisation par worker ou par API, à décider.
4. **La récupération de la vidéo générée**, son **téléchargement** et son **dépôt dans Gumlet** (les vidéos de
   l'expérience sont hébergées et lues depuis Gumlet).
5. **Ce qui existe déjà** de Gumlet vers le site : `import-gumlet-videos` crée dans « Vidéos AVA » les pages des
   vidéos Gumlet absentes (« À vérifier ») ; `describe-video` (description IA), `transcribe-video`, `sync-notion`
   (« Vidéos AVA » → `video_triggers`, dont Timeline, Jour du film, Lieu, Ambiance) ; la sélection en jeu.
6. **Le pilotage depuis l'expérience** : le mode test et la page « Retours cinématiques » disent quelles vidéos
   manquent ou sont à refaire ; ces décisions doivent pouvoir partir vers la base de production comme indications de
   prompt, puis revenir sous forme de nouvelle version à retester en conversation. Plusieurs itérations par plan.

## Sources à lire avant de proposer (lecture seule)

- Dépôt `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier git status, branches et PR ouvertes) :
  `docs/plan_cinematiques_souvenirs.md`, `docs/eval/cinematiques_fiches_production_20261212.md` (fiches R1, C1 à C5 :
  le lot pilote naturel), `docs/plan_cinematiques_justesse_notation.md`, `supabase/functions/import-gumlet-videos`,
  `sync-notion`, `describe-video`, `transcribe-video`, `update-notion-video`, `src/services/cinematicFeedbackActions.ts`
  (« Préparer » : export d'une fiche), `src/components/CinematicFeedbackPanel.tsx`, `AGENTS.md`, `CLAUDE.md`.
- Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) : « Création nouvelles cinématiques »
  (43262322e595809cbe1adc53aa4a6217), « Cadrer une centrale de production des cinématiques dans Notion »
  (0a962322e59582a7b138810260a6d03f), « 2026-12-11 Point avec Romed » (43362322e595803fb5cbf1f0711caff7),
  « Cinématiques AVA » (43262322e5958121bbaac7df7ccc088f), la base « Vidéos AVA » (schéma, sans rien modifier).
  **Aucune tâche nommée « batterie » n'a été trouvée le 12 décembre** : demande d'abord à Ulrich laquelle est la tâche
  de référence du chantier (sans doute « Création nouvelles cinématiques »), ou s'il faut en créer une.
- Où sont les images fixes exportées par Ulrich (dossier, nombre, nommage, lien avec les jours et souvenirs du film) :
  à demander à Ulrich, ne pas chercher dans ses dossiers personnels sans son indication.
- Services : documentation publique de Magnific et Higgsfield (image → vidéo, vidéo → vidéo, référence de jeu ou de
  mouvement, API, coûts, durée, droits d'utilisation), API Gumlet (dépôt d'un fichier ou d'une URL). Les connecteurs
  Magnific et Higgsfield de Claude existent : **les lire seulement** (catalogue, prix), aucune génération.

## Comment travailler dans ce chat

1. Commencer par un **état des lieux court** (ce qui existe, ce qui manque, les questions bloquantes), puis poser à
   Ulrich **les questions de décision, une à la fois ou groupées par thème**, avec une recommandation et un exemple
   concret à chaque fois (règle : expliquer le mécanisme, un exemple, ce qui est réglable ou fixe).
2. Proposer l'architecture en **schéma** (étapes, qui fait quoi, où vit chaque information), la faire corriger, puis
   seulement découper en lots.
3. Itérer jusqu'à l'accord explicite d'Ulrich sur le plan ; ne pas figer seul.

Questions à trancher au minimum (à reformuler après lecture) :
- **Bases Notion** : une base « Sources » (images et extraits, avec jour du film, souvenirs, personnages, lieu, plan
  d'origine, timecode) et une base « Générations » (un essai = une source + un prompt + un service + des réglages +
  un résultat + une note), ou une seule base ? Lien avec « Vidéos AVA » : une génération validée devient-elle une
  page de « Vidéos AVA » (via Gumlet et `import-gumlet-videos`) ? Comment garder versions et historique (refaire =
  nouvelle génération liée à l'ancienne vidéo) ?
- **Prompts** : qui les écrit (agent en brouillon à partir des fiches et des retours, puis Ulrich ou Romed) ; gabarit
  par type de plan (souvenir, ambiance, suspension) ; vocabulaire de direction d'acteur et de caméra.
- **Extraits du film comme référence** : comment les découper (durée, sans montage), où les stocker (Gumlet ? un
  stockage brut ?), droits d'utilisation, quels services acceptent une vidéo de référence.
- **Envoi et retour** : bouton ou statut Notion qui déclenche l'envoi ; Notion Worker, Edge Function Lovable ou n8n
  (Lovable est l'unique chaîne de livraison de l'app ; Notion Workers existent pour Ulrich) ; secrets côté serveur ;
  file d'attente, coûts annoncés avant envoi, plafond par lot ; récupération du fichier, dépôt dans Gumlet, puis
  chaîne existante vers « Vidéos AVA » et le site.
- **Validation artistique** : qui valide, où (Notion, page Retours), critères (fidélité au jeu, cohérence avec le
  film, durée, boucle), et retour en conversation (mode test) avant de rendre la vidéo jouable partout.
- **Depuis l'expérience** : ce que la page Retours envoie vers la base de production (aujourd'hui « Préparer »
  exporte seulement), et comment une nouvelle version remplace l'ancienne dans la sélection.
- **Lot pilote** : C4 « devant le chalet, J-1 » (6 souvenirs sans cinématique) ou un autre ; combien de sources,
  combien de services comparés, budget.

## Ce que le lot produit

- `docs/plan_batterie_cinematiques.md` : décisions d'Ulrich datées, architecture (schéma des étapes et des données),
  bases Notion proposées (propriétés, liens), flux d'envoi et de retour, rôle de chaque outil, coûts et droits,
  risques, **lots** (un par conversation, chacun avec livrable, validation, limites d'autorisation), et le lot pilote.
- Le prompt de reprise du lot 1 de ce plan, dans `docs/`, précédé de son explication simple.
- Mise à jour de CHANGELOG, STORY, `docs/etat_courant.md`, et un reçu daté sur la tâche de référence choisie par
  Ulrich (et sur la tâche 43262322e5958121bbaac7df7ccc088f).

## Limites

Aucune base, propriété, vue, automatisation ou worker Notion créé ; aucune génération (image ou vidéo) ni appel payant
à un service ; aucun dépôt dans Gumlet ; aucun réglage, aucune migration, aucun redéploiement, aucune publication.
Base Caractères et « Vidéos AVA » en lecture seule. Écritures Notion seulement sur la tâche de référence et la tâche
43262322e5958121bbaac7df7ccc088f, après accord d'Ulrich sur le texte. Tout ce qui crée, envoie ou coûte devient un lot
du plan, à réaliser plus tard avec son accord.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md : commit,
push, PR, CI ou garde docs, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchronisation, nettoyage de la
branche du lot.

Puis arrête-toi et donne le prompt de reprise du lot 1 du plan (ou dis qu'il ne reste rien), précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même
obligation pour le lot suivant.
