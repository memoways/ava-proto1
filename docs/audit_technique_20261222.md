# Audit technique d'Ava — lot A1 (lecture seule)

Réalisé le 21 décembre 2026 sur main `53f9150a`. Rapport demandé par Ulrich : [plan](plan_audit_technique_et_design_system_admin.md),
lot A1. **Aucun correctif, aucune migration, aucune écriture en base, aucune publication.** But : savoir si Ava tient
**20 conversations en même temps (2 vidéo + 18 voix)** et ce qu'il faut corriger avant.

Deux sources, toujours séparées :

- **[code]** lu dans le dépôt (code, migrations). Peut différer de l'état réel.
- **[en ligne]** lu ou éprouvé sur le projet Lovable Ava (`1265958d-…`) : requêtes SELECT par le MCP Lovable, un appel
  HTTP sans jeton, une requête d'en-têtes. Aucun secret lu.

## Résumé en une page

**Verdict : Ava ne tient pas encore 2 + 18 « par construction », et on ne sait pas si elle tient « en pratique ».**
Aucun essai de charge n'existe (lot A2). **Mise à jour du 21 décembre : l'essai A2 est fait, voir le [constat](constat_essai_de_charge_lot_a2.md) (tient à 10, F1 trouvé).** Le code est globalement sain côté nettoyage et relances ; ce qui manque, ce sont
des garde-fous et des mesures.

Ce qui va bien (vérifié) :

- Les fonctions payantes refusent un appel sans jeton **[en ligne]** : `proxy-llm`, `proxy-tts`, `proxy-stt-config`,
  `query-rag` répondent 401. La garde est donc active aujourd'hui, `GAME_SECURITY_ENFORCED` vaut bien `true` en effet.
- `embeddings` **n'est pas** lisible par tous en ligne, malgré les migrations **[en ligne]**. L'admin est cohérente :
  `admin_users` et `user_roles` ont les mêmes 5 comptes **[en ligne]**.
- Les fonctions SQL « SECURITY DEFINER » fixent leur `search_path` et se contrôlent elles-mêmes **[en ligne]**.
- Les écouteurs jamais retirés (`screenWakeLock.ts`, `conversationTraceOutbox.ts`) sont inoffensifs pour les joueurs.

Les trois constats **graves** :

1. **G1** — `proxy-stt-config` renvoie la clé Gamilab permanente à tout visiteur, même anonyme.
2. **G2** — `verify-public-access` accepte un nombre illimité d'essais (12 essais faux, 12 réponses 200) et le mot de
   passe n'est pas ce qui protège les fonctions payantes.
3. **G3** — quatre tables de mesure sont ouvertes en écriture à n'importe quel visiteur connecté, et un joueur peut
   modifier les lignes de coût ; la décision « vidéo → voix pour budget atteint » et les alertes en dépendent.

Pour 2 + 18, le point le plus important est **I1** : les places simultanées sont **éteintes** et leur réglage est **sous
18 voix** (prod : `voiceMax` 10 ; sandbox-ulrich : 6) **[en ligne]**. Ensuite viennent l'absence de délai maximum sur presque tous
les appels sortants (**I2**) et les appels de coût différés (**I4**). Les plafonds des forfaits sont presque tous
**inconnus** : voir « Capacité ».

Liste de lots à cocher : fin du document.

## Constats graves

### G1 — La clé Gamilab permanente part au navigateur
- **Preuve [code]** : `supabase/functions/proxy-stt-config/index.ts:17,24-25` renvoie `GAMILAB_API_KEY` sous le nom
  `gamilabPortalToken` ; le commentaire l. 19-21 le reconnaît (« replace it with an ephemeral token »). Rejouable :
  `sed -n 10,30p supabase/functions/proxy-stt-config/index.ts`.
- **[en ligne]** : sans jeton, la fonction répond 401. Mais un jeton anonyme (connexion anonyme du jeu) suffit : tout
  visiteur la reçoit. Je n'ai pas appelé la fonction avec un jeton (pas de lecture de secret).
- **Effet pour 20 joueurs** : la clé de l'abonnement est visible dans l'onglet réseau de chacun. Une fuite = usage et coût
  par un tiers, et un quota partagé avec les 20. Gamilab STT est inactif en production tant que Nicolas Goy ne l'a pas validé
  (CLAUDE.md) : l'exposition est réelle dès qu'un joueur appelle la fonction, quel que soit le moteur choisi.
