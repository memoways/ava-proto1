# Instructions de plateforme — Ava Proto 1

## Notion Ava : workspace Gamilab (obligatoire)

**Pour le projet Ava, le workspace Notion est TOUJOURS Gamilab.** Décision
explicite d'Ulrich du 25 octobre 2026, à réutiliser entre sessions sans lui
redemander ce choix. Cette règle de projet prime sur le routage personnel vers
Ulrich / Ulrich Fischer (`377e8583-7838-4c05-9f76-8833a450f304`), qui concerne
sa mémoire personnelle et ne valide pas l'accès aux sources Ava.

- Base éditoriale Caractères AVA :
  https://app.notion.com/p/gamilab-prov/30362322e59580bbb7b8dd49d516b341.
  Max actif : `ef4cfaa6-70e3-4e87-9b9e-079815fd0cd9` ;
  Emma active : `dfcc15f8-9d37-45f7-8c84-d0c24a4288cf`.
  Vérifiés le 26 octobre 2026 : statut « En cours », copies Lovable concordantes.
  Les anciennes pages `3f762322-e595-81ba-8241-c7f6b28f31fd` et
  `3f762322-e595-81f9-880f-e309adec7075` sont des Backup depuis le 25 octobre.
  Rapport éditorial : https://app.notion.com/p/40462322e59580ca98a4d6148d8ce406.
- Utiliser une connexion MCP native Notion ciblant Gamilab pour les lectures,
  recherches et écritures des sources projet. Vérifier sa cible avant d'agir ;
  l'ID confirmé par `get-self` le 26 octobre 2026 est
  **`7e1a9a09-09cb-4deb-a306-83a29b831bc2`**. La connexion native
  `notion_gamilab` est rétablie ; Max et Emma ont été lus par ce connecteur.
  Comparer l'ID retourné à cette référence, sans le déduire d'une page ou base.
- Si la connexion exposée annonce Ulrich, identifier un mauvais routage pour
  Ava. Un NOT_FOUND obtenu dans ce contexte ne prouve ni une expiration du
  connecteur, ni un défaut de partage des pages, ni un retard de synchronisation.
  Utiliser la connexion Gamilab si elle est exploitable ; sinon distinguer sa
  configuration de sa disponibilité dans la session, sans demander à nouveau quel workspace choisir
  ni faire transférer les sources dans Ulrich. Aucun contournement navigateur.
- Réutiliser les connexions Notion et identifiants OAuth déjà enregistrés.
  Avant de demander une réautorisation, vérifier la configuration et le client
  actifs, le stockage OAuth depuis un contexte système autorisé et le démarrage
  du MCP natif. Un statut inconnu en sandbox ou « OAuth authorization required »
  dans un seul contexte ne démontre pas une expiration. Ne pas relancer
  login/logout, supprimer ou remplacer les identifiants pour contourner un
  problème d'accès au trousseau ou de routage de session.
- Notion porte les prompts éditoriaux des personnages ; l'app en règle et
  réalise le rendu. Les propositions de changement des champs Notion restent
  séparées des réglages de l'app. Ulrich confirme leur synchronisation à jour
  au 25 octobre 2026 ; ne pas diagnostiquer un retard depuis un refus d'accès.
- **Interdiction formelle — base Caractères en lecture seule (Ulrich, 31 octobre 2026).**
  Aucun agent, aucun script ni aucune commande lancés depuis ce dépôt ne modifie la
  base Caractères AVA (pages Max, Emma et autres personnages) : ni ses propriétés et
  champs, ni le contenu des pages qui alimente le RAG, ni ses commentaires, sauf si
  Ulrich le demande explicitement pour une modification précise. Lecture seule. Une
  évolution éditoriale se présente comme proposition dans `docs/` ; Ulrich l'applique
  lui-même. Seules les tâches Notion (avancement, reçus de livraison) sont mises à jour
  depuis ici. Ne jamais déclencher non plus une Edge Function qui écrit dans Notion
  (`update-notion-video`, etc.) pour éditer un personnage.

- **Demander une information à une personne : page Notion, jamais un fichier du dépôt (Ulrich, 24 décembre 2026).**
  Aucun tableau ni champ « à remplir » dans un fichier Markdown. Créer ou compléter une page Gamilab (Tâches Storygami) que la personne
  remplit elle-même : pourquoi on demande, quoi faire, où répondre, avec les mots de l'écran. Ulrich transmet seulement le lien ;
  l'agent lit les réponses dans Notion.

## Chaîne de développement et de publication (obligatoire)

**Lovable est la plateforme de référence et l'unique chaîne de livraison de ce projet.**

