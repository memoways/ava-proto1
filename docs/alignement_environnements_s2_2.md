# S2-2 : environnements alignés sur sandbox-ulrich (8 décembre 2026)

**Fait le 8 décembre à 13:44 UTC** pour la production, sandbox-romed, sandbox-benoit et sandbox-julien, sans
publication Lovable (les réglages s'appliquent au prochain chargement de la page). Base Notion Caractères non touchée.

## Décisions d'Ulrich (8 décembre)
- Tout est aligné sur sandbox-ulrich, production comprise, newsletter comprise, identifiants des personnages par service
  compris, « pour pouvoir tester avec les mêmes réglages partout ».
- **Seules exceptions**, propres à chaque environnement : l'**état émotionnel** des personnages (radar,
  `state_profile`) et les **questions complémentaires** du questionnaire (`complementary`).
- Sortie : Ulrich a passé sandbox-ulrich sur « Avatar vidéo » pendant le lot (13:42 UTC) ; tout le monde l'a reçu.

## Ce qui a changé, en clair
- **Production (public)** : voix ElevenLabs, cadre bénévole, nouvelles consignes et modèle du Game Master, nouvelles
  fiches et phrases d'accueil, recherche de souvenirs élargie, extraits vidéo, cinématiques en superposition,
  questionnaire d'Ulrich, newsletter vers memoways.com, anglais et allemand en sandbox seulement. La sortie reste en
  avatar vidéo (Max : Tavus, Emma : Anam ; voix seule sur téléphone).
- **Benoît** : ses rugosités, la formulation de ses questions principales et ses réglages de cinématiques sont
  remplacés ; son état émotionnel et son brouillon d'orchestration sont gardés.
- **Romed** : bureau, avatar d'Emma, rugosité de Max et délais remplacés par ceux d'Ulrich.
- **Julien** : rattrape tout l'écart et reçoit sa copie des fiches.

## Vérifié
- Relu en base : aucun écart de réglage, fiches 2/2, personnages 4/4 (hors état), orchestration identique
  (nouvelles versions n° 20 production, 21 Romed, 22 Benoît, 23 Julien ; anciennes archivées) ; états émotionnels et
  questions complémentaires inchangés ; sandbox-ulrich non modifié.
- Écran « Comparer les environnements » (application locale, compte d'Ulrich, 14:45) : **1 différent** (questions
  complémentaires), 38 identiques, 14 « propres par nature » tous de même valeur.
- **Non vérifié** : aucun appel réel depuis l'alignement, ni en production ni chez un testeur.

## Non touché
Mot de passe public, plans de facturation, historiques de synchro, documents de l'atelier de parole, sessions,
télémétrie, invitations. Souvenirs, vidéos et règles sont déjà communs à tous. Les réglages que sandbox-ulrich hérite
de la production (dictée, dictionnaire, Inworld, validateur, contrôle du prompt) restent tels quels.

**Autre ressource propre à un environnement : les traductions.** sandbox-benoit contient 166 brouillons anglais créés
le 8 décembre à 13:28 UTC ; les autres environnements n'en ont aucun. Laissés tels quels (contenu en cours).

## À savoir
- Une synchronisation Notion lancée dans un environnement réécrit **ses** copies de fiches : il peut s'écarter.
- Emma n'a pas de visage Tavus : elle est sur Anam, partout.

## Retour arrière
- En base : ligne `admin_settings` `backup.s2_2_20261208` (production ; illisible par le public et les testeurs, la clé
  ne commençant pas par `ava_`), puis [script](retour_arriere_s2_2.sql). Essayé à blanc le 8 décembre (annulé par une
  erreur volontaire) : réglages redevenus identiques à la sauvegarde.
- Hors dépôt, sur le Mac d'Ulrich : `~/Documents/ava-sauvegardes/20261208-s2-2/` (`avant.json`, état à 13:43 UTC).

## Référence figée « état initial »
[reference_environnements/sandbox_ulrich_20261208.json](reference_environnements/sandbox_ulrich_20261208.json) :
une empreinte SHA-256 par champ (réglages effectifs, personnages, fiches, orchestration), **sans les valeurs** : le dépôt
est public. La copie complète des valeurs de sandbox-ulrich est dans la ligne `backup.s2_2_20261208`.

## Détail champ par champ (avant → après, écrit)

### `ava_character_sheet_compression`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Romed, Benoît, Julien | absent (défaut du code) | valeur d’Ulrich |

### `ava_device_services`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production | absent (défaut du code) | valeur d’Ulrich |
| desktop.output | Romed | "avatar" | "settings" |

### `ava_eval_notion_database_id`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production | absent (défaut du code) | valeur d’Ulrich |

### `ava_extract_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Julien | absent (défaut du code) | valeur d’Ulrich |