- **Correction** : jeton éphémère côté serveur (si Gamilab en offre un), sinon proxy serveur ; en attendant, ne plus
  renvoyer la clé quand Gamilab STT n'est pas activé, puis changer la clé. **Taille : S** (retrait) à **M** (jeton).

### G2 — Mot de passe public : essais illimités, contrôle seulement dans l'interface
- **Preuve [en ligne]** : 12 POST successifs avec un mot de passe faux sur `verify-public-access` → 12 réponses 200
  `{"ok":false}`, aucun blocage ni délai. Rejouable : `for i in $(seq 12); do curl -s -o /dev/null -w "%{http_code} " -X POST
  -H 'content-type: application/json' -d "{\"password\":\"x$i\"}" https://iralfqlslqndgvexixis.supabase.co/functions/v1/verify-public-access; done`.
- **Preuve [code]** : `supabase/functions/verify-public-access/index.ts:36-84` (aucun compteur), empreinte SHA-256 sans sel
  (l. 61-73) ; `src/components/PublicAccessGate.tsx:15,39-43,66` : le déverrouillage est le drapeau
  `sessionStorage["ava:public-access:unlocked"]="1"`, forgeable ; aucune fonction payante n'en dépend.
- **Non vérifié en ligne** : l'emplacement de l'empreinte. Aucune ligne `public_access%` n'existe dans `admin_settings` (lue),
  l'empreinte est donc ailleurs ou la porte n'est pas configurée dans la base lue. À confirmer avec Ulrich.
- **Effet** : pour 20 joueurs invités, aucun (la porte filtre les curieux). Pour une diffusion publique, le mot de passe est
  contournable et ne protège pas le coût (LLM, voix).
- **Correction** : limite d'essais par IP et globale, délai croissant, hachage salé et lent, jeton signé par le serveur
  vérifié par les fonctions payantes. **Taille : M.**

### G3 — Tables de mesure ouvertes en écriture, coûts falsifiables, alertes déclenchables
- **Preuve [en ligne]** (SELECT sur `pg_policies`) : `INSERT … WITH CHECK (true)` pour `anon` et `authenticated` sur
  `audio_latencies`, `llm_usage`, `turn_latencies`, `openrouter_cost_error_logs` ; `UPDATE` sur `llm_usage` et
  `openrouter_cost_error_logs` pour toute ligne de moins de 2 h, **y compris celles d'un autre joueur**. Requête :
  `SELECT tablename, policyname, cmd, roles, qual, with_check FROM pg_policies WHERE schemaname='public' AND roles::text ~ 'anon'`.
  `session_summaries` **n'est plus** ouverte en ligne (fermée à l'admin), contrairement aux migrations du dépôt.
- **Preuve [en ligne]** : quatre déclencheurs `incident_alert_on_event` s'exécutent après chaque insertion sur
  `audio_latencies` (sans condition), `llm_usage`, `voice_error_events`, `voice_turn_events` ; ils appellent un calcul avec
  verrou par environnement (migration `20261219170000_incident_alerts_on_event.sql:98-149` **[code]**).
- **Effet pour 20 joueurs** : (a) un seul client peut remplir ces tables sans limite de taille ; (b) il peut fausser les
  coûts, dont dépend le seuil « budget atteint » qui bascule la vidéo en voix (`private.festival_days`,
  `20261215160000_festival_budget.sql:190-196` **[code]**) ; (c) lors d'une panne fournisseur, chaque ligne d'erreur lance un
  calcul lourd sous verrou (jusqu'à 2 s d'attente) pendant l'insertion, au pire moment (**[code]**, à mesurer en A2).
- **Correction** : modèle de `voice_turn_events` (propriétaire de la session, moins de 4 h) sur les quatre tables, retirer
  l'UPDATE anonyme, calculer le coût côté serveur, limiter la taille des champs libres ; déplacer le calcul d'alertes hors de
  l'insertion (une fois par minute et par environnement). **Taille : M.**

## Constats importants

### I1 — Places simultanées éteintes et sous-dimensionnées
- **Preuve [en ligne]** : `admin_settings.concurrency_limits` : prod `{enabled:false, videoMax:2, voiceMax:10}` ;
  sandbox-ulrich `{enabled:false, videoMax:2, voiceMax:6, stations:[1]}` ; aucune autre ligne. Requête :
  `SELECT environment_id, value FROM admin_settings WHERE key='concurrency_limits'`.
