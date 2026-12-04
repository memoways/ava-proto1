# Synchronisation Notion : ne jamais effacer (3 décembre 2026)

## Ce qui s'est passé

« Resync depuis Notion » (`sync-notion`, `fields_only`) réécrit aussi la situation actuelle (`situation_summary`),
produite par un modèle. Quand la génération échouait, la fonction renvoyait une chaîne vide et l'écrivait par-dessus
le texte enregistré, avec un message de réussite (« résumé 0 chars »). Sans ce champ, la réplique du personnage est
refusée avant tout appel au modèle : il ne dit plus que des phrases de secours. Six fiches de trois sandbox ont été
vidées à 10 h 46–10 h 47. Texte de production recopié à 10 h 57 (accord d'Ulrich). Production intacte.

Cause de la génération vide : non prouvée (journaux Edge non lus). Hypothèse : fonction déployée antérieure à #368,
qui appelle encore `google/gemini-2.5-flash`, retiré. La nouvelle version rapporte le modèle et le code HTTP.

## Vérification après redéploiement (12 h 22)

Lovable a redéployé `sync-notion` au commit `eee3c82f` (0,4 crédit). Resynchro de Max et d'Emma sur sandbox-ulrich :
longueurs des champs, états de parole et corps de page de Max identiques au relevé d'avant ; situation actuelle
régénérée (Max 847 → 762 caractères, Emma 922 → 836), ce qui concorde avec l'hypothèse ci-dessus.

Défaut observé dans les deux textes régénérés : ils commencent à la 3e personne puis passent à « tu » et « vous »
(la consigne `v1_coverage` demande la 3e) ; celui d'Emma contient une phrase tronquée de sens (« La police,
surchargée, ne peut pas arrêter. »). Résolu le même jour : le texte n'est plus généré, il est copié du champ
Notion « Situation actuelle » ([détail](plan_situation_actuelle.md)).

## Règles tenues par le code

| Cas | Avant | Maintenant |
| --- | --- | --- |
| Champ « Situation actuelle » vide (il n'y a plus de génération) | écrite vide | texte conservé, avertissement affiché |
| Champ de fiche vide ou propriété renommée | écrit vide | texte conservé, avertissement affiché |
| Genre, archétype, corps de page absents | valeur par défaut ou vide | valeur conservée |
| Champ de vidéo vide (contexte, thèmes, transcription, émotions…) | écrit vide | valeur conservée |
| Case « Transcription vérifiée » : propriété absente | décochée | valeur conservée (une case décochée reste prise en compte) |
| Priorité, style de transition absents | 1, `fade_black` | valeur conservée |
| Fiche sortie de « En cours » (synchro complète) | personnage supprimé, avec ses fiches de tous les environnements | rien n'est supprimé |
| Vidéo sans `notion_id` | supprimée à chaque synchro | conservée |
| Vidéo en ligne sans titre ou refusée à l'écriture | supprimée | conservée ; aucun retrait si une écriture a échoué |
| Vocabulaire vidéo lu entièrement vide | écrase l'instantané | instantané conservé |
| **Exception** : « Timeline » d'une vidéo présente et vide | non lue | `memory_refs` vidé (propriété absente : valeur conservée) ([décision](plan_souvenirs_extraits_video.md)) |

Reste voulu : une vidéo retirée de « En ligne » quitte le catalogue ; le corpus RAG d'un personnage est remplacé par
le contenu actuel de sa page (page vide ou bloc illisible : synchro arrêtée, ancien corpus conservé).

## Conséquence acceptée

Vider un champ ou retirer tous les libellés dans Notion ne vide plus l'application. Pour vider une fiche : éditeur
de l'application. Test : `src/services/syncNotionPreservation.test.ts`.
