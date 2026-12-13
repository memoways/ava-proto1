# Reprise — batterie de cinématiques, lot 6 : l'état « En test »

> **Fait le 13 décembre, autrement** : « En test » abandonné sur décision d'Ulrich. Voir « Lot 6 » dans le plan.

Lis `docs/plan_batterie_cinematiques.md` (§ 2, § 4, « Fait au lot 5 » et la ligne 6 du § 6) dans
`~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier `git status`, branches et PR ouvertes). Réalise **le lot 6,
et seulement lui**. Réponds en français simple.

## Objectif

Une vidéo « En test » est jouable en sandbox quand le mode test cinématiques est allumé, et absente partout ailleurs.
Preuve : la vidéo du lot 5 (J-1.08) vue dans un appel en sandbox, absente hors mode test.

## Acquis du lot 5

La page J-1.08 existe : https://app.notion.com/p/43562322e59581d0be88ca37ed0300bb (ID Gumlet
`6b1ebd083b70eba95690eb1d`, « A vérifier », « Description » vide à la fin du lot 5).

## Étapes

1. Lire sans rien écrire : la page « Vidéos AVA » de J-1.08 (lien « Vidéo AVA » du plan), `sync-notion`,
   `video_triggers`, la sélection des cinématiques et le mode test existant.
2. Vérifier que sa « Description » est écrite par un humain ; vide, le dire : les personnages ne sauront pas ce que
   montre la scène. Ne rien inventer.
3. Proposer en quelques lignes : option « En test » dans « État », colonne en base, filtre de sélection. Attendre
   l'accord avant l'option Notion, la migration et le redéploiement.
4. Code et tests ; migration collée dans le chat Lovable ; redéploiement explicite de `sync-notion` ; preuve.

## Limites

Base Caractères en lecture seule. Jamais « En ligne » ; « En test » seulement sur accord d'Ulrich. N'écrire dans
« Commentaire humain » que sur demande. Aucune publication de l'application sans autorisation. Aucun Trousseau.

## Livraison

Selon CLAUDE.md et AGENTS.md (`npm run test:quality`, `npm run test:delivery`, PR, garde `ship-pr` via
`github-delivery-exec`, vérification sur `origin/main`, synchronisation). Puis s'arrêter et donner le prompt de
reprise suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec la même obligation pour le lot suivant.