- **Preuve [code]** : défaut `enabled=false` (`20261214120000_conversation_seats.sql:42-62`) ; le client laisse passer si le
  serveur de places tombe (`src/services/conversationSeats.ts:227-251`).
- **Effet** : rien ne limite les vidéos à 2 (forfait Tavus à 3 vidéos, **non vérifié**) ni les voix. Allumé tel quel, le
  11e joueur voix serait refusé en prod.
- **Correction** : `enabled=true`, `videoMax=2`, `voiceMax≥18` (20 de marge) sur l'environnement d'essai, puis en prod sur
  décision d'Ulrich ; décider si l'échec doit rester « ouvert » pendant un événement public. **Taille : S.**

### I2 — Presque aucun appel sortant n'a de délai maximum
- **Preuve [code]** : délais seulement dans `proxy-llm/index.ts:48-81,158,201-211` et `_shared/ragServerTiming.ts:15,17`. Sans
  délai : `proxy-stt:29`, `proxy-stt-whisper:47`, `proxy-stt-gradium:25,76`, `proxy-stt-assemblyai:21`,
  `proxy-tts-cartesia:70`, `proxy-tts-fish:62`, `proxy-tts-inworld:71,138`, `proxy-tts:54,105`, `rewrite-query:59`,
  `summarize-session:88`, `sync-questionnaire:127,172,187`, `streaming-avatar-session` (81-1014).
- **Effet** : un fournisseur lent laisse les requêtes pendantes ; à 20 joueurs elles s'accumulent et le tour reste muet.
- **Correction** : `fetchWithTimeout` partagé dans `_shared/` (reprendre celui de `proxy-llm`) : 8 s jetons STT, 20-30 s TTS.
  **Taille : M.**

### I3 — Aucune relance serveur sur 429/5xx d'un fournisseur
- **Preuve [code]** : `proxy-tts*`, `proxy-stt*`, `proxy-llm/index.ts:225` renvoient l'erreur telle quelle ; seul
  `rewrite-query:76-84` échoue en douceur. Côté client, les relances sont bornées (`prd4Orchestrator.ts:624-687`, micro
  `handsFreeRecovery.ts`) : pas de boucle sans plafond.
- **Effet** : une limite de débit fournisseur à 20 joueurs coupe des tours. **À valider d'abord par A2.** **Taille : M.**

### I4 — Appels de coût différés par appel LLM
- **Preuve [code]** : `src/services/llmUsageTracker.ts:~190-400` : après chaque appel LLM, jusqu'à 3 appels `proxy-llm`
  (`get_generation_cost` à +15, +30, +60 s) et des minuteurs jamais annulés, pour tous les joueurs.
- **Effet** : 2 à 6 appels supplémentaires par tour, comptés dans le quota `proxy-llm` (60/min/joueur, **[code]**
  `20261215230000_team_avatar_start_quota.sql`) ; un joueur rapide s'en approche, un 429 peut toucher un vrai tour.
- **Correction** : un seul appel (+30 s), seulement pour les sessions admin/test, ou coût calculé côté serveur. **Taille : S à M.**

### I5 — Fragilité : un seul secret commande toute la protection
- **Preuve [code]** : `_shared/gameRequestGuard.ts:40` : si `GAME_SECURITY_ENFORCED !== 'true'`, 14 fonctions s'ouvrent ;
  `docs/lovable_phase1_activation_runbook.md:44` prévoit le retour à `false` en incident.
- **[en ligne]** : la garde est active aujourd'hui (401 sans jeton).
- **Effet** : un secret perdu ou remis à `false` ouvre STT, LLM, TTS et RAG aux anonymes, et `summarize-session` écrit avec la
  clé de service. **Correction** : protection active par défaut, désactivation explicite. **Taille : S.**

### I6 — Quotas par identité anonyme, créable à volonté
- **Preuve [code]** : clé `(user_id, bucket)` (`20260712165019_secure_public_game_sessions.sql:122-129`, `20261215230000_…:100-108`).
  Le plafond de connexions anonymes Supabase **n'est pas lisible** (hors dépôt, non vérifié).
- **Effet** : aucun pour les 20 joueurs ; un script qui crée des identités contourne tous les quotas (coût). **Correction :**
  plafond par IP et global par fonction, limite d'inscriptions anonymes, alerte de volume. **Taille : M.**

