# Inventaire des réglages de l'admin

23 décembre 2026, relevé dans le code à partir de `81b6eac1`. Aucun fichier de `src/` n'a été modifié.

**But** : ne perdre aucun réglage pendant la refonte. Chaque réglage actuel a ici sa clé, sa portée, sa façon de
s'enregistrer et sa nouvelle place dans la [maquette V4](maquettes/admin_v4.html). Version lisible par une machine :
[inventaire_reglages_admin.json](inventaire_reglages_admin.json) ; elle servira au test du lot 1 qui échoue si un réglage
disparaît. Boutons, filtres, tableaux et graphiques : [inventaire des fonctions](inventaire_fonctions_admin.md).
[Plan](plan_admin_v2.md).

**495 réglages**, 401 autres blocs (listes, graphiques, boutons, messages), 48 clés d'enregistrement.

| Niveau d'affichage | Réglages |
|---|---|
| Essentiel | 65 |
| Fin | 211 |
| Expert | 207 |
| Test | 12 |

| Portée | Réglages |
|---|---|
| environnement | 381 |
| bac à sable seulement | 43 |
| commune à tous | 69 |
| production seulement | 1 |
| ce navigateur | 1 |

| Enregistrement | Réglages |
|---|---|
| brouillon | 449 |
| version à publier | 25 |
| tout de suite | 21 |

« Brouillon » : rien ne part avant « Enregistrer ». « Tout de suite » : effet immédiat. « Version à publier » (Game Master) : le
brouillon est enregistré à part, le jeu ne change qu'à la publication. « Version contrôlée » : l'enregistrement est refusé si
quelqu'un a changé la même chose entre-temps ; c'est le cas pour deux clés seulement, `ava_speech_performance` et
`speech_workshop_documents`.

« Environnement » : chaque bac à sable a sa valeur. Tant qu'il n'a rien enregistré, il suit la production : un changement en
production le touche donc aussi.

Les 495 réglages correspondent à 487 champs différents : quelques champs s'affichent à deux endroits.

## Ce qui est vérifié, et ce qui ne l'est pas

- **Vérifié dans le code** : chaque ligne renvoie au fichier et à la ligne où le réglage est affiché ou lu.
- **Comparé par programme** : les champs des 27 objets de réglages typés dans `src/services/` ont tous une entrée, sauf deux
  compteurs techniques (`version` de `ava_speech_performance`, `settingsVersion` de Gradium). Les champs du Game Master, des
  profils de personnages et des tables (invitations, forfaits, traductions…) ont été relevés à la lecture, sans cette comparaison.
- **Vérifié dans la maquette, par programme** : les 493 réglages y sont, et la recherche mène à chacun. Le reste des
  écrans est contrôlé à part, fonction par fonction : [inventaire des fonctions](inventaire_fonctions_admin.md).
- **Déplacés le 23 décembre, clés inchangées** : les réglages qui décrivent le personnage passent de Game Master et d'Appel & rythme à
  Personnages. `activeCharacters` n'a plus de commande à l'écran : l'interrupteur « Actif » de Personnages le remplace, et sa valeur
  reste en base ([pourquoi](plan_mecanique_game_master.md)).
- **Jugement, à valider** : le niveau (Essentiel, Fin, Expert, Test) de chaque réglage.
- **Non vérifié** : les valeurs réellement en base (celles du fichier JSON sont les défauts du code) ; les règles d'accès de
  la base ; ⚠ la façon dont s'enregistrent 18 des 31 réglages sans écran ; `LatencyDashboard.tsx` et
  `AvatarVideoDiagnostics.tsx`, lus en diagonale (pages de mesures).

Points de l'exploration levés ici : `CharacterStateHistory.tsx` n'a aucun réglage, c'est un graphique dans Parties. « Publique »
est refusée à une langue tant qu'un texte d'écran n'est pas validé, sauf si elle est déjà publique
(`src/components/admin/LocalesTab.tsx:200`) : une langue publique n'est donc jamais refermée toute seule. La contrainte
`active_character IN ('max', 'emma')` existe bien dans les migrations (`20260807105612`, `20260807120000`), et aucune
migration suivante ne la retire : Ava et Léo ne peuvent pas être appelés sans une nouvelle migration.

## Un même objet, plusieurs pages

Ces clés sont enregistrées en un seul objet et modifiées depuis plusieurs pages. C'est le premier risque de la refonte :
chaque page doit relire l'objet, changer seulement ses champs, puis écrire l'objet complet **par la fonction d'enregistrement
propre à cette clé** (`adminSettingsRow`, lot 1). `festival_budget` s'y ajoutera : « Voix partout » sera dans le Cockpit et dans
Festival.

| Clé | Réglages | Pages |
|---|---|---|
| `ava_speech_performance` | 12 | Personnages, Essais voix & mémoire, Modèles & mémoire |
| `ava_streaming_avatar_settings` | 107 | Personnages, Avatars vidéo |
| `ava_gameplay_settings` | 35 | Personnages, Appel & rythme, Modes de test, Modèles & mémoire |
| `experience_orchestration_versions` | 25 | Personnages, Game Master |
| `ava_newsletter_settings` | 2 | Appel & rythme, Modèles & mémoire |
| `ava_video_trigger_settings` | 21 | Cinématiques & extraits, Modes de test, Modèles & mémoire |
| `ava_tts_settings` | 11 | Voix & écoute, Modèles & mémoire |
| `ava_tts_settings_inworld` | 6 | Voix & écoute, Modèles & mémoire |
| `ava_tts_settings_gradium` | 14 | Voix & écoute, Modèles & mémoire |

## Pièges à connaître avant de coder

### Portée : ce qui touche aussi la production

- **Avatars** : enregistrer depuis un bac à sable écrit deux lignes. Les identifiants et le modèle de visage Anam vont sur la
  production, le reste dans l'environnement ouvert (`src/services/streamingAvatar/settings.ts:203`, `avatarIdentity.ts:27`).
  Le service vidéo de chaque personnage, lui, reste propre à l'environnement (`avatarIdentity.ts:84`).
- **Traductions** : communes à tous (`src/services/locale/translations.ts:40`). Seule l'ouverture d'une langue est propre à
  chaque environnement.
- **Catalogue vidéo** : commun à tous, et écrit aussi dans Notion (`videoTriggerService.ts:46`, fonction
  `update-notion-video`).
- **Forfaits des coûts** : toujours écrits sur la production, même ligne modifiable dans trois pages
  (`servicePlanStore.ts:11`). **Mot de passe du site** : toujours en production (`Admin.tsx:899`). **Index des souvenirs** :
  commun à tous (`RAGConfigTab.tsx:318`).
- **Quatre clés ont leur propre façon de s'enregistrer**, à ne jamais remplacer par l'enregistrement ordinaire :
  `ava_streaming_avatar_settings` (deux lignes, voir plus haut), `ava_speech_performance` (refusée en production, version
  contrôlée), `ava_tts_character_voices` (`src/services/tts/characterVoices.ts:66`) et `billing.service_plans`, toujours écrites
  en production.
- **Tempérament vocal et rendu par état** : bac à sable seulement, refusés en production
  (`src/services/tts/speechPerformanceSettings.ts:44`).

### Enregistrement : ce qui peut écraser ou surprendre

- **L'admin et le jeu ne lisent pas pareil.** L'admin complète un bac à sable avec la production, champ par champ
  (`environmentContext.ts:176`) ; le jeu prend la ligne du bac à sable entière (`experienceSettings.ts:120`). Un champ absent
  peut donc s'afficher avec la valeur de production et valoir le défaut dans le jeu. **Toujours écrire l'objet complet.**
- Un premier enregistrement dans un bac à sable y fige tous les champs, même non touchés (`environmentContext.ts:205`).
- **« Enregistrer le profil »** d'un personnage écrit jusqu'à quatre endroits, sans retour en arrière si l'un échoue
  (`CharacterRuntimeSettingsTab.tsx:191`).
- **Brouillon du Game Master sans contrôle** : deux personnes sur le même brouillon s'écrasent sans message. Si le brouillon a été
  publié ou archivé entre-temps, rien n'est modifié et aucune erreur ne remonte (`experienceOrchestration.ts:187`). Déduit du
  code, non essayé.
- **Effacements sans confirmation** : « Valeurs par défaut » des cinématiques, des extraits (`ExtractRules.tsx:58`) et des voix sauf
  Gradium (`TTSConfigTab.tsx:424`),
  « Reset Deepgram » (`src/services/stt/settings.ts:86`), « Réinitialiser » des modèles (`LLMConfigTab.tsx:172`) et du
  validateur (`AntiHallucinationValidatorTab.tsx:129`).
- **Effet immédiat au milieu d'une page de brouillons** : « Voix partout » (`FestivalTab.tsx:137`), « Moteur de repli »
  (`DevicesTab.tsx:147`). La maquette les signale.
- **Ouvrir la page des modèles peut écrire en base** (`settingsService.ts:388`). Le nouvel admin lira sans écrire.
- Un changement de voix ou d'écoute est copié dans le navigateur avant l'enregistrement : le jeu ouvert dans ce navigateur
  peut jouer un brouillon (`TTSConfigTab.tsx:173`, `STTConfigTab.tsx:117`).
- **Réglages GM** affiche deux barres d'enregistrement (`GameMasterSettingsTab.tsx:249` et `:747`), et corrige les textes à
  chaque frappe : espaces de fin supprimés, délai ramené à 3000 (`experienceOrchestration.ts:138`). Déduit du code, non essayé.
- Confirmations du navigateur bloquées dans l'aperçu intégré : `QuestionnairesTab.tsx:182`, `RAGConfigTab.tsx:185` et `:204`,
  `EvalJudgeTab.tsx:319`, `VideoTriggersEditor.tsx:233`, `:274`, `:282` et `:291`.

### Affichage : ce qui dit autre chose que la réalité

- Son des cinématiques : l'aide annonce −15 dB, le code part de −24 dB (`CinematicRules.tsx:222`, `cinematicTransition.ts:326`).
- Départ du panoramique : enregistré de 0 à 1, affiché en % (`CinematicRules.tsx:284`).
- Gemini 2.5 Pro est proposé pour les personnages, mais remplacé sans message par GPT-5.6 Luna (pas pour le Game Master) ; Top P est plafonné à 0,9 alors que le curseur va à 1
  (`settingsService.ts:295`).
- Un tarif du festival vidé reprend la valeur du code, pas zéro (`FestivalTab.tsx:162`).
- Avec Nuance, l'attente de connexion vaut au moins 35 s, quel que soit le réglage (`streamingAvatar/settings.ts:66`).
- La fenêtre de traduction du questionnaire dit que le texte reste dans le navigateur
  (`ConversationalQuestionnairesPanel.tsx:308`) ; il est enregistré pour l'équipe et dans Notion (ligne 215).
- Une synchronisation Notion écrase les corrections faites dans la fiche (`CharacterPromptEditorPanel.tsx:257`).
- **La comparaison d'environnements ne lit qu'une soixantaine de champs** (`environmentComparison.ts`). Elle ignore notamment le
  rythme de parole, la plupart des mains libres, les seuils de la mémoire, Top P, les longueurs du Game Master, les réglages fins
  de voix, d'écoute et d'avatars, et cinq réglages de cinématiques et d'extraits. **« Aucun écart avec la production » serait
  faux** tant qu'elle n'est pas étendue. Sa référence est aujourd'hui `sandbox-ulrich` (`environmentReference.ts:14`).

### 31 réglages sans écran

- **18 changent le jeu** : les 3 champs de relance du questionnaire ; `RAG_SUMMARY_EVERY_N_TURNS` ; `AMBIANCE_LINK` (seulement si les
  deux autres modes sont coupés) ; format, langue, lecture des nombres et graine d'ElevenLabs (changés seulement par les réglages
  tout prêts) ; voix de départ d'Inworld et de Gradium ; les 5 valeurs de départ de Gradium ; `gradiumPausesEnabled` (bac à sable) ;
  l'adresse d'inscription à la lettre d'information.
- **13 sont sans effet** : 9 textes de `ava_max_prompt_control_settings`, `RAG_QUERY_REWRITE_ENABLED`, `RAG_EMBEDDING_PROVIDER`,
  `VIDEO_PLACEHOLDER_DURATION`, `gradiumTagsEnabled`.

Ils apparaissent en lecture seule dans Modèles & mémoire. Une page refaite doit les garder dans l'objet qu'elle enregistre, même
sans les montrer. S'y ajoute l'ancienne voix saisie à la main d'un appareil (`legacyVoiceId`), encore jouée si elle existe : l'écran
permet seulement de l'enlever. Les 3 champs de l'ancien validateur se modifient encore, mais le jeu ne l'appelle plus.

### Max et Emma écrits en dur