- Lovable compile le code et publie le site.
- Le backend, la base de données, les Edge Functions et les secrets sont gérés dans **Lovable Cloud**, avec **Supabase fourni par Lovable**.
- **Accès à la base : passer par le connecteur MCP Lovable du projet Ava** (`1265958d-b74e-40f2-917d-182fe05163fc`), y compris pour les lectures SQL et le diagnostic. Il n'existe pas de connexion Supabase directe pour ce projet : ne pas le chercher dans le connecteur Supabase générique et ne pas demander de reconnexion Supabase. Cette exception de projet prime sur la règle personnelle générale de routage Supabase (confirmation d'Ulrich, 23 octobre 2026).
- Ne pas configurer ni substituer une chaîne de build, un hébergeur, un projet Supabase ou un déploiement externe (Vercel, Netlify, Supabase hors Lovable, etc.).
- Toute modification réalisée depuis un autre environnement doit rester compatible avec Lovable et être ramenée dans le projet Lovable avant validation ou publication. Elle ne constitue pas un déploiement autonome.
- Avant toute action qui touche au build, aux variables d'environnement, aux migrations, aux Edge Functions ou à la publication, vérifier qu'elle cible bien Lovable / Lovable Cloud.

Ces règles s'appliquent à toute personne, agent et outil intervenant sur ce dépôt.

## Dossier unique (obligatoire)

Le seul checkout Ava est `/Users/ulrich/CodeProjects/memoways/ava-proto1`.
Le seul dépôt distant est `https://github.com/memoways/ava-proto1`.

- Interdit de créer un dossier, un clone ou un worktree Git à côté de ce checkout
  (`ava-proto1-*`, `ava-proto1-worktrees`, ou tout autre chemin sous
  `~/CodeProjects`).
- Un checkout isolé n’est acceptable que s’il est déjà ouvert par l’outil dans
  `~/.cursor/worktrees/` ou `~/.codex/worktrees/`. Ne pas lancer `git worktree add`
  ni `mkdir` vers un autre chemin.
- À la fin du lot, le travail va sur GitHub par la branche et la PR. Le dossier
  visible du projet reste le checkout canonique.

Après la fusion d'une mise à jour de dépendances, lancer `npm ci` dans le
checkout canonique : les copies ouvertes par l'app partent de son `node_modules`.
`npm run check:deps` (début de `test:quality`) signale un écart sans rien installer.

## Démarrage et contexte courant

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de
`origin/main` et le début du CHANGELOG. Consulter STORY et les plans historiques
seulement pour le domaine touché. Un seul workflow pertinent par tâche ; charger
un skill lourd sur demande ou si son livrable est réellement nécessaire.

Un seul agent actif sur Ava. Avant d'écrire : vérifier les chats actifs, le remote
unique, les branches et PR ouvertes, `git fetch --prune`, puis main propre par
`git pull --ff-only`. Une branche du lot depuis ce main. Préserver les PR/branches
étrangères ; si elles ont bougé depuis moins de 24 h, demander à Ulrich avant toute
intervention. Aucun recouvrement de fichiers avec une PR ouverte. La PR historique
#24 et les branches locales antérieures sont des exceptions à signaler, pas à purger.

## Livraison — CI complète sur PR une fois

**Aller au bout sans demander (Ulrich, 3 novembre 2026).** Lot fini et vérifié en
local : commit, push, PR, attente de la CI, mise à jour sur main si elle a bougé,
fusion squash par la garde, nettoyage de notre branche. Autorisation permanente :
aucune question, aucun bouton « commit / push / fusionner ? », aucune proposition
d'Auto-fix (la garde attend déjà la CI ; lancer la garde en arrière-plan). Seuls un
échec diagnostiqué non corrigeable, la production ou un conflit sur du travail
étranger justifient de s'arrêter et de le dire.

Décision approuvée par Ulrich le 28 octobre 2026 ; justification et limites :
[ADR CT1](docs/adr_ci_complete_sur_pr.md). Cette règle remplace explicitement
l'obligation précédente de rejouer les E2E sur main après chaque fusion.

1. Reproduction ciblée et validations locales adaptées ; pour un lot de code,
   `npm run test:quality` et `npm run test:delivery` verts avant push. Tout le lot
   (code, tests, plan, prompts, CHANGELOG) est commité avant le premier push.
   **E2E avant push (Ulrich, 7 décembre 2026).** Si le lot touche `src/`,
   `tests/e2e/`, les dépendances ou la configuration de test ou de build :
   `npm run test:e2e:prepush` vert une fois, sur le commit à pousser (environ
   4 min : Chromium, iPhone, iPad ; Firefox et WebKit de bureau restent à la CI).
   Un test « flaky » (vert à la reprise) n'empêche pas de pousser ; le signaler.
   Si le port 4173 est occupé, la commande s'arrête : attendre la fin de l'autre
   campagne, ne pas tester le serveur d'une autre session. Lot documentaire : rien.
   [Mesures](docs/constat_fiabilite_ci_ava_lot_2.md).
