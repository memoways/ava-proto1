# Reprise — batterie de cinématiques, lot 4 : pilote de génération, à la main

Lis `docs/plan_batterie_cinematiques.md` dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier
`git status`, branches et PR ouvertes) et réalise **le lot 4, et seulement lui**. Réponds en français simple. Ce lot
peut prendre deux conversations : une par manche. Ne fais que la manche demandée.

## Objectif

Générer les premiers essais des plans C4 avec les services, à la main, par les connecteurs, pour savoir quel service
et quel mode (« image seule » ou « image + extrait ») tiennent le gabarit « souvenir suspendu ». Manche 1 : 2 plans
× 4 services. Manche 2 : les meilleurs services sur les 4 autres plans. Chaque envoi est une ligne de la base Essais,
avec la vidéo rendue copiée dans la ligne.

## État vérifié (13 décembre 2026, fin du lot 3)

- Lots 0 à 3 faits. Plan : section 5, « Fait au lot 3 » (gabarit, six plans, extraits, point droits).
- Workspace Notion : Gamilab, get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2` (à vérifier avant toute écriture).
- Plans : `collection://43462322-e595-819e-9e73-000b8bb63cad`, 6 lignes « Prompt à relire » à la fin du lot 3.
  Proposition de manche 1 : J-1.08 (`43562322e595815abb83e1885fd6935c`) et J-1.10 (`43562322e595818ea6afc981a335530f`).
- Essais : `collection://43462322-e595-8133-ba37-000be2c03916` (vide). Sources :
  `collection://43462322-e595-8174-bc5a-000b6d1eb75b`.
- Services : section 2 du plan (Magnific et Higgsfield par connecteur ; Runway et Grok en direct seulement avec un
  compte ou une clé fournis par Ulrich, sinon hors manche 1).

## Conditions avant tout envoi (sinon : s'arrêter et le dire)

1. Les plans de la manche sont **« Prompt validé »** dans Notion, par Ulrich ou Romed (jamais par l'agent).
2. La **réponse de Romed sur les droits** est écrite (date, qui, quoi) dans le plan ou sur la tâche de référence.
3. Pour « image + extrait » : l'extrait découpé est dans Sources (Type « Extrait de référence ») ; sinon, ne
   tester que « image seule » et le noter.
4. **Devis** pour la série (outils de devis des connecteurs, qui ne lancent rien), montré à Ulrich, et son **accord
   écrit pour cette série** avant d'envoyer.

## À faire

1. Vérifier les quatre conditions ; relire les deux plans (prompt validé, recadrage écrit dans la ligne).
2. Préparer l'image recadrée en 16:9 selon la ligne (copie locale dans le scratchpad, depuis le PNG de Dropbox, sans
   modifier Dropbox) ; ne pas la verser dans Sources.
3. Pour chaque envoi : créer la ligne Essais (Titre « J-1.08 — Service Modèle — essai N », Plan, Source image,
   Extrait de référence, Service, Modèle, Mode, Prompt envoyé figé, Réglages, Coût, Unité, Date, État, Identifiant de
   tâche), envoyer, puis copier la vidéo rendue dans « Vidéo » dès qu'elle arrive (les liens expirent) et passer
   l'essai « Reçu » ; Verdict « À juger ». Passer le plan « En génération », puis « À juger ».
4. Écrire la comparaison dans `docs/eval/` (service, mode, coût, ce qui tient ou casse le gabarit : visages, mains,
   fumée, ajouts) et proposer les services de la manche 2.
5. Demander les notes d'Ulrich et de Romed (dans Essais) ; un essai « Retenu » par plan ou une raison écrite.
6. Mettre à jour le plan (« Fait au lot 4 », écarts), CHANGELOG, STORY, `docs/etat_courant.md` ; reçu daté sur
   [Cadrer une centrale…](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f) et sur
   `43262322e5958121bbaac7df7ccc088f`, après accord d'Ulrich sur le texte.

## Limites

Écritures Notion autorisées : lignes d'Essais, état des Plans de la manche (« En génération », « À juger »
seulement), les relations qui en découlent, les deux tâches (reçu). **Jamais** « Prompt validé », « Retenu »,
« En test » ni « En ligne » (c'est un humain). Aucun champ de Sources modifié, aucune modification de « Vidéos AVA »,
Base Caractères en lecture seule (interdiction formelle). Envois payants seulement après devis et accord par série,
dans le plafond accordé ; aucun dépôt Gumlet, aucune automatisation, aucun réglage, migration, redéploiement ni
publication. Dossier Dropbox en lecture seule. Secrets : jamais dans un prompt ni un fichier versionné ; clé
éventuelle par `~/CodeProjects/_shared/scripts/agent-env` seulement ; aucun accès au Trousseau. Ne pas lancer d'eval
qui partage le quota LLM pendant un appel d'Ulrich.

## Validations et livraison

Docs seulement : `npm run test:quality` et `npm run test:delivery`. Livraison selon CLAUDE.md et AGENTS.md : commit,
push, PR, CI, fusion par `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, vérification sur origin/main, synchronisation, nettoyage de la
branche du lot.

Puis arrête-toi et donne le prompt de reprise suivant (manche 2 du lot 4, ou lot 5 : dépôt Gumlet et page
« Vidéos AVA »), précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec cette même obligation pour le lot suivant.
