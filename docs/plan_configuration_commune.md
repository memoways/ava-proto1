# Configuration de référence commune (chantier S2)

Chantier S2 de la [carte des chantiers structurels](plan_chantiers_structurels.md) : les sandbox doivent jouer la
même expérience, pour que les essais de Benoît et Romed mesurent ce qu'Ulrich écoute. Restent propres à chaque
environnement : sortie voix ou avatar, appareil, langues, base d'évaluation.

| Lot | Contenu | État |
|---|---|---|
| 1 | Inventaire, module de comparaison, écran Admin « Comparer les environnements » en lecture seule, rapport daté | livré le 7 décembre 2026 |
| 2 | Aligner production et sandbox sur sandbox-ulrich (écriture de réglages) | **fait le 8 décembre 2026** ([compte rendu](alignement_environnements_s2_2.md)) |
| 3 | L'écran de comparaison couvre tous les réglages et identifiants et marque en rouge tout écart à la référence figée | **livré le 8 décembre 2026** |

## Lot 1 (7 décembre 2026) — comparer, sans rien changer

- `src/services/environmentComparison.ts` (pur) : pour chaque champ et chaque environnement, la valeur effective, sa
  provenance (défaut du code, héritée de la production, propre à la sandbox, version d'orchestration publiée) et le
  classement du champ : identique partout, différent, propre par nature. Règle des réglages : celle de
  `resolveSettingRows` (défauts du code ← production ← sandbox, champ de premier niveau par champ de premier niveau).
  Les réglages d'orchestration (cadre bénévole, Game Master) viennent de la **version publiée de chaque
  environnement**, sans héritage de la production. Tests : `environmentComparison.test.ts`.
- `src/services/environmentComparisonReader.ts` : deux SELECT (admin_settings des clés comparées pour les cinq
  environnements, versions d'orchestration publiées). Aucune écriture.
- Écran : Admin › Mon compte › **Comparer les environnements** (`/admin/mon-compte/comparer-environnements`, sous Expérience jusqu'au 8 décembre). Aucun
  bouton d'écriture ; écarts en tête ; « Relire » relance la lecture.
- **Droits (RLS vérifiées le 7 décembre)** : `admin_settings` « Members read all settings » et
  `experience_orchestration_versions` « Named members full access » laissent un membre Admin lire les cinq
  environnements. Un non-membre lirait zéro ligne sans erreur : l'écran affiche alors une alerte nommant les
  environnements sans aucune donnée lue.
- **Écart de lecture signalé (⚠)** : la copie locale de l'appel (`hydrateExperienceSettings`) garde la ligne d'une
  sandbox **entière** (sinon la production) ; un champ absent de cette ligne y prend le défaut du code, pas la valeur
  de production, alors que l'Admin fusionne production ← sandbox. L'écran signale ce cas quand les deux valeurs
  diffèrent. Le 7 décembre, aucun champ comparé n'est concerné (cas hors inventaire : `LLM_GM_TEMPERATURE` absent
  de la ligne de Julien).
- Le banc S1 ne s'applique pas : aucun changement de parole.

## Inventaire des réglages vus ou entendus par le joueur

Parti de la § 2 de la [configuration de la campagne](configuration_campagne_tests_decembre.md). Les défauts sont lus
dans le code par le module (aucune valeur recopiée à la main). Nature : **E** expérience (doit être commune),
**S** sortie, **A** appareil, **L** langue, **V** base d'évaluation (propres par nature).

| Domaine | Clé › champ | Défaut du code | Effet pour le joueur | Nature |
|---|---|---|---|---|
| Sortie | `ava_output_settings` › `mode` | `tts` (voix seule) | visage animé ou voix seule ; coût vidéo | S |
| Sortie | `ava_streaming_avatar_settings` › `activeProvider` | `heygen` | fournisseur d'avatar général | S |
| Sortie | `ava_streaming_avatar_settings` › `characterLinks.max/emma.provider` | aucun (fournisseur général) | avatar propre à Max, à Emma (`none` : pas d'avatar) | S |
| Sortie | `ava_streaming_avatar_settings` › `tavus.maxDurationSeconds` | 900 s | durée maximale d'un appel vidéo Tavus | S |
| Sortie | `ava_tts_active_provider` › `provider` | `elevenlabs` | moteur de voix | S |
| Cadre et GM | orchestration publiée › `frame.enabled` | non | rôle de bénévole, film vu / pas vu, posture transmis au personnage | E |
| Cadre et GM | orchestration publiée › `editor.gmMode` | `full` | consignes du Game Master | E |
| Cadre et GM | orchestration publiée › `editor.characterTimeCues` | oui | repères de durée d'appel | E |
| Cadre et GM | orchestration publiée › `editor.allowCinematics` | oui | le Game Master peut lancer une vidéo | E |
| Cadre et GM | orchestration publiée › `activeCharacters` | personnages actifs du registre | personnages joignables | E |
| Cadre et GM | `ava_llm_settings` › `LLM_MODEL_GM` | modèle texte par défaut | qualité et délai des consignes | E |
| Réplique | `ava_llm_settings` › `LLM_MODEL`, `LLM_MAX_TOKENS`, `LLM_TEMPERATURE`, `LLM_CHARACTER_PROVIDER` | réglages de `config/settings.json` ; routage par défaut | manière, longueur, variété, délai de la réplique | E |
| Réplique | `ava_gameplay_settings` › `MAX_PROMPT_VARIANT` | `legacy` (normalisé) | consigne envoyée au modèle | E |
| Réplique | `ava_character_sheet_compression` › `byCharacter` | `full` pour tous | part de la fiche Notion reçue | E |
| Réplique | `ava_speech_performance` › `enabled`, `pacing` | non ; rythme par défaut | voix selon l'état, intensité des émotions | E |
| Souvenirs | `ava_gameplay_settings` › `RAG_QUERY_FUSION`, `RAG_RETRIEVE_K`, `RAG_TOP_K` | non ; vivier et nombre de `settings.json` | justesse des souvenirs | E |
| Extraits | `ava_extract_settings` › `ENABLED`, `PLACEMENT`, `MIN_TURNS_BETWEEN`, `MIN_TURNS_BEFORE_FIRST`, `MEMORY_LINK` | non ; `during` ; 2 ; 2 ; `preference` | présence, moment et fréquence des extraits | E |
| Cinématiques | `ava_video_trigger_settings` › `ENABLED`, `PRESENTATION`, `OVERLAY_CUE_ALIGNED`, `MIN_TURNS_BETWEEN`, `MIN_TURNS_BEFORE_FIRST`, `MIN_EXTRACTS_BEFORE_CINEMATIC`, `MUTE_CINEMATICS_ON_SMARTPHONE`, `SMARTPHONE_VIDEO_MODE` | oui ; `interrupt` ; non ; 3 ; 3 ; 2 ; non ; `current` | présence, moment, fréquence et son des vidéos | E |
| Parole et écoute | `ava_gameplay_settings` › `VOICE_HANDS_FREE.endOfSpeechMs`, `.hesitationExtraMs` | valeurs de `HANDS_FREE_DEFAULTS` | silence avant la réponse, hésitation tolérée | E |
| Parole et écoute | `ava_gameplay_settings` › `VOICE_STREAMED_LLM`, `VOICE_INCREMENTAL_OUTPUT` | non ; non | la voix démarre avant la fin de la réponse | E |
| Appel | `ava_gameplay_settings` › `TIMEOUT_SECONDS`, `CALL_SHORTCUT_AFTER_EXCHANGES` | `settings.json` ; 6 | durée, moment où l'on peut appeler l'autre personnage | E |
| Questionnaire | `ava_gameplay_settings` › `SHOW_QUESTIONNAIRE`, `QUESTIONNAIRE_MODE` ; `ava_questionnaire_questions` › `complementary` | oui ; `prd4` ; aucune | questions après l'expérience | E |
| Appareils | `ava_device_services` › `smartphone/tablet/desktop.output` | voix / réglage général / réglage général | sortie par appareil | A |
| Langues | `ava_locale_settings` › `fr`, `en`, `de`, `es` | FR public, autres fermées | langues proposées | L |
| Évaluation | `ava_eval_notion_database_id` › `id` | aucune | base Notion des notes du juge | V |

Non repris de la § 2, volontairement :

- **« Passages Max ↔ Emma, 1 / 8 par session »** : réglage `maximumHandoffsPerSession` **retiré le 2 décembre**
  ([appel par boutons](plan_appel_par_boutons.md)) ; la valeur reste stockée dans les anciennes versions
  d'orchestration mais `normalizeDirectorConfig` l'écarte : **sans effet pour le joueur**. Son remplaçant,
  « Échanges avant le raccourci d'appel », est comparé (6 partout).
- Catalogue des voix (`ava_tts_character_voices`) et réglages fins de chaque moteur : identifiants de service,
  propres à la sortie ; déjà mis en commun par le [socle commun](plan_socle_commun_reglages.md).

## Lot 2 (8 décembre 2026) — alignement sur sandbox-ulrich

Demande d'Ulrich du 8 décembre ; elle remplace l'attente de la fin de campagne. Propres à chaque environnement depuis
cette décision : **état émotionnel** (radar) et **questions complémentaires** du questionnaire. La sortie, les
appareils, les langues et la base d'évaluation, classés « propres par nature » par l'écran, ont aussi été alignés.
[Compte rendu, retour arrière et référence figée](alignement_environnements_s2_2.md).

## Lot 3 (8 décembre 2026) — tout comparer à la référence figée

- `src/services/environmentReference.ts` (pur) : compare à la
  [référence figée](reference_environnements/sandbox_ulrich_20261208.json) **toutes** les lignes `ava_*`
  d'admin_settings (production ← sandbox, champ de premier niveau, sans défaut du code), les profils des
  personnages (sans héritage), les copies des fiches (copie entière de l'environnement, sinon production) et la
  version d'orchestration publiée (réglages et consignes). Une clé ou un champ absent de la référence est signalé
  comme tel ; une clé nouvelle est donc visible sans changer le code.
- **Format des empreintes** : SHA-256 du JSON à clés triées, sans espaces, UTF-8 ; tableaux et objets vides comptent
  comme une valeur ; `portrait_url` est empreinté **sans son jeton signé** (ce qui suit `?`). Vérifié sur la
  sauvegarde du 8 décembre à 13:43 : 0 écart pour sandbox-ulrich.
- Écran : bloc « Écarts à la référence figée » (compte par environnement, seuls les champs écartés, case pour tout
  montrer) ; en rouge aussi dans le tableau des réglages vus ou entendus. Ceux classés « propres par nature » sont
  désormais comparés comme les autres.
- **Exceptions voulues**, montrées et jamais comptées : `state_profile`, `complementary`.
- **Traductions** : un seul jeu commun depuis le lot M3c, rien à comparer ; l'écran le dit.
- Non lus : `ava_video_sync_history`, toute clé hors `ava_` (facturation, atelier de parole, sauvegarde).
- La référence ne garde que des empreintes : l'écran dit qu'une valeur a changé, pas quelle elle était. Après un
  changement voulu pour tous, le rouge reste tant que la référence n'est pas reprise (lot non planifié).

### Lu en local sur les vraies données (8 décembre, 17:15)

527 champs. Écarts réels depuis l'alignement, aucun corrigé par ce lot :

| Champ | Écart | Modifié (UTC) |
|---|---|---|
| `ava_locale_settings.en` | production « public » (ouverture voulue de l'anglais) | 15:20, production |
| `ava_streaming_avatar_settings.characterLinks.emma` | « aucun avatar », identifiants retirés, en production, Ulrich, Romed et Benoît ; Julien reste sur Anam | 14:12–14:13 |

Production 4 écarts, Ulrich, Romed et Benoît 3, Julien 0.

**S2 est terminé** : aucun lot suivant identifié, donc pas de prompt de reprise.
