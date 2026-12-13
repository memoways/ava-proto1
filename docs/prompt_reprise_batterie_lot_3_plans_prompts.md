# Reprise — batterie de cinématiques, lot 3 : plans et brouillons de prompt du pilote C4

Lis `docs/plan_batterie_cinematiques.md` dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier
`git status`, branches et PR ouvertes) et réalise **le lot 3, et seulement lui**. Réponds en français simple.

## Objectif

Préparer les 6 plans du pilote C4 (« devant le chalet, J-1 ») dans la base Notion « Plans cinématiques » : pour chaque
souvenir sans cinématique (J-1.06, J-1.07, J-1.08, J-1.09, J-1.10, J-1.12), choisir les images sources, écrire
l'intention, la direction, les interdits et un **brouillon de prompt** sur le gabarit « souvenir suspendu ». Les plans
restent « Prompt à relire » : c'est un humain (Ulrich ou Romed) qui les passe à « Prompt validé ».

## État vérifié (13 décembre 2026)

- Lots 0, 1 et 2 faits. Plan : sections 3 (décisions), 4 (exemple J-1.08), 5 (structure des bases, « Créé au lot 1 »,
  « Fait au lot 2 ») et 6 (lots).
- Workspace Notion : Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2` (à vérifier avant toute écriture).
- Base Plans : `collection://43462322-e595-819e-9e73-000b8bb63cad` (vide). Base Sources :
  `collection://43462322-e595-8174-bc5a-000b6d1eb75b`, 302 lignes décrites en brouillon, « Relu » décoché.
- Sources repérées au lot 2 pour C4 : J-1.06 → 221 (et 217–226) ; J-1.07 → 229 ; J-1.08 → 234, 235, 238, 239 ;
  J-1.09 → 241–243 probables, sans code ; J-1.10 → 247–258 ; J-1.12 → 271 seulement. Lire les Notes de ces lignes
  (doutes : Louise et Karine « à confirmer », 254–258 ressemblent à la source de R1).
- Fiche C4 et souvenirs J-1 : `docs/eval/cinematiques_fiches_production_20261212.md` ; avis de Romed (pas de jeu
  inventé, pas de pleurs non joués ; vent, fumée, regard, ralenti) dans le plan, section 1.
- Timeline complète de Max et d'Emma : `src/agents/__fixtures__/speechSandbox20261109.json`.

## À faire

1. **Gabarit « souvenir suspendu »** : écrire dans le plan (nouvelle sous-section) un gabarit de prompt court en
   anglais pour les services image → vidéo : image de départ telle quelle, instant figé, mouvements permis (vent,
   fumée, cheveux, souffle, regard, léger travelling ou ralenti), interdits (aucune nouvelle expression, aucun
   personnage ajouté, jamais l'impact ni le sang, pas de coupe), durée visée (5 à 8 s), format 16:9 depuis une source
   1,9:1 (dire comment recadrer).
2. **Un plan par souvenir** (6 lignes dans Plans) : Titre « J-1.08 — Peter est tué par Agotha, instant suspendu »,
   Action « Créer », Fiche d'origine « C4 », Type « Souvenir suspendu », Souvenirs (codes `max:` et `emma:`), Jour
   J-1, Lieu « devant le chalet », À l'écran, Intention, Direction, Interdits, Durée visée, Sources (relation vers 1 à
   3 lignes de Sources : l'image de départ en premier), Prompt (brouillon), Priorité, État **« Prompt à relire »**.
   Choix des sources expliqué dans la ligne (pourquoi cette image ; doute éventuel).
3. **Extraits à découper** : liste dans le plan (souvenir, image voisine, début et fin approximatifs à trouver au
   montage, ce que l'extrait doit montrer du jeu) ; c'est Ulrich ou Romed qui découpe.
4. **Droits** : rédiger le point à confirmer avec Romed (images et visages envoyés à des services tiers) ; ne rien
   envoyer à Romed toi-même.
5. **Montrer à Ulrich** un premier plan complet (J-1.08) avant d'écrire les cinq autres ; attendre son avis.
6. Mettre à jour le plan (gabarit, écarts), CHANGELOG, STORY, `docs/etat_courant.md` ; reçu daté sur
   [Cadrer une centrale…](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f) et sur
   `43262322e5958121bbaac7df7ccc088f`, après accord d'Ulrich sur le texte.

## Limites

Écritures Notion autorisées : des lignes de « Plans cinématiques », la relation Plans ↔ Sources qui en découle, et les
deux tâches (reçu). **Rien d'autre** : ne pas modifier les champs des lignes de Sources (ni cocher « Relu »), rien dans
Essais, aucune modification de « Vidéos AVA » ; Base Caractères en lecture seule (interdiction formelle). Ne jamais
passer un plan à « Prompt validé » (c'est un humain). Aucune génération d'image ou de vidéo, aucun appel payant (pas
de Magnific, Higgsfield, Runway, Grok, même pour un devis), aucun dépôt Gumlet, aucune automatisation, aucun réglage,
migration, redéploiement ni publication. Dossier Dropbox en lecture seule. Aucun accès au Trousseau ; jeton éventuel
par `~/CodeProjects/_shared/scripts/agent-env` seulement.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md : commit,
push, PR, CI, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchronisation, nettoyage de la
branche du lot.

Puis arrête-toi et donne le prompt de reprise du lot 4 du plan (pilote de génération, à la main), précédé de son
explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation
pour le lot suivant.
