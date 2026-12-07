# Ava — fiabilité de la CI, lot 3 : le test du questionnaire instable

Réponds en français, simplement. Code et commits en anglais. Un seul lot, puis stop.

## État vérifié (7 décembre 2026)

Lot 2 livré : `npm run test:e2e:prepush` avant push (AGENTS.md). Constat : docs/constat_fiabilite_ci_ava_lot_2.md.
Dans tests/e2e/prd4-happy-path.spec.ts, « questionnaire conversationnel au clavier » échoue parfois (1 sur 8 seul) :
après « Terminer l'appel », la grille s'affiche sans « Terminer et répondre au questionnaire ».
Piste à vérifier, non établie : ce bouton dépend de `sessionIdRef.current` au rendu (src/pages/IndexPRD4.tsx).

## À faire

1. Reproduire : `CI=1 npx playwright test --project=chromium -g "questionnaire conversationnel au clavier" --repeat-each=10 --retries=0`.
2. Établir la cause et dire si un joueur peut perdre le bouton du questionnaire (défaut de l'app) ou si seul le
   test est fautif. Si c'est l'app : m'expliquer avec un exemple et attendre mon accord avant de corriger.
3. Corriger sans allonger de délai ni retirer de contrôle ; 10 répétitions vertes.

## Hors périmètre

Workflow CI, règle e2e du lot 2, autres tests instables, production, publication Lovable, bases et migrations.
Autre sujet gardé à part : le bouton micro actif avant l'accueil (IndexPRD4.tsx), non vérifié en usage réel.

## Lire avant d'agir

AGENTS.md, docs/etat_courant.md, git status, six derniers commits de main, début du CHANGELOG ; sessions, branches
et PR ouvertes d'Ava. Aucun accès au Trousseau. Base Caractères Notion en lecture seule.

## Livraison

Selon AGENTS.md : branche depuis main à jour, `test:quality`, `test:delivery`, `test:e2e:prepush`, PR, CI verte sur
le HEAD exact, garde ship-pr.mjs via ~/CodeProjects/_shared/scripts/github-delivery-exec, arbre vérifié, documents à
jour. Terminer par un compte rendu et le prompt du lot suivant avec cette même obligation, sinon dire qu'il n'y en a pas.