2. La CI `Core experience quality` teste le HEAD exact de la PR, contenant main
   à jour, en jobs parallèles (qualité + E2E en 4 shards, ~8 min ; 25 min avant le
   3 novembre). Attendre run **et** job `regression-gates` verts, jamais queued,
   in_progress, skipped ou rouge. Une relance bornée est permise après diagnostic ;
   si le code ou la base change, obtenir la CI du nouveau HEAD.
3. Fusion squash autorisée sans redemander, uniquement via la garde versionnée :
   `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge`.
   Elle attend la CI, revérifie HEAD/base, fournit le SHA attendu à GitHub et
   compare arbre et parent du commit fusionné. `git-ship` doit déléguer à cette
   garde sur Ava ; aucun merge direct ni auto-merge qui saute ces vérifications.
4. Après fusion, vérifier main sur GitHub : arbre identique au HEAD testé et
   parent égal à la base vérifiée. **Aucune seconde campagne complète sur main.**
   Un arbre/parent différent laisse le lot ouvert : diagnostiquer et corriger ou
   revenir au dernier état validé avant de conclure. La garde ne protège pas le
   serveur contre un merge manuel qui la contourne ; ne pas la présenter ainsi.
5. Supprimer notre seule branche distante puis locale après mise à jour du
   checkout main. Vérifier sa PR fusionnée, main propre et branches restantes.
   Ne jamais fermer une PR ni supprimer du travail absent de main sans accord.
6. Vérifier Lovable Ava/Memoways synchronisé ; séparer livraison GitHub,
   preview/staging et production. Une fusion ne publie pas : publication Lovable
   sur autorisation distincte. Si une étape bloque, annoncer le lot incomplet
   avec l'unique action d'Ulrich indispensable, sans lui déléguer l'attente de CI.

Le CHANGELOG décrit le lot avant push et référence la PR une fois connue dans le
compte rendu ; le SHA final de main et le reçu de la garde sont dans ce compte
rendu et Notion. Aucune seconde PR documentaire pour inscrire un futur SHA dans
son propre contenu. Le bilan donne SHA main, CI PR/HEAD, arbre vérifié, absence
attendue de campagne main, branches restantes et ce qui reste à valider.

## GitHub — accès direct, sans Trousseau ni 1Password (décision d’Ulrich, 30 octobre 2026)

Aucun recours au Trousseau macOS : ni lecture, déverrouillage, réparation ou
modification, ni demande de déverrouillage. Ulrich veut aussi un accès
transparent, sans validation à surveiller : 1Password n’est qu’un secours, si
la voie directe échoue. Cette décision remplace celle du 28 octobre.

Voie normale, sans aucune demande : App locale `ulrich-local-git-ship`
(ID 4931678, installation memoways 161407687). Sa clé est un fichier 0600 hors
dépôt ; configuration `~/.config/git-ship/apps/memoways/ava-proto1/github-app.env`.
Chaque appel émet un jeton d’une heure limité au seul dépôt Ava.

- **Git :** le `.git/config` local du checkout canonique remet à zéro les helpers
  (dont `osxkeychain` système) et utilise `github-app-exec` +
  `github-app-credential-helper`. `git fetch`/`git push` fonctionnent tels quels,
  y compris dans les worktrees ; rien n’est écrit dans le Trousseau.
- **gh et garde :** toujours par
  `~/CodeProjects/_shared/scripts/github-delivery-exec gh …` ou
  `… github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`.
  Ne jamais lancer `gh` nu : il lirait le jeton personnel rangé dans le Trousseau.
- **Fichiers `.github/workflows/` :** l'App a déjà la permission Workflows ; le jeton
  n'en demande le droit que sur demande. Pousser avec `GIT_SHIP_WORKFLOWS_WRITE=1 git push …`
  (refus « without `workflows` permission » sinon). Ne rien demander à Ulrich pour ça.
- **Lectures publiques :** peuvent rester anonymes (`git -c credential.helper=`).

Si la voie directe échoue, 1Password est utilisable uniquement si une session
déjà disponible fonctionne sans solliciter Ulrich. Si une validation est nécessaire,
arrêter cette voie et poursuivre le travail indépendant ; aucune demande répétée.
Échec explicite sans repli personnel ; ne pas recréer d’App ou de clé par
session/worktree. La fusion reste exclusivement la garde versionnée.
[Voie d’accès et historique](docs/plan_authentification_github_sans_trousseau.md).
Aucune reconnexion personnelle ni changement système pour débloquer une livraison.

## Connexions — diagnostic borné

