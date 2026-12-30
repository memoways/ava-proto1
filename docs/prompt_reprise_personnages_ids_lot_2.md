# Reprise — Personnages : Ava et Léo activables, comparaison des environnements (lot 2)

**Remplacé le 30 décembre 2026 par le [plan Ava puis Léo jouables](plan_ava_leo_jouables.md). Ne pas exécuter.**

Prompt autonome, à coller dans un nouveau chat sur ava-proto1 (main à jour, **après** publication du lot 1 et saisie des identifiants par Ulrich). Suite de la demande d'Ulrich du 15 décembre 2026.

## Objectif
Rendre Ava et Léo **activables de bout en bout dans l'application**, sans les rendre visibles au joueur avant que tout soit prêt : dans le back-office ils sont déjà listés avec ce qui leur manque ; dans le jeu ils restent grisés tant qu'ils ne sont pas activés. Et corriger l'écran « Comparer les environnements », qui lit encore des lignes brutes.

## État vérifié (fin du lot 1, 15 décembre 2026)
- Les identifiants (Face, avatar, agent, persona, voix) se saisissent une seule fois dans **Personnages › Identifiants** (`CharacterIdentifiersPanel`), communs à tous les environnements ; chaque environnement choisit seulement le service (Réglages personnages › Vidéo). Voir [plan §10](plan_avatar_video_par_personnage.md).
- `loadCharacterPublicationGaps` (`src/services/characterReadiness.ts`) dit ce qui manque ; l'interrupteur d'Orchestration (`GameMasterConfigTab.tsx`) reste fermé tant qu'un contrôle manque. **Mais Orchestration ne liste que Max et Emma** (`supportedProfiles` filtre `max`/`emma`) : Ava et Léo n'y ont pas d'interrupteur.
- Registre `AVA_CHARACTER_REGISTRY` : `ava` et `leo` en `availability: "unavailable"` ; lignes `character_runtime_profiles` des 4 personnages dans les 5 environnements, Ava et Léo `enabled=false`, sans fiche Notion, phrase d'ouverture, portrait ni voix.
- « Comparer les environnements » (`environmentComparison.ts`, lignes `avatar.max` / `avatar.emma`) lit `characterLinks.<k>.provider` brut ; les identifiants centraux n'y apparaissent pas.

## À faire (un seul lot)
1. Lire AGENTS.md, `docs/etat_courant.md`, `docs/plan_avatar_video_par_personnage.md` §10, ce prompt. Vérifier en lecture seule (Lovable MCP, SELECT) les lignes `character_runtime_profiles` et `admin_settings` (`characterIds`, `ava_tts_character_voices`) : Ulrich a-t-il saisi les identifiants ? Sinon, le dire et s'arrêter sur cette seule action.
2. Orchestration : lister les 4 personnages du registre (plus de filtre en dur `max`/`emma`) ; Ava et Léo avec l'interrupteur fermé et la ligne « Manque : … » tant que `loadCharacterPublicationGaps` n'est pas vide.
3. Écran de sélection (`CharacterSelectScreen.tsx`) : Ava et Léo restent grisés tant que `enabled` est faux, actifs dès qu'ils sont activés **et** complets ; ne rien changer pour Max et Emma.
4. « Comparer les environnements » : lignes pour les 4 personnages (service choisi par environnement) et une ligne « identifiants centraux » (même valeur partout, signaler un écart de voix de sandbox ignorée).
5. Tests : Orchestration à 4 personnages (interrupteur fermé / ouvert), sélection grisée, comparaison.

## Hors lot
Aucune écriture production sans accord d'Ulrich ; **Base Caractères Notion en lecture seule (interdiction formelle)** : ne pas créer les fiches Notion d'Ava et Léo (proposition dans `docs/`, Ulrich l'applique) ; ne pas générer voix ni visages ; ne pas activer Ava ou Léo.

## Livraison
Branche de lot, PR, `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` (lot touchant `src/`), CI complète une fois, `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `~/CodeProjects/_shared/scripts/github-delivery-exec`, STORY/CHANGELOG/`etat_courant.md` dans la branche. Puis **s'arrêter** et donner le prompt du lot suivant avec son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), ou dire qu'aucun lot ne suit. Cette passation ne lance pas le lot suivant.
