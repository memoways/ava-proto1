# Prompt de reprise : lot 20, extraits et vidéos après la reprise d'une session

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

```
Lis docs/prompt_reprise_extraits_reprise_session_lot_20.md et docs/constat_extraits_reprise_et_chronologie_20261210.md
(section 1), puis réalise ce lot, et seulement ce lot : une session reprise doit montrer les extraits et les vidéos
avec les réglages du back-office, comme une session neuve.

État au 10 décembre 2026 : main contient le lot 18 (un souvenir, un code, ses extraits), publié (au premier appel de
la session 215eba71-d872-4026-8fc7-ad910588c5db, un extrait est sorti avec la raison « max:J-3.08 · « … » »). Au
second appel de la même session (reprise, voix seule), aucun événement vidéo n'est écrit. Cause relue :
src/pages/IndexPRD4.tsx ne lit loadVideoTriggerSettingsFromDB et loadExtractSettingsFromDB qu'au démarrage d'une
session neuve (vers la ligne 1473) ; la reprise (vers la ligne 1280, fetchResumablePRD4Session) les laisse aux
valeurs du code : extractDefaults.ENABLED = false, présentation « interrupt ». Les deux chemins se taisent alors.

Périmètre :
1. Une seule fonction qui charge ces deux réglages, appelée au démarrage et à la reprise (et vérifier les autres
   entrées : redémarrage d'expérience, rappel d'un personnage depuis la grille). Pas de doublon de code.
2. Quand les extraits sont désactivés sur le chemin « film pas vu », écrire une ligne visible (aujourd'hui silencieuse),
   sans bruit pour le chemin « film vu ».
3. Vérifier au passage si la reprise perd aussi le mode d'appel (avatar vidéo devenu voix seule au second appel) :
   le dire, ne le corriger que si c'est la même cause et quelques lignes ; sinon le noter pour un lot séparé.

Avant de coder : vérifier data-commit-sha publié, regarder s'il y a eu un appel d'Ulrich depuis le 10 décembre
12:34 UTC et, si oui, dire en trois lignes quels extraits sont sortis.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1, branche
de lot depuis origin/main à jour. Données en lecture par le MCP Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc.

Limites : Base Caractères Notion et Vidéos AVA en lecture seule ; aucune Edge Function, migration ou réglage admin
changé ; aucun texte de personnage écrit par l'application ; pas de latence ajoutée avant le premier son.

Validations : test qui reproduit la reprise (réglages relus, extraits actifs) ; npm run test:quality,
test:delivery, test:e2e:prepush ; puis un appel réel d'Ulrich : raccrocher, recharger, reprendre, demander à Max ce
qui s'est passé hier devant le chalet.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md et docs/etat_courant.md.

À la clôture : un lot puis stop, avec le prompt de reprise suivant (docs/prompt_reprise_chronologie_souvenirs_lot_21.md
existe déjà) précédé de son explication en langage simple.
```
