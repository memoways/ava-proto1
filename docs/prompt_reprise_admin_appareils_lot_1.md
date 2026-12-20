# Prompt de reprise — Admin › Diffusion › Appareils claire et à jour, lot 1

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 1 du chantier « page Admin › Diffusion › Appareils claire et à
jour », et seulement ce lot. Même remise à plat que Langues (livrée le 20 décembre 2026,
[plan](plan_admin_langues_lisible.md), captures [admin_langues_lot_1](captures/admin_langues_lot_1/)).

## À lire d'abord

CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main, le début du CHANGELOG,
[plan_admin_lisibilite.md](plan_admin_lisibilite.md) (principes communs : gabarit Essentiel / Réglages fins / Expert, une
ligne d'aide par section, pas de phrase d'architecture interne à l'écran), [plan_admin_langues_lisible.md](plan_admin_langues_lisible.md)
(méthode : inventaire garder / réécrire / replier / retirer, titres en question, résumé sur la ligne repliée, test des
textes visibles).

## État au 20 décembre 2026, à revérifier

- Page : `src/components/admin/DevicesTab.tsx` (316 lignes, test `DevicesTab.test.tsx`), onglet « Appareils » du groupe
  « 📡 Diffusion » (`src/services/adminNavigation.ts`, `/admin/diffusion/appareils`). Moteur et voix joués sur
  smartphone, tablette et ordinateur ; ligne « Joué » (`EffectiveVoiceSummary.tsx`), partagée avec Langues.
- Relevé rapide des textes du fichier : « STT » (≈ 8 fois), « TTS » (≈ 14), « STT Config », « TTS Config », une mention
  « lot 2 » ; « Desktop » non traduit dans `DEVICE_CLASS_LABELS` (`src/services/deviceClass.ts`, aussi lu par Langues ›
  Par appareil). Pas d'inventaire écrit.
- Langues › « Comment le jeu écoute-t-il et parle-t-il ? » renvoie à Diffusion › Appareils pour les champs vides : les
  deux pages doivent dire la même chose.

## À faire, dans cet ordre

1. Inventaire écrit (dans `docs/plan_admin_appareils_lisible.md`) de chaque texte visible : garder, réécrire, replier ou
   retirer. Signaler toute mention de lot, tout état de chantier périmé (le vérifier dans le code), tout jargon (STT,
   TTS, « STT Config », « TTS Config », hérite, noms de modèles non expliqués).
2. Hiérarchie : en tête une phrase d'usage et « En général, rien à changer » si c'est vrai ; une section par question
   (« Quelle voix sur chaque appareil ? », « Ce qui est joué »…), titre en question ou en action, résumé d'état sur la
   ligne repliée (ex. « Smartphone : ElevenLabs · 1 réglage modifié »). L'essentiel déplié, le rare replié avec le
   nombre de réglages modifiés.
3. Aucun changement de données : mêmes clés `admin_settings`, mêmes valeurs, même URL, `data-testid` gardés si des tests
   en dépendent. Pas de nouvelle fonctionnalité. Si « Desktop » devient « Ordinateur », vérifier Langues › Par appareil
   et les tests.
4. Tests : mettre à jour `DevicesTab.test.tsx` sans en perdre l'intention ; ajouter un test qui vérifie qu'aucun texte
   visible ne contient « lot », « STT Config », « TTS Config » ni « hérite ».
5. Captures avant / après de la page entière (Playwright, deviceScaleFactor 2, session admin simulée comme
   `tests/e2e/locales-admin.spec.ts`), jointes à la PR.

## Invariants

Aucun réglage d'environnement ni de production modifié ; Base Caractères en lecture seule ; aucun animal affiché ; la
façade `src/services/stt` reste la seule entrée STT ; aucun changement de comportement du jeu.

## Validations

`npm run test:quality`, `npm run test:delivery`, `npm run check:deps` muet, `npm run test:e2e:prepush` (le lot touche
`src/`), captures relues. Puis, après publication Lovable, relecture de la page sur sandbox-ulrich. **Recette humaine
distincte de la livraison technique** : Ulrich, puis Romed et Benoît, disent s'ils comprennent la page sans aide ; à dire
explicitement si elle n'est pas faite.

## Livraison

Selon CLAUDE.md et AGENTS : branche du lot depuis main à jour, PR, CI verte sur le HEAD exact, fusion par la garde
`ship-pr.mjs`, SHA vérifié sur main, publication Lovable seulement avec l'accord d'Ulrich (la production change aussi),
`docs/etat_courant.md`, CHANGELOG et tâche Notion à jour.

Finir par le prompt de reprise du lot suivant s'il y en a un (par exemple Diffusion › Festival ou Comparer les
environnements), avec cette même obligation ; sinon dire explicitement qu'aucun lot ne suit. Un seul lot, puis arrêt :
ne jamais enchaîner sur un autre lot dans le même fil.

## Première action exécutable

`git fetch origin main && git status`, puis lire `src/components/admin/DevicesTab.tsx`.
