# Prompt de reprise — Configuration commune, lot S2-3 (écran de comparaison complet)

```text
Projet Ava (memoways/ava-proto1, Lovable 1265958d-b74e-40f2-917d-182fe05163fc). Lire AGENTS.md,
docs/etat_courant.md, docs/plan_configuration_commune.md, docs/alignement_environnements_s2_2.md.

LOT S2-3 (un seul lot, puis stop) : Admin › Mon compte › « Comparer les environnements » doit couvrir TOUS les réglages
et identifiants propres à un environnement, et marquer en rouge tout ce qui diffère de la référence figée.

État vérifié le 8 décembre 2026 : le lot S2-2 a aligné production, Romed, Benoît et Julien sur sandbox-ulrich
(orchestration n° 20 à 23). Écran relu : 53 champs comparés, 1 différent, 38 identiques, 14 « propres par nature ».
Référence figée : docs/reference_environnements/sandbox_ulrich_20261208.json (une empreinte SHA-256 par champ, format
décrit dans le fichier ; aucune valeur, le dépôt est PUBLIC : ne pas y écrire les valeurs). Valeurs complètes : ligne
admin_settings backup.s2_2_20261208 (environnement prod, lignes sandbox-ulrich). Revérifier main et la base.

Périmètre :
- toutes les clés ava_* d'admin_settings champ par champ (héritage production compris), character_runtime_profiles,
  character_prompts (empreintes), orchestration publiée ; signaler les traductions par environnement ;
- chaque valeur différente de la référence est en rouge, y compris dans sandbox-ulrich si elle a bougé depuis ;
- exceptions voulues, à montrer sans les compter comme anomalies : état émotionnel (state_profile) et questions
  complémentaires (complementary) ;
- les champs « propres par nature » (sortie, appareils, langues, base d'évaluation) ont été alignés : les comparer aussi.
Exclus : secrets, mot de passe public, facturation, historiques, atelier de parole, sessions, télémétrie, invitations,
ligne de sauvegarde backup.s2_2_20261208.
Invariants : écran en lecture seule, aucune écriture en base ; base Notion Caractères non modifiée ; pas de publication
Lovable sans demande. Première action : lire src/services/environmentComparison.ts, son lecteur et ses tests, puis
dresser la liste des champs non couverts.
Validations : test:quality, test:delivery, test:e2e:prepush avant le push (src/ touché), écran relu en local.
Livraison selon AGENTS.md. Si un lot suit, donner son prompt de reprise avec la même explication
(quoi, pourquoi, quand, avant, comment).
```