### `ava_gameplay_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| RAG_QUERY_FUSION | Production, Julien | absent | true |
| RAG_RETRIEVE_K | Production, Julien | 11 | 30 |
| VOICE_HANDS_FREE.endOfSpeechMs | Production | 900 | 850 |
| VOICE_HANDS_FREE.hesitationExtraMs | Production, Romed, Julien | 700 | 650 |
| VOICE_INCREMENTAL_OUTPUT | Production | true | false |
| VOICE_STREAMED_LLM | Production, Romed, Benoît, Julien | absent | true |
| VOICE_HANDS_FREE.endOfSpeechMs | Romed, Julien | 950 | 850 |
| VOICE_HANDS_FREE.endOfSpeechMs | Benoît | 800 | 850 |
| VOICE_HANDS_FREE.hesitationExtraMs | Benoît | 550 | 650 |

### `ava_llm_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| LLM_CHARACTER_PROVIDER.sort | Production, Romed, Benoît, Julien | absent | "latency" |
| LLM_MAX_TOKENS | Production, Julien | 360 | 700 |
| LLM_MODEL_GM | Production, Julien | "google/gemini-2.5-flash" | "openai/gpt-5.6-luna" |
| LLM_CHARACTER_PROVIDER | Romed, Benoît | null | absent |

### `ava_locale_services`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Romed, Benoît, Julien | absent (défaut du code) | valeur d’Ulrich |

### `ava_locale_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Julien | absent (défaut du code) | valeur d’Ulrich |

### `ava_newsletter_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Romed, Benoît, Julien | absent (défaut du code) | valeur d’Ulrich |

### `ava_questionnaire_questions`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production, Romed, Julien | absent (défaut du code) | valeur d’Ulrich |
| questions.characters | Benoît | autre formulation | formulation d’Ulrich |
| questions.immersion | Benoît | autre formulation | formulation d’Ulrich |
| questions.start_role | Benoît | autre formulation | formulation d’Ulrich |
| questions.technical | Benoît | autre formulation | formulation d’Ulrich |

### `ava_speech_performance`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| pacing.emma.ceiling | Production, Romed, Benoît, Julien | absent | 1 |
| pacing.emma.flares | Production, Romed, Benoît, Julien | absent | "full" |
| pacing.emma.ramp | Production, Romed, Benoît, Julien | absent | true |
| pacing.emma.window | Production, Romed, Benoît, Julien | absent | 4 |
| pacing.max.ceiling | Production, Romed, Benoît, Julien | absent | 1 |
| pacing.max.flares | Production, Romed, Benoît, Julien | absent | "never" |
| pacing.max.ramp | Production, Romed, Benoît, Julien | absent | true |
| pacing.max.window | Production, Romed, Benoît, Julien | absent | 8 |
| version | Production, Romed, Benoît, Julien | "2026-10-25T11:39:32.000Z" | "2026-12-04T07:08:53.651Z" |

### `ava_streaming_avatar_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| anam.avatarId | Production | "" | identifiant |
| anam.directorNotes.expressivity | Production, Romed | 0.4 | 0.2 |
| anam.lipSync.mode | Production, Romed | "initial" | "browser" |
| anam.speakingCue | Production, Romed | "sad" | "distressed" |
| anam.streamedLlm | Production, Julien | absent | false |
| anam.voiceGenerationOptions.elevenLabs.model | Production, Romed | "eleven_flash_v2_5" | "eleven_v4_turbo" |
| anam.voiceId | Production | "" | identifiant |
| characterLinks | Production, Julien | {} | absent |
| characterLinks.emma.avatarId | Production, Julien | absent | identifiant |
| characterLinks.emma.provider | Production, Julien | absent | "anam" |
| characterLinks.emma.voiceId | Production, Julien | absent | identifiant |
| characterLinks.max.provider | Production, Julien | absent | "tavus" |
| heygen.avatarId | Production, Romed | identifiant | identifiant |
| heygen.quality | Production, Romed | "medium" | "high" |
| lemonslice.agentId | Production, Romed | "" | identifiant |
| lemonslice.agentImageUrl | Production, Romed | "" | identifiant |
| lemonslice.editImage | Production, Romed | "default" | "on" |
| lemonslice.editImageVariant | Production, Romed | "bust" | "standing" |
| tavus.characters.max | Production, Julien | {} | absent |
| tavus.characters.max.faceId | Production, Julien | absent | identifiant |
| tavus.replicaId | Production, Romed | identifiant | identifiant |
| tavus.streamedLlm | Production | false | true |
| activeProvider | Romed, Julien | "anam" | "tavus" |
| characterLinks.emma.avatarId | Romed | identifiant | identifiant |
| characterLinks.max.provider | Romed | "anam" | "tavus" |
| tavus.listeningEmotion | Romed | "sadness" | "neutral" |
| tavus.streamedLlm | Julien | absent | true |

### `ava_tts_active_provider`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| provider | Production | "gradium" | "elevenlabs" |

### `ava_tts_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| modelId | Production | "eleven_multilingual_v2" | "eleven_v4_turbo" |
| similarityBoost | Production | 0.7 | 0.8 |
| speed | Production | 0.88 | 1 |
| stability | Production | 0.45 | 0.38 |
| style | Production | 0.35 | 0.38 |