Une sonde d'identité puis une lecture de ressource suffisent au premier diagnostic.
Classer : outil absent/Unknown tool, réseau/sandbox, stockage sécurisé, mauvais
workspace ou refus distant. Un échec isolé ne prouve pas une expiration OAuth.
GitHub utilise directement le lanceur dédié et `git`/`gh`, avec identité et remote
exacts vérifiés depuis le contexte réseau autorisé. Les erreurs natives `Unknown
tool` sont établies : ne pas les re-sonder sans changement vérifiable et demande
explicite. Ne pas réinstaller ni réauthentifier automatiquement.
Notion reste sur le connecteur natif du workspace voulu ; si indisponible, signaler
les lectures/écritures non faites, poursuivre les travaux indépendants autorisés,
sans navigateur ni transfert de sources. Détails d'identité dans le routage ci-dessus.

## Documentation des plans (obligatoire)

- Tout plan produit ou approuvé pour ce dépôt doit être enregistré dans `docs/`
  dans le même tour, avant ou au moment de son implémentation.
- Utiliser un nom explicite de la forme `docs/plan_<sujet>.md`.
- Si un plan existant couvre déjà le sujet, le mettre à jour plutôt que créer un
  doublon.
- Le compte rendu final doit contenir un lien direct vers le plan sauvegardé.

## Entretien des schémas d'architecture (obligatoire)

- Avant de livrer un changement, regarder l'inventaire de
  [`docs/schemas/README.md`](docs/schemas/README.md) : si un fichier listé change
  un parcours, une règle, un modèle ou un réglage décrit par un schéma, mettre à
  jour dans le même lot son générateur `outils/schema_NN.mjs`, les `.html` et les
  `.mmd`, le SHA de pied (après recontrôle des faits) et la copie Notion.
- Si la mise à jour ne se fait pas dans ce lot, le dire dans le compte rendu en
  nommant le schéma devenu faux. Un changement sans effet sur les schémas ne
  demande rien.

## Prompt de reprise à chaque clôture (obligatoire)

- **Prompt d'abord, jamais de développement dans le même fil** (Ulrich, 20 décembre 2026) : toute demande
  d'implémentation reçue dans un fil (y compris la réponse d'Ulrich à une question de décision) produit
  d'abord le prompt de reprise du lot, sans toucher au code. Ulrich le colle dans un nouveau chat. Un fil
  lancé par un prompt de reprise réalise ce seul lot puis s'arrête après avoir livré le prompt suivant.

- Lorsqu'un prochain lot est identifié, livrer son prompt autonome dans le même
  tour que la clôture : `docs/prompt_reprise_<sujet>_lot_<id>.md`.
- Le prompt contient l'état vérifié, les sources, le périmètre, les invariants,
  les validations, la livraison attendue et la première action exécutable.
  Distinguer livraison technique et recette humaine ; actualiser le plan existant.
- Donner le lien direct du prompt dans le compte rendu final. Un simple nom de
  prochain lot ou une proposition de le préparer plus tard ne suffit pas.
- Inclure cette même obligation dans le prompt transmis. Si aucun lot ne suit,
  le dire explicitement. Cette passation ne lance pas le lot suivant.

Les corrections strictement documentaires appliquent l'exception CI personnelle
« ignorer les lots purement documentaires » : relire contenu, liens et diff,
vérifier que le code est inchangé et citer sa dernière CI verte. Les lots de code suivent le contrôle PR/HEAD exact et la comparaison de l’arbre
fusionné décrits ci-dessus, sans seconde campagne complète sur main.