### I7 — Le journal de conversation est réécrit en entier à chaque tour
- **Preuve [code]** : `src/pages/IndexPRD4.tsx:2177-2180,2197,3317,3357` → `writeHandoffSnapshot` (`services/sessionHandoff.ts:~53-75`),
  UPDATE de `sessions.conversation_log` complet ; `summarizeSessionAsync` renvoie toute la conversation tous les 4 tours.
- **Effet** : volume en O(n²) sur une longue session, 2 à 3 écritures par tour et par joueur. À mesurer en A2.
  **Correction** : écrire le delta. **Taille : M à L** (touche la reprise de session).

### I8 — Lectures et écritures base nombreuses par tour
- **Preuve [code]** : `services/experienceOrchestration.ts:~445-480` (parole et profil d'état sans cache : 2 RPC/tour),
  `sessionConversationMemory.ts:~135-285` (mémoire + 2 reçus, jusqu'à 4 essais). Estimation : 8 à 12 écritures et 10 à 15
  requêtes par tour.
- **Effet** : ≈ 17 à 20 requêtes base par seconde à 20 joueurs (estimation, non mesurée). **Correction :** cache par session,
  regroupement des reçus. **Taille : S à M.**

### I9 — Calcul du budget vidéo lourd, sous le verrou des places
- **Preuve [code]** : `20261215160000_festival_budget.sql:233-266,364,376,405` : à chaque demande de siège vidéo, agrégation
  sur jusqu'à 92 jours (`llm_usage` joint à `sessions`) pendant que le verrou de l'environnement est tenu.
- **Effet** : démarrage vidéo plus lent avec la durée du festival, et blocage des demandes de siège voix. **Correction :**
  mettre le résultat en cache 30-60 s, hors verrou. **Taille : S à M.**

### I10 — En-têtes HTTP et CORS
- **Preuve [en ligne]** : une requête GET sur `https://www.experience.ou-est-ava.com/` renvoie `strict-transport-security`,
  `referrer-policy`, `x-content-type-options` ; **ni `content-security-policy` ni `x-frame-options`** (le site peut être mis en
  cadre par un tiers). Fonctions : `access-control-allow-origin: *` (**[en ligne]**, OPTIONS sur `proxy-llm`).
- **Preuve [code]** : 28 fonctions en CORS `*` ; seules `verify-public-access`, `redeem-test-invitation`,
  `manage-test-invitations` restreignent l'origine (`_shared/publicOrigins.ts`). La réponse 504 de `proxy-llm`
  (`index.ts:213-217`) n'a pas d'en-têtes CORS : le navigateur voit une erreur opaque et ne peut pas replier.
- **Correction** : en-têtes via l'hébergement Lovable si possible (à vérifier : Lovable seule chaîne), CORS restreint, CORS sur
  le 504. **Taille : S.**

### I11 — Erreurs internes et entrées non bornées
- **Preuve [code]** : corps d'erreur fournisseur renvoyé au navigateur (`proxy-tts:132`, `proxy-tts-cartesia:85`,
  `proxy-stt:49`, `query-rag:54,80,111,353`, `sync-questionnaire:135,180,196,204`…). Plafonds absents : texte TTS
  cartesia/inworld/gradium, `user_message` de `rewrite-query`, `match_count`/`retrieve_k` de `query-rag:219-220`, taille audio
  Whisper/Gradium, `voiceId` interpolé dans l'URL ElevenLabs (`proxy-tts:106`).
- **Effet** : coût et latence disproportionnés possibles par un joueur fautif ; fuite de messages fournisseur. Aucune clé vue
  dans les réponses lues. **Correction :** message générique + identifiant, plafonds, regex de `voiceId`. **Taille : M.**

### I12 — Mesure de la capacité vidéo et voix, côté fournisseurs : inconnue
Voir « Capacité ». Statut : **non vérifié**, à demander aux titulaires des comptes.

## À surveiller

- **S1 Admin dans deux tables.** `_shared/adminAuth.ts:49-54` lit `user_roles`, la base lit `admin_users`
  (`private.is_admin_member`). **[en ligne]** les 5 comptes concordent ; aucun mécanisme ne retire l'un quand on retire
  l'autre **[code]**. Correction : source unique. **M.**
- **S2 Dérive dépôt/base.** `embeddings` (« Public read access », migration `20260308104242:148`) et `session_summaries`
  (INSERT anonyme) sont ouvertes dans les migrations mais fermées en ligne. Les migrations ne disent plus la vérité : relire
  l'état réel avant toute correction. **S.**
- **S3 Droits d'exécution anonymes.** Cinq fonctions `SECURITY DEFINER` restent exécutables par `anon` en ligne
  (`pin_current_orchestration_version`, `publish_experience_orchestration_version`, `get_pinned_orchestration_runtime`,
  `get_character_runtime_readiness[_for_environment]`, plus `private.has_role`, `private.seed_new_sandbox_environment`) ;
  chacune exige `auth.uid()` ou l'admin à l'intérieur (corps lus **[en ligne]**). Pas de fuite attendue ; `REVOKE … FROM anon`
  par hygiène. **S.**
- **S4 Pas de purge.** Aucune rétention : `voice_turn_events` 31 Mo (13 544 lignes), `llm_usage` 12 Mo (28 962),
  `audio_latencies` 12 Mo (16 530) **[en ligne]**. Sans effet à court terme ; purge à 30/90 jours. **M.**
- **S5 Index.** Aucun index manquant sur les chemins chauds **[code]** ; `llm_usage` n'a pas d'`environment_id` (tout passe
  par la jointure `sessions`). À réobserver après A2. **S.**
- **S6 Dette.** `src/pages/IndexPRD4.tsx` 4 976 lignes (composant d'environ 4 640 lignes, 145 `useRef`, 28 `useEffect`) ;
  `tsconfig.app.json:25` `strict:false` : `tsc --strict` donne ≈ 100 erreurs ; 134 `as never` et 97 `as unknown as` cachent la
  dette. Les nettoyages d'effets du tour de parole sont corrects. **L.**
- **S7 `npm audit`** : 44 vulnérabilités (4 critiques, 23 hautes, 16 moyennes, 1 faible) ; critiques : `vite`, `vitest`,
  `tinypool`, `cross-spawn` (outils de développement) ; hautes directes : `react-router-dom`, `postcss`, `zod`,
  `@lovable.dev/mcp-js`. Correctifs proposés par npm. Le tri runtime/dev reste à faire au lot A6. `drizzle/` (`schema.ts`,
  `migrations`) est présent ; son usage est à confirmer en A6.
- **S8 Outbox de traces** sans plafond d'essais (`conversationTraceOutbox.ts:~402`), actif seulement pour les admins : aucun
  effet joueur. **S.**
- **S9 Écouteurs de module** (`screenWakeLock.ts`, `gameAuth.ts`, `outbox`) : installés une fois, jamais retirés ;
  inoffensifs. **Suspect écarté.**
- **S10 Autres** : fuite possible à l'ouverture d'AssemblyAI (`assemblyaiSTT.ts:~107`, rattrapée par `teardownSTT`) ;
  un `AudioContext` par ouverture du micro (`pcmCapture.ts`), limite iOS ; Gradium TTS = 1 jeton + 1 WebSocket par phrase
  (≈ 36 WebSocket simultanés à 18 voix) ; journaux verbeux de `proxy-llm:139` et `proxy-tts:103` ; quota consommé en parallèle
  de l'appel (`_shared/quotaOverlap.ts`) ; `streaming-avatar-session` à relire (`config` client, liste blanche).
- **S11 Fonctions d'administration** : le contrôle `requireAdmin` n'a été regardé que par échantillon (`describe-video`,
  `transcribe-video`, `import-gumlet-videos`, `update-notion-video`, `mcp` à relire).

## Capacité 2 + 18

Appels par joueur, d'après le code (**estimations par lecture, à mesurer en A2**), à 3 tours par minute en voix :

| Service | Par tour | Par minute (1 joueur) | Pour 20 joueurs / minute | Plafond en base ou forfait |
|---|---|---|---|---|
| `query-rag` | 1 (jusqu'à 4 avec préchargement) | 3 à 12 | 60 à 240 | 120/min/joueur (`consume_game_rate_limit`) ; OpenAI/Voyage : **inconnu** |
| `proxy-llm` (tour + GM) | 2 | 6 | 120 | 60/min/joueur ; OpenRouter : **inconnu** |
| `proxy-llm` (coût différé) | 1 à 3 par appel | 6 à 18 | 120 à 360 | compté dans les 60/min |
| `proxy-tts*` | 2 à 5 | 6 à 15 | 120 à 300 | 120/min/joueur ; ElevenLabs/Gradium : **inconnu** |
| jeton STT | 0 en mains libres (1 par ouverture du micro) | ≈ 1 | ≈ 20 | 30/min/joueur ; Deepgram : **inconnu** |
| `summarize-session` | 0,25 | 0,75 | 15 | 5 par 10 min/joueur (**à vérifier** : 1 résumé toutes les 4 tours à 3 tours/min dépasse 5/10 min si les tours sont rapides) |
| `streaming-avatar-start` | 1 par ouverture | — | 2 | 3 par 10 min/joueur ; Tavus 3 vidéos simultanées (forfait noté, **non revérifié**), Anam : **inconnu** |
| Base | 10 à 15 lectures, 8 à 12 écritures | 50 à 60 | 1 000 à 1 200 (17 à 20/s) | Taille de l'instance : **inconnue** |

Total attendu : 500 à 800 appels de fonctions par minute (8 à 13 par seconde). Chaque quota par joueur tient largement pour
un joueur honnête, **sauf** `summarize-session` à surveiller. Les plafonds des fournisseurs **ne sont pas vérifiables depuis
le dépôt**. À demander : Deepgram, ElevenLabs, Voyage, OpenAI et OpenRouter (compte et limites de débit) à Ulrich ; Tavus et Anam
(nombre de vidéos simultanées) à Ulrich ; Gamilab STT à Nicolas Goy ; taille de l'instance de base à la console Lovable Cloud.

## Latence

Source : [audit du 10 décembre](audit_latence_2026-12-10.md). Premier son médian : 2,80 s en voix seule (sandbox-ulrich,
219 tours, p90 3,72 s), 3,35 à 4,70 s avec Tavus, 3,85 s avec Anam. Production : aucun tour depuis le 26 octobre. Rien n'a
été remesuré ici.

Ce qui se dégraderait à 20 (hypothèses à mesurer en A2, pas ici) : la préparation avant le modèle (≈ 1 s, dont recherche de
souvenirs 0,83 s) dépend de la base et des fournisseurs de vecteurs ; les écritures concurrentes de `sessions` et le verrou
de places ; un 429 fournisseur sans relance ; les 36 WebSocket Gradium simultanés ; l'absence de délai maximum (une requête
lente bloque).

## Ce qui n'a pas pu être vérifié

- Valeur du secret `GAME_SECURITY_ENFORCED` : jamais lue ; son **effet** est prouvé (401).
- Plafond de connexions anonymes Supabase, taille de l'instance, conseils de sécurité Lovable (l'outil n'en fournit pas).
- Emplacement de l'empreinte du mot de passe public (aucune ligne `public_access%` dans `admin_settings`).
- Plafonds des forfaits fournisseurs (voir « Capacité »).
- Taille du bundle, `npm audit` runtime contre dev.

## Lots de correction à cocher par Ulrich

Un lot = un nouveau chat. Ordre du plan : A2 (essai de charge) avant ces corrections.

- [ ] **A3 Sécurité**
  - [ ] G1 : retirer la clé Gamilab de `proxy-stt-config`, jeton éphémère, puis changer la clé (S à M)
  - [ ] G2 : limite d'essais, hachage salé, jeton signé vérifié par les fonctions payantes (M)
  - [ ] G3 : RLS des quatre tables de mesure, UPDATE anonyme retiré, coût côté serveur, alertes hors insertion (M)
  - [ ] I5 : protection active par défaut (S)
  - [ ] I6 : plafond global par fonction et par IP, limite d'inscriptions anonymes (M)
  - [ ] I10/I11 : en-têtes, CORS restreint, erreurs génériques, plafonds d'entrée (S à M)
  - [ ] S1/S3 : une seule table d'admin, `REVOKE … FROM anon` (S à M)
- [ ] **A4 Tenue en charge**
  - [ ] I1 : places à `videoMax 2`, `voiceMax ≥ 18`, décision « échec ouvert » (S)
  - [ ] I2 : délai maximum sur tous les appels sortants (M)
  - [ ] I3 : relance unique et repli (M, après A2)
  - [ ] I4 : coût différé réduit (S à M)
  - [ ] I8/I9 : cache des lectures par tour, budget vidéo hors verrou (S à M)
  - [ ] I7 : journal en delta (M à L)
- [ ] **A5 Latence** (seulement si A2 montre une dégradation)
- [ ] **A6 Ménage**
  - [ ] S7 : `npm audit`, `drizzle/`, écrans et services morts (M)
  - [ ] S4 : purge des tables de mesure (M)
  - [ ] S6 : `strictNullChecks` puis découpe d'`IndexPRD4.tsx` (L, long terme)