### `ava_tts_settings_fish`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| (toute la clé) | Production | absent (défaut du code) | valeur d’Ulrich |

### `ava_tts_settings_gradium`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| streamingEnabled | Production | true | false |

### `ava_video_trigger_settings`

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| MIN_EXTRACTS_BEFORE_CINEMATIC | Production, Julien | absent | 2 |
| MIN_TURNS_BEFORE_FIRST | Production | 3 | 2 |
| MUTE_CINEMATICS_ON_SMARTPHONE | Production, Romed, Julien | absent | true |
| OVERLAY_CUE_ALIGNED | Production, Romed, Benoît, Julien | absent | true |
| OVERLAY_VIDEO_GAIN_DB | Production, Julien | absent | -15 |
| PRESENTATION | Production, Julien | absent | "overlay" |
| SMARTPHONE_PAN_START | Production, Romed, Julien | absent | 0.5 |
| SMARTPHONE_VIDEO_MODE | Production, Romed, Julien | absent | "current" |
| MIN_TURNS_BEFORE_FIRST | Romed, Julien | 4 | 2 |
| MIN_TURNS_BETWEEN | Romed, Julien | 4 | 3 |
| MIN_TURNS_BETWEEN | Benoît | 2 | 3 |
| MUTE_CINEMATICS_ON_SMARTPHONE | Benoît | false | true |
| SMARTPHONE_VIDEO_MODE | Benoît | "portrait" | "current" |

### Personnages (`character_runtime_profiles`)

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| ava : prompt_validated | Romed, Benoît | false | true |
| ava : rag_validated | Romed, Benoît | false | true |
| emma : opening_line | Production, Romed, Benoît, Julien | autre formulation | formulation d’Ulrich |
| emma : portrait_url | Production, Romed, Benoît, Julien | autre image | image d’Ulrich |
| emma : tts_provider | Production | "gradium" | "elevenlabs" |
| emma : tts_voice_id | Production | identifiant | identifiant |
| emma : rugosite | Benoît | 0 | 2 |
| max : opening_line | Production, Romed, Benoît, Julien | autre formulation | formulation d’Ulrich |
| max : tts_provider | Production | "gradium" | "elevenlabs" |
| max : tts_voice_id | Production | identifiant | identifiant |
| max : rugosite | Romed | 2 | 3 |

### Fiches en base (`character_prompts`, Notion non touché)

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| Max : dynamique_conversation | Production | 7756 signes | 8373 signes (texte différent) |
| Max : identite_fondamentale | Production | 4033 signes | 2965 signes (texte différent) |
| Max : situation_summary | Production | 847 signes | 846 signes (texte différent) |
| Max : sujets_sensibles | Production | 4983 signes | 5042 signes (texte différent) |
| Max : dynamique_conversation | Romed, Benoît | 7976 signes | 8373 signes (texte différent) |
| Max : (copie entière) | Julien | absente (hérite de la production) | copie d’Ulrich |
| Emma : dynamique_conversation | Production | 8581 signes | 8556 signes (texte différent) |
| Emma : identite_fondamentale | Production | 4189 signes | 3306 signes (texte différent) |
| Emma : situation_summary | Production | 922 signes | 938 signes (texte différent) |
| Emma : sujets_sensibles | Production | 4789 signes | 4872 signes (texte différent) |
| Emma : (copie entière) | Julien | absente (hérite de la production) | copie d’Ulrich |

### Orchestration publiée (nouvelle version, l’ancienne est archivée)

| Champ | Environnement | Avant | Après |
|---|---|---|---|
| texte des consignes du Game Master | Production | version 8, 10415 signes | copie de la version 16, 14438 signes |
| editor.characterTimeCues | Production, Julien | absent | true |
| editor.gmMode | Production, Romed, Benoît, Julien | absent | "full" |
| editor.priorities | Production, Romed, Benoît, Julien | ["narrative_continuity", "player_engagement", "safety", "pace"] | absent |
| editor.priorityLevels.narrative_continuity | Production, Romed, Benoît, Julien | absent | 3 |
| editor.priorityLevels.pace | Production, Romed, Benoît, Julien | absent | 2 |
| editor.priorityLevels.player_engagement | Production, Romed, Benoît, Julien | absent | 2 |
| editor.priorityLevels.safety | Production, Romed, Benoît, Julien | absent | 2 |
| frame.enabled | Production, Julien | false | true |
| handoffTarget | Production, Julien | "either" | absent |
| schemaVersion | Production, Romed, Benoît, Julien | 1 | 2 |
| texte des consignes du Game Master | Romed | version 18, 14137 signes | copie de la version 16, 14438 signes |
| editor.speechGuidance | Romed, Benoît | true | absent |
| maximumHandoffsPerSession | Romed, Benoît | 1 | 8 |
| texte des consignes du Game Master | Benoît | version 19, 14137 signes | copie de la version 16, 14438 signes |
| texte des consignes du Game Master | Julien | version 9, 10415 signes | copie de la version 16, 14438 signes |