Relevé du 23 décembre ; fait pour le nouvel admin le 24 ([ce qui reste à Max et Emma](plan_admin_v2.md#étape-6--ava-et-léo-ce-quelle-a-livré)).
À ouvrir aux quatre personnages, inactifs pour Ava et Léo : `deviceServices.ts:46`, `locale/services.ts:35`, `locale/avatars.ts:33`,
`finishLanguage.ts:33`, `effectiveVoice.ts:23`, `experienceOrchestration.ts:404`, `evalJudgeScoring.ts:106`, et les écrans
`CharacterLinesPanel.tsx:26`, `GameMasterConfigTab.tsx:71`, `CharacterRuntimeSettingsTab.tsx:260,378,400`, `TTSConfigTab.tsx:58`,
`SpeechIntentWorkshop.tsx:23`, `SpeechAuditionBench.tsx:101`, `GameMasterSettingsTab.tsx:705`, `VideoDecisionsTab.tsx:43`,
`SessionsTab.tsx:89`, `QuestionnairesTab.tsx:388` (appelle « Emma » tout ce qui n'est pas Max), `EvalLeversPanel.tsx:121`. Côté
serveur : `_shared/streamingAvatarRequest.ts:624` (Anam), à laisser au chantier d'activation.

Tant que l'extension n'est pas publiée, l'admin en ligne efface toute voix d'Ava ou Léo à chaque enregistrement d'Appareils
(`deviceServices.ts:88`) : ne rien préparer pour eux avant.

Déjà prêts pour quatre : Identifiants, Tavus, fiche, synchronisation Notion, cartes de Réglages personnages.

## Où est passé chaque onglet

| Onglet actuel | Groupe actuel | Nouvelle place |
|---|---|---|
| `Mode d'emploi` | 👤 Mon compte | Mode d'emploi › Guide |
| `Invitations de test` | 👤 Mon compte | Accès & invitations › Accès |
| `Comment ça marche` | 👤 Mon compte | Mode d'emploi › Schéma d'un appel |
| `Sessions` | 📊 Données | Parties › Parties |
| `Questionnaires` | 📊 Données | Questionnaires › Réponses |
| `Sync Notion` | 📚 Contenu Notion | Personnages › Synchro Notion |
| `Vidéos` | 📚 Contenu Notion | Cinématiques & extraits › Vidéos AVA |
| `Embeddings` | 📚 Contenu Notion | Modèles & mémoire › Fragments |
| `Éditeur personnage` | 🎭 Personnages | Personnages › Fiches |
| `Identifiants` | 🎭 Personnages | Personnages › Identifiants |
| `Orchestration` | 💬 Conversation | Appel & rythme › Appel |
| `Réglages personnages` | 💬 Conversation | Personnages › Réglages |
| `Réglages GM` | 💬 Conversation | Game Master › Game Master |
| `Réglages des voix` | 💬 Conversation | Essais voix & mémoire › Voix |
| `Cinématiques` | 🎬 Vidéo | Cinématiques & extraits › Cinématiques |
| `Extraits` | 🎬 Vidéo | Cinématiques & extraits › Extraits |
| `Décisions vidéo` | 🎬 Vidéo | Décisions vidéo › Décisions |
| `Importation vidéo` | 🎬 Vidéo | Cinématiques & extraits › Importer |
| `Appareils` | 📡 Diffusion | Appareils › Appareils |
| `Festival` | 📡 Diffusion | Festival & places › Festival |
| `Langues` | 📡 Diffusion | Langues › Publier |
| `Comparer les environnements` | 📡 Diffusion | Comparer les environnements › Comparer |
| `Alertes` | 📈 Qualité | Alertes & latences › Alertes |
| `Latence & blocage` | 📈 Qualité | Alertes & latences › Latence & blocage |
| `Latences PostHog` | 📈 Qualité | Alertes & latences › Latences PostHog |
| `Laboratoire RAG` | 📈 Qualité | Essais voix & mémoire › Mémoire |
| `LLM as judge` | 📈 Qualité | Traces & notation › Notation |
| `Traces Max` | 📈 Qualité | Traces & notation › Traces |
| `STT Config` | 🔧 Technique avancée | Voix & écoute › Écoute |
| `RAG Config` | 🔧 Technique avancée | Modèles & mémoire › Mémoire |
| `LLM Config` | 🔧 Technique avancée | Modèles & mémoire › Modèles |
| `TTS Config` | 🔧 Technique avancée | Voix & écoute › Voix |
| `Streaming Avatar Config` | 🔧 Technique avancée | Avatars vidéo › Avatars |
| `Consommation LLM` | 🔧 Technique avancée | Coûts › Modèles (LLM) |
| `Consommation Voix` | 🔧 Technique avancée | Coûts › Voix |
| `Consommation Streaming Avatar` | 🔧 Technique avancée | Coûts › Avatars vidéo |
| `Validateur` | 🗄️ Legacy | Mode d'emploi › Ancien validateur |
| `Métriques hallu.` | 🗄️ Legacy | Mode d'emploi › Anciennes mesures |

## Tous les réglages, par page

Colonnes : **nom prévu** (nom actuel entre parenthèses s'il change), niveau, clé et champ, portée, enregistrement, répété pour, fichier
d'origine. ⚠ = point non vérifié.

### Personnages (85 réglages, 48 autres blocs)

**Réglages**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Actif, le joueur peut l'appeler ({personnage} actif dans l'expérience) | Essentiel | `character_runtime_profiles` › `enabled` | environnement | brouillon | 4 personnages | components/GameMasterConfigTab.tsx:419 |
| Phrase d'accueil (Accueil de {personnage}) | Essentiel | `character_runtime_profiles` › `opening_line` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:296 |
| Portrait (Sélectionner portrait) | Fin | `character_runtime_profiles` › `portrait_url` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:306 |
| Service de voix (Provider TTS) | Essentiel | `character_runtime_profiles` › `tts_provider` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:327 |
| Voix utilisée (Voice ID {personnage}) | Fin | `character_runtime_profiles` › `tts_voice_id` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:340 |
| Rugosité de la parole (Rugosité de parole) | Fin | `character_runtime_profiles` › `rugosite` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:361 |
| Moments chauds (colère, urgence) | Fin | `ava_speech_performance` › `pacing.<personnage>.flares` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/admin/CharacterTemperEditor.tsx:43 |
| Intensité maximale en temps normal | Fin | `ava_speech_performance` › `pacing.<personnage>.ceiling` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/admin/CharacterTemperEditor.tsx:50 |
| Un moment chaud au plus toutes les (Au plus un moment chaud toutes les … répliques) | Fin | `ava_speech_performance` › `pacing.<personnage>.window` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/admin/CharacterTemperEditor.tsx:57 |
| Montée progressive (Montée progressive.) | Fin | `ava_speech_performance` › `pacing.<personnage>.ramp` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/admin/CharacterTemperEditor.tsx:62 |
| Service vidéo | Essentiel | `ava_streaming_avatar_settings` › `characterLinks.<personnage>.provider` | environnement | brouillon | 4 personnages | components/admin/CharacterVideoLinkEditor.tsx:102 |
| Expressivité du visage (Expressivité (0 à 2)) | Expert | `ava_streaming_avatar_settings` › `characterLinks.<personnage>.expressiveness` | environnement | brouillon | 4 personnages | components/admin/CharacterVideoLinkEditor.tsx:121 |
| Texte dit par le personnage (Mode) | Expert | `ava_streaming_avatar_settings` › `characterLinks.<personnage>.drive` | environnement | brouillon | 4 personnages | components/admin/CharacterVideoLinkEditor.tsx:135 |
| Voix entendue dans la vidéo (Source de la voix) | Expert | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.voiceSource` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:587 |
| Ton de la réplique (Balise Echo en parlant) | Expert | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.echoEmotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:602 |
| Visage quand il parle (Émotion en parlant) | Expert | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.emotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:617 |
| Visage quand il écoute (Émotion en écoutant) | Expert | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.listeningEmotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:632 |
| État du personnage (État du personnage (radar)) | Fin | `character_runtime_profiles` › `state_profile` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:59 |
| Combativité : nom affiché (Libellé Combativité) | Expert | `character_runtime_profiles` › `state_profile.labels.combativite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:67 |
| Combativité : départ (Niveau initial Combativité) | Fin | `character_runtime_profiles` › `state_profile.initial.combativite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Combativité : minimum (Minimum Combativité) | Expert | `character_runtime_profiles` › `state_profile.min.combativite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Combativité : maximum (Maximum Combativité) | Expert | `character_runtime_profiles` › `state_profile.max.combativite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Initiative : nom affiché (Libellé Initiative) | Expert | `character_runtime_profiles` › `state_profile.labels.initiative` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:67 |
| Initiative : départ (Niveau initial Initiative) | Fin | `character_runtime_profiles` › `state_profile.initial.initiative` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Initiative : minimum (Minimum Initiative) | Expert | `character_runtime_profiles` › `state_profile.min.initiative` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Initiative : maximum (Maximum Initiative) | Expert | `character_runtime_profiles` › `state_profile.max.initiative` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Lucidité : nom affiché (Libellé Lucidité) | Expert | `character_runtime_profiles` › `state_profile.labels.lucidite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:67 |
| Lucidité : départ (Niveau initial Lucidité) | Fin | `character_runtime_profiles` › `state_profile.initial.lucidite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Lucidité : minimum (Minimum Lucidité) | Expert | `character_runtime_profiles` › `state_profile.min.lucidite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Lucidité : maximum (Maximum Lucidité) | Expert | `character_runtime_profiles` › `state_profile.max.lucidite` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Ouverture : nom affiché (Libellé Ouverture) | Expert | `character_runtime_profiles` › `state_profile.labels.ouverture` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:67 |
| Ouverture : départ (Niveau initial Ouverture) | Fin | `character_runtime_profiles` › `state_profile.initial.ouverture` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Ouverture : minimum (Minimum Ouverture) | Expert | `character_runtime_profiles` › `state_profile.min.ouverture` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Ouverture : maximum (Maximum Ouverture) | Expert | `character_runtime_profiles` › `state_profile.max.ouverture` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Agitation : nom affiché (Libellé Agitation) | Expert | `character_runtime_profiles` › `state_profile.labels.agitation` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:67 |
| Agitation : départ (Niveau initial Agitation) | Fin | `character_runtime_profiles` › `state_profile.initial.agitation` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Agitation : minimum (Minimum Agitation) | Expert | `character_runtime_profiles` › `state_profile.min.agitation` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| Agitation : maximum (Maximum Agitation) | Expert | `character_runtime_profiles` › `state_profile.max.agitation` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:79 |
| L'état évolue pendant l'appel (Le GM peut faire évoluer l'état) | Fin | `character_runtime_profiles` › `state_profile.gmCanEvolve` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:102 |
| Changement maximum par réplique (Pas maximum par tour) | Expert | `character_runtime_profiles` › `state_profile.maxStepPerTurn` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:107 |
| Textes d'attitude vécue (Textes d'attitude vécue (à valider avec Romed avant activation)) | Test | `character_runtime_profiles` › `state_profile.livedTexts` | environnement | brouillon | 4 personnages | components/admin/CharacterStateEditor.tsx:113 |
| Part de la fiche envoyée (Fiche envoyée à {personnage}) | Expert | `ava_character_sheet_compression` › `byCharacter.<personnage>` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:417 |
| Tests de qualité validés (Tests qualitatifs validés.) | Fin | `character_runtime_profiles` › `qualitative_tests_validated` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:444 |
| Connaissances bien séparées (Isolation des connaissances validée.) | Fin | `character_runtime_profiles` › `knowledge_isolation_validated` | environnement | brouillon | 4 personnages | components/CharacterRuntimeSettingsTab.tsx:451 |
| Personnages que le joueur peut appeler (Personnages actifs dans cette version) | Essentiel | `experience_orchestration_versions` › `config.activeCharacters` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:502 |

**Fiches**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Identité fondamentale | Expert | `character_prompts` › `identite_fondamentale` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Qui tu es | Expert | `character_prompts` › `qui_tu_es` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Ce que tu ne fais jamais | Expert | `character_prompts` › `ce_que_tu_ne_fais_jamais` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Qui t'appelle | Expert | `character_prompts` › `ce_que_tu_sais_utilisateur` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Dynamique de la conversation | Expert | `character_prompts` › `dynamique_conversation` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Sujets sensibles | Expert | `character_prompts` › `sujets_sensibles` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Références intellectuelles | Expert | `character_prompts` › `references_intellectuelles` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Manière de parler | Expert | `character_prompts` › `maniere_de_parler` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Chronologie (Timeline) | Expert | `character_prompts` › `timeline` | environnement | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:400 |
| Ancien texte d'instructions (Prompt legacy — characters.system_prompt) | Expert | `characters` › `system_prompt` | commune à tous | brouillon | 4 personnages | components/CharacterPromptEditorPanel.tsx:465 |

**Identifiants**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Tavus : visage (Tavus · Face ID) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.tavus.faceId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| HeyGen : avatar (HeyGen · Avatar ID) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.heygen.avatarId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| HeyGen : voix (HeyGen · Voix vidéo) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.heygen.voiceId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| Anam : avatar (Anam · Avatar ID) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.anam.avatarId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| Anam : voix (Anam · Voix vidéo) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.anam.voiceId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| LemonSlice : agent (LemonSlice · Agent ID) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.lemonslice.agentId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| LemonSlice : image (LemonSlice · Image (URL https)) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.lemonslice.agentImageUrl` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:190 |
| Nuance : persona (Nuance · Persona) | Expert | `ava_streaming_avatar_settings` › `characterIds.<personnage>.nuance.personaId` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:182 |
| Voix Gradium (Gradium) | Expert | `ava_tts_character_voices` › `<personnage>.gradium` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:205 |
| Voix Fish Audio (Fish Audio) | Expert | `ava_tts_character_voices` › `<personnage>.fish` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:205 |
| Voix ElevenLabs (ElevenLabs) | Expert | `ava_tts_character_voices` › `<personnage>.elevenlabs` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:205 |
| Voix Inworld (Inworld) | Expert | `ava_tts_character_voices` › `<personnage>.inworld` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:205 |
| Voix Cartesia (Cartesia) | Expert | `ava_tts_character_voices` › `<personnage>.cartesia` | commune à tous | brouillon | 4 personnages | components/admin/CharacterIdentifiersPanel.tsx:205 |

**Attitude et parole**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Au début : phrases au plus (Début : phrases au plus) | Fin | `ava_gameplay_settings` › `SPEECH_PACE.openingMaxSentences` | environnement | brouillon | — | components/SpeechPaceFields.tsx:4 |
| Au début : mots environ (Début : mots environ) | Fin | `ava_gameplay_settings` › `SPEECH_PACE.openingWords` | environnement | brouillon | — | components/SpeechPaceFields.tsx:5 |
| Il s'ouvre dès l'échange (Ça s'ouvre dès l'échange) | Fin | `ava_gameplay_settings` › `SPEECH_PACE.openFromExchange` | environnement | brouillon | — | components/SpeechPaceFields.tsx:6 |
| Quand il s'ouvre : phrases au plus (Ça s'ouvre : phrases au plus) | Fin | `ava_gameplay_settings` › `SPEECH_PACE.openMaxSentences` | environnement | brouillon | — | components/SpeechPaceFields.tsx:7 |
| Quand il s'ouvre : mots environ (Ça s'ouvre : mots environ) | Fin | `ava_gameplay_settings` › `SPEECH_PACE.openWords` | environnement | brouillon | — | components/SpeechPaceFields.tsx:8 |
| Confiance au plus tôt à l'échange | Fin | `ava_gameplay_settings` › `SPEECH_PACE.trustFromExchange` | environnement | brouillon | — | components/SpeechPaceFields.tsx:9 |
| Récit demandé : phrases au plus | Fin | `ava_gameplay_settings` › `SPEECH_PACE.accountMaxSentences` | environnement | brouillon | — | components/SpeechPaceFields.tsx:10 |
| Récit demandé : mots environ | Fin | `ava_gameplay_settings` › `SPEECH_PACE.accountWords` | environnement | brouillon | — | components/SpeechPaceFields.tsx:11 |
| Dire au personnage qui l'appelle (Cadre commun de l'expérience) | Essentiel | `experience_orchestration_versions` › `config.frame.enabled` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:522 |
| Attitude du personnage au départ (Posture soutien / confiance) | Essentiel | `experience_orchestration_versions` › `config.frame.posture` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:526 |
| Vitesse à laquelle il se confie (Ouverture du personnage) | Essentiel | `experience_orchestration_versions` › `config.editor.guardrails.opennessPace` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:548 |
| Le personnage sait où en est l'appel (Repères de temps du personnage) | Fin | `experience_orchestration_versions` › `config.editor.characterTimeCues` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:582 |
| Qui appelle (texte du cadre) (Cadre (rôle de l'interlocuteur, absence de relation préalable, faux statut)) | Expert | `experience_orchestration_versions` › `config.frame.frameText` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:593 |
| L'appel a lieu maintenant (texte) (Présent de l'appel (envoyé même si le cadre est désactivé)) | Expert | `experience_orchestration_versions` › `config.frame.callPresentText` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:599 |
| Consigne si le joueur a vu le film (Exposition — film vu) | Fin | `experience_orchestration_versions` › `config.frame.exposureSeen` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:605 |
| Consigne si le joueur n'a pas vu le film (Exposition — film non vu) | Fin | `experience_orchestration_versions` › `config.frame.exposureUnseen` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:610 |
| Précisions sur l'attitude du personnage (Précisions de posture) | Fin | `experience_orchestration_versions` › `config.frame.postureNotes` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:617 |

Autres blocs gardés : Recharger les personnages ; État du profil ; Neuf contrôles avant activation ; Activation bloquée ; Enregistrer les personnages actifs ; Accueils validés pour cette sandbox ; Aperçu du portrait ; Voix manquante ou différente ; Page Identifiants ; Ce qui sera joué, par appareil ; Exemple de répliques ; Réglages des voix ; Tempérament non lu ; Identifiants du service choisi ; Prochain appel sur ordinateur ; Limite de Nuance ; Radar de l'état de départ ; Texte envoyé au personnage ; Voir ce que reçoit le personnage ; Simuler un tour long ; Part de la fiche envoyée ; Couches des instructions ; Enregistrer le profil ; Liste des personnages ; Relire la fiche dans Notion ; Modifications locales écrasées ; Erreurs et champs non récupérés ; Dernier sync Notion ; Situation actuelle ; États de parole ; Relation compilée ; Aperçu du noyau rich_v2 ; Aperçu des sections envoyées ; Enregistrer la fiche ; Valable partout, production comprise ; Complet ou manquant ; Choisir le service de chaque personnage ; Enregistrer les identifiants ; Entraîner un nouveau personnage vidéo (Tavus) ; Confirmation avant l'entraînement ; Visages du compte Tavus ; Base Notion utilisée ; Mettre à jour les souvenirs ; Tout mettre à jour ; Reconstruire les souvenirs ; Rapport par personnage ; Erreurs et champs manquants ; Total et durée.

### Appel & rythme (12 réglages, 5 autres blocs)

**Appel**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Durée maximale de l'appel (Durée maximale de session) | Essentiel | `ava_gameplay_settings` › `TIMEOUT_SECONDS` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:187 |
| Échanges avant le raccourci d'appel | Fin | `ava_gameplay_settings` › `CALL_SHORTCUT_AFTER_EXCHANGES` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:205 |
| Formules d'au revoir | Expert | `ava_gameplay_settings` › `CALL_FAREWELL_PHRASES` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:226 |
| Questionnaire à la fin (Questionnaire en fin d'expérience) | Essentiel | `ava_gameplay_settings` › `SHOW_QUESTIONNAIRE` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:247 |
| Panneau « Qui est qui ? » (ajouté le 27 décembre) | Essentiel | `ava_gameplay_settings` › `SHOW_WHO_IS_WHO` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:174 |
| Questionnaire à la voix (Questionnaire conversationnel (à la voix)) | Fin | `ava_gameplay_settings` › `QUESTIONNAIRE_MODE` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:261 |
| Micro toujours ouvert (Micro toujours à l'écoute) | Essentiel | `ava_gameplay_settings` › `VOICE_HANDS_FREE.enabled` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:291 |
| Silence avant la réponse | Fin | `ava_gameplay_settings` › `VOICE_HANDS_FREE.endOfSpeechMs` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:300 |
| Attente en plus si le joueur hésite | Fin | `ava_gameplay_settings` › `VOICE_HANDS_FREE.hesitationExtraMs` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:310 |
| Le joueur peut couper la parole | Fin | `ava_gameplay_settings` › `VOICE_HANDS_FREE.bargeInEnabled` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:320 |
| Mots nécessaires pour interrompre | Fin | `ava_gameplay_settings` › `VOICE_HANDS_FREE.bargeInMinWords` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:328 |
| Envoyer les inscriptions à Memoways (Envoyer les demandes à Memoways) | Fin | `ava_newsletter_settings` › `ENABLED` | environnement | brouillon | — | components/admin/NewsletterSettingsPanel.tsx:68 |

Autres blocs gardés : Recharger les réglages ; Enregistrer les réglages de l'appel ; Explication de l'ouverture ; Pas de sous-titres pour le personnage ; Prochaines variables utiles.

**Répliques**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Montrer les répliques de référence au personnage (ajouté le 25 décembre) | Fin | `ava_reference_lines` › `enabled` | environnement | brouillon | — | components/admin/ReferenceLinesPanel.tsx:30 |

### Game Master (15 réglages, 12 autres blocs)

**Game Master**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Nom de la version | Fin | `experience_orchestration_versions` › `name` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:447 |
| Présence du Game Master (Mode du GM) | Essentiel | `experience_orchestration_versions` › `config.editor.gmMode` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:483 |
| Le Game Master peut lancer des cinématiques (Cinématiques pilotées par le GM) | Essentiel | `experience_orchestration_versions` › `config.editor.allowCinematics` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:537 |
| Tolérance quand le joueur sort du sujet (Tolérance aux dérapages) | Essentiel | `experience_orchestration_versions` › `config.editor.guardrails.derailTolerance` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:561 |
| Réagir si le joueur ment sur son rôle (Faux statut : consigne au tour suivant) | Essentiel | `experience_orchestration_versions` › `config.editor.guardrails.falseStatusGuidance` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:574 |
| Présentation du projet au Game Master (Contexte du projet) | Fin | `experience_orchestration_versions` › `config.editor.projectContext` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:622 |
| Points de l'histoire pas encore tranchés (Questions ouvertes) | Fin | `experience_orchestration_versions` › `config.editor.openQuestions` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:628 |
| Consigne libre pour le Game Master (Instructions complémentaires) | Expert | `experience_orchestration_versions` › `config.editor.customInstructions` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:636 |
| Ton des conseils du Game Master (Posture du directeur) | Fin | `experience_orchestration_versions` › `config.editor.tone` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:648 |
| Longueur des conseils du Game Master (Longueur de la guidance) | Expert | `experience_orchestration_versions` › `config.editor.guidanceLength` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:658 |
| Temps maximum pour décider (Timeout du directeur (ms)) | Expert | `experience_orchestration_versions` › `config.directorTimeoutMs` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:668 |
| Continuité de l'histoire (Continuité narrative) | Expert | `experience_orchestration_versions` › `config.editor.priorityLevels.narrative_continuity` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:683 |
| Engagement du joueur | Expert | `experience_orchestration_versions` › `config.editor.priorityLevels.player_engagement` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:683 |
| Sécurité | Expert | `experience_orchestration_versions` › `config.editor.priorityLevels.safety` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:683 |
| Rythme | Expert | `experience_orchestration_versions` › `config.editor.priorityLevels.pace` | environnement | version à publier | — | components/GameMasterSettingsTab.tsx:683 |

Autres blocs gardés : Version en ligne ; Choix de la version ; Créer, publier, archiver, restaurer ; Règle des versions ; Table des versions indisponible ; Par où commencer ; Texte exact envoyé pour chaque réglage ; Réglages modifiés et longueur des textes ; Test sans effet réel ; Comparaison fixe de modèles ; Ce que reçoit le GM ; Barre des changements.

### Cinématiques & extraits (31 réglages, 32 autres blocs)

**Cinématiques**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Montrer des cinématiques pendant l'appel (Cinématiques actives) | Essentiel | `ava_video_trigger_settings` › `ENABLED` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:89 |
| Comment la vidéo apparaît (Comment le plan entre) | Essentiel | `ava_video_trigger_settings` › `PRESENTATION` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:103 |
| Montrer le souvenir raconté, dans l'ordre (Montrer le souvenir raconté, dans l'ordre du récit) | Fin | `ava_video_trigger_settings` › `MEMORY_LINK` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:120 |
| L'image suit le moment raconté (L'image suit le moment raconté (extraits et cinématiques)) | Essentiel | `ava_video_trigger_settings` › `TOLD_MOMENT` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:130 |
| Image générale après 3 échanges sans cinématique (Image générale de nouveau après 3 échanges sans cinématique) | Fin | `ava_video_trigger_settings` › `TOLD_MOMENT_FALLBACK` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:88 |
| Première cinématique à partir du tour (Premier plan au tour) | Essentiel | `ava_video_trigger_settings` › `MIN_TURNS_BEFORE_FIRST` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:144 |
| Tours entre deux cinématiques (Tours entre deux plans) | Essentiel | `ava_video_trigger_settings` › `MIN_TURNS_BETWEEN` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:146 |
| Nombre maximum par appel (Maximum par appel (0 = sans limite)) | Fin | `ava_video_trigger_settings` › `MAX_PER_SESSION` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:148 |
| Écart plus court pendant un récit | Fin | `ava_video_trigger_settings` › `RECOUNT_SPACING` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:152 |
| Tours entre deux vidéos du même récit (Tours entre deux plans du même récit) | Fin | `ava_video_trigger_settings` › `MIN_TURNS_BETWEEN_RECOUNT` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:161 |
| Film pas vu : les extraits d'abord | Fin | `ava_video_trigger_settings` › `UNSEEN_BALANCE` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:178 |
| Cinématiques d'avance sur les extraits | Fin | `ava_video_trigger_settings` › `UNSEEN_CINEMATICS_AHEAD` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:189 |
| Tours d'attente après une vidéo (Tours après une vidéo, extrait compris) | Fin | `ava_video_trigger_settings` › `UNSEEN_MIN_TURNS_AFTER_VIDEO` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:191 |
| Attendre la phrase illustrée (Démarrer quand la phrase illustrée est dite) | Fin | `ava_video_trigger_settings` › `OVERLAY_CUE_ALIGNED` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:199 |
| Préparer les vidéos à l'avance (Préparer les plans pendant le choix) | Expert | `ava_video_trigger_settings` › `PRELOAD` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:209 |
| Son de la vidéo sous la voix (Son de la vidéo sous la voix (dB)) | Fin | `ava_video_trigger_settings` › `OVERLAY_VIDEO_GAIN_DB` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:222 |
| Cinématiques muettes sur téléphone (Cinématiques sans son sur smartphone) | Fin | `ava_video_trigger_settings` › `MUTE_CINEMATICS_ON_SMARTPHONE` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:236 |
| Choisir par l'ambiance, sans règle de récit ((non affiché)) | Expert | `ava_video_trigger_settings` › `AMBIANCE_LINK` | environnement | brouillon | — | components/admin/video/cinematicSettingGroups.ts:31 |

**Vidéos AVA**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Titre de la vidéo (Titre) | Fin | `video_triggers` › `title` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:425 |
| Type de vidéo (Type) | Expert | `video_triggers` › `type` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:429 |
| Thèmes de la vidéo (Thèmes (déclencheurs pour le Game Master)) | Fin | `video_triggers` › `themes` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:441 |
| Adresse de la vidéo (URL Gumlet) | Fin | `video_triggers` › `video_url` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:466 |
| Priorité de la vidéo (Priorité) | Fin | `video_triggers` › `priority` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:471 |
| Transition d'entrée (Transition) | Expert | `video_triggers` › `transition_style` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:475 |
| Ce que le personnage sait après la vidéo (Contexte (injecté dans Max après la vidéo)) | Fin | `video_triggers` › `context (copié dans post_video_context)` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:488 |
| Ce qui se passe dans la vidéo (Description (ce qui se passe dans la vidéo, factuel)) | Fin | `video_triggers` › `description` | commune à tous | brouillon | — | components/VideoTriggersEditor.tsx:493 |

**Extraits**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Montrer des extraits du film (Activer les extraits) | Essentiel | `ava_extract_settings` › `ENABLED` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:74 |
| Exiger une transcription vérifiée | Fin | `ava_extract_settings` › `REQUIRE_VERIFIED_TRANSCRIPT` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:87 |
| Moment d'un extrait silencieux (Extraits silencieux) | Fin | `ava_extract_settings` › `PLACEMENT` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:95 |
| Tours avant le premier extrait (Tours avant le 1er) | Essentiel | `ava_extract_settings` › `MIN_TURNS_BEFORE_FIRST` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:115 |
| Tours entre deux extraits (Tours entre deux) | Essentiel | `ava_extract_settings` › `MIN_TURNS_BETWEEN` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:117 |
| Nombre maximum d'extraits par appel (Max / session (0 = ∞)) | Fin | `ava_extract_settings` › `MAX_PER_SESSION` | environnement | brouillon | — | components/admin/video/ExtractRules.tsx:119 |

Autres blocs gardés : Synchronisation Notion ; Valeurs par défaut ; Barre des changements ; Réglages modifiés par section ; Catalogue des cinématiques ; Filtres du catalogue ; Carte d'une vidéo ; Liste compacte ; Modifier une vidéo ; Descriptions par IA ; Voir les décisions vidéo ; Catalogue des extraits du film ; Filtres du catalogue ; Carte d'une vidéo ; Liste compacte ; Modifier une vidéo ; Descriptions par IA ; Transcriptions par IA ; Voir les décisions vidéo ; Champs à remplir dans Notion ; Synchronisation Notion ; Valeurs par défaut ; Barre des changements ; Règle de départ d'un extrait ; Vidéos AVA (Notion) ; Synchroniser ; État de la bibliothèque Gumlet ; Informations données à l'import ; Vidéos à importer ; Créer les fiches Notion ; Compte rendu de l'import ; Vidéos illisibles ou trop nombreuses.

### Festival & places (18 réglages, 21 autres blocs)

**places**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Limiter les conversations simultanées | Essentiel | `concurrency_limits` › `enabled` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:145 |
| Places vidéo | Essentiel | `concurrency_limits` › `videoMax` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:43 |
| Places voix | Essentiel | `concurrency_limits` › `voiceMax` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:44 |
| Libérer une place après (Libération après (s)) | Expert | `concurrency_limits` › `leaseSeconds` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:45 |
| Départs vidéo par station en 10 min (Démarrages vidéo par station / 10 min) | Expert | `concurrency_limits` › `stationStartsPer10Min` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:46 |
| Stations (Stations ({nombre})) | Essentiel | `concurrency_limits` › `stations[].label, stations[].codeHash` | environnement | brouillon | — | components/admin/ConcurrencyLimitsPanel.tsx:162 |

**Festival**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Passer tout le monde en voix (Voix partout (coupe-circuit)) | Essentiel | `festival_budget` › `voiceEverywhere` | environnement | tout de suite | — | components/admin/FestivalTab.tsx:228 |
| Premier jour | Fin | `festival_budget` › `startsOn` | environnement | brouillon | — | components/admin/FestivalTab.tsx:279 |
| Dernier jour | Fin | `festival_budget` › `endsOn` | environnement | brouillon | — | components/admin/FestivalTab.tsx:279 |
| Budget total (Enveloppe ($)) | Fin | `festival_budget` › `envelopeUsd` | environnement | brouillon | — | components/admin/FestivalTab.tsx:47 |
| Minutes de vidéo par jour (Minutes vidéo par jour) | Fin | `festival_budget` › `videoMinutesPerDay` | environnement | brouillon | — | components/admin/FestivalTab.tsx:48 |
| Couper la vidéo quand le budget est atteint (À 100 % de l'enveloppe, passer la vidéo en voix) | Fin | `festival_budget` › `stopVideoAtBudget` | environnement | brouillon | — | components/admin/FestivalTab.tsx:289 |
| Abonnements comptés (Abonnements comptés ($)) | Expert | `festival_budget` › `fixedUsd` | environnement | brouillon | — | components/admin/FestivalTab.tsx:52 |
| Minutes de vidéo déjà payées (Minutes vidéo incluses) | Expert | `festival_budget` › `videoIncludedMinutes` | environnement | brouillon | — | components/admin/FestivalTab.tsx:53 |
| Prix d'une minute de vidéo en plus (Minute vidéo en plus ($)) | Expert | `festival_budget` › `videoUsdPerMinute` | environnement | brouillon | — | components/admin/FestivalTab.tsx:54 |
| Crédits de voix déjà payés (Crédits voix inclus) | Expert | `festival_budget` › `voiceIncludedCredits` | environnement | brouillon | — | components/admin/FestivalTab.tsx:55 |
| Prix de 1 000 crédits de voix en plus (1 000 crédits voix en plus ($)) | Expert | `festival_budget` › `voiceUsdPer1000Credits` | environnement | brouillon | — | components/admin/FestivalTab.tsx:56 |
| Prix d'une minute d'écoute (Minute de transcription ($)) | Expert | `festival_budget` › `transcriptionUsdPerMinute` | environnement | brouillon | — | components/admin/FestivalTab.tsx:57 |

Autres blocs gardés : Ajouter une station ; Lien de la station ; Changer ou retirer une station ; Retirer le code d'une tablette ; Aucune station déclarée ; Places occupées ; Conversations en cours ; Demandes du jour ; Enregistrer les places ; Suivi du festival ; Export du bilan ; Lecture impossible ; Vidéo passée en voix ; Alerte de budget ; Plafond du jour ; Places en direct ; Coût estimé ; Minutes vidéo aujourd'hui ; Par jour et en cumul ; Détail du calcul du coût ; Contrôle avant enregistrement.

### Appareils (6 réglages, 6 autres blocs)

**Appareils**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Vidéo pour tous les personnages (Vidéo des avatars — tous les personnages) | Essentiel | `ava_output_settings` › `mode` | environnement | tout de suite | — | pages/Admin.tsx:499 |
| Vidéo ou voix sur cet appareil (Sortie) | Essentiel | `ava_device_services` › `{device}.output` | environnement | brouillon | 3 appareils | components/admin/DevicesTab.tsx:221 |
| Service vidéo de cet appareil (Avatar vidéo) | Fin | `ava_device_services` › `{device}.avatarProvider` | environnement | brouillon | 3 appareils | components/admin/DevicesTab.tsx:232 |
| Service de voix du personnage (Moteur de voix — Max / Moteur de voix — Emma) | Fin | `ava_device_services` › `{device}.characters.{personnage}.ttsProvider` | environnement | brouillon | 4 personnages × 3 appareils | components/admin/DevicesTab.tsx:266 |
| Service de voix par défaut (Moteur de repli) | Expert | `ava_tts_active_provider` › `provider` | environnement | tout de suite | — | components/admin/DevicesTab.tsx:192 |
| Ancienne voix saisie à la main (ID saisi conservé) | Expert | `ava_device_services` › `{device}.characters.{personnage}.legacyVoiceId` | environnement | brouillon | 4 personnages × 3 appareils | services/deviceServices.ts:55 |

Autres blocs gardés : Ce que le joueur entend vraiment ; Voix du catalogue ; Ancienne voix saisie à la main ; Ancien format de réglages ; Service d'écoute utilisé ; Liens vers les voix.

### Langues (16 réglages, 33 autres blocs)

**Publier**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Qui peut jouer dans cette langue (Statut : {langue}) | Essentiel | `ava_locale_settings` › `{langue}` | environnement | brouillon | langue | components/admin/LocalesTab.tsx:189 |

**Traduire**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Traduction d'un texte d'écran (Traduction {langue} : {clé}) | Fin | `translations_global` › `scope=ui · {langue} · {clé} · value` | commune à tous | brouillon | langue | components/admin/TranslationsPanel.tsx:425 |
| Traduction d'une réplique écrite (Traduction de « {réplique en français} ») | Fin | `translations_global` › `scope=character · {personnage} · {réplique} · value` | commune à tous | brouillon | 4 personnages × langue | components/admin/CharacterLinesPanel.tsx:159 |
| Traduction d'une question (Traduction de « {question en français} ») | Fin | `translations_global` › `scope=questionnaire · {question} · value` | commune à tous | brouillon | langue | components/admin/QuestionnaireLinesPanel.tsx:146 |
| Traduction d'un texte de vidéo (Traduction : Titre / Contexte / Description / Description IA / Transcription) | Fin | `translations_global` › `scope=video · {vidéo} · title\|context\|description\|ai_description\|transcription · value` | commune à tous | brouillon | langue | components/admin/VideoTextsPanel.tsx:190 |

**Écouter et parler**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Langue comprise par le jeu (Langue écoutée) | Fin | `ava_locale_services` › `{langue}.stt.languageCode` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:157 |
| Service d'écoute (Service de reconnaissance) | Expert | `ava_locale_services` › `{langue}.stt.provider` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:175 |
| Version du service d'écoute (Modèle) | Expert | `ava_locale_services` › `{langue}.stt.model` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:192 |
| Noms propres à reconnaître (Noms propres ajoutés au dictionnaire (un par ligne)) | Fin | `ava_locale_services` › `{langue}.stt.dictionary` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:203 |
| Langue envoyée à la voix | Expert | `ava_locale_services` › `{langue}.tts.languageCode` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:219 |
| Mots à prononcer autrement (Prononciations (une par ligne : écrit = prononcé)) | Fin | `ava_locale_services` › `{langue}.tts.pronunciations` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:230 |
| Service de voix dans cette langue (Max : moteur / Emma : moteur) | Expert | `ava_locale_services` › `{langue}.characters.{personnage}.engine` | environnement | brouillon | 4 personnages × langue | components/admin/LocaleServicesPanel.tsx:247 |
| Voix du personnage dans cette langue (Voix ElevenLabs / Voix Gradium / Voix Fish Audio / Voix Inworld / Voix Cartesia) | Expert | `ava_locale_services` › `{langue}.characters.{personnage}.voices.{moteur}` | environnement | brouillon | 4 personnages × langue × service | components/admin/LocaleServicesPanel.tsx:266 |
| Service vidéo dans cette langue (Service vidéo de la langue) | Expert | `ava_locale_services` › `{langue}.avatar.provider` | environnement | brouillon | langue | components/admin/LocaleServicesPanel.tsx:288 |
| Voix du visage vidéo dans cette langue (Max : voix HeyGen / Max : voix Anam / Emma : voix HeyGen / Emma : voix Anam) | Expert | `ava_locale_services` › `{langue}.avatar.voices.{personnage}.{service}` | environnement | brouillon | 4 personnages × langue × service | components/admin/LocaleServicesPanel.tsx:309 |
| Service de voix par appareil (Moteur de {personnage} sur {appareil}) | Expert | `ava_locale_services` › `{langue}.devices.{appareil}.{personnage}` | environnement | brouillon | 4 personnages × 3 appareils × langue | components/admin/LocaleServicesPanel.tsx:334 |

Autres blocs gardés : État de chaque langue ; Langue publique pas terminée ; « Publique » refusée ; Bilan avant publication ; Textes par type ; Textes en cause ; Écrire tous les brouillons manquants ; Valider toute la langue ; Trier les textes ; Avancement de la langue ; Liste des textes ; Ancien texte français ; Brouillons par l'IA ; Enregistrer les traductions ; Relire et valider en groupe ; Exporter les traductions ; Importer des traductions ; Noter les textes périmés ; Traductions illisibles ; Choisir la langue et le personnage ; Avancement des répliques ; Brouillons, relecture et validation ; Choisir la langue des questions ; Avancement des questions ; Brouillons, relecture et validation ; Choisir la langue et la vidéo ; Avancement des textes de vidéos ; Brouillons, relecture et validation ; Choisir la langue à régler ; Effet sur l'écoute ; Réglages changés ; Ce que le joueur entend vraiment ; Synchro des lèvres (Anam).

### Accès & invitations (5 réglages, 7 autres blocs)

**Accès**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Nom du testeur (Nom, pseudonyme ou référence du testeur) | Essentiel | `external_test_invitations` › `tester_label` | bac à sable seulement | tout de suite | — | components/admin/TestInvitationsTab.tsx:236 |
| Premier jour de validité (Valable à partir du) | Essentiel | `external_test_invitations` › `valid_from` | bac à sable seulement | tout de suite | — | components/admin/TestInvitationsTab.tsx:246 |
| Dernier jour de validité (Valable jusqu'au (inclus)) | Essentiel | `external_test_invitations` › `expires_at` | bac à sable seulement | tout de suite | — | components/admin/TestInvitationsTab.tsx:247 |
| Lien partagé par plusieurs testeurs (Plusieurs testeurs, plusieurs navigateurs) | Essentiel | `external_test_invitations` › `multi_use` | bac à sable seulement | tout de suite | — | components/admin/TestInvitationsTab.tsx:250 |

**public-password**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Mot de passe pour entrer dans le jeu (Mot de passe d'accès public (global)) | Fin | `public_access.password` › `value` | production seulement | brouillon | — | pages/Admin.tsx:921 |

Autres blocs gardés : Créer l'invitation ; Lien et mot de passe ; Pas d'invitation en production ; Mes invitations ; Changer le mot de passe ; Annuler une invitation ; Mot de passe jamais affiché.

### Parties (3 réglages, 23 autres blocs)

**Parties**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Nom de la partie (Nom de la session...) | Essentiel | `sessions` › `name` | commune à tous | brouillon | — | components/admin/SessionsTab.tsx:1106 |
| Note sur la partie (Note / commentaire...) | Essentiel | `sessions` › `admin_note` | commune à tous | brouillon | — | components/admin/SessionsTab.tsx:1122 |
| Garder cette question pour le laboratoire (Épingler pour le laboratoire RAG) | Fin | `rag_lab_pinned_questions` › `(une ligne par question : session_id, message_index, question)` | commune à tous | tout de suite | — | components/admin/TurnDetailPanel.tsx:268 |

Autres blocs gardés : Filtrer les parties ; Historique incomplet ; Liste des parties ; Exporter les parties cochées ; Supprimer les parties cochées ; Conversation complète ; Fiche de la partie ; Réglages au début de l'appel ; Déclencheurs activés ; Rôle du joueur ; Passages entre personnages ; Flux vidéo de la partie ; Décalage entre le son et l'image ; Émotion du visage ; Analyses du maître du jeu ; Réponses de secours du maître du jeu ; Questionnaire de la partie ; Ce que le jeu a entendu ; Ce que le maître du jeu a décidé ; Ce que le personnage a reçu ; La réponse du personnage ; Temps de la réplique ; Sections, souvenirs et extraits.

### Questionnaires (18 réglages, 13 autres blocs)

**Questions**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Réponse courte : nombre de mots (Réponse courte : au plus) | Fin | `ava_questionnaire_questions` › `shortAnswerMaxWords` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:139 |
| Questions sur les vidéos vues | Fin | `ava_questionnaire_questions` › `videoQuestions` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:152 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.start_role` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.start_role` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.interface` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.interface` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.characters` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.characters` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.immersion` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.immersion` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.technical` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.technical` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |
| Question principale | Fin | `ava_questionnaire_questions` › `questions.wrap_up` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:185 |
| Questions complémentaires (Questions complémentaires (une par ligne, 20 au plus)) | Fin | `ava_questionnaire_questions` › `complementary.wrap_up` | environnement | brouillon | — | components/admin/QuestionnaireQuestionsEditor.tsx:194 |

**Note proposée**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Modèle qui propose la note (Modèle principal) | Expert | `ava_questionnaire_score_settings` › `model` | environnement | brouillon | — | components/admin/QuestionnaireScoreEditor.tsx:85 |
| Modèle de secours | Expert | `ava_questionnaire_score_settings` › `fallbackModel` | environnement | brouillon | — | components/admin/QuestionnaireScoreEditor.tsx:95 |
| Attente maximum par essai (Délai par essai (ms)) | Expert | `ava_questionnaire_score_settings` › `timeoutMs` | environnement | brouillon | — | components/admin/QuestionnaireScoreEditor.tsx:105 |
| Consigne pour proposer la note (Consigne du modèle) | Expert | `ava_questionnaire_score_settings` › `prompt` | environnement | brouillon | — | components/admin/QuestionnaireScoreEditor.tsx:121 |

Autres blocs gardés : Tous les questionnaires reçus ; Supprimer des réponses ; Lignes Notion sans réponse ici ; Détail d'une réponse ; Anciens questionnaires ; Moyenne par thème ; Notes par thème ; Paroles des joueurs ; Réponses d'une personne ; Lire en français ; Bugs de la partie ; Revenir aux questions d'origine ; Revenir à la consigne d'origine.

### Décisions vidéo (11 réglages, 19 autres blocs)

**Décisions**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Note d'une cinématique jouée (Noter après coup) | Fin | `cinematic_feedback` › `score (kind=rating, source=admin)` | commune à tous | tout de suite | — | components/AfterCallFeedback.tsx:55 |
| Commentaire sur une cinématique jouée (Commentaire après coup sur cette cinématique) | Fin | `cinematic_feedback` › `comment_text (kind=comment)` | commune à tous | tout de suite | — | components/AfterCallFeedback.tsx:71 |
| Vidéo qui manquait à ce moment (Il en fallait une ici) | Fin | `cinematic_feedback` › `comment_text (kind=missed)` | commune à tous | tout de suite | — | components/AfterCallFeedback.tsx:90 |
| Suite à donner au retour (Changer d'action) | Fin | `cinematic_feedback` › `structured.decision.action` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:572 |
| Retour traité (Traité) | Fin | `cinematic_feedback` › `structured.decision.handled` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:578 |
| Texte du commentaire | Fin | `cinematic_feedback` › `comment_text (nouvelle ligne, structured.source_id)` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:140 |
| Type de retour | Fin | `cinematic_feedback` › `structured.validated.type` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:141 |
| Ce qui marche | Fin | `cinematic_feedback` › `structured.validated.works` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:148 |
| Ce qui ne marche pas | Fin | `cinematic_feedback` › `structured.validated.fails` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:149 |
| Ce qu'il faut changer (5 champs) (À changer : prompt de génération / jeu / cadrage / durée / son) | Fin | `cinematic_feedback` › `structured.validated.changes.{prompt,acting,framing,duration,sound}` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:155 |
| Vidéo manquante (6 champs) (scène / personnages / lieu / moment du film / émotion / phrase du dialogue qui l'appelle) | Fin | `cinematic_feedback` › `structured.validated.missing.{scene,characters,place,film_moment,emotion,dialogue_line}` | commune à tous | tout de suite | — | components/CinematicFeedbackPanel.tsx:167 |

Autres blocs gardés : Filtres de la page ; Lectures incomplètes ; Décisions tour par tour ; Détail d'une décision ; Noter après l'appel ; Flux des thèmes ; Synthèse des décisions ; L'essentiel ; Moments à traiter ; Proposer des fiches par le modèle ; Fiche d'un retour ; Ajouter au banc d'essai ; Envoyer à la production ; Cinématiques notées ; Extraits du film notés ; Pourquoi des répliques restent sans cinématique ; Moments racontés sans image ; Scènes demandées ; Exports pour la production.

### Alertes & latences (6 réglages, 38 autres blocs)

**Alertes**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Recevoir les alertes sur Telegram (Envoyer les alertes de cet environnement) | Essentiel | `incident_alerts` › `enabled` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:134 |
| Erreurs d'un même service (Erreurs d'un service) | Expert | `incident_alerts` › `serviceErrors` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:23 |
| Durée pour compter ces erreurs (En combien de minutes) | Expert | `incident_alerts` › `serviceMinutes` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:24 |
| Réponses ratées de suite | Expert | `incident_alerts` › `mutedReplies` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:25 |
| Appels qui perdent la vidéo | Expert | `incident_alerts` › `videoCalls` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:26 |
| Durée pour compter ces coupures (En combien de minutes) | Expert | `incident_alerts` › `videoMinutes` | environnement | brouillon | — | components/admin/IncidentAlertsPanel.tsx:27 |

Autres blocs gardés : Tester l'envoi ; État de la surveillance ; Dernières pannes ; Choisir la langue ; Langue publique pas terminée ; Chiffres clés ; Par langue de session ; Erreurs récentes ; Appels à l'IA en échec ; Affichage et sandboxes ; Filtrer les parties ; Parties à comparer ; Attente et durée de chaque service ; Détail d'une étape lente ; Comparaison par étape et par service ; Évolution par service ; Évolution par service, en chiffres ; Coût du texte généré ; Coût par fonction et par modèle ; Détail par tour ; Conversation de la partie ; Choisir la période et les filtres ; PostHog indisponible ; Source et fraîcheur ; Évolution des latences par étape ; Où passe le temps d'attente ; Comparer les services ; Évolution par service ; Chiffres clés ; Évolution des latences ; Décomposition de la latence ; Étapes qui bloquent le plus ; Répartition technique ; Actions d'expérience ; Tours les plus lents ; Comparaison sans fusion ; Contrôle interne — couverture et publication ; Chronologie vocale V2.

### Coûts (17 réglages, 23 autres blocs)

**Modèles (LLM)**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| État du compte (État) | Fin | `billing.service_plans` › `plans.<service>.account` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:277 |
| Abonnement ou crédit (Mode) | Fin | `billing.service_plans` › `plans.<service>.funding` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:288 |
| Crédit chargé (Crédit chargé ($)) | Fin | `billing.service_plans` › `plans.<service>.balanceUsd` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:300 |
| Crédit valable depuis (Valable depuis) | Fin | `billing.service_plans` › `plans.<service>.creditedOn` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:301 |
| Prix à l'usage (Prix pour 1 000 caractères ($) / Prix d'une minute ($)) | Fin | `billing.service_plans` › `plans.<service>.usdPerUnit` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:305 |
| Forfait choisi (Forfait publié) | Fin | `billing.service_plans` › `plans.<service>.tierId` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:322 |
| Paiement par mois ou par an (Facturation) | Fin | `billing.service_plans` › `plans.<service>.cadence` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:353 |
| Payé la première année (Payé pour la première année ($, remise comprise)) | Fin | `billing.service_plans` › `plans.<service>.firstYearFeeUsd` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:374 |
| Prix du renouvellement annuel (Montant d'un renouvellement ($ / an)) | Fin | `billing.service_plans` › `plans.<service>.renewalFeeUsd` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:375 |
| Prix payé par mois (Ce que tu paies / mois ($)) | Fin | `billing.service_plans` › `plans.<service>.monthlyFeeUsd` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:381 |
| Volume inclus par mois (Inclus par mois (<unité>)) | Fin | `billing.service_plans` › `plans.<service>.included` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:383 |
| Prix au-delà du forfait (Prix d'une unité au-dessus ($)) | Fin | `billing.service_plans` › `plans.<service>.overagePerUnitUsd` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:384 |
| Début de l'abonnement | Fin | `billing.service_plans` › `plans.<service>.startedOn` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:385 |
| Prochain renouvellement | Fin | `billing.service_plans` › `plans.<service>.renewsOn` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:389 |
| Fin de cette période | Fin | `billing.service_plans` › `plans.<service>.endedOn` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:393 |
| Garder le bloc des forfaits ouvert (Forfaits et crédits) | Expert | `ava:admin:service-plans-open:<family>` › `(ouvert ou replié)` | ce navigateur | tout de suite | — | components/admin/ServicePlanBoard.tsx:152 |

**Avatars vidéo**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Crédits utilisés par minute (Crédits par minute) | Expert | `billing.service_plans` › `plans.<service>.creditsPerMinute` | commune à tous | brouillon | service | components/admin/ServicePlanBoard.tsx:398 |

Autres blocs gardés : Carte de chaque service ; Choisir la période ; Coûts et volume ; Erreurs de calcul du coût ; Filtrer la consommation ; Recalculer les coûts manquants ; Graphiques des coûts ; Derniers appels ; Erreurs de coût par type ; Dernières erreurs de coût ; Forfaits des services de voix ; Choisir la période ; Chiffres clés de la voix ; Trop d'erreurs de voix ; Carte de chaque service de voix ; Comparer les services de voix ; Erreurs récentes ; Forfaits des services de vidéo ; Choisir la période ; Chiffres clés de la vidéo ; Trop de passages en voix seule ; Carte de chaque service de vidéo ; Sessions récentes.

### Modes de test (8 réglages, 4 autres blocs)

**Modes de test**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Gradium : parler pendant l'écriture (Voix Gradium pendant la génération) | Test | `ava_gameplay_settings` › `VOICE_INCREMENTAL_OUTPUT` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:340 |
| Parler dès la première phrase (Voix seule : parler dès la première phrase) | Test | `ava_gameplay_settings` › `VOICE_STREAMED_LLM` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:348 |
| Comment détecter une interruption (Détection d'interruption) | Test | `ava_gameplay_settings` › `VOICE_HANDS_FREE.interruptionStrategy` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:353 |
| Silence compté depuis | Test | `ava_gameplay_settings` › `VOICE_HANDS_FREE.endOfSpeechFrom` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:362 |
| Finir la phrase avant de s'arrêter (Interruption douce (fin de phrase, en ms)) | Test | `ava_gameplay_settings` › `VOICE_HANDS_FREE.softInterruptMs` | environnement | brouillon | — | components/GameMasterConfigTab.tsx:371 |
| Noter les vidéos pendant l'appel (Mode test cinématiques (note en direct)) | Test | `ava_video_trigger_settings` › `LIVE_TEST_MODE` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:249 |
| Format des vidéos sur téléphone (Présentation sur smartphone) | Test | `ava_video_trigger_settings` › `SMARTPHONE_VIDEO_MODE` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:259 |
| Départ du cadrage vertical (Départ du cadrage (%)) | Test | `ava_video_trigger_settings` › `SMARTPHONE_PAN_START` | environnement | brouillon | — | components/admin/video/CinematicRules.tsx:276 |

Autres blocs gardés : Réglages en mesure ; Badge « Mode test actif » ; Réglages de test (temporaires) ; Essayer l'écran téléphone sur ordinateur.

### Essais voix & mémoire (33 réglages, 24 autres blocs)

**Voix**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Personnage écouté (Personnage) | Essentiel | `speech_workshop_documents` › `intentTrials[].character` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:196 |
| Langue écoutée (Langue d'écoute) | Fin | `speech_workshop_documents` › `intentTrials[].locale` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:198 |
| Passage à jouer (Passage de Max) | Essentiel | `speech_workshop_documents` › `intentTrials[].passage.id` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:202 |
| Texte à jouer (Texte à jouer (modifiable)) | Essentiel | `speech_workshop_documents` › `intentTrials[].passage.text` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:205 |
| Émotion à jouer (Quelle émotion Max doit-il jouer ?) | Essentiel | `speech_workshop_documents` › `intentTrials[].intent.id` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:209 |
| Voix à comparer (Fournisseurs à comparer) | Essentiel | `speech_workshop_documents` › `intentTrials[].cards[].provider` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:213 |
| Votre note (Est-ce que ça correspond à l'intention ?) | Essentiel | `speech_workshop_documents` › `intentTrials[].cards[].rating` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:236 |
| Ce qui ne va pas (Qu'est-ce qui est off ? (obligatoire sous 5)) | Essentiel | `speech_workshop_documents` › `intentTrials[].cards[].off` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechIntentWorkshop.tsx:239 |
| Réplique | Fin | `speech_workshop_documents` › `comparisons[].line.id` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:225 |
| État du personnage (État de la fiche) | Fin | `speech_workshop_documents` › `comparisons[].line.state` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:227 |
| Texte de la réplique (Texte court à comparer) | Fin | `speech_workshop_documents` › `comparisons[].line.text` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:229 |
| Réglage testé | Fin | `speech_workshop_documents` › `comparisons[].control` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:238 |
| Valeur essayée (Valeur de l'essai) | Fin | `speech_workshop_documents` › `comparisons[].b` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:238 |
| Nom de la comparaison | Fin | `speech_workshop_documents` › `comparisons[].name` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:245 |
| Question posée (Hypothèse) | Fin | `speech_workshop_documents` › `comparisons[].hypothesis` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:246 |
| Note sur les mots (Mots / pensée) | Fin | `speech_workshop_documents` › `comparisons[].notes.words` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:247 |
| Note sur le rythme (Pauses / rythme) | Fin | `speech_workshop_documents` › `comparisons[].notes.rhythm` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:247 |
| Note sur l'émotion (Affect / timbre) | Fin | `speech_workshop_documents` › `comparisons[].notes.timbre` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:247 |
| Note sur les défauts du son (Clics / hoquets) | Fin | `speech_workshop_documents` › `comparisons[].notes.artifacts` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:247 |
| Votre avis (Avis humain) | Fin | `speech_workshop_documents` › `comparisons[].decision` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:248 |
| Personnage comparé (Personnage) | Fin | `speech_workshop_documents` › `comparisons[].character` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:264 |
| Service de voix comparé (Fournisseur de l'essai) | Fin | `speech_workshop_documents` › `comparisons[].provider` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:265 |
| Voix utilisée pour l'essai (Voix isolée) | Expert | `speech_workshop_documents` › `comparisons[].voice` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:267 |
| Force des émotions (Rugosité de la paire) | Expert | `speech_workshop_documents` › `comparisons[].level` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:268 |
| Ce qui est comparé (Comparaison) | Expert | `speech_workshop_documents` › `comparisons[].control` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:271 |
| Façon de recevoir le son (Transport demandé) | Expert | `speech_workshop_documents` › `comparisons[].transport` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:272 |
| Réserve de son avant lecture (Buffer streaming de la paire) | Expert | `speech_workshop_documents` › `comparisons[].bufferPreset` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:273 |
| Voix adaptée à l'état du personnage (Rendu par état du jeu (brouillon)) | Fin | `ava_speech_performance` › `enabled` | bac à sable seulement | brouillon, version contrôlée | — | components/SpeechAuditionBench.tsx:283 |
| Vitesse dans cet état (Débit relatif) | Fin | `ava_speech_performance` › `byCharacter.<personnage>.<état>.speed` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/SpeechAuditionBench.tsx:284 |
| Pauses dans cet état (Pauses) | Fin | `ava_speech_performance` › `byCharacter.<personnage>.<état>.pauses` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/SpeechAuditionBench.tsx:284 |
| Manière de parler dans cet état (Delivery) | Fin | `ava_speech_performance` › `byCharacter.<personnage>.<état>.delivery` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/SpeechAuditionBench.tsx:284 |
| Émotion dans cet état (Émotion) | Fin | `ava_speech_performance` › `byCharacter.<personnage>.<état>.emotion` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/SpeechAuditionBench.tsx:284 |
| Consigne de jeu dans cet état (Instruction) | Fin | `ava_speech_performance` › `byCharacter.<personnage>.<état>.instruction` | bac à sable seulement | brouillon, version contrôlée | 4 personnages | components/SpeechAuditionBench.tsx:284 |

Autres blocs gardés : Essai en 4 étapes ; Une carte par voix ; Enregistrer l'essai ; Résultats : émotion et service ; Recharger ou exporter les résultats ; Les 20 derniers essais ; Voix du personnage ; Réservé aux bacs à sable ; Comparaison en 4 étapes ; Répliques proposées ; Enregistrer sans écouter ; Réglages changés depuis l'enregistrement ; Comparaisons enregistrées ; Références et différences ; Preuves techniques ; Enregistrer le rendu dans le jeu ; Valeurs proposées par état ; 1. Question et périmètre ; Questions fréquentes des conversations ; 2. Paramètres de l'expérience ; Lancer l'essai ; 3. Mécanique observée ; 4. Candidats et décision d'injection ; 5. Texte effectivement injecté.

### Traces & notation (12 réglages, 25 autres blocs)

**Notation**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Base Notion des questions (ID de la base Notion) | Expert | `ava_eval_notion_database_id` › `id` | environnement | brouillon | — | components/admin/evalJudge/EvalCorpusPanel.tsx:116 |
| Poids : fidélité à la réponse visée (Fidélité à la réponse visée) | Expert | `ava_eval_score_weights` › `gold_fidelity` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : éléments exigés (Éléments exigés) | Expert | `ava_eval_score_weights` › `must_include` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : interdits respectés (Interdits respectés) | Expert | `ava_eval_score_weights` › `must_not` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : ton (Ton) | Expert | `ava_eval_score_weights` › `tone` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : longueur (Longueur) | Expert | `ava_eval_score_weights` › `length` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : voix du personnage (Voix du personnage) | Expert | `ava_eval_score_weights` › `character_voice` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : parole incarnée (Parole incarnée) | Expert | `ava_eval_score_weights` › `speech_quality` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : pas méta (Pas méta) | Expert | `ava_eval_score_weights` › `not_meta` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : impact vécu (Impact vécu) | Expert | `ava_eval_score_weights` › `lived_impact` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : canon et timeline (Canon et timeline) | Expert | `ava_eval_score_weights` › `canon_timeline` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |
| Poids : voix distincte (Voix distincte) | Expert | `ava_eval_score_weights` › `distinct_voice` | environnement | brouillon | — | components/admin/evalJudge/EvalScoringPanel.tsx:37 |

Autres blocs gardés : Lancer une session tracée ; Mode d'emploi rapide ; Session et tour ; État diagnostic et réseau ; Chronologie du tour ; Contenu envoyé, en bref ; Coût de la demande envoyée ; Les 8 parties de la trace ; Banc d'essai des réponses ; Vérifier le corpus Notion ; Questions du test ; Type de comparaison ; Réglages utilisés par le test ; Référence et candidat ; Un levier à la fois ; Modèle juge (température 0) ; Lancer le test ; Enregistrer ou revenir aux poids conseillés ; Référence contre candidat ; Écart par critère ; Écart par question ; Recommandations ; Classement des configurations ; Points faibles ; Tests précédents.

### Voix & écoute (52 réglages, 18 autres blocs)

**Écoute**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Service qui écoute le joueur (Activer / Actif) | Essentiel | `ava_stt_settings` › `activeProvider` | environnement | brouillon | — | components/STTConfigTab.tsx:280 |
| Noms à bien reconnaître (Dictionnaire custom (mots-clés partagés)) | Fin | `ava_stt_dictionary` › `terms` | environnement | brouillon | — | components/STTConfigTab.tsx:190 |
| Modèle (model) | Fin | `ava_stt_provider_settings` › `deepgram.model` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:167 |
| Mise en forme automatique (smart_format) | Fin | `ava_stt_provider_settings` › `deepgram.smartFormat` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:179 |
| Ponctuation automatique (punctuate) | Fin | `ava_stt_provider_settings` › `deepgram.punctuate` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:180 |
| Texte affiché pendant que le joueur parle (interim_results) | Expert | `ava_stt_provider_settings` › `deepgram.interimResults` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:181 |
| Détection du début de parole (vad_events) | Expert | `ava_stt_provider_settings` › `deepgram.vadEvents` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:182 |
| Garder les « euh » (filler_words) | Fin | `ava_stt_provider_settings` › `deepgram.fillerWords` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:183 |
| Nombres écrits en chiffres (numerals) | Fin | `ava_stt_provider_settings` › `deepgram.numerals` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:184 |
| Silence qui termine un segment (endpointing (ms)) | Expert | `ava_stt_provider_settings` › `deepgram.endpointing` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:185 |
| Silence qui termine la phrase (utterance_end_ms) | Expert | `ava_stt_provider_settings` › `deepgram.utteranceEndMs` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:188 |
| Mise en forme des phrases (format_turns) | Fin | `ava_stt_provider_settings` › `assemblyai.formatTurns` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:199 |
| Silence minimal en fin de phrase (min_end_of_turn_silence (ms)) | Expert | `ava_stt_provider_settings` › `assemblyai.minEndOfTurnSilenceWhenConfident` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:200 |
| Certitude que la phrase est finie (end_of_turn_confidence) | Expert | `ava_stt_provider_settings` › `assemblyai.endOfTurnConfidenceThreshold` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:203 |
| Modèle (model) | Fin | `ava_stt_provider_settings` › `openai_whisper.model` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:214 |
| Liberté d'interprétation (temperature) | Expert | `ava_stt_provider_settings` › `openai_whisper.temperature` | environnement | brouillon | — | components/stt/ProviderSettingsPanel.tsx:225 |

**Voix**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Modèle de voix (Modèle) | Essentiel | `ava_tts_settings` › `modelId` | environnement | brouillon | — | components/TTSConfigTab.tsx:375 |
| Vitesse de parole (Vitesse) | Fin | `ava_tts_settings` › `speed` | environnement | brouillon | — | components/TTSConfigTab.tsx:389 |
| Régularité de la voix (Stabilité) | Fin | `ava_tts_settings` › `stability` | environnement | brouillon | — | components/TTSConfigTab.tsx:394 |
| Fidélité à la voix d'origine (Similarity Boost) | Fin | `ava_tts_settings` › `similarityBoost` | environnement | brouillon | — | components/TTSConfigTab.tsx:398 |
| Intensité du jeu (Style) | Fin | `ava_tts_settings` › `style` | environnement | brouillon | — | components/TTSConfigTab.tsx:402 |
| Présence renforcée (Speaker Boost) | Fin | `ava_tts_settings` › `useSpeakerBoost` | environnement | brouillon | — | components/TTSConfigTab.tsx:408 |
| Priorité à la rapidité (Optimize streaming latency) | Expert | `ava_tts_settings` › `optimizeStreamingLatency` | environnement | brouillon | — | components/TTSConfigTab.tsx:416 |
| Modèle de voix (Modèle) | Essentiel | `ava_tts_settings_inworld` › `modelId` | environnement | brouillon | — | components/TTSConfigTab.tsx:430 |
| Vitesse de parole (Speaking rate) | Fin | `ava_tts_settings_inworld` › `speakingRate` | environnement | brouillon | — | components/TTSConfigTab.tsx:444 |
| Liberté de jeu (Delivery mode (tts-2)) | Fin | `ava_tts_settings_inworld` › `deliveryMode` | environnement | brouillon | — | components/TTSConfigTab.tsx:449 |
| Variante de langue (Variante de langue (BCP-47)) | Expert | `ava_tts_settings_inworld` › `language` | environnement | brouillon | — | components/TTSConfigTab.tsx:476 |
| Variabilité (anciens modèles) (Temperature (legacy tts-1 uniquement)) | Expert | `ava_tts_settings_inworld` › `temperature` | environnement | brouillon | — | components/TTSConfigTab.tsx:483 |
| Vitesse de parole (Vitesse de base) | Fin | `ava_tts_settings_fish` › `speed` | environnement | brouillon | — | components/TTSConfigTab.tsx:494 |
| Variabilité de la voix (Température) | Fin | `ava_tts_settings_fish` › `temperature` | environnement | brouillon | — | components/TTSConfigTab.tsx:499 |
| Diversité des intonations (Top-p) | Fin | `ava_tts_settings_fish` › `topP` | environnement | brouillon | — | components/TTSConfigTab.tsx:502 |
| Volume (Volume (dB)) | Fin | `ava_tts_settings_fish` › `volume` | environnement | brouillon | — | components/TTSConfigTab.tsx:505 |
| Émotion ajoutée automatiquement (Émotions automatiques depuis l'état du tour (ex. (sad), (whispering))) | Fin | `ava_tts_settings_fish` › `emotionTags` | environnement | brouillon | — | components/TTSConfigTab.tsx:511 |
| Émotion quand rien n'est indiqué (Émotion par défaut (tour neutre)) | Fin | `ava_tts_settings_fish` › `defaultEmotion` | environnement | brouillon | — | components/TTSConfigTab.tsx:516 |
| Voix de secours (ID de voix (reference_id)) | Expert | `ava_tts_settings_fish` › `referenceId` | environnement | brouillon | — | components/TTSConfigTab.tsx:527 |
| Modèle de voix (Modèle) | Expert | `ava_tts_settings_fish` › `model` | environnement | brouillon | — | components/TTSConfigTab.tsx:534 |
| Rapidité ou qualité (Latence) | Expert | `ava_tts_settings_fish` › `latency` | environnement | brouillon | — | components/TTSConfigTab.tsx:544 |
| Format du son (Format audio) | Expert | `ava_tts_settings_fish` › `format` | environnement | brouillon | — | components/TTSConfigTab.tsx:553 |
| Qualité du MP3 (Débit MP3) | Expert | `ava_tts_settings_fish` › `mp3Bitrate` | environnement | brouillon | — | components/TTSConfigTab.tsx:564 |
| Lire correctement nombres et dates (Normaliser le texte (nombres, dates)) | Expert | `ava_tts_settings_fish` › `normalize` | environnement | brouillon | — | components/TTSConfigTab.tsx:574 |
| Longueur des morceaux lus (Longueur de segment) | Expert | `ava_tts_settings_fish` › `chunkLength` | environnement | brouillon | — | components/TTSConfigTab.tsx:580 |
| Rythme de la parole (Rythme global (padding_bonus)) | Fin | `ava_tts_settings_gradium` › `byCharacter.<personnage>.paddingBonus` | environnement | brouillon | 4 personnages | components/TTSConfigTab.tsx:622 |
| Variabilité de la voix (Temperature (temp)) | Fin | `ava_tts_settings_gradium` › `byCharacter.<personnage>.temp` | environnement | brouillon | 4 personnages | components/TTSConfigTab.tsx:628 |
| Fidélité à la voix d'origine (Voice similarity (cfg_coef)) | Fin | `ava_tts_settings_gradium` › `byCharacter.<personnage>.cfgCoef` | environnement | brouillon | 4 personnages | components/TTSConfigTab.tsx:632 |
| Règles de lecture (Rewrite rules) | Expert | `ava_tts_settings_gradium` › `byCharacter.<personnage>.rewriteRules` | environnement | brouillon | 4 personnages | components/TTSConfigTab.tsx:639 |
| Liste de prononciations (Pronunciation ID) | Expert | `ava_tts_settings_gradium` › `byCharacter.<personnage>.pronunciationId` | environnement | brouillon | 4 personnages | components/TTSConfigTab.tsx:646 |
| Format du son (Format audio (commun)) | Expert | `ava_tts_settings_gradium` › `outputFormat` | environnement | brouillon | — | components/TTSConfigTab.tsx:653 |
| Format du son en direct (Format streaming) | Expert | `ava_tts_settings_gradium` › `streamingFormat` | environnement | brouillon | — | components/TTSConfigTab.tsx:664 |
| Voix envoyée en direct (Streaming WebSocket) | Expert | `ava_tts_settings_gradium` › `streamingEnabled` | environnement | brouillon | — | components/TTSConfigTab.tsx:676 |
| Modèle de voix (Modèle) | Essentiel | `ava_tts_settings_cartesia` › `modelId` | environnement | brouillon | — | components/TTSConfigTab.tsx:699 |
| Voix de secours (Voice ID (défaut admin)) | Expert | `ava_tts_settings_cartesia` › `voiceId` | environnement | brouillon | — | components/TTSConfigTab.tsx:714 |
| Langue de lecture (Langue) | Expert | `ava_tts_settings_cartesia` › `language` | environnement | brouillon | — | components/TTSConfigTab.tsx:721 |

Autres blocs gardés : Services d'écoute disponibles ; Enregistrer le service actif ; Vérifier les connexions ; Revenir à Deepgram ; Service préparé mais pas terminé ; Enregistrer ou réinitialiser le dictionnaire ; Services qui lisent le dictionnaire ; Enregistrer les réglages du service ; Gradium : aucun réglage ; Ouvrir l'atelier de voix ; Choisir le service de voix par appareil ; Saisir la voix de chaque personnage ; Réglages tout prêts ; Ce que chaque voix sait jouer ; Enregistrer les voix ; Revenir aux valeurs par défaut ; Personnage réglé ; Valeurs enregistrées sans commande à l'écran.

### Avatars vidéo (92 réglages, 11 autres blocs)

**Avatars**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Service vidéo utilisé (HeyGen LiveAvatar / Tavus / Anam / LemonSlice / Nuance Labs) | Essentiel | `ava_streaming_avatar_settings` › `activeProvider` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:187 |
| Attente maximale de la connexion (Timeout de connexion (ms)) | Expert | `ava_streaming_avatar_settings` › `connectionTimeoutMs` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:217 |
| Attente avant la voix de secours (Délai avant repli TTS (ms)) | Expert | `ava_streaming_avatar_settings` › `fallbackTimeoutMs` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:224 |
| Visage (Avatar ID) | Essentiel | `ava_streaming_avatar_settings` › `heygen.avatarId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:325 |
| Voix (Voice ID) | Essentiel | `ava_streaming_avatar_settings` › `heygen.voiceId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:326 |
| Langue | Fin | `ava_streaming_avatar_settings` › `heygen.language` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:327 |
| Qualité de l'image (Qualité vidéo) | Fin | `ava_streaming_avatar_settings` › `heygen.quality` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:328 |
| Mode d'essai HeyGen (Sandbox) | Fin | `ava_streaming_avatar_settings` › `heygen.sandbox` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:335 |
| Contexte HeyGen (facultatif) (Context ID (optionnel)) | Expert | `ava_streaming_avatar_settings` › `heygen.contextId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:342 |
| Format de l'image (Encodage vidéo) | Expert | `ava_streaming_avatar_settings` › `heygen.encoding` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:344 |
| Durée maximale de la vidéo (Durée maximale de session (s)) | Expert | `ava_streaming_avatar_settings` › `heygen.maxSessionDurationSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:351 |
| Réglages de la voix (Réglages de voix) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.engine` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:358 |
| Modèle de voix (Modèle ElevenLabs) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.model` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:368 |
| Régularité de la voix (Stabilité) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.stability` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:374 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:375 |
| Fidélité à la voix d'origine (Similarité) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.similarityBoost` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:376 |
| Intensité du jeu (Style) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.style` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:377 |
| Présence renforcée (Speaker boost) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.elevenLabs.useSpeakerBoost` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:379 |
| Modèle de voix (Modèle Fish) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.fish.model` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:387 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.fish.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:392 |
| Rapidité ou qualité (Latence) | Expert | `ava_streaming_avatar_settings` › `heygen.voiceSettings.fish.latencyMode` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:394 |
| Modèle de voix (Modèle Cartesia) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.cartesia.model` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:405 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `heygen.voiceSettings.cartesia.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:410 |
| Voix entendue (Source de la voix) | Essentiel | `ava_streaming_avatar_settings` › `tavus.voiceSource` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:452 |
| Visage (Face ID (ex-Replica ID)) | Essentiel | `ava_streaming_avatar_settings` › `tavus.replicaId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:466 |
| Profil Tavus (PAL ID (ex-Persona ID)) | Essentiel | `ava_streaming_avatar_settings` › `tavus.personaId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:467 |
| Langues parlées (Langues) | Fin | `ava_streaming_avatar_settings` › `tavus.languages` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:468 |
| Durée maximale de la vidéo (Durée maximale (s)) | Expert | `ava_streaming_avatar_settings` › `tavus.maxDurationSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:469 |
| Visage quand il parle (Émotion en parlant) | Fin | `ava_streaming_avatar_settings` › `tavus.emotion` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:470 |
| Visage quand il écoute (Émotion en écoutant) | Fin | `ava_streaming_avatar_settings` › `tavus.listeningEmotion` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:481 |
| Ton de la réplique (Balise Echo en parlant) | Fin | `ava_streaming_avatar_settings` › `tavus.echoEmotion` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:492 |
| Fermeture si personne ne rejoint (Fermeture si personne ne rejoint (s)) | Expert | `ava_streaming_avatar_settings` › `tavus.participantAbsentTimeoutSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:513 |
| Fermeture après le départ du joueur (Fermeture après départ du joueur (s)) | Expert | `ava_streaming_avatar_settings` › `tavus.participantLeftTimeoutSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:514 |
| Sous-titres de Tavus (Sous-titres Tavus) | Expert | `ava_streaming_avatar_settings` › `tavus.enableClosedCaptions` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:515 |
| Fond vert | Expert | `ava_streaming_avatar_settings` › `tavus.applyGreenscreen` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:516 |
| Règles européennes (Politique UE) | Expert | `ava_streaming_avatar_settings` › `tavus.euPolicy` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:517 |
| Parler dès la première phrase (Parler dès la première phrase (prototype)) | Test | `ava_streaming_avatar_settings` › `tavus.streamedLlm` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:520 |
| Visage du personnage (Face ID) | Essentiel | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.faceId` | commune à tous | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:577 |
| Voix entendue pour ce personnage (Source de la voix) | Fin | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.voiceSource` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:586 |
| Ton de la réplique pour ce personnage (Balise Echo en parlant) | Fin | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.echoEmotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:601 |
| Visage quand ce personnage parle (Émotion en parlant) | Fin | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.emotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:616 |
| Visage quand ce personnage écoute (Émotion en écoutant) | Fin | `ava_streaming_avatar_settings` › `tavus.characters.<personnage>.listeningEmotion` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:631 |
| Visage (Avatar ID) | Essentiel | `ava_streaming_avatar_settings` › `anam.avatarId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:722 |
| Voix (Voice ID) | Essentiel | `ava_streaming_avatar_settings` › `anam.voiceId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:723 |
| Modèle du visage (Modèle d'avatar) | Essentiel | `ava_streaming_avatar_settings` › `anam.avatarModel` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:724 |
| Langue | Fin | `ava_streaming_avatar_settings` › `anam.languageCode` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:731 |
| Émotion du visage | Fin | `ava_streaming_avatar_settings` › `anam.emotionCueMode` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:732 |
| Émotion quand rien n'est indiqué (Balise de repli) | Fin | `ava_streaming_avatar_settings` › `anam.speakingCue` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:740 |
| Style de jeu (Style de jeu (Director Notes)) | Fin | `ava_streaming_avatar_settings` › `anam.directorNotes.mode` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:749 |
| Style tout prêt (Style préréglé) | Fin | `ava_streaming_avatar_settings` › `anam.directorNotes.presetStyle` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:757 |
| Expressivité du visage (Expressivité) | Fin | `ava_streaming_avatar_settings` › `anam.directorNotes.expressivity` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:764 |
| Attitude quand il parle (Attitude en parlant) | Fin | `ava_streaming_avatar_settings` › `anam.directorNotes.customStylePrompt` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:772 |
| Attitude quand il écoute (Attitude au repos (écoute)) | Fin | `ava_streaming_avatar_settings` › `anam.directorNotes.customIdlingStylePrompt` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:773 |
| Parler dès la première phrase (Parler dès la première phrase (en mesure)) | Test | `ava_streaming_avatar_settings` › `anam.streamedLlm` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:777 |
| Durée maximale de la vidéo (Durée maximale de session (s)) | Expert | `ava_streaming_avatar_settings` › `anam.maxSessionLengthSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:781 |
| Lèvres et voix ensemble (Synchro labiale) | Expert | `ava_streaming_avatar_settings` › `anam.lipSync.mode` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:783 |
| Décalage fixe des lèvres (Décalage manuel (ms)) | Expert | `ava_streaming_avatar_settings` › `anam.lipSync.manualShiftMs` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:791 |
| Qualité de l'image (Qualité vidéo) | Fin | `ava_streaming_avatar_settings` › `anam.sessionOptions.videoQuality` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:799 |
| Région des serveurs (Région) | Expert | `ava_streaming_avatar_settings` › `anam.sessionOptions.region` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:805 |
| Si la région est indisponible (Politique de région) | Expert | `ava_streaming_avatar_settings` › `anam.sessionOptions.regionPolicy` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:812 |
| Garder la vidéo chez Anam (Enregistrement chez Anam) | Expert | `ava_streaming_avatar_settings` › `anam.sessionOptions.keepRecording` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:818 |
| Garder les textes chez Anam (Transcriptions chez Anam) | Expert | `ava_streaming_avatar_settings` › `anam.sessionOptions.keepTranscripts` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:819 |
| Réglages de la voix (Réglages de voix) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.engine` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:821 |
| Expression pour chaque émotion (Correspondance émotion → balise, par personnage) | Fin | `ava_streaming_avatar_settings` › `anam.emotionCues.<personnage>.<émotion>` | environnement | brouillon | 4 personnages | components/StreamingAvatarConfigTab.tsx:948 |
| Modèle de voix (Modèle ElevenLabs) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.model` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:831 |
| Régularité de la voix (Stabilité) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.stability` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:837 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:840 |
| Fidélité à la voix d'origine (Similarité) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.similarityBoost` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:838 |
| Intensité du jeu (Style) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.style` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:839 |
| Présence renforcée (Speaker boost) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.elevenLabs.useSpeakerBoost` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:842 |
| Volume | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.cartesia.volume` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:849 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.cartesia.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:850 |
| Émotion de la voix | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.cartesia.emotion` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:853 |
| Volume | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.fish.volume` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:862 |
| Vitesse de parole (Vitesse) | Fin | `ava_streaming_avatar_settings` › `anam.voiceGenerationOptions.fish.speed` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:863 |
| Visage (Agent ID) | Essentiel | `ava_streaming_avatar_settings` › `lemonslice.agentId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:1039 |
| Image du visage (Image de l'avatar (URL https)) | Essentiel | `ava_streaming_avatar_settings` › `lemonslice.agentImageUrl` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:1040 |
| Modèle du visage (Modèle) | Essentiel | `ava_streaming_avatar_settings` › `lemonslice.model` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1041 |
| Qualité du son envoyé (Fréquence audio) | Expert | `ava_streaming_avatar_settings` › `lemonslice.audioSampleRate` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1043 |
| Attitude quand il parle (Attitude en parlant (agent_prompt)) | Fin | `ava_streaming_avatar_settings` › `lemonslice.agentPrompt` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1051 |
| Attitude quand il écoute (Attitude au repos (agent_idle_prompt)) | Fin | `ava_streaming_avatar_settings` › `lemonslice.agentIdlePrompt` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1052 |
| Fermeture après inactivité (Délai d'inactivité (s)) | Expert | `ava_streaming_avatar_settings` › `lemonslice.idleTimeoutSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1056 |
| Silence qui termine la réplique (Fin de réponse sans audio (s)) | Expert | `ava_streaming_avatar_settings` › `lemonslice.responseDoneTimeoutSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1057 |
| Durée maximale de la vidéo (Durée maximale de la salle (s)) | Expert | `ava_streaming_avatar_settings` › `lemonslice.roomMaxSeconds` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1058 |
| Format de l'image (Format) | Expert | `ava_streaming_avatar_settings` › `lemonslice.aspectRatio` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1059 |
| Recadrer l'image (Recadrer l'image (edit_image)) | Expert | `ava_streaming_avatar_settings` › `lemonslice.editImage` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1060 |
| Cadrage | Expert | `ava_streaming_avatar_settings` › `lemonslice.editImageVariant` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1061 |
| Hocher la tête en écoutant (Hochement pendant que le joueur parle) | Expert | `ava_streaming_avatar_settings` › `lemonslice.listenAction` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1064 |
| Visage et voix (Persona) | Essentiel | `ava_streaming_avatar_settings` › `nuance.personaId` | commune à tous | brouillon | — | components/StreamingAvatarConfigTab.tsx:1130 |
| Qui écrit les réponses (Pilotage) | Essentiel | `ava_streaming_avatar_settings` › `nuance.drive` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1137 |
| Expressivité du visage | Fin | `ava_streaming_avatar_settings` › `nuance.expressiveness` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1146 |
| Consigne donnée au personnage (Consigne de la persona) | Fin | `ava_streaming_avatar_settings` › `nuance.systemPrompt` | environnement | brouillon | — | components/StreamingAvatarConfigTab.tsx:1155 |

Autres blocs gardés : Choisir vidéo ou voix par appareil ; Identifiants communs à la production ; Services vidéo disponibles ; Voix réellement jouée ; Enregistrer les réglages vidéo ; Vérifier la configuration Tavus ; Vérifier la configuration Anam ; Remettre les expressions de départ ; Expression souriante choisie ; Tester le visage ; Mesures de l'essai.

### Modèles & mémoire (51 réglages, 13 autres blocs)

**Modèles**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Modèle des personnages (Modèle) | Fin | `ava_llm_settings` › `LLM_MODEL` | environnement | brouillon | — | components/LLMConfigTab.tsx:205 |
| Autre modèle, par son identifiant (Modèle custom OpenRouter (ex: deepseek/deepseek-r1)) | Expert | `ava_llm_settings` › `LLM_MODEL` | environnement | brouillon | — | components/LLMConfigTab.tsx:226 |
| Réfléchir avant de répondre (Reasoning) | Expert | `ava_llm_settings` › `LLM_REASONING.<modèle>` | environnement | brouillon | — | components/LLMConfigTab.tsx:76 |
| Part de surprise des réponses (Température) | Fin | `ava_llm_settings` › `LLM_TEMPERATURE` | environnement | brouillon | — | components/LLMConfigTab.tsx:253 |
| Longueur maximum d'une réponse (Max Tokens) | Fin | `ava_llm_settings` › `LLM_MAX_TOKENS` | environnement | brouillon | — | components/LLMConfigTab.tsx:269 |
| Variété du vocabulaire (Top P) | Expert | `ava_llm_settings` › `LLM_TOP_P` | environnement | brouillon | — | components/LLMConfigTab.tsx:285 |
| Choisir l'hébergeur le plus rapide (Répondre avec l'hébergeur le plus rapide) | Expert | `ava_llm_settings` › `LLM_CHARACTER_PROVIDER` | environnement | brouillon | — | components/LLMConfigTab.tsx:301 |
| Modèle du maître du jeu (Modèle) | Expert | `ava_llm_settings` › `LLM_MODEL_GM` | environnement | brouillon | — | components/LLMConfigTab.tsx:326 |
| Autre modèle, par son identifiant (Modèle custom pour le Game Master) | Expert | `ava_llm_settings` › `LLM_MODEL_GM` | environnement | brouillon | — | components/LLMConfigTab.tsx:353 |
| Part de surprise de l'analyse (Température) | Expert | `ava_llm_settings` › `LLM_GM_TEMPERATURE` | environnement | brouillon | — | components/LLMConfigTab.tsx:375 |
| Longueur maximum de l'analyse (Max Tokens) | Expert | `ava_llm_settings` › `LLM_MAX_TOKENS_GM` | environnement | brouillon | — | components/LLMConfigTab.tsx:391 |

**Mémoire**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Index utilisé pour les souvenirs (Profils d'embedding) | Expert | `rag_index_state` › `active_profile` | commune à tous | tout de suite | — | components/RAGConfigTab.tsx:306 |
| Modèle qui trie les souvenirs (Modèle Voyage) | Expert | `ava_gameplay_settings` › `RAG_RERANK_MODEL` | environnement | brouillon | — | components/RAGConfigTab.tsx:390 |
| Trier les souvenirs par pertinence (Reranking sémantique) | Expert | `ava_gameplay_settings` › `RAG_RERANK_ENABLED` | environnement | brouillon | — | components/RAGConfigTab.tsx:403 |
| Couper les textes trop longs (Troncature de sécurité Voyage) | Expert | `ava_gameplay_settings` › `RAG_RERANK_TRUNCATION` | environnement | brouillon | — | components/RAGConfigTab.tsx:412 |
| Version des consignes de Max (Variante du prompt Max) | Test | `ava_gameplay_settings` › `MAX_PROMPT_VARIANT` | environnement | brouillon | — | components/RAGConfigTab.tsx:429 |
| Ressemblance minimum (Seuil cosine minimal) | Expert | `ava_gameplay_settings` › `RAG_MATCH_THRESHOLD` | environnement | brouillon | — | components/RAGConfigTab.tsx:464 |
| Chercher aussi avec la question seule (Recherche fusionnée (question seule + contexte)) | Expert | `ava_gameplay_settings` › `RAG_QUERY_FUSION` | environnement | brouillon | — | components/RAGConfigTab.tsx:471 |
| Souvenirs examinés (Vivier de candidats (retrieve_k)) | Expert | `ava_gameplay_settings` › `RAG_RETRIEVE_K` | environnement | brouillon | — | components/RAGConfigTab.tsx:481 |
| Souvenirs donnés au personnage (Résultats finaux du retrieval (top_k)) | Expert | `ava_gameplay_settings` › `RAG_TOP_K` | environnement | brouillon | — | components/RAGConfigTab.tsx:488 |

**Sans écran aujourd'hui**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Consigne de la relance ((aucun écran)) ⚠ | Expert | `ava_questionnaire_followup_settings` › `prompt` | environnement | brouillon | — | services/settingsService.ts:568 |
| Attente maximum de la relance ((aucun écran)) ⚠ | Expert | `ava_questionnaire_followup_settings` › `timeoutMs` | environnement | brouillon | — | services/settingsService.ts:595 |
| Modèle de la relance ((aucun écran)) ⚠ | Expert | `ava_questionnaire_followup_settings` › `model` | environnement | brouillon | — | services/settingsService.ts:596 |
| Persona (Persona (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `persona` | environnement | brouillon | — | services/settingsService.ts:1165 |
| Objectifs (Objectifs (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `objectives` | environnement | brouillon | — | services/settingsService.ts:1166 |
| Contexte de rôle (Contexte de rôle (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `roleContext` | environnement | brouillon | — | services/settingsService.ts:1167 |
| Historique stable (Historique stable (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `longTermMemory` | environnement | brouillon | — | services/settingsService.ts:1168 |
| Style de réponse (Style de réponse (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `responseStyle` | environnement | brouillon | — | services/settingsService.ts:1169 |
| Politique de savoir autorisé (Politique de savoir autorisé (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `allowedKnowledgePolicy` | environnement | brouillon | — | services/settingsService.ts:1170 |
| Affirmations interdites (Affirmations interdites (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `forbiddenAssertions` | environnement | brouillon | — | services/settingsService.ts:1171 |
| Sujets interdits (Sujets interdits (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `forbiddenTopics` | environnement | brouillon | — | services/settingsService.ts:1172 |
| Politique d'incertitude (Politique d'incertitude (écran non monté)) ⚠ | Expert | `ava_max_prompt_control_settings` › `uncertaintyPolicy` | environnement | brouillon | — | services/settingsService.ts:1173 |
| Résumer la conversation tous les ((aucun écran)) ⚠ | Expert | `ava_gameplay_settings` › `RAG_SUMMARY_EVERY_N_TURNS` | environnement | brouillon | — | services/prd4Orchestrator.ts:820 |
| Réécrire la question avant la recherche ((aucun écran)) ⚠ | Expert | `ava_gameplay_settings` › `RAG_QUERY_REWRITE_ENABLED` | environnement | brouillon | — | services/settingsService.ts:852 |
| Fournisseur de l'index ((aucun écran)) ⚠ | Expert | `ava_gameplay_settings` › `RAG_EMBEDDING_PROVIDER` | environnement | brouillon | — | services/settingsService.ts:853 |
| Durée de la vidéo d'attente ((aucun écran)) ⚠ | Expert | `ava_gameplay_settings` › `VIDEO_PLACEHOLDER_DURATION` | environnement | brouillon | — | services/settingsService.ts:859 |
| Choisir une vidéo selon l'émotion ((aucun écran)) ⚠ | Expert | `ava_video_trigger_settings` › `AMBIANCE_LINK` | environnement | brouillon | — | services/cinematicSelectionRules.ts:53 |
| Balises d'émotion pour Gradium ((aucun écran)) ⚠ | Expert | `ava_speech_performance` › `gradiumTagsEnabled` | bac à sable seulement | brouillon, version contrôlée | — | services/tts/speechPerformanceSettings.ts:59 |
| ElevenLabs : format du son ((aucun écran)) | Expert | `ava_tts_settings` › `outputFormat` | environnement | brouillon | — | services/settingsService.ts:432 |
| ElevenLabs : langue envoyée ((aucun écran)) | Expert | `ava_tts_settings` › `languageCode` | environnement | brouillon | — | services/settingsService.ts:434 |
| ElevenLabs : lecture des nombres ((aucun écran)) | Expert | `ava_tts_settings` › `applyTextNormalization` | environnement | brouillon | — | services/settingsService.ts:435 |
| ElevenLabs : graine ((aucun écran)) | Expert | `ava_tts_settings` › `seed` | environnement | brouillon | — | services/settingsService.ts:436 |
| Inworld : voix de départ ((aucun écran)) | Expert | `ava_tts_settings_inworld` › `voiceId` | environnement | brouillon | — | services/tts/providerSettings.ts:18 |
| Gradium : voix de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `voiceId` | environnement | brouillon | — | services/tts/providerSettings.ts:160 |
| Gradium : variabilité de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `temp` | environnement | brouillon | — | services/tts/providerSettings.ts:140 |
| Gradium : fidélité de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `cfgCoef` | environnement | brouillon | — | services/tts/providerSettings.ts:142 |
| Gradium : rythme de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `paddingBonus` | environnement | brouillon | — | services/tts/providerSettings.ts:144 |
| Gradium : règles de lecture de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `rewriteRules` | environnement | brouillon | — | services/tts/providerSettings.ts:146 |
| Gradium : prononciations de départ ((aucun écran)) | Expert | `ava_tts_settings_gradium` › `pronunciationId` | environnement | brouillon | — | services/tts/providerSettings.ts:148 |
| Gradium : pauses jouées ((aucun écran)) | Expert | `ava_speech_performance` › `gradiumPausesEnabled` | bac à sable seulement | brouillon, version contrôlée | — | services/tts/speechPerformanceSettings.ts:34 |
| Lettre d'information : adresse d'inscription ((aucun écran)) | Expert | `ava_newsletter_settings` › `SUBSCRIBE_URL` | environnement | brouillon | — | services/settingsService.ts:1057 |

Autres blocs gardés : Tout remettre d'origine ; Fiche de chaque modèle ; Réglages en cours ; État de l'index ; Changer d'index ; Index commun à tous ; Résultats observés en jeu ; Place réservée aux souvenirs ; Appliquer les réglages ; Réglages en cours ; Textes de l'index ; Détail d'un texte ; Réglages cachés.

### Mode d'emploi (3 réglages, 18 autres blocs)

**Ancien validateur**

| Réglage | Niveau | Clé › champ | Portée | Enregistrement | Répété pour | Source |
|---|---|---|---|---|---|---|
| Mode du contrôle (Mode opérationnel) | Expert | `ava_anti_hallucination_validator_settings` › `mode` | environnement | brouillon | — | components/AntiHallucinationValidatorTab.tsx:156 |
| Faits autorisés (Faits autorisés globaux) | Expert | `ava_anti_hallucination_validator_settings` › `authorizedFacts` | environnement | brouillon | — | components/AntiHallucinationValidatorTab.tsx:191 |
| Affirmations à bloquer (Règles d'assertions bloquées) | Expert | `ava_anti_hallucination_validator_settings` › `blockedAssertionRules` | environnement | brouillon | — | components/AntiHallucinationValidatorTab.tsx:203 |

Autres blocs gardés : Votre compte et votre environnement ; En deux mots ; Ton compte et tes droits ; Ce qui est isolé par sandbox ; Ce qui est partagé avec tout le monde ; Comment tester en sandbox ; Les 5 bons réflexes ; Coûts et métriques ; Architecture technique ; Mécanique d'un tour ; La règle de fluidité ; Écran d'une ancienne version ; Nombre de faits et de règles ; Remettre d'origine ; Aperçu de la fusion ; Résumé des 50 dernières parties ; Dernier tour local ; Détail par session.

### Comparer les environnements (0 réglage, 8 autres blocs)

Autres blocs gardés : Comparer les cinq environnements ; Lecture incomplète ; La vidéo sort-elle ? ; Dernières parties ; Qui ne suit pas la sandbox d'Ulrich ? ; Écarts champ par champ ; Réglages vus ou entendus par le joueur ; Ce qui n'est pas comparé.