- The shared experience frame (volunteer role, seen/unseen path, posture) is built only by `src/services/experienceFrame.ts` from the published orchestration config and injected identically into the character prompt and the GM prompt — why: no divergence between what GM and characters know.
- The initial film answer is factual session context shared through the experience frame regardless of editorial frame activation; intro replay must preserve it — why: watching the project introduction does not mean watching the film.
- Character speech runtime is resolved by the session-scoped authorized RPC; orchestration uses uncached neutral styling on a bounded lookup failure, records its unavailable/timeout status without inventing a settings version, and retries next turn; every prompt compiler selects the character's own speaking field, and only delivered, validated states enter the GM log — why: optional styling must not silence characters or misrepresent authorized snapshots.
- Speech-state prosody is an environment-scoped deterministic TTS mapping, configured before incremental setup; auditions use isolated provider voices and Gradium emotional tags remain capability-gated off — why: audible character states without extra LLM calls, production changes or speculative vendor tags.
- Hands-free turn decisions stay in `src/services/handsFreeVoice.ts`: end-of-speech uses application timing; the approved barge-in target uses local acoustic candidates followed by recognized speech confirmation. STT providers supply signals and text, not turn decisions. Before changing capture or interruptions, follow [the latency plan, section 3](docs/plan_optimisation_latence_voice_to_voice.md#3-écoute-libre-et-interruptions--p2), including reversible candidate handling and the existing text strategy for rollback — why: fast reactions with consistent behaviour across providers.

- Nothing but the end of a turn may ask Deepgram to settle the sentence (`Finalize`) early: the one exception, the phrase asked for the memory search, waits `PHRASE_ASK_SILENCE_MS` (480 ms) — why: asked at 200 ms it split the sentence and a last short word came back empty (16 Dec 2026, `docs/constat_fins_de_phrases_coupees.md`). Until the reply is heard, the end of a sentence goes back to its turn, even one word (`continuesUnheardTurn`); this is not an interruption and does not follow `bargeInMinWords`.
- The session language is the player's choice on the welcome screen and never changes during a game: the character's reply (text and voice) always stays in it, French included (`languageContract.ts`, `serviceLanguageCode`). Listening follows the session language too: every provider receives `fr`, `en` or `de` (`sttLanguageRequest`), in the call and in the questionnaire. In « Langues », a regional form of the game's language (`en-GB`) is kept, `multi`, `auto` or `any` asks for the provider's detection (Deepgram `multi` with the hints `fr, en, de`), any other code is ignored. Speech in another language is never refused (no refusal message, the one of PR 546 stays removed): it is transcribed as well as the listening language allows, and answered in the session language — why: Ulrich (20 Dec 2026, after the December tests; replaces the open listening of 16 Dec). Detection lost short French words and wrote some in Arabic or Hebrew: 94 % of words found in `fr` against 87 % in `multi` (`docs/constat_fins_de_phrases_coupees.md`). In detection only, « D'accord » is hinted (`MULTI_REPLY_KEYTERMS`); do not hint « Ouais » — why: it damaged « Oui » and ordinary sentences (17 Dec 2026, same document).

- Souvenirs are indexed in French only: a session in another language searches with `RAG_MATCH_THRESHOLD` minus `OTHER_LANGUAGE_SIMILARITY_GAP` (`ragLocaleThreshold.ts`), the French value being the one set in the admin; re-measure with `npm run eval:language:souvenirs` after any change of index or embedding model — why: at the French threshold, English lost 43 % of the right souvenirs (31 Dec 2026, `docs/constat_trois_langues_20261231.md`).
- Character names are compared with `foldCharacterName` (« Léo » is the key `leo`), never with `toLowerCase` alone — why: Léo's sheet was refused at every turn until 31 Dec 2026.

- As soon as the character has spoken, its request ends with `PRIVATE_HEADER_REMINDER` (`maxAgent.ts`), a `system` message after the player's words; past replies stay without their private header. Check that a new character model accepts a final `system` message before switching — why: the model imitates its own header-less replies and dropped the header in 267 real replies out of 1079, which loses the speech state and holds the voice until the whole reply (19 Dec 2026, `docs/eval/entete_prive_20261219.md`).
- The sheets' hang-up marker `[END_CALL]` goes only through `src/services/endCallMarker.ts`: never spoken, shown, sent back to a model or exported, kept as `pipeline.end_call_signal`; it never ends the call (Romed's decision), and any other bracket in speech still fails closed — why: on 18 Dec 2026 it made the turn fail.

- Reply length per turn comes only from `src/services/speechPace.ts` (heard exchanges per character, `crescendoExchange`: delivered text or 2 s of voice before a cut, read from the unprojected receipts, the same threshold that joins the player's sentence when they cut an unheard reply (`joinUnheardPlayerTurn`) and words the private note of a cut reply — never record as delivered a word the output did not confirm; and the GM relationship state; a player's request to be told, read by `accountRequest.ts`, opens a developed account at any exchange unless the GM saw hostility, ending on a check that it answers them): announced in the output format and cut at a sentence end by `ResponseIntentParser`; how a character speaks stays in its sheet — why: a prompt-only opening rule did not hold (3 Dec 2026, session `dc977f76`).

