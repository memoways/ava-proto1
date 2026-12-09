# Prompt de reprise — F4b : le registre de faits en tête, rappelé en fin de prompt, transmis au Game Master (code)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

**À ne lancer qu'après** : (1) Romed a relu et collé les textes de
[`registre_faits_max_emma_proposition.md`](registre_faits_max_emma_proposition.md) dans le champ « Ce que tu sais
aujourd'hui » de Max et d'Emma (Notion, base Caractères : jamais écrite par un agent), répondu aux cinq questions du
document et retiré les doublons de « Ce qui est vrai aujourd'hui » ; (2) la campagne de tests du 11 au 26 décembre est
finie, sauf décision contraire d'Ulrich dans le chat ; (3) la synchronisation Notion a recopié les deux champs en base
(lecture seule pour le vérifier). Si le champ est encore vide, s'arrêter et le dire.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_fidelite_faits.md` (lot F4, exécutions F1, F2, F4a),
`docs/registre_faits_max_emma_proposition.md`, `docs/eval/fidelite_faits_f2_confirmation_20261209.md` et
`docs/eval/faits_romed_20261208.json` (20 questions).

## État vérifié (fin du lot F4a, 9 décembre 2026 ; à revérifier contre origin/main)

- Registre de test à 20 questions (v2), `npm run eval:facts -- --check` vert. Textes proposés pour Max (≈ 1 530
  caractères) et Emma (≈ 1 480) rédigés, 57 citations vérifiées ; cinq questions à Romed ouvertes.
- **Ce que le code fait déjà, et que le plan de F4 ne disait pas** : le champ « Ce que tu sais aujourd'hui » **est** lu
  (`src/services/establishedFacts.ts`, `characterEstablishedFacts`, lot K1). Rempli, il devient la section protégée
  « FAITS ÉTABLIS » du noyau (`protectedCharacterSections` dans `src/agents/maxOptimizedPromptCompiler.ts`), juste après
  « REPÈRES », précédée d'une ligne d'usage (≈ 330 caractères). Vide, le code extrait le paragraphe « Ce qui est vrai
  aujourd'hui ». Rempli, le paragraphe n'est **plus** extrait mais **reste dans l'identité** : une phrase écrite aux deux
  endroits part deux fois.
- **Budget** : noyau `staticChars` 7 000 + `establishedFactsExtraChars` 900. Mesuré le 21 novembre : un bloc d'Emma d'environ
  1 850 caractères (avec sa ligne d'usage) dépassait le noyau de 600 ; si le bloc ne tient pas, le compilateur le retire et
  émet l'avertissement `established_facts_dropped`. Un bloc de 1 500 caractères, plus 330 de ligne d'usage, plus un rappel
  en fin de prompt, demande du budget : à mesurer, pas à deviner. Limite d'envoi : `PROXY_LLM_MAX_MESSAGE_CHARS`.
- **Game Master** : `evaluatePostTurnPRD4` (`src/agents/gameMasterPRD4.ts`) ne reçoit pas la fiche ; son `buildUserPrompt`
  voit les entrées de `PRD4PostTurnInput` (alimentées par `src/services/prd4Orchestrator.ts`). Ses consignes et sa mémoire
  ne peuvent donc pas être comparées au registre aujourd'hui.
- F2 (couper l'auto-copie) non codé, reporté après la campagne : température inchangée (1,4).

## Objectif (code, petit)

1. **Position** : le bloc de faits reste en tête (position actuelle de « FAITS ÉTABLIS ») **et** est rappelé en dernière
   position du prompt système, juste avant l'historique et la question du joueur (un rappel, pas une seconde fiche).
   Aucun nouveau champ Notion. Le rappel porte le même texte, sans la ligne d'usage si elle double inutilement.
2. **Budget** : mesurer avec `npm run eval:replay:souvenirs` et `eval:judge:sheets` sur les vraies fiches Max et Emma
   (sandbox-romed) la taille du noyau et du total, avant et après ; régler `OPTIMIZED_V3_LIMITS` /
   `OPTIMIZED_V3_SECTION_RESERVATIONS` au minimum nécessaire ; aucune coupe silencieuse du bloc (avertissement existant).
3. **Game Master** : transmettre le même bloc dans l'entrée du GM pour que ses consignes ne contredisent plus la fiche ;
   le GM ne doit jamais s'en servir pour inventer, seulement pour ne pas contredire. Même budget d'attention : ne pas
   changer sa sortie ni ses libellés.
4. **Tests unitaires** : bloc présent en tête et en fin de prompt (même texte) ; champ vide = comportement d'aujourd'hui ;
   GM reçoit le bloc quand le champ est rempli et rien sinon ; aucun doublon exact entre l'identité et le bloc dans la
   trace.

## Preuve attendue (banc, appels payants : plafond fixé d'avance)

- `npm run eval:facts` (20 questions) variantes a, b, c, d sur l'appel `6fed1959`, 3 passages, Max et Emma, puis
  comparaison avec les bases F1 (a 19/33, d 13/33 ; hors tours 9, 14, 15 : a 10/24, d 4/24) et F2 (cumul a 22/48, d 14/48).
  **Plafond de 2 $ avec `--confirm-cost --max-cost-usd 2`**, jamais sans plafond ; annoncer le coût avant, lire `llm_usage` après.
- Règle de décision fixée d'avance : le rejeu est à fiche Notion remplie ; sinon l'écrire dans le rapport et ne rien
  conclure. Objectif du plan : 0 contradiction du registre sur 3 passages pour les questions de Romed. Le juge n'est pas calibré
  (voir F1) : l'écoute de Romed sur sandbox-romed (scénario « film pas vu ») garde le dernier mot.
- Banc de conversation `npm run eval:bench` : pas de dégradation des tics, des répétitions, de la longueur.

## Limites

- **Base Caractères Notion en lecture seule, interdiction formelle.** Seule la tâche « Debugs suite tests Romed »
  (`43062322e595806f90e8e3802b9e670e`, Gamilab `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) reçoit un compte rendu.
- Aucun réglage d'environnement, aucune Edge Function à redéployer, aucune migration, rien publié ; production inchangée.
- Aucun accès au Trousseau ; GitHub par `~/CodeProjects/_shared/scripts/github-delivery-exec` ; Gami DigiDouble exclu ;
  un seul agent actif sur Ava.

## Validations et livraison

- `npm run test:quality`, `npm run test:delivery`, e2e si l'assemblage du prompt change ; branche du lot, commit, push,
  PR, CI `regression-gates` verte sur le HEAD exact, garde `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`
  via `github-delivery-exec`, nettoyage de notre branche ; `docs/etat_courant.md`, CHANGELOG et
  `docs/plan_fidelite_faits.md` à jour dans la branche. Publication Lovable seulement sur demande d'Ulrich.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main, publication non faite, coût réel du banc. Puis, s'il reste un
travail (F2 reporté, F3 température, publication), le prompt de reprise suivant précédé de son explication (ce qu'il
fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation ; ou dire qu'il n'en reste pas.
