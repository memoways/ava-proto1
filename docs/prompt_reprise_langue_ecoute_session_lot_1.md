# Reprise : écoute dans la langue de la session, lot 1 (C2 des tests de décembre)

**Décision d'Ulrich, 20 décembre 2026 : la reconnaissance vocale écoute la langue de la session.** À lancer avant le
test du 26 décembre (Benoît, sandbox-benoit), sur demande d'Ulrich.

## Ce que fait ce lot, pourquoi

Depuis le 16 décembre (`8f427689`, PR #547), Deepgram devine la langue (`multi`, indices `fr, en, de`) dans toutes
les parties. Mesure du [constat](constat_fins_de_phrases_coupees.md) : en français, 94 % des mots retrouvés en `fr` contre
87 % en `multi`, fins de phrase reportées 4 → 17 %, et des mots écrits en arabe, hébreu ou russe (« D'accord »). Les
tests l'ont confirmé : hébreu dans le questionnaire de Cinzia (16.12, juste après la publication), arabe le 14.12.
Anglais (99 → 97 %) et allemand (96 → 90 %) perdent aussi un peu.

But : chaque partie écoute **sa propre langue** (`fr`, `en`, `de`), dans l'appel et dans le questionnaire. Le personnage
répond toujours dans cette langue (inchangé). Un retour à la détection reste possible par réglage, sans code.
Tâche Notion : <https://app.notion.com/p/43c62322e5958119ad5cc7c55e56ed9d> (workspace Gamilab
`7e1a9a09-09cb-4deb-a306-83a29b831bc2`, à vérifier par get-self), point C2.

## Prompt à coller dans un nouveau chat

Projet Ava (dépôt memoways/ava-proto1). Réalise le lot 1 du chantier « Écoute dans la langue de la session », et
seulement ce lot.

À lire d'abord : CLAUDE.md, AGENTS.md (règle « The session language is the player's choice… » et invariants parole),
`docs/etat_courant.md`, git status, les six derniers commits de main, le début du CHANGELOG,
[constat langue et fins de phrases](constat_fins_de_phrases_coupees.md), [plan multilingue](plan_multilingue_ava.md).

État vérifié le 20 décembre 2026 (main `bea8794`), à revérifier :

- `src/services/stt/localeRequest.ts`, `sttLanguageRequest` : envoie le code de détection du fournisseur
  (`DETECTION_CODE` : Deepgram `multi`, AssemblyAI `multi`, Whisper `auto`, Gradium `any`, Gamilab `fr`), sauf si le code
  « Langues » de l'admin est la langue de la session ou une variante (`en-GB`). C'est la seule décision de langue ;
  la façade `src/services/stt/index.ts` l'applique à l'appel et au questionnaire (`useDictation`).
- `src/services/deepgramSTT.ts` : en `multi`, ajoute les indices `fr, en, de` et le mot-clé « D'accord »
  (`MULTI_REPLY_KEYTERMS`) ; avec une langue fixée, aucun indice.
- `supabase/functions/_shared/deepgramDefaults.ts` : `DEEPGRAM_DEFAULT_LANGUAGE = "multi"` (défaut quand rien n'est
  donné ; aussi lu par `proxy-stt`). Ne changer que son commentaire, pour éviter un redéploiement d'Edge Function.
- Admin › Expérience › Langues (`LocaleServicesPanel.tsx`) : code STT vide sur sandbox-benoit et prod pour fr, en, de ;
  texte d'aide et `placeholder` disent aujourd'hui « toutes les langues ».
- Tests qui supposent `multi` : `src/services/stt/localeRequest.test.ts` et `tests/e2e/prd4-happy-path.spec.ts`
  (« langue M2 … toutes les langues », « partie française : une phrase en anglais est comprise… », parcours anglais et
  allemand complets, questionnaire allemand).

À faire, dans cet ordre :

1. Lire les réglages « Langues » (code STT) de chaque environnement, en lecture seule, et noter toute valeur non vide.
2. `sttLanguageRequest` : code vide → langue de la session ; variante régionale de la session acceptée ; `multi`,
   `auto` ou `any` (casse libre) → détection du fournisseur ; tout autre code → langue de la session.
3. Texte d'aide et `placeholder` du panneau « Langues » : écoute de la seule langue choisie, « multi » pour deviner la
   langue, au prix de mots perdus en français ; le personnage répond toujours dans la langue choisie.
4. Mettre à jour les tests unitaires et e2e cités, sans en retirer l'intention (réponse et voix dans la langue de la
   partie). Ajouter un test : détection demandée par l'admin → `multi` avec les trois indices.
5. AGENTS.md : remplacer la phrase « Listening is open to every language in every game… » par la nouvelle règle, avec
   la raison (décision d'Ulrich du 20 décembre après les tests). Garder la règle sur « D'accord » (en détection seulement)
   et « Ouais ».
6. Mesure de contrôle, si le banc du constat est disponible sans dépasser 1 $ : rejouer les phrases françaises en `fr`
   et confirmer environ 94 % et aucune langue étrangère. Sinon, le dire.

Invariants : la façade `src/services/stt` reste la seule entrée STT ; les décisions de tour restent dans
`handsFreeVoice.ts` ; aucun message de refus de langue (celui de la PR #546 reste retiré) ; aucun réglage
d'environnement ni de production modifié sans accord d'Ulrich ; Base Caractères en lecture seule ; aucun animal affiché.

Validations : `npm run typecheck`, `npm run lint`, `npm test`, `npm run check:deps` muet, e2e du parcours (chromium au
moins), puis essai réel sur sandbox après publication Lovable : une partie française, dire « Ouais » et « D'accord » en
début de phrase, vérifier le texte affiché et, dans Admin › Sessions, la langue `fr` envoyée. **Recette humaine (Ulrich,
puis Benoît le 26) distincte de la livraison technique**, à dire explicitement si elle n'est pas faite.

Livraison selon CLAUDE.md et AGENTS : branche du lot depuis main à jour, PR, CI verte sur le HEAD exact, fusion par la
garde `ship-pr.mjs`, SHA vérifié sur main, publication Lovable, `docs/etat_courant.md`, CHANGELOG, constat et tâche
Notion (point C2) à jour.

Finir par le prompt de reprise du lot suivant s'il y en a un, avec cette même obligation ; sinon dire explicitement
qu'aucun lot ne suit. **Un seul lot, puis arrêt : ne jamais enchaîner sur un autre lot dans le même fil.**

Première action exécutable : `git fetch origin main && git status`, puis lire `src/services/stt/localeRequest.ts`.