- Director cinematics go through the pure state machine `src/services/cinematicTransition.ts`: the character's reply and the player's speech are never cut; a video decided while the player speaks waits for the next reply; player input is held from the announcement until the fade back, and the hands-free microphone is re-armed after the video — why: a cinematic is a breath in the conversation, not an interruption.
- GM speech guidance (`editor.speechGuidance`, default on) is filtered only by `src/services/gmSpeechGuidance.ts` when the character input is built, from the orchestration version pinned to the session: off withholds `gm_advice` (next_turn_guidance), the proposed speech state and covered topics, never handoff proposals, switch rules, memory, relationship, cinematics or end decisions; the GM keeps running and logs `speech_guidance` — why: A/B comparison of guided and natural replies without stopping the GM or mixing modes within a session.
- Film extracts need a concrete word shared by the question or the first two sentences of the reply (`extractAnchorText`) and the extract's own texts, a word few candidate extracts carry (`extractSpecificWordTest`: « homme », « porte » never link); selector confidence alone never links them and vague words don't count (`checkOverlayLink` with `requireSharedWord`); candidates are ranked by the question first (`extractRelevance`) — why: 5 Dec replay showed extracts on « à temps » ↔ « temps couvert »; 6 Dec call showed the abri extract after an hotel question (« laissé sous l'abri » at the end of the reply, « homme » shared).
- No film extract on a question about the character's feeling, or when the whole question only asks who a first name is (`extractQuestionBlock`, before any model call; a question that also asks to be told keeps them) — why: 6 Dec replay showed the shooting scene on a feeling and another man on « C'est qui Peter ».
- Overlay cinematics (`PRESENTATION: "overlay"`, default stays `interrupt`) are chosen by `src/services/overlayVideoSelector.ts` on the reply text, never from the post-reply GM decision, among videos the same director guards allow, with the same frequency counters; no answer, no media or not enough reply left in time means no video, and player input is never held — why: the GM only judges a reply once it was heard, too late to illustrate it. Lot 2: the selector needs a concrete link quoted from the reply (a first name or a shared theme alone is refused by `checkOverlayLink`), its deadline comes from the remaining speech (1.2–5 s), it alone sends `disable_reasoning` to `proxy-llm` (other callers' payloads unchanged), and turns kept free by the backoffice rules log `overlay_no_allowed_video` — why: the 19 Nov recette lost 20 selections out of 22 to a 2 s deadline and showed a video chosen on a first name.
- Once shown, an overlay cinematic plays to its end (`playsToEnd`, cinematics lot 1): the reply ending, inactivity, a new turn or the player speaking never close it; the microphone stays open and nothing is held; it closes on `video_ended` with a soft fade (opacity and sound, `fadeOutMs`, no pause), outcome `played_after_reply` when it outlived the reply; `cancel` (hang-up, end of session, change of character, leaving the call) and a media error still close it, and no new cinematic is selected while it plays (`overlay_cinematic_playing`). Film extracts keep closing with the reply — why: on 10 Dec 2026, 42 % of overlay cinematics were cut at the end of the reply, seen 70 % in median; Ulrich chose the video to the end, microphone open.
- Over an overlay cinematic, `ConversationScreen` shows the sentence the player is saying, at once, and a discreet « may speak » dot as soon as the character is silent (desktop and phone, hands free and push to talk); an older sentence, the character's name and its words are never written over the image — why: Ulrich (16 Dec 2026), the microphone was open but the player could neither see it nor read their own words.

- In « Mode test cinématiques » (`LIVE_TEST_MODE`, per environment, off by default) a cinematic or a film extract on screen (overlay showing or interrupt playing) can be rated 0-5 by one tap; each tap is appended to `cinematic_feedback` by `src/services/cinematicLiveRating.ts` and the latest per session and video wins when read back. An extract row carries `structured.nature = "extract"` and the admin never averages extracts with cinematics (`splitExtractRows`). A rating never reaches the character input, the Game Master or `conversation_log`, and never changes the cinematic state machine — why: test ratings must measure the experience without altering it (cinematics lot 2); extracts are part of the same experience (told moment lot 3, 17 Dec 2026). A video that left the screen without a score stays rateable during the call (`pending` / `rateLate`, the last shown first, a video on screen always first); that row has no position, `structured.late = true` and the sentences of the video's own turn, never those said since — why: Ulrich (18 Dec 2026), three extracts out of five went unrated for lack of time.
- The voice comment of « Mode test cinématiques » (`src/services/cinematicComment.ts`, lot 3) never stops the character: `conversationMicHold` only cuts the conversation microphone (hands-free torn down and re-armed, push-to-talk refused) and never abandons the turn being spoken; its dictation is a separate `useDictation` session opened only once the reply has ended (`replyBusy`), so two STT sessions never coexist; its text goes only to `cinematic_feedback` (comment or missed), never to the character input, the Game Master or `conversation_log`; a hang-up keeps what was dictated — why: Ulrich (10 Dec 2026) wants to comment any turn without breaking the scene.

- Cinematic feedback from the admin (`src/services/cinematicFeedbackBoard.ts`, cinematics lot 4) only appends `cinematic_feedback` rows with `source: 'admin'`: an after-the-call rating, comment or missed moment, or a validated structure that points at its original through `structured.source_id` — an original row is never updated; a model draft (proxy-llm, cost shown before, admin action only) stays in memory until a human validates it; one score per session × video, the latest wins live or after the call; nothing goes to Notion or a video sheet without Ulrich's explicit agreement — why: the « à refaire / à produire » lists must rest on human-validated feedback with the raw dictation kept.
- Cinematics as memory images (`src/services/cinematicMemoryLink.ts`, lot 3, `MEMORY_LINK` per environment, off by default, overlay only): a cinematic whose « Timeline » carries a souvenir sent to the character this turn is chosen first, by the code, without the selector; otherwise the selector keeps its concrete link; an ambiance is allowed on both paths only for a present emotion, on a cinematic marked ambiance (no souvenir or day, or the box ticked) that belongs to the character (named in « Personnages », never through « all », or one of its souvenirs). Fixed chronological guard: an anchored cinematic is never offered when its day (`cinematicFilmDay`) comes after the day told (best ranked dated souvenir of the character), an anchored one without a day only to the concrete link, never to an ambiance check. Every overlay journal line carries `memoryLink` (level, day told, refusals); ratings never enter — why: on 12 Dec 2026 half of the missed moments already had their video, and « Emma regard feu » was shown « bien plus tard » than the story; a wrong video is worse than none.
- « L'image suit le moment raconté » (`src/services/toldMoment.ts`, `TOLD_MOMENT` per environment, off by default, overlay only; replaces `MEMORY_LINK` while on): one model question per reply, shared by extracts and cinematics and in place of the extracts' own, names the moments told (two at most, with a quote found in the reply) among all the character's moments having a video. Extract of the moment first (film not seen, not shown yet, the extracts' own frequency and question rules kept), else its cinematic, else no video at all, ambiance included (lot 2, `generalImageReason`), with two exceptions (31 Dec 2026, too few cinematics): moments made only of « aujourd'hui » or « permanent » references keep general images possible, and `TOLD_MOMENT_FALLBACK` (per environment, off by default) allows them again after three exchanges without a cinematic; a failed recognition never does. Otherwise, only when the model answers that nothing is told (or under these exceptions) does the selector's choice count, among cinematics without souvenir or day, plus ticked ambiances on a present emotion; it is asked at the same time so nothing starts later. A recognition that fails (doubt, refused quote, late or unreadable answer, error) brings no general image either. The quote may skip one passage in the middle, both sides word for word in the reply and in order, five words in a row at least on one side (`quotedPassage`); anything invented is refused and journaled (`rejectedCue`). A shared word never decides; the day told (shorter spacing) is the day of the moment told. An extract chosen while an overlay cinematic is on screen waits for its end (`waitedExtractStart`), reserves nothing meanwhile, and is dropped if the player speaks, a new turn starts or the character changes. Moments are described by the video sheets and the souvenirs sent this turn: the RAG texts are readable by admins only, never open them to players nor fetch them in bulk — why: call 91d34773 (17 Dec 2026) showed one extract in 17 turns and six cinematics out of eight rated 0, chosen on a shared word or on souvenirs sent but not told; call c729cb8f (same day, switch on) showed five general images over told moments, rated 0, 0, 0, 5, 0.
- « Film pas vu : les extraits d'abord » (`src/services/unseenCinematicBalance.ts`, `UNSEEN_BALANCE` per environment, off by default): on the film-not-seen path with extracts on, a cinematic is held when the cinematics shown reach the extracts shown + `UNSEEN_CINEMATICS_AHEAD`, or within `UNSEEN_MIN_TURNS_AFTER_VIDEO` turns of any video; read by the director guard and the warming alike, never by the extracts, the choice of the video or the film-seen path — why: Ulrich (18 Dec 2026), too many cinematics, too early, for too few extracts.
- Cinematic warming (`src/services/cinematicPrewarm.ts`, souvenirs lot 4, `PRELOAD` per environment, off by default, overlay only) only fetches the stream lists and the first seconds of at most 3 candidate cinematics per turn (souvenirs sent to the character once its prompt is built, then the souvenir chosen or the selector's best candidates); it never attaches a source to the single cinematic element, never plays, never warms a film extract, an already played video or a turn the spacing keeps free; the turn journal carries `prewarm` — why: on 12 Dec 2026, 3 right choices out of 6 were dropped at the 2.5 s start deadline on a cold CDN load, while the element must stay the one authorised by « Commencer ».
- Overlay start (souvenirs lot 5): a later cinematic stops waiting for its 4 s start buffer `CINEMATIC_OVERLAY_PLAY_MARGIN_MS` before the 2.5 s overlay start deadline (`overlayStartBufferDeadline`, prop `startBufferDeadline` of `GumletVideoPlayer`) and plays with what it holds; the interrupt presentation keeps the 4 s cap; a dropped start logs `bufferedAheadS` — why: on 12 Dec 2026 (session 3e99cccb) 5 right choices out of 7 were dropped while the player still waited for a buffer its own deadline could not reach, warmed or not.
- Shorter spacing while a story continues (`src/services/cinematicRecountSpacing.ts`, souvenirs lot 5, `RECOUNT_SPACING` per environment, off by default): when the day told this turn (best ranked dated own souvenir) is the day told when the last cinematic was decided, or the next day, the spacing becomes `MIN_TURNS_BETWEEN_RECOUNT` (never longer than `MIN_TURNS_BETWEEN`, at least 1); the guard and the warming apply the same value; off or a day unknown → `MIN_TURNS_BETWEEN` exactly; a cancelled start gives back the day with the turn; the rules journal carries `recountSpacing` only when on — why: the rifle story of 12 Dec kept turn 4 free although its souvenir had a cinematic.

- The conversational questionnaire (`conversational-v2`) is saved to Notion progressively through `createConversationalNotionSync` (one call at a time, final validation last) and `sync-questionnaire` upserts by Session ID, never reopening a « Complété » row; `sessions.questionnaire_responses` is written only at the final validation, and the mapping writes only the columns of the cleaned « Questionnaire AVA » base (`questionnaireNotionProps.test.ts` lists them; « Langue » comes from `sessions.locale` read by the function, M8b) — why: abandoned questionnaires are kept without duplicate rows, and removed Notion columns are never written again.
- A questionnaire opened from a session with fewer than 2 player sentences belongs to the latest real conversation of the same anonymous user, invitation and environment (≤ 7 days); only the database decides (`questionnaire_conversation`, re-checked by `save_questionnaire_for_conversation`), and any failure keeps the current session — why: on 19 Dec 2026 a tester came back the next day and the answers went to a 2 s session.
- Questionnaire v2 scores: the model's inferred score (`conversationalScoreInference.ts`, `{score, confidence}`, proposed only at confidence ≥ 0.6) is always validated by the participant (✓, − / +, « je préfère ne pas noter » = null) and stored apart as `ai_score` (« … note IA »); a score said aloud takes precedence and is never re-inferred; quick choices carry the exact Notion option names (`normalizeQuickChoices`) — why: the proposal is right to one point only ~95 % of the time (bench 29 Nov), and corrections must stay measurable.
- Questions about the videos seen (`src/services/questionnaireVideoQuestions.ts`, `videoQuestions` 0–4 per environment, default 1) are planned in code, without a model, at the opening of the questionnaire; they replace the follow-up of the immersion step and the author's general video questions. No video seen: no question about videos, from the author's list or the model. A video is named only by Max/Emma and a detail of the closed list in `questionnaireVideoTexts.ts`, never by its title or description. `video_questions` is flattened into `follow_up` (`withVideoFollowUp`), the only shape Notion reads — why: titles reveal the story, and a tester was asked about videos they had not seen (30 Nov 2026).
- The GM post-turn belongs to the call, the passage lease to the request (`HandoffCoordinator`: `postTurnSignal` vs `signal`): a later turn never cancels a heard turn's post-turn, and its late result applies nothing to the newer turn — why: sharing the lease signal silently dropped memory and GM log whenever the player spoke again quickly.

- A correct password for a valid test invitation replaces the browser's previous access grant (`redeem_external_test_invitation`, one grant per anonymous browser); single-use binding, validity period and revocation still refuse — why: on 4 Dec 2026 a grant kept from a revoked link refused every new link's correct password.

- Conversation seats (`src/services/conversationSeats.ts`, Soleure lot 1) are decided only by the server (`acquire_conversation_seat`, one lock per environment): video only for a declared station (`?station=` code, SHA-256 in `concurrency_limits`, admin-only key) with a video place left, else voice, else busy; the browser never decides. Off by default; a failed seat check never blocks a call; a running conversation is never cut; `streaming-avatar-start` needs a video seat only while limits are on — why: Soleure needs 2 video + 10 voice without risking the call when the counter fails.
- One video room at a time (`docs/plan_video_2e_appel.md`): every call of an experience resolves its output with `resolveCallVideo`, but its room opens only once the previous one is closed (`callRoomGate.ts` in the browser, `_shared/previousAvatarSession.ts` on the server, conditional bind), else the call goes on in voice. Any new output dispose must be tracked by the gate. A character change during a call stays in voice. Each call writes one `call_video` event; the `sessions.streaming_avatar_*` columns describe the latest video call only, and the client never clears `streaming_avatar_session_id` (the server needs it to close the room). Video starts per 10 minutes: 3 for a player, 30 for the team (`admin_users`), station setting otherwise.
- Festival budget (`festival_budget`, Diffusion › Festival, Soleure lot 2): one SQL formula (`private.festival_cost`) serves both the screen and the video guard inside `acquire_conversation_seat` (« voix partout », daily video cap, 100 % of the envelope → voice, even with seat limits off). Per environment, never inherited from production; a failed budget check never blocks a call; ElevenLabs credits per character are written in SQL and must match `servicePlans.ts` (parity test) — why: two formulas would close video at another amount than the one shown.

<!-- LOVABLE:BEGIN -->
- Admin Markdown exports use a pure report formatter and a separate authorized paginated reader/download helper, with explicit missing-diagnostic warnings and no full prompt traces — why: exports remain testable and private without changing the conversation pipeline or conflating latency sources.
<!-- LOVABLE:END -->
