# Inventaire des fonctions de l'admin

23 décembre 2026, relevé sur `2f91734f`. Complète [l'inventaire des réglages](inventaire_reglages_admin.md).

**But** : ne perdre aucune fonction pendant la refonte. Un réglage n'est qu'une partie d'un écran : il y a aussi les
boutons, les filtres, les colonnes, les chiffres, les graphiques et les messages. Chaque fonction des écrans actuels a ici sa ligne et sa
place dans la [maquette V4](maquettes/admin_v4.html). Version lisible par une machine :
[inventaire_fonctions_admin.json](inventaire_fonctions_admin.json). [Plan](plan_admin_v2.md).

**Tenu à jour par un test** (`src/components/adminV2/adminV2.inventory.test.ts`) : un bouton, champ, onglet ou colonne ajouté à un écran
actuel fait échouer la CI tant qu'il n'est pas inscrit dans le JSON, champ `elements`. Point de départ figé :
[inventaire_elements_admin.json](inventaire_elements_admin.json). Les lignes citées sont celles de `2f91734f`. Depuis le lot 2, une
partie de `Admin.tsx` est dans `src/components/admin/frame/`, sans changement.

**1304 fonctions**, tirées de 96 fichiers.

| Nature | Nombre |
|---|---|
| Bouton | 270 |
| Message | 220 |
| Réglage | 186 |
| Filtre ou choix | 164 |
| Texte | 144 |
| Chiffre ou état | 86 |
| Liste | 83 |
| Tableau | 56 |
| Vue | 49 |
| Graphique | 40 |
| Lecteur | 6 |

## Comment c'est contrôlé

1. Un programme a lu le code de tous les écrans d'admin et relevé chaque texte affiché et chaque commande (bouton, champ, liste,
   interrupteur), avec son fichier et sa ligne.
2. Chaque texte et chaque commande est rattaché à une fonction de cette liste. Un oubli fait échouer le contrôle.
3. Un navigateur ouvre la maquette et vérifie que chaque fonction y est : un bouton est cliquable, un tableau a ses colonnes, un choix a
   ses options, un réglage a sa commande.
   Un autre passage vérifie qu'aucun réglage ne se modifie à deux endroits (deux exceptions voulues, voir le plan).
4. Un nom qui change est noté : 333 textes ont un nouveau nom, 199 ne sont pas repris tels quels, avec la raison (texte technique
   jamais affiché, message d'attente commun, nom lu par les lecteurs d'écran…). Les deux listes sont dans le fichier JSON.

## Ce que ce contrôle ne prouve pas

- La maquette montre des valeurs inventées. Elle prouve que la fonction a sa place, pas qu'elle marchera dans la vraie page.
- Un texte long (plus de 48 caractères) est rattaché à sa fonction, mais pas comparé mot à mot : beaucoup sont raccourcis. Un second
  passage, approximatif, cherche leurs mots principaux dans la maquette : 809 textes longs sur 819 en gardent au moins la moitié, les 10 autres ont été relus un par un.
- Le comportement (calcul d'un chiffre, ordre d'un tri, effet d'un bouton) reste à reprendre du code existant, page par page.

## Défauts vus dans les écrans actuels, à corriger pendant la refonte

Lus dans le code le 23 décembre, **non reproduits dans l'app**, non corrigés ici. Le lot indiqué est celui de la page.

| Lot | Défaut | Où |
|---|---|---|
| 6 | Parties : cocher des parties puis changer de filtre les garde cochées. « Supprimer la sélection » efface aussi celles qu'on ne voit plus. **À traiter en premier.** | `admin/SessionsTab.tsx:891` et `:1021` |
| 6 | Parties : la note du questionnaire s'affiche « undefined/10 » si elle manque. | `admin/SessionsTab.tsx:1370` |
| 6 | Coûts : seuls les 1 000 derniers appels (modèles) et 1 000 sessions (avatars) sont lus. Le total de 30 jours ou de « Tout » peut être trop bas, sans le dire. | `admin/LLMUsageTab.tsx:65`, `admin/StreamingAvatarUsageTab.tsx:81` |
| 6 | Coûts : « Coût aujourd'hui » compte depuis minuit heure locale, le graphique « Coût / jour » par jour UTC. Deux chiffres pour la même journée. | `admin/LLMUsageTab.tsx:153` et `:182` |
| 6 | Alertes : si la lecture échoue, l'écran montre zéro erreur, comme si tout allait bien. | `admin/AlertsTab.tsx:116` |
| 6 | Télémétrie interne : l'écran annonce une cible de 4 s pour les cas lents, la décision utilise 5 s. | `LatencyTelemetryTab.tsx:612`, `releaseReadiness.ts:4` |
| 6 | Décisions vidéo : seuls Max et Emma ont un nom ; Ava et Léo s'afficheraient en clé technique. | `VideoDecisionsTab.tsx:44` |
| 5 | Cinématiques et extraits : « Valeurs par défaut » efface tout de suite, sans confirmation. | `admin/video/RulesPanel.tsx:36` |
| 5 | Son de la vidéo : l'aide annonce −15 dB au départ, le code utilise −24 dB. | `admin/video/CinematicRules.tsx:222`, `cinematicTransition.ts:326` |
| 5 | L'interrupteur « Cinématiques actives » annonce qu'il bloque toutes les vidéos ; les extraits ont leur propre interrupteur et continuent. | `admin/video/CinematicRules.tsx:89`, `extractSelection.ts:74` |
| M1 | Personnages : Max mis sur « Inactif » reste affiché au joueur, et l'appel échoue. | `prd4/CharacterSelectScreen.tsx:67`, `IndexPRD4.tsx:1777` |
| 3 | Invitation « Programmée » : aucun bouton, donc ni copie du lien ni retrait avant son premier jour. | `admin/TestInvitationsTab.tsx:345` |
| 3 | Langues : les résumés repliés ne parlent que de l'anglais, pas de l'allemand. | `admin/LocalesTab.tsx:102` |
| 7 | Essais de mémoire : le résultat de « Comparer 3 variantes » n'est que dans l'export JSON, jamais à l'écran. | `RAGLabTab.tsx:526` |
| 7 | Notation : une configuration moins bonne est annoncée « gagne -0.26 point ». | `evalJudgeScoring.ts:514` |
| 7 | Essais de voix : le texte dit qu'ElevenLabs utilise v3 dans l'atelier ; c'est Eleven v4 Turbo. | `SpeechAuditionBench.tsx:266`, `tts/speechIntentWorkshop.ts:91` |
| 7 | Mode d'emploi : une adresse e-mail réelle est écrite dans le code, qui est public, et le texte s'adresse à Ulrich pour tous les comptes. | `admin/SandboxGuideTab.tsx:66` |
| tous | Des textes renvoient à des menus qui n'existent plus. | `FestivalTab.tsx:218`, `DevicesTab.tsx:171`, `VideosListTab.tsx:61`, `RAGConfigTab.tsx:532`, `EvalLeversPanel.tsx:55` |

## Toutes les fonctions, par page

### Cockpit (6)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Clair ou sombre | Bouton | `pages/Admin.tsx:410` |
| Environnement | Filtre ou choix | `pages/Admin.tsx:383` |
| Tester moi-même | Bouton | `pages/Admin.tsx:459` |
| Inviter un testeur | Bouton | `pages/Admin.tsx:465` |
| Changer d’admin (ajouté au lot 2) | Bouton | `pages/Admin.tsx` |
| Menu | Vue | `pages/Admin.tsx:471` |

### Personnages (126)

**Réglages**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Résumé de la voix | Texte | `CharacterRuntimeSettingsTab.tsx:60` |
| Portrait | Réglage | `CharacterRuntimeSettingsTab.tsx:150` |
| Enregistrer le profil | Bouton | `CharacterRuntimeSettingsTab.tsx:215` |
| Actif, configuré ou incomplet | Chiffre ou état | `CharacterRuntimeSettingsTab.tsx:233` |
| Actualiser | Réglage | `CharacterRuntimeSettingsTab.tsx:238` |
| Phrase d'accueil | Réglage | `CharacterRuntimeSettingsTab.tsx:294` |
| Accueils validés | Liste | `CharacterRuntimeSettingsTab.tsx:298` |
| Service de voix | Réglage | `CharacterRuntimeSettingsTab.tsx:320` |
| Lien vers Identifiants | Texte | `CharacterRuntimeSettingsTab.tsx:344` |
| Rugosité de parole | Réglage | `CharacterRuntimeSettingsTab.tsx:356` |
| Tempérament | Réglage | `CharacterRuntimeSettingsTab.tsx:377` |
| Vidéo | Réglage | `CharacterRuntimeSettingsTab.tsx:390` |
| Ce qui sera joué par appareil | Chiffre ou état | `CharacterRuntimeSettingsTab.tsx:401` |
| État du personnage | Réglage | `CharacterRuntimeSettingsTab.tsx:407` |
| Fiche envoyée | Réglage | `CharacterRuntimeSettingsTab.tsx:413` |
| Explication du niveau | Texte | `CharacterRuntimeSettingsTab.tsx:428` |
| Neuf contrôles | Liste | `CharacterRuntimeSettingsTab.tsx:433` |
| Personnages non lus | Message | `CharacterRuntimeSettingsTab.tsx:243` |
| Tempérament non lu | Message | `CharacterRuntimeSettingsTab.tsx:388` |
| Voix sans identifiant | Message | `CharacterRuntimeSettingsTab.tsx:347` |
| Voix différente | Message | `CharacterRuntimeSettingsTab.tsx:348` |
| Portrait | Message | `CharacterRuntimeSettingsTab.tsx:153` |
| Validations à cocher | Réglage | `CharacterRuntimeSettingsTab.tsx:443` |
| Moments chauds | Réglage | `admin/CharacterTemperEditor.tsx:7` |
| Intensité maximale | Réglage | `admin/CharacterTemperEditor.tsx:49` |
| Fréquence | Réglage | `admin/CharacterTemperEditor.tsx:55` |
| Montée progressive | Réglage | `admin/CharacterTemperEditor.tsx:61` |
| Exemple de répliques | Liste | `admin/CharacterTemperEditor.tsx:65` |
| Lien vers Réglages des voix | Bouton | `admin/CharacterTemperEditor.tsx:70` |
| Résumé de la vidéo | Texte | `admin/CharacterVideoLinkEditor.tsx:25` |
| Identifiants du service | Réglage | `admin/CharacterVideoLinkEditor.tsx:80` |
| Service vidéo | Réglage | `admin/CharacterVideoLinkEditor.tsx:98` |
| Nuance | Réglage | `admin/CharacterVideoLinkEditor.tsx:117` |
| Tavus | Réglage | `admin/CharacterVideoLinkEditor.tsx:151` |
| Identifiants communs | Bouton | `admin/CharacterVideoLinkEditor.tsx:161` |
| Prochain appel sur ordinateur | Chiffre ou état | `admin/CharacterVideoLinkEditor.tsx:167` |
| Lien vers Avatars vidéo | Bouton | `admin/CharacterVideoLinkEditor.tsx:176` |
| Activer l'état | Réglage | `admin/CharacterStateEditor.tsx:28` |
| Nom de chaque trait | Réglage | `admin/CharacterStateEditor.tsx:64` |
| Départ, minimum, maximum | Réglage | `admin/CharacterStateEditor.tsx:77` |
| Radar | Graphique | `admin/CharacterStateEditor.tsx:93` |
| Évolution | Réglage | `admin/CharacterStateEditor.tsx:100` |
| Textes d'attitude vécue | Réglage | `admin/CharacterStateEditor.tsx:112` |
| Envoyé au personnage | Vue | `admin/CharacterStateEditor.tsx:116` |
| Ce que reçoit le personnage | Vue | `admin/CharacterReceivedPreview.tsx:45` |
| Simuler un échange long | Filtre ou choix | `admin/CharacterReceivedPreview.tsx:135` |
| Question du joueur | Filtre ou choix | `admin/CharacterReceivedPreview.tsx:15` |
| Recalculer | Bouton | `admin/CharacterReceivedPreview.tsx:144` |
| Ordre de priorité | Texte | `admin/CharacterReceivedPreview.tsx:150` |
| Taille et souvenirs | Chiffre ou état | `admin/CharacterReceivedPreview.tsx:76` |
| Part de la fiche envoyée (Champ de la fiche, Envoyé, Part) | Tableau | `admin/CharacterReceivedPreview.tsx:163` |
| Couches envoyées (Niveau, Couche, Provenance, Caractères) | Tableau | `admin/CharacterReceivedPreview.tsx:184` |
| Instructions exactes | Texte | `admin/CharacterReceivedPreview.tsx:198` |
| Fiche introuvable | Message | `admin/CharacterReceivedPreview.tsx:50` |
| Souvenirs | Message | `admin/CharacterReceivedPreview.tsx:70` |
| Aperçu indisponible | Message | `admin/CharacterReceivedPreview.tsx:113` |
| Personnages actifs | Réglage | `GameMasterConfigTab.tsx:113` |
| Activation fermée | Message | `GameMasterConfigTab.tsx:411` |
| Personnages actifs dans cette version | Réglage | `GameMasterSettingsTab.tsx:500` |

**Attitude et parole**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Longueur des réponses (Moment, À partir de l'échange, Phrases au plus, Mots environ) | Tableau | `GameMasterConfigTab.tsx:233` |
| Huit champs | Réglage | `SpeechPaceFields.tsx:1` |
| Cadre commun | Réglage | `GameMasterSettingsTab.tsx:519` |
| Attitude au départ | Réglage | `GameMasterSettingsTab.tsx:525` |
| Vitesse à laquelle il se confie | Réglage | `GameMasterSettingsTab.tsx:544` |
| Repères de temps | Réglage | `GameMasterSettingsTab.tsx:580` |
| Texte du cadre | Réglage | `GameMasterSettingsTab.tsx:593` |
| Présent de l'appel | Réglage | `GameMasterSettingsTab.tsx:598` |
| Film vu | Réglage | `GameMasterSettingsTab.tsx:604` |
| Film non vu | Réglage | `GameMasterSettingsTab.tsx:609` |
| Précisions | Réglage | `GameMasterSettingsTab.tsx:615` |

**Fiches**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Relire la liste | Bouton | `CharacterEditorTab.tsx:46` |
| Liste des personnages | Liste | `CharacterEditorTab.tsx:51` |
| Aucun personnage | Message | `CharacterEditorTab.tsx:67` |
| Relire dans Notion | Bouton | `CharacterPromptEditorPanel.tsx:120` |
| Enregistrer la fiche | Réglage | `CharacterPromptEditorPanel.tsx:271` |
| Relecture échouée | Message | `CharacterPromptEditorPanel.tsx:201` |
| Champs non récupérés | Message | `CharacterPromptEditorPanel.tsx:293` |
| Date de la dernière synchronisation | Chiffre ou état | `CharacterPromptEditorPanel.tsx:303` |
| Aucun changement | Message | `CharacterPromptEditorPanel.tsx:311` |
| Comparaison globale | Chiffre ou état | `CharacterPromptEditorPanel.tsx:318` |
| Écart par champ (Champ modifié, Avant, Après, Écart) | Tableau | `CharacterPromptEditorPanel.tsx:325` |
| Pas de comparaison | Message | `CharacterPromptEditorPanel.tsx:337` |
| Situation actuelle | Texte | `CharacterPromptEditorPanel.tsx:347` |
| États de parole | Liste | `CharacterPromptEditorPanel.tsx:361` |
| Relation compilée | Chiffre ou état | `CharacterPromptEditorPanel.tsx:379` |
| Champs de la fiche | Réglage | `CharacterPromptEditorPanel.tsx:394` |
| Noyau rich_v2 (Partie, Dans la fiche, Envoyé, Sous-parties, Omis) | Vue | `CharacterPromptEditorPanel.tsx:409` |
| Sections envoyées | Vue | `CharacterPromptEditorPanel.tsx:447` |
| Ancien texte de secours | Vue | `CharacterPromptEditorPanel.tsx:207` |
| Correction provisoire | Texte | `CharacterPromptEditorPanel.tsx:250` |
| Aucun champ | Message | `CharacterPromptEditorPanel.tsx:223` |
| Ancien texte, enregistrement | Réglage | `pages/Admin.tsx:285` |

**Répliques**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Répliques de référence (ajouté le 25 décembre) | Réglage | `admin/ReferenceLinesPanel.tsx:30` |
| Enregistrer | Bouton | `admin/ReferenceLinesPanel.tsx:26` |
| Synchroniser les répliques | Bouton | `admin/ReferenceLinesPanel.tsx:35` |
| Répliques en place et retenues | Chiffre ou état | `admin/ReferenceLinesPanel.tsx:37` |

**Identifiants**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Valable partout | Texte | `admin/CharacterIdentifiersPanel.tsx:110` |
| Complet ou manquant | Chiffre ou état | `admin/CharacterIdentifiersPanel.tsx:150` |
| Identifiants vidéo | Réglage | `admin/CharacterIdentifiersPanel.tsx:171` |
| Identifiants de voix | Réglage | `admin/CharacterIdentifiersPanel.tsx:196` |
| Enregistrer les identifiants | Réglage | `admin/CharacterIdentifiersPanel.tsx:213` |
| Identifiant invalide | Message | `admin/CharacterIdentifiersPanel.tsx:124` |
| Choisir le service | Bouton | `admin/CharacterIdentifiersPanel.tsx:220` |
| Entraîner un visage | Vue | `admin/CharacterIdentifiersPanel.tsx:139` |
| Vidéo refusée | Message | `TavusFaceTrainer.tsx:150` |
| Vidéo téléversée | Message | `TavusFaceTrainer.tsx:171` |
| Visage attribué | Message | `TavusFaceTrainer.tsx:205` |
| Nom du visage | Filtre ou choix | `TavusFaceTrainer.tsx:242` |
| Personnage cible | Filtre ou choix | `TavusFaceTrainer.tsx:253` |
| Choisir une vidéo | Bouton | `TavusFaceTrainer.tsx:268` |
| Téléverser | Bouton | `TavusFaceTrainer.tsx:285` |
| Reprendre | Message | `TavusFaceTrainer.tsx:291` |
| Annuler | Bouton | `TavusFaceTrainer.tsx:294` |
| Progression | Chiffre ou état | `TavusFaceTrainer.tsx:298` |
| Adresse publique | Filtre ou choix | `TavusFaceTrainer.tsx:319` |
| Lancer l'entraînement | Bouton | `TavusFaceTrainer.tsx:337` |
| Rafraîchir | Bouton | `TavusFaceTrainer.tsx:346` |
| Visages du compte | Liste | `TavusFaceTrainer.tsx:355` |
| Aucun visage | Message | `TavusFaceTrainer.tsx:357` |
| Attribuer | Bouton | `TavusFaceTrainer.tsx:374` |

**Synchro Notion**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Base utilisée | Chiffre ou état | `pages/Admin.tsx:776` |
| Mettre à jour les souvenirs | Bouton | `pages/Admin.tsx:790` |
| Tout mettre à jour | Bouton | `pages/Admin.tsx:325` |
| Reconstruire les souvenirs | Bouton | `pages/Admin.tsx:798` |
| Mode du rapport | Message | `pages/Admin.tsx:363` |
| Délai dépassé | Message | `pages/Admin.tsx:373` |
| Rapport par personnage (Personnage, Page Notion, Texte de la page, Souvenirs, Champs remplis, Situation actuelle) | Tableau | `pages/Admin.tsx:817` |
| Erreurs | Message | `pages/Admin.tsx:829` |
| Champs non récupérés | Message | `pages/Admin.tsx:842` |
| Total et durée | Chiffre ou état | `pages/Admin.tsx:857` |

### Appel & rythme (16)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Chargement et enregistrement | Réglage | `GameMasterConfigTab.tsx:80` |
| Durée maximale | Réglage | `GameMasterConfigTab.tsx:170` |
| Raccourci d'appel | Réglage | `GameMasterConfigTab.tsx:197` |
| Formules d'au revoir | Réglage | `GameMasterConfigTab.tsx:217` |
| Questionnaire final | Réglage | `GameMasterConfigTab.tsx:240` |
| Panneau « Qui est qui ? » (ajouté le 27 décembre) | Réglage | `GameMasterConfigTab.tsx:172` |
| Questionnaire à la voix | Réglage | `GameMasterConfigTab.tsx:254` |
| Micro toujours ouvert | Réglage | `GameMasterConfigTab.tsx:271` |
| Silence avant la réponse | Réglage | `GameMasterConfigTab.tsx:294` |
| Attente si hésitation | Réglage | `GameMasterConfigTab.tsx:305` |
| Couper la parole | Réglage | `GameMasterConfigTab.tsx:315` |
| Mots pour interrompre | Réglage | `GameMasterConfigTab.tsx:323` |
| Réglages non lus | Message | `GameMasterConfigTab.tsx:82` |
| Activation illisible | Message | `GameMasterConfigTab.tsx:413` |
| Pas de sous-titres | Texte | `GameMasterConfigTab.tsx:377` |
| Nouvelles de Gamiways | Réglage | `admin/NewsletterSettingsPanel.tsx:30` |

### Game Master (41)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Actualiser | Bouton | `GameMasterSettingsTab.tsx:409` |
| Version en ligne | Chiffre ou état | `GameMasterSettingsTab.tsx:390` |
| Versions indisponibles | Message | `GameMasterSettingsTab.tsx:415` |
| Choix de la version | Filtre ou choix | `GameMasterSettingsTab.tsx:425` |
| Parties sur cette version | Chiffre ou état | `GameMasterSettingsTab.tsx:445` |
| Nom de la version | Réglage | `GameMasterSettingsTab.tsx:160` |
| Actions de version | Bouton | `GameMasterSettingsTab.tsx:450` |
| Brouillon créé | Message | `GameMasterSettingsTab.tsx:193` |
| Version publiée | Message | `GameMasterSettingsTab.tsx:222` |
| Action impossible | Message | `GameMasterSettingsTab.tsx:197` |
| Par où commencer | Texte | `GameMasterSettingsTab.tsx:466` |
| Ce que fait le Game Master | Liste | `GameMasterSettingsTab.tsx:480` |
| Mode du GM | Réglage | `GameMasterSettingsTab.tsx:481` |
| Cinématiques | Réglage | `GameMasterSettingsTab.tsx:534` |
| Tolérance aux dérapages | Réglage | `GameMasterSettingsTab.tsx:559` |
| Faux statut | Réglage | `GameMasterSettingsTab.tsx:572` |
| Contexte du projet | Réglage | `GameMasterSettingsTab.tsx:620` |
| Questions ouvertes | Réglage | `GameMasterSettingsTab.tsx:626` |
| Instructions complémentaires | Réglage | `GameMasterSettingsTab.tsx:635` |
| Posture du directeur | Réglage | `GameMasterSettingsTab.tsx:643` |
| Longueur du conseil | Réglage | `GameMasterSettingsTab.tsx:656` |
| Délai | Réglage | `GameMasterSettingsTab.tsx:667` |
| Priorités | Réglage | `GameMasterSettingsTab.tsx:673` |
| Réglages modifiés | Chiffre ou état | `GameMasterSettingsTab.tsx:251` |
| Réglages, essayer, ce qu'il reçoit | Vue | `GameMasterSettingsTab.tsx:276` |
| Aucune version | Message | `GameMasterSettingsTab.tsx:422` |
| Test sans effet réel | Vue | `GameMasterSettingsTab.tsx:697` |
| Personnage testé | Filtre ou choix | `GameMasterSettingsTab.tsx:702` |
| Modèle comparé | Filtre ou choix | `GameMasterSettingsTab.tsx:709` |
| Message du joueur | Filtre ou choix | `GameMasterSettingsTab.tsx:719` |
| Réponse du personnage | Filtre ou choix | `GameMasterSettingsTab.tsx:720` |
| Décision attendue | Filtre ou choix | `GameMasterSettingsTab.tsx:721` |
| Comparer | Bouton | `GameMasterSettingsTab.tsx:723` |
| Comparaison fixe | Bouton | `GameMasterSettingsTab.tsx:724` |
| Exporter | Bouton | `GameMasterSettingsTab.tsx:725` |
| Résultat du test | Chiffre ou état | `GameMasterSettingsTab.tsx:281` |
| Résumé de la comparaison fixe (Modèle, Consignes, p50, p95, Exécutés, Échoués, JSON complet, Longueur max.) | Tableau | `GameMasterSettingsTab.tsx:352` |
| Les trois cas, essai par essai (Modèle, Consignes, Cas, Attendu, Conseil produit, Action, Durée, État) | Tableau | `GameMasterSettingsTab.tsx:60` |
| Ce que reçoit le GM | Vue | `GameMasterSettingsTab.tsx:732` |
| Longueur des textes | Chiffre ou état | `GameMasterSettingsTab.tsx:588` |
| Texte exact envoyé | Vue | `GmSettingPreview.tsx:1` |

### Cinématiques & extraits (109)

**Cinématiques**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Messages des règles des cinématiques | Message | `admin/video/CinematicRules.tsx:50` |
| Rôle de la page | Texte | `admin/video/CinematicRules.tsx:81` |
| Cinématiques actives | Réglage | `admin/video/CinematicRules.tsx:90` |
| Mode test actif | Chiffre ou état | `admin/video/CinematicRules.tsx:93` |
| Le choix du plan | Liste | `admin/video/CinematicRules.tsx:98` |
| Comment la vidéo apparaît | Réglage | `admin/video/CinematicRules.tsx:102` |
| Montrer le souvenir raconté | Réglage | `admin/video/CinematicRules.tsx:120` |
| L'image suit le moment raconté | Réglage | `admin/video/CinematicRules.tsx:130` |
| Image générale après 3 échanges sans cinématique | Réglage | `admin/video/CinematicRules.tsx:88` |
| Le rythme du montage | Liste | `admin/video/CinematicRules.tsx:142` |
| Rythme | Réglage | `admin/video/CinematicRules.tsx:144` |
| Écart plus court pendant un récit | Réglage | `admin/video/CinematicRules.tsx:151` |
| Film pas vu : les extraits d'abord | Réglage | `admin/video/CinematicRules.tsx:177` |
| Le départ du plan | Liste | `admin/video/CinematicRules.tsx:196` |
| Attendre la phrase illustrée | Réglage | `admin/video/CinematicRules.tsx:199` |
| Préparer les vidéos à l'avance | Réglage | `admin/video/CinematicRules.tsx:209` |
| Le son | Liste | `admin/video/CinematicRules.tsx:220` |
| Son sous la voix, muet sur téléphone | Réglage | `admin/video/CinematicRules.tsx:222` |
| Réglages de test | Réglage | `admin/video/CinematicRules.tsx:247` |
| Valeurs par défaut | Bouton | `admin/video/CinematicRules.tsx:291` |
| Valeurs par défaut, avec explication | Bouton | `admin/video/RulesPanel.tsx:30` |
| Barre d'enregistrement en bas | Message | `admin/video/RulesPanel.tsx:39` |
| Champ de nombre | Réglage | `admin/video/RulesPanel.tsx:46` |
| Barre : nombre de changements, abandonner, enregistrer | Message | `admin/layout/AdminActionBar.tsx:1` |
| Réglages modifiés par rapport au défaut | Chiffre ou état | `admin/layout/AdminSection.tsx:1` |
| Réglages de test (temporaires) | Vue | `admin/SettingsFold.tsx:1` |
| Messages de synchronisation | Message | `admin/video/NotionVideoSyncPill.tsx:20` |
| Synchronisation Notion, avec date | Vue | `admin/video/NotionVideoSyncPill.tsx:69` |
| Le catalogue se recharge après une synchronisation | Bouton | `VideoTriggersEditor.tsx:306` |
| Synchroniser avec Notion | Bouton | `admin/video/NotionVideoSyncPill.tsx:87` |
| Dernier sync, en ligne, ignorées, média absent | Chiffre ou état | `admin/video/NotionVideoSyncPill.tsx:97` |
| 3 derniers syncs | Liste | `admin/video/NotionVideoSyncPill.tsx:118` |
| Messages du catalogue | Message | `VideoTriggersEditor.tsx:105` |
| Catalogue et nombre de vidéos | Chiffre ou état | `VideoTriggersEditor.tsx:313` |
| Rechercher une vidéo | Filtre ou choix | `VideoTriggersEditor.tsx:325` |
| Personnage | Filtre ou choix | `VideoTriggersEditor.tsx:332` |
| Trier | Filtre ou choix | `VideoTriggersEditor.tsx:338` |
| Cartes ou liste compacte | Vue | `VideoTriggersEditor.tsx:346` |
| Actualiser | Bouton | `VideoTriggersEditor.tsx:352` |
| IA | Vue | `VideoTriggersEditor.tsx:355` |
| Description IA : ce qu'elle fait | Texte | `VideoTriggersEditor.tsx:363` |
| Réanalyser les Descriptions IA existantes | Filtre ou choix | `VideoTriggersEditor.tsx:369` |
| Analyser les vidéos sans description | Bouton | `VideoTriggersEditor.tsx:307` |
| Source et période | Texte | `VideoTriggersEditor.tsx:401` |
| Recherche sans résultat | Message | `VideoTriggersEditor.tsx:412` |
| Éditer : la fiche complète | Bouton | `VideoTriggersEditor.tsx:417` |
| Lire la vidéo sur sa carte | Lecteur | `VideoTriggersEditor.tsx:521` |
| Image, lecture, fermeture, média absent | Lecteur | `CinematicPreview.tsx:20` |
| Gumlet, Notion, date de synchronisation | Bouton | `VideoTriggersEditor.tsx:533` |
| Lectures, sessions, dernière lecture | Chiffre ou état | `VideoTriggersEditor.tsx:557` |
| Analyser | Bouton | `VideoTriggersEditor.tsx:567` |
| Étapes et résultat de l'analyse | Liste | `VideoTriggersEditor.tsx:200` |
| Éditer | Bouton | `VideoTriggersEditor.tsx:576` |
| Type, priorité, nature, personnages, média | Liste | `VideoTriggersEditor.tsx:581` |
| Thèmes (déclencheurs) | Liste | `VideoTriggersEditor.tsx:599` |
| Contexte, description, description IA | Texte | `VideoTriggersEditor.tsx:637` |
| Ouvrir Décisions vidéo | Bouton | `VideoTriggersEditor.tsx:649` |

**Extraits**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Messages des règles des extraits | Message | `admin/video/ExtractRules.tsx:40` |
| Extraits du film, inactifs par défaut | Texte | `admin/video/ExtractRules.tsx:69` |
| Montrer des extraits du film | Réglage | `admin/video/ExtractRules.tsx:75` |
| Quand un extrait part | Liste | `admin/video/ExtractRules.tsx:81` |
| Exiger une transcription vérifiée | Réglage | `admin/video/ExtractRules.tsx:87` |
| Extraits silencieux | Liste | `admin/video/ExtractRules.tsx:18` |
| Moment d'un extrait silencieux | Réglage | `admin/video/ExtractRules.tsx:99` |
| Rythme des extraits | Liste | `admin/video/ExtractRules.tsx:111` |
| Rythme des extraits, trois nombres | Réglage | `admin/video/ExtractRules.tsx:115` |
| Valeurs par défaut des extraits | Bouton | `admin/video/ExtractRules.tsx:123` |
| Messages des transcriptions | Message | `VideoTriggersEditor.tsx:246` |
| Catalogue des extraits | Chiffre ou état | `VideoTriggersEditor.tsx:313` |
| Filtrer le catalogue | Filtre ou choix | `VideoTriggersEditor.tsx:328` |
| Transcription IA : ce qu'elle fait | Texte | `VideoTriggersEditor.tsx:381` |
| Retranscrire les transcriptions non vérifiées | Filtre ou choix | `VideoTriggersEditor.tsx:389` |
| Transcrire en série | Bouton | `VideoTriggersEditor.tsx:311` |
| Liste compacte (Titre, Lectures, Thèmes, Priorité, Transcription, Média) | Tableau | `VideoTriggersEditor.tsx:504` |
| Dialogue, transcription, après la réplique | Chiffre ou état | `VideoTriggersEditor.tsx:60` |
| Transcription | Texte | `VideoTriggersEditor.tsx:619` |
| Transcrire ou Retranscrire | Bouton | `VideoTriggersEditor.tsx:625` |
| Étapes et résultat de la transcription | Liste | `VideoTriggersEditor.tsx:246` |
| Souvenirs reliés, texte à déplier | Liste | `admin/VideoMemories.tsx:1` |

**Vidéos AVA**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Titre | Réglage | `VideoTriggersEditor.tsx:425` |
| Type | Réglage | `VideoTriggersEditor.tsx:429` |
| Thèmes : ajouter, retirer | Bouton | `VideoTriggersEditor.tsx:441` |
| Adresse de la vidéo | Réglage | `VideoTriggersEditor.tsx:466` |
| Priorité | Réglage | `VideoTriggersEditor.tsx:471` |
| Transition | Réglage | `VideoTriggersEditor.tsx:475` |
| Contexte | Réglage | `VideoTriggersEditor.tsx:488` |
| Description | Réglage | `VideoTriggersEditor.tsx:493` |
| Annuler | Bouton | `VideoTriggersEditor.tsx:498` |
| Enregistrer sur Notion | Bouton | `VideoTriggersEditor.tsx:499` |
| Bouton d'enregistrement | Bouton | `admin/unsaved/SaveButton.tsx:1` |
| Messages de la liste | Message | `admin/VideosListTab.tsx:1` |
| Rôle de la liste | Texte | `admin/VideosListTab.tsx:56` |
| Sync Notion | Bouton | `admin/VideosListTab.tsx:64` |
| Titre, lien Notion et thèmes | Liste | `admin/VideosListTab.tsx:78` |

**Importer**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Importation vidéo : ce que fait l'import | Texte | `admin/VideoImportTab.tsx:118` |
| Ouvrir Vidéos AVA | Bouton | `admin/VideoImportTab.tsx:132` |
| Actualiser | Bouton | `admin/VideoImportTab.tsx:136` |
| Compte Gumlet et Notion | Chiffre ou état | `admin/VideoImportTab.tsx:141` |
| Messages de l'import | Message | `admin/VideoImportTab.tsx:95` |
| Compte rendu avec liens vers les fiches | Liste | `admin/VideoImportTab.tsx:158` |
| Nature | Filtre ou choix | `admin/VideoImportTab.tsx:184` |
| Dialogue | Filtre ou choix | `admin/VideoImportTab.tsx:197` |
| Personnages | Filtre ou choix | `admin/VideoImportTab.tsx:207` |
| Portée des valeurs | Texte | `admin/VideoImportTab.tsx:222` |
| Titre, description ou tag | Filtre ou choix | `admin/VideoImportTab.tsx:225` |
| Dossier Gumlet | Filtre ou choix | `admin/VideoImportTab.tsx:235` |
| Tout cocher | Bouton | `admin/VideoImportTab.tsx:244` |
| Importer dans Notion | Bouton | `admin/VideoImportTab.tsx:252` |
| Limite par import | Texte | `admin/VideoImportTab.tsx:261` |
| Vidéos à importer | Liste | `admin/VideoImportTab.tsx:30` |

### Festival & places (43)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Environnement et période affichée | Texte | `admin/FestivalTab.tsx:188` |
| Actualiser | Bouton | `admin/FestivalTab.tsx:198` |
| Exporter en CSV | Bouton | `admin/FestivalTab.tsx:200` |
| Contenu du fichier CSV | Texte | `admin/FestivalTab.tsx:150` |
| Pourquoi la vidéo passe en voix | Message | `admin/FestivalTab.tsx:36` |
| Alerte de budget et de plafond | Message | `admin/FestivalTab.tsx:205` |
| Contrôle avant l'enregistrement | Message | `admin/FestivalTab.tsx:115` |
| Places vidéo et voix | Chiffre ou état | `admin/FestivalTab.tsx:209` |
| Minutes vidéo aujourd'hui | Chiffre ou état | `admin/FestivalTab.tsx:222` |
| Coût estimé et enveloppe | Chiffre ou état | `admin/FestivalTab.tsx:220` |
| Voix partout | Bouton | `admin/FestivalTab.tsx:225` |
| Voix partout | Réglage | `admin/FestivalTab.tsx:225` |
| Bilan par jour et cumul (Jour, Conv. vidéo, Conv. voix, Refus, Vidéo → voix, Min. vidéo, Crédits voix, Modèle, Min. transcription) | Tableau | `admin/FestivalTab.tsx:59` |
| Calcul du coût estimé | Texte | `admin/FestivalTab.tsx:258` |
| Ce que les chiffres comptent | Liste | `admin/FestivalTab.tsx:262` |
| Minutes de vidéo par jour (nouveau) | Graphique | `admin/FestivalTab.tsx:238` |
| Conversations par jour (nouveau) | Graphique | `admin/FestivalTab.tsx:238` |
| Coût cumulé et prévision (nouveau) | Graphique | `admin/FestivalTab.tsx:258` |
| D'où vient le coût (nouveau) | Graphique | `admin/FestivalTab.tsx:258` |
| Période, enveloppe et plafonds | Réglage | `admin/FestivalTab.tsx:44` |
| Tarifs du calcul | Réglage | `admin/FestivalTab.tsx:51` |
| Messages après une action | Message | `admin/FestivalTab.tsx:123` |
| Chargement | Message | `admin/FestivalTab.tsx:176` |
| Lecture ou actualisation impossible | Message | `admin/FestivalTab.tsx:176` |
| Ce que font les limites de places | Texte | `admin/ConcurrencyLimitsPanel.tsx:132` |
| Limites de places | Réglage | `admin/ConcurrencyLimitsPanel.tsx:42` |
| Chargement des places | Message | `admin/ConcurrencyLimitsPanel.tsx:142` |
| Stations (Station, En ce moment, Lien secret) | Liste | `admin/ConcurrencyLimitsPanel.tsx:161` |
| Liste des stations | Réglage | `admin/ConcurrencyLimitsPanel.tsx:161` |
| Ajouter une station | Bouton | `admin/ConcurrencyLimitsPanel.tsx:108` |
| Installer une tablette | Texte | `admin/ConcurrencyLimitsPanel.tsx:169` |
| Aucune station | Message | `admin/ConcurrencyLimitsPanel.tsx:173` |
| Nom d'une station | Bouton | `admin/ConcurrencyLimitsPanel.tsx:176` |
| Nouveau lien | Bouton | `admin/ConcurrencyLimitsPanel.tsx:117` |
| Retirer une station | Bouton | `admin/ConcurrencyLimitsPanel.tsx:182` |
| Copier le lien | Bouton | `admin/ConcurrencyLimitsPanel.tsx:122` |
| Places enregistrées, non enregistrées | Message | `admin/ConcurrencyLimitsPanel.tsx:85` |
| Occupation en direct | Chiffre ou état | `admin/ConcurrencyLimitsPanel.tsx:204` |
| Actualiser l'occupation | Bouton | `admin/ConcurrencyLimitsPanel.tsx:206` |
| Occupation indisponible | Message | `admin/ConcurrencyLimitsPanel.tsx:212` |
| Conversations en cours | Liste | `admin/ConcurrencyLimitsPanel.tsx:221` |
| Demandes d'aujourd'hui, par raison | Graphique | `admin/ConcurrencyLimitsPanel.tsx:31` |
| Aucune demande comptée | Message | `admin/ConcurrencyLimitsPanel.tsx:228` |

### Appareils (24)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Vidéo ou voix pour tous | Réglage | `pages/Admin.tsx:393` |
| Ce que règle la page | Texte | `admin/DevicesTab.tsx:160` |
| Vidéo pour tous les personnages | Réglage | `pages/Admin.tsx:495` |
| Interrupteur vidéo général | Bouton | `pages/Admin.tsx:495` |
| Vidéo ou voix, par appareil | Filtre ou choix | `admin/DevicesTab.tsx:40` |
| Sortie par appareil | Réglage | `admin/DevicesTab.tsx:221` |
| Pourquoi l'appareil est en vidéo ou en voix | Texte | `admin/DevicesTab.tsx:40` |
| Service vidéo de chaque appareil | Filtre ou choix | `admin/DevicesTab.tsx:46` |
| Service vidéo | Réglage | `admin/DevicesTab.tsx:231` |
| Transcription, réglée ailleurs | Vue | `admin/DevicesTab.tsx:248` |
| Moteur de voix de chaque personnage | Filtre ou choix | `admin/DevicesTab.tsx:53` |
| Moteur de voix par personnage | Réglage | `admin/DevicesTab.tsx:262` |
| Voix qui est jouée (Personnage, D'où vient la voix, Ce que le joueur entend) | Tableau | `admin/DevicesTab.tsx:282` |
| Voix du catalogue, trouvée ou absente | Message | `admin/DevicesTab.tsx:282` |
| Voix saisie à la main, revenir au catalogue | Bouton | `admin/DevicesTab.tsx:290` |
| Ancienne voix saisie à la main | Réglage | `admin/DevicesTab.tsx:290` |
| Liens vers les voix | Bouton | `admin/DevicesTab.tsx:205` |
| Moteur de repli | Filtre ou choix | `admin/DevicesTab.tsx:188` |
| Moteur de repli | Réglage | `admin/DevicesTab.tsx:188` |
| Chargement | Message | `admin/DevicesTab.tsx:177` |
| Ancien format de réglages | Message | `admin/DevicesTab.tsx:182` |
| Enregistré, non enregistré | Message | `admin/DevicesTab.tsx:130` |
| Moteur de repli changé | Message | `admin/DevicesTab.tsx:148` |
| Enregistrer les appareils (barre des changements) | Réglage | `admin/DevicesTab.tsx:305` |

### Langues (96)

**Publier**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Quelles langues peut-on jouer | Texte | `admin/LocalesTab.tsx:166` |
| Statut de chaque langue | Filtre ou choix | `admin/LocalesTab.tsx:40` |
| Statut des langues | Réglage | `admin/LocalesTab.tsx:181` |
| Publique refusée | Message | `admin/LocalesTab.tsx:207` |
| Textes à valider avant d'ouvrir | Texte | `admin/LocalesTab.tsx:100` |
| Chargement | Message | `admin/LocalesTab.tsx:179` |
| Statut enregistré, non enregistré | Message | `admin/LocalesTab.tsx:145` |
| Résumés des parties repliées | Texte | `admin/LocalesTab.tsx:100` |
| Une langue peut-elle devenir publique ? | Vue | `admin/LocalesTab.tsx:221` |
| Bilan avant publication | Texte | `admin/PublicationGatePanel.tsx:126` |
| Langue du bilan | Filtre ou choix | `admin/PublicationGatePanel.tsx:136` |
| Recalculer | Bouton | `admin/PublicationGatePanel.tsx:143` |
| Terminer une langue | Bouton | `admin/PublicationGatePanel.tsx:152` |
| Bilan par type de texte (Portée, Bloque, Textes, Validés, Relus, Brouillons, Périmés, Manquants) | Tableau | `admin/PublicationGatePanel.tsx:167` |
| Textes en cause | Liste | `admin/PublicationGatePanel.tsx:34` |
| Aller aux textes et à l'écoute | Bouton | `admin/PublicationGatePanel.tsx:162` |
| Confirmer les brouillons | Bouton | `admin/PublicationGatePanel.tsx:208` |
| Confirmer tout valider | Bouton | `admin/PublicationGatePanel.tsx:208` |
| Bilan illisible ou en cours | Message | `admin/PublicationGatePanel.tsx:146` |
| Messages après une action | Message | `admin/PublicationGatePanel.tsx:108` |

**Traduire**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Écrans, répliques, questionnaire, vidéos | Vue | `admin/LocalesTab.tsx:225` |
| Règles des traductions | Texte | `admin/TranslationsPanel.tsx:279` |
| Langue des traductions | Filtre ou choix | `admin/TranslationsPanel.tsx:294` |
| Filtre de statut | Filtre ou choix | `admin/TranslationsPanel.tsx:48` |
| Filtre d'écran | Filtre ou choix | `admin/TranslationsPanel.tsx:313` |
| Rechercher | Filtre ou choix | `admin/TranslationsPanel.tsx:323` |
| Compteurs | Chiffre ou état | `admin/TranslationsPanel.tsx:328` |
| Brouillons IA | Bouton | `admin/TranslationsPanel.tsx:334` |
| Exporter CSV | Bouton | `admin/TranslationsPanel.tsx:236` |
| Exporter JSON | Bouton | `admin/TranslationsPanel.tsx:347` |
| Importer des brouillons | Bouton | `admin/TranslationsPanel.tsx:350` |
| Enregistrer les périmés | Bouton | `admin/TranslationsPanel.tsx:362` |
| Enregistrer les brouillons | Bouton | `admin/TranslationsPanel.tsx:366` |
| Marquer relu ou valider la sélection | Bouton | `admin/TranslationsPanel.tsx:379` |
| Liste des textes | Liste | `admin/TranslationsPanel.tsx:403` |
| Relire ou valider un texte | Bouton | `admin/TranslationsPanel.tsx:434` |
| Traduction d'un texte d'écran | Réglage | `admin/TranslationsPanel.tsx:418` |
| Français d'avant (texte périmé) | Texte | `admin/TranslationsPanel.tsx:418` |
| Aucun texte pour ces filtres | Message | `admin/TranslationsPanel.tsx:452` |
| Confirmer la validation d'une sélection | Bouton | `admin/TranslationsPanel.tsx:455` |
| Confirmer la génération de brouillons | Bouton | `admin/TranslationsPanel.tsx:476` |
| Messages après une action | Message | `admin/TranslationsPanel.tsx:175` |
| Traductions introuvables, chargement | Message | `admin/TranslationsPanel.tsx:78` |
| Répliques : à quoi ça sert | Texte | `admin/CharacterLinesPanel.tsx:118` |
| Répliques : langue | Filtre ou choix | `admin/CharacterLinesPanel.tsx:129` |
| Répliques : brouillons IA | Bouton | `admin/CharacterLinesPanel.tsx:141` |
| Répliques : enregistrer | Bouton | `admin/CharacterLinesPanel.tsx:146` |
| Répliques : compteurs | Chiffre ou état | `admin/CharacterLinesPanel.tsx:151` |
| Répliques : traduction | Réglage | `admin/CharacterLinesPanel.tsx:156` |
| Répliques : liste | Liste | `admin/CharacterLinesPanel.tsx:156` |
| Répliques : relu ou validé | Bouton | `admin/CharacterLinesPanel.tsx:162` |
| Répliques : confirmer la génération | Bouton | `admin/CharacterLinesPanel.tsx:177` |
| Répliques : messages et état illisible | Message | `admin/CharacterLinesPanel.tsx:88` |
| Questions : à quoi ça sert | Texte | `admin/QuestionnaireLinesPanel.tsx:112` |
| Questions : langue | Filtre ou choix | `admin/QuestionnaireLinesPanel.tsx:122` |
| Questions : brouillons IA | Bouton | `admin/QuestionnaireLinesPanel.tsx:128` |
| Questions : enregistrer | Bouton | `admin/QuestionnaireLinesPanel.tsx:133` |
| Questions : compteurs | Chiffre ou état | `admin/QuestionnaireLinesPanel.tsx:138` |
| Questions : traduction | Réglage | `admin/QuestionnaireLinesPanel.tsx:143` |
| Questions : liste | Liste | `admin/QuestionnaireLinesPanel.tsx:143` |
| Questions : relu ou validé | Bouton | `admin/QuestionnaireLinesPanel.tsx:149` |
| Questions : confirmer la génération | Bouton | `admin/QuestionnaireLinesPanel.tsx:164` |
| Questions : messages et état illisible | Message | `admin/QuestionnaireLinesPanel.tsx:82` |
| Textes des vidéos : à quoi ça sert | Texte | `admin/VideoTextsPanel.tsx:139` |
| Textes des vidéos : langue | Filtre ou choix | `admin/VideoTextsPanel.tsx:150` |
| Textes des vidéos : brouillons IA | Bouton | `admin/VideoTextsPanel.tsx:166` |
| Textes des vidéos : enregistrer | Bouton | `admin/VideoTextsPanel.tsx:171` |
| Textes des vidéos : compteurs | Chiffre ou état | `admin/VideoTextsPanel.tsx:176` |
| Textes des vidéos : traduction | Réglage | `admin/VideoTextsPanel.tsx:186` |
| Textes des vidéos : liste | Liste | `admin/VideoTextsPanel.tsx:186` |
| Textes des vidéos : relu ou validé | Bouton | `admin/VideoTextsPanel.tsx:193` |
| Textes des vidéos : confirmer la génération | Bouton | `admin/VideoTextsPanel.tsx:209` |
| Textes des vidéos : messages et état illisible | Message | `admin/VideoTextsPanel.tsx:105` |
| Personnage des répliques | Filtre ou choix | `admin/CharacterLinesPanel.tsx:25` |
| Choix de la vidéo | Filtre ou choix | `admin/VideoTextsPanel.tsx:156` |
| Aucun texte à traduire | Message | `admin/VideoTextsPanel.tsx:205` |

**Écouter et parler**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| À toucher seulement si besoin | Texte | `admin/LocaleServicesPanel.tsx:139` |
| Langue réglée | Filtre ou choix | `admin/LocaleServicesPanel.tsx:144` |
| Langue écoutée | Réglage | `admin/LocaleServicesPanel.tsx:153` |
| Réglages fins de l'écoute | Réglage | `admin/LocaleServicesPanel.tsx:171` |
| Voix : langue et prononciations | Réglage | `admin/LocaleServicesPanel.tsx:215` |
| Moteur et voix de chaque personnage | Réglage | `admin/LocaleServicesPanel.tsx:41` |
| Une voix par service pour chaque personnage (Personnage, Moteur, Voix du moteur joué, Voix ElevenLabs, Voix Gradium, Voix Fish Audio, Voix Inworld, Voix Cartesia) | Tableau | `admin/LocaleServicesPanel.tsx:262` |
| Avatar dans cette langue | Réglage | `admin/LocaleServicesPanel.tsx:43` |
| Une voix par service de visage pour chaque personnage (Personnage, Voix HeyGen, Voix Anam) | Tableau | `admin/LocaleServicesPanel.tsx:305` |
| Moteur de voix par appareil | Réglage | `admin/LocaleServicesPanel.tsx:327` |
| Enregistrer (barre des changements) | Réglage | `admin/LocaleServicesPanel.tsx:363` |
| Quand le réglage s'applique | Texte | `admin/LocaleServicesPanel.tsx:139` |
| Personnage réglé | Texte | `admin/LocaleServicesPanel.tsx:215` |
| Ce qui est joué sur chaque appareil | Texte | `admin/LocaleServicesPanel.tsx:327` |
| Chargement, enregistré, non enregistré | Message | `admin/LocaleServicesPanel.tsx:110` |
| Synchro des lèvres (Anam) | Texte | `admin/LocaleAvatarSyncPanel.tsx:58` |
| Relire les mesures | Bouton | `admin/LocaleAvatarSyncPanel.tsx:72` |
| Écart voix et lèvres par langue (Langue, Sessions, Répliques mesurées, Écart médian, Étendue médiane, Dans ±, Corrections, Appareils) | Tableau | `admin/LocaleAvatarSyncPanel.tsx:18` |
| Aucune réplique, mesures indisponibles | Message | `admin/LocaleAvatarSyncPanel.tsx:69` |
| Comment le jeu écoute-t-il et parle-t-il ? | Texte | `admin/LocalesTab.tsx:238` |

### Accès & invitations (25)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Mot de passe public | Réglage | `pages/Admin.tsx:885` |
| Mes invitations | Liste | `admin/TestInvitationsTab.tsx:26` |
| Actualiser | Bouton | `admin/TestInvitationsTab.tsx:310` |
| Chargement, liste vide, erreur | Message | `admin/TestInvitationsTab.tsx:112` |
| Copier le lien | Bouton | `admin/TestInvitationsTab.tsx:345` |
| Afficher, renouveler, révoquer | Bouton | `admin/TestInvitationsTab.tsx:354` |
| Confirmer un nouveau mot de passe | Bouton | `admin/TestInvitationsTab.tsx:175` |
| Confirmer la révocation | Bouton | `admin/TestInvitationsTab.tsx:193` |
| Nouvelle invitation | Bouton | `admin/TestInvitationsTab.tsx:221` |
| Environnement ciblé | Texte | `admin/TestInvitationsTab.tsx:227` |
| Pas d'invitation en production | Message | `admin/TestInvitationsTab.tsx:230` |
| Nom, période, lien partagé | Réglage | `admin/TestInvitationsTab.tsx:70` |
| Fin avant le début | Message | `admin/TestInvitationsTab.tsx:259` |
| Générer l'invitation | Bouton | `admin/TestInvitationsTab.tsx:261` |
| Quand le lien fonctionne | Texte | `admin/TestInvitationsTab.tsx:265` |
| Lien et mot de passe à transmettre | Bouton | `admin/TestInvitationsTab.tsx:274` |
| Copier le lien créé | Bouton | `admin/TestInvitationsTab.tsx:286` |
| Copier le mot de passe | Bouton | `admin/TestInvitationsTab.tsx:294` |
| Masquer | Bouton | `admin/TestInvitationsTab.tsx:303` |
| Mot de passe encore consultable | Texte | `admin/TestInvitationsTab.tsx:279` |
| Mot de passe à copier maintenant | Texte | `admin/TestInvitationsTab.tsx:279` |
| Nouveau mot de passe donné | Texte | `admin/TestInvitationsTab.tsx:279` |
| Contrôles avant la création | Message | `admin/TestInvitationsTab.tsx:126` |
| Messages après une action | Message | `admin/TestInvitationsTab.tsx:50` |
| Mot de passe du site public | Réglage | `pages/Admin.tsx:912` |

### Parties (72)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Historique des parties | Réglage | `pages/Admin.tsx:228` |
| Rafraîchir la liste | Bouton | `admin/SessionsTab.tsx:965` |
| Filtre par environnement | Filtre ou choix | `admin/SessionsTab.tsx:970` |
| Filtre par contexte | Filtre ou choix | `admin/SessionsTab.tsx:982` |
| Filtre par personnage | Filtre ou choix | `admin/SessionsTab.tsx:992` |
| Filtre par appareil | Filtre ou choix | `admin/SessionsTab.tsx:999` |
| Filtre par langue | Filtre ou choix | `admin/SessionsTab.tsx:1007` |
| Cocher toutes les parties affichées | Bouton | `admin/SessionsTab.tsx:1016` |
| Nombre coché, affiché, total | Chiffre ou état | `admin/SessionsTab.tsx:1022` |
| Exporter en Markdown (deux temps) | Bouton | `admin/SessionsTab.tsx:1025` |
| Supprimer la sélection avec confirmation | Bouton | `admin/SessionsTab.tsx:1030` |
| Cartes des parties | Liste | `admin/SessionsTab.tsx:1041` |
| Voir latences & blocages | Bouton | `admin/SessionsTab.tsx:1073` |
| Renommer | Bouton | `admin/SessionsTab.tsx:1081` |
| Écrire une note | Bouton | `admin/SessionsTab.tsx:1088` |
| Supprimer une partie | Bouton | `admin/SessionsTab.tsx:1095` |
| Nom de la partie | Réglage | `admin/SessionsTab.tsx:1103` |
| Note de la partie | Réglage | `admin/SessionsTab.tsx:1121` |
| Aucune partie | Message | `admin/SessionsTab.tsx:1137` |
| Cinq onglets : conversation et détails (colonnes de l'écran actuel) | Vue | `admin/SessionsTab.tsx:1145` |
| Aucune partie choisie | Message | `admin/SessionsTab.tsx:1170` |
| Partie affichée | Vue | `admin/SessionsTab.tsx:1178` |
| Analyser les tours | Bouton | `admin/SessionsTab.tsx:1187` |
| Voir latences | Bouton | `admin/SessionsTab.tsx:1193` |
| Supprimer la partie | Bouton | `admin/SessionsTab.tsx:1198` |
| Note de l'équipe | Texte | `admin/SessionsTab.tsx:1207` |
| Vingt repères de la partie | Chiffre ou état | `admin/SessionsTab.tsx:1213` |
| Conversation tour par tour | Liste | `admin/SessionsTab.tsx:174` |
| Aucun échange | Message | `admin/SessionsTab.tsx:155` |
| Partie non tracée | Message | `admin/SessionsTab.tsx:169` |
| Alertes du tour | Message | `admin/SessionsTab.tsx:224` |
| Thèmes, mots-clés, intentions | Texte | `admin/SessionsTab.tsx:231` |
| Demande de raccrocher | Message | `admin/SessionsTab.tsx:231` |
| Réponse de secours du Game Master : cause et lien | Bouton | `admin/SessionsTab.tsx:47` |
| Tour sans réponse | Message | `admin/SessionsTab.tsx:293` |
| Détail du tour, par personnage qui répond | Vue | `admin/SessionsTab.tsx:301` |
| Détail du tour (panneau) | Texte | `admin/TurnDetailPanel.tsx:1` |
| Alertes en tête du détail | Message | `admin/TurnDetailPanel.tsx:40` |
| Écoute | Tableau | `admin/TurnDetailPanel.tsx:185` |
| Game Master du tour | Tableau | `admin/TurnDetailPanel.tsx:198` |
| Ce que le personnage a reçu | Tableau | `admin/TurnDetailPanel.tsx:61` |
| Réponse | Tableau | `admin/TurnDetailPanel.tsx:219` |
| Temps de la réponse | Graphique | `admin/TurnDetailPanel.tsx:231` |
| Sections, souvenirs et chunks | Liste | `admin/TurnDetailPanel.tsx:96` |
| Analyser ce tour | Bouton | `admin/TurnDetailPanel.tsx:96` |
| Épingler la question pour le laboratoire | Réglage | `admin/TurnDetailPanel.tsx:267` |
| Flux vidéo de la réplique | Liste | `admin/AvatarVideoDiagnostics.tsx:40` |
| Réponses de secours : temps écoulé et limite | Graphique | `admin/SessionsTab.tsx:514` |
| Aucune réponse de secours | Message | `admin/SessionsTab.tsx:545` |
| État du personnage, tour par tour | Graphique | `admin/CharacterStateHistory.tsx:1` |
| Radar de l'état | Graphique | `admin/CharacterStateRadar.tsx:1` |
| Game Master après chaque tour | Liste | `admin/SessionsTab.tsx:1277` |
| Passages entre personnages | Liste | `admin/SessionsTab.tsx:366` |
| Flux vidéo de l'appel | Tableau | `admin/AvatarVideoDiagnostics.tsx:1` |
| Répliques vidéo | Liste | `admin/AvatarVideoDiagnostics.tsx:28` |
| Chronologie des incidents | Liste | `admin/AvatarVideoDiagnostics.tsx:33` |
| Synchro audio et vidéo | Liste | `admin/SessionsTab.tsx:433` |
| Émotion du visage | Liste | `admin/SessionsTab.tsx:400` |
| Réglages effectifs au début de l'appel | Tableau | `admin/SessionsTab.tsx:465` |
| Réglages effectifs absents | Message | `admin/SessionsTab.tsx:480` |
| Déclencheurs activés | Liste | `admin/SessionsTab.tsx:1235` |
| Rôle du joueur | Texte | `admin/SessionsTab.tsx:1251` |
| Questionnaire de la partie | Chiffre ou état | `admin/SessionsTab.tsx:1361` |
| Messages de l'export | Message | `admin/SessionsTab.tsx:857` |
| Messages de suppression | Message | `admin/SessionsTab.tsx:889` |
| Messages du nom et de la note | Message | `admin/SessionsTab.tsx:932` |
| Messages de la question épinglée | Message | `admin/SessionsTab.tsx:820` |
| Messages des traces du tour | Message | `admin/TurnDetailPanel.tsx:104` |
| Recherche dans les noms, les notes et les phrases (ajout) | Filtre ou choix | `admin/SessionsTab.tsx:970` |
| Tri de la liste (ajout) | Filtre ou choix | `admin/SessionsTab.tsx:1041` |
| Comparer les parties cochées (ajout) | Bouton | `admin/SessionsTab.tsx:1025` |
| Comparaison des parties cochées (ajout) (Sophie M., Testeur Romed) | Tableau | `admin/SessionsTab.tsx:1213` |

### Questionnaires (54)

**Réponses**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Réponses, ou moyennes et paroles | Vue | `admin/QuestionnairesTab.tsx:55` |
| Rafraîchir | Bouton | `admin/QuestionnairesTab.tsx:214` |
| État de la synchronisation Notion | Texte | `admin/QuestionnairesTab.tsx:90` |
| Notion en lecture ou illisible | Message | `admin/QuestionnairesTab.tsx:95` |
| Supprimer les réponses cochées | Bouton | `admin/QuestionnairesTab.tsx:200` |
| Confirmation de suppression | Bouton | `admin/QuestionnairesTab.tsx:176` |
| Messages de suppression | Message | `admin/QuestionnairesTab.tsx:186` |
| Voir ou masquer les absents de Notion | Bouton | `admin/QuestionnairesTab.tsx:210` |
| Tout sélectionner | Bouton | `admin/QuestionnairesTab.tsx:225` |
| Tableau des questionnaires (Personne, Date, Appareil, Langue, Mode, Durée, Répliques, Note, Bugs, Notion) | Tableau | `admin/QuestionnairesTab.tsx:231` |
| Aucune réponse | Message | `admin/QuestionnairesTab.tsx:258` |
| Lignes Notion sans réponse ici | Liste | `admin/QuestionnairesTab.tsx:262` |
| Réponse d'une personne, en pleine largeur | Vue | `admin/QuestionnairesTab.tsx:277` |
| Revenir à la liste (fermer la fenêtre actuelle) | Bouton | `admin/QuestionnairesTab.tsx:277` |
| Ouvrir la ligne Notion | Bouton | `admin/QuestionnairesTab.tsx:375` |
| Quatorze repères de l'appel | Chiffre ou état | `admin/QuestionnairesTab.tsx:30` |
| Ancien questionnaire | Chiffre ou état | `admin/QuestionnairesTab.tsx:399` |
| Contexte de la réponse | Texte | `admin/ConversationalQuestionnairesPanel.tsx:222` |
| Lire en français, avec coût et confirmation | Bouton | `admin/ConversationalQuestionnairesPanel.tsx:236` |
| Messages de la lecture en français | Message | `admin/ConversationalQuestionnairesPanel.tsx:195` |
| Notes par dimension, axe pointillé sans note | Graphique | `admin/ConversationalQuestionnairesPanel.tsx:245` |
| Synthèse | Texte | `admin/ConversationalQuestionnairesPanel.tsx:248` |
| Réponses par thème, avec relance et note | Liste | `admin/ConversationalQuestionnairesPanel.tsx:177` |
| Avis global de la personne | Texte | `admin/ConversationalQuestionnairesPanel.tsx:287` |
| Contact et accords | Texte | `admin/ConversationalQuestionnairesPanel.tsx:297` |
| Bugs de la session | Liste | `admin/QuestionnaireSessionIssuesPanel.tsx:1` |
| Copier pour diagnostic | Bouton | `admin/QuestionnaireSessionIssuesPanel.tsx:20` |
| Ouvrir le pipeline des répliques | Bouton | `admin/QuestionnaireSessionIssuesPanel.tsx:66` |
| Aucune erreur | Message | `admin/QuestionnaireSessionIssuesPanel.tsx:75` |
| Répliques lentes | Liste | `admin/QuestionnaireSessionIssuesPanel.tsx:95` |
| Traces en lecture ou illisibles | Message | `admin/QuestionnaireSessionIssuesPanel.tsx:52` |
| Messages de la copie | Message | `admin/QuestionnaireSessionIssuesPanel.tsx:44` |
| Filtre par appareil | Filtre ou choix | `admin/ConversationalQuestionnairesPanel.tsx:35` |
| Filtre par langue | Filtre ou choix | `admin/ConversationalQuestionnairesPanel.tsx:75` |
| Aucune réponse pour ce filtre | Message | `admin/ConversationalQuestionnairesPanel.tsx:90` |
| Moyenne par dimension | Graphique | `admin/ConversationalQuestionnairesPanel.tsx:96` |
| Axes du radar et thème non évalué | Graphique | `questionnaire/ConversationalRadar.tsx:1` |
| Moyennes par dimension (Dimension, Moyenne, Notes, Non évalué) | Tableau | `admin/ConversationalQuestionnairesPanel.tsx:41` |
| Paroles des joueurs | Liste | `admin/ConversationalQuestionnairesPanel.tsx:127` |
| Un repli par thème, avec moyenne | Vue | `admin/ConversationalQuestionnairesPanel.tsx:131` |
| Avis global de tous | Vue | `admin/ConversationalQuestionnairesPanel.tsx:159` |
| Lire la suite, replier | Bouton | `admin/ConversationalQuestionnairesPanel.tsx:319` |

**Questions**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Environnement et explication | Texte | `admin/QuestionnaireQuestionsEditor.tsx:107` |
| Questions principales par défaut | Bouton | `admin/QuestionnaireQuestionsEditor.tsx:125` |
| Seuil de réponse courte | Réglage | `admin/QuestionnaireQuestionsEditor.tsx:137` |
| Nombre de questions sur les vidéos | Réglage | `admin/QuestionnaireQuestionsEditor.tsx:152` |
| Effet de chaque position du curseur | Texte | `admin/QuestionnaireQuestionsEditor.tsx:30` |
| Question principale et complémentaires de chaque étape | Réglage | `admin/QuestionnaireQuestionsEditor.tsx:178` |
| Messages de la page | Message | `admin/QuestionnaireQuestionsEditor.tsx:84` |

**Note proposée**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Environnement et explication | Texte | `admin/QuestionnaireScoreEditor.tsx:62` |
| Modèles et délai | Réglage | `admin/QuestionnaireScoreEditor.tsx:83` |
| Consigne par défaut | Bouton | `admin/QuestionnaireScoreEditor.tsx:118` |
| Consigne du modèle | Réglage | `admin/QuestionnaireScoreEditor.tsx:118` |
| Messages de la page | Message | `admin/QuestionnaireScoreEditor.tsx:40` |

### Décisions vidéo (44)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Tour par tour : mécanisme, vidéo, confiance, réplique, joueur, candidates, écartées, sujets | Liste | `VideoDecisionsTab.tsx:28` |
| Sessions, avec jouées et écartées | Liste | `VideoDecisionsTab.tsx:273` |
| Évolution des thèmes, de la vidéo 1 à la vidéo 6+ | Graphique | `VideoDecisionsTab.tsx:84` |
| Thèmes → vidéos | Graphique | `VideoDecisionsTab.tsx:106` |
| Où mène chaque thème | Liste | `VideoDecisionsTab.tsx:196` |
| Lectures en cours, incomplètes ou vides | Message | `VideoDecisionsTab.tsx:336` |
| Rôle de la page | Texte | `VideoDecisionsTab.tsx:353` |
| Période | Filtre ou choix | `VideoDecisionsTab.tsx:376` |
| Mécanisme | Filtre ou choix | `VideoDecisionsTab.tsx:379` |
| Non notées | Filtre ou choix | `VideoDecisionsTab.tsx:387` |
| Session | Filtre ou choix | `VideoDecisionsTab.tsx:390` |
| Quatre vues | Vue | `VideoDecisionsTab.tsx:416` |
| Thèmes, Émotion ou Enjeu | Vue | `VideoDecisionsTab.tsx:426` |
| Deux vues du flux | Vue | `VideoDecisionsTab.tsx:434` |
| Jouées et écartées | Chiffre ou état | `VideoDecisionsTab.tsx:449` |
| Par motif | Graphique | `VideoDecisionsTab.tsx:459` |
| Confiance | Graphique | `VideoDecisionsTab.tsx:469` |
| Liens | Graphique | `VideoDecisionsTab.tsx:476` |
| Noter ou commenter après l'appel | Bouton | `AfterCallFeedback.tsx:25` |
| Il en fallait une ici | Bouton | `AfterCallFeedback.tsx:87` |
| Fiche validée, relue | Liste | `CinematicFeedbackPanel.tsx:84` |
| Fiche d'un retour, à la main ou en brouillon | Bouton | `CinematicFeedbackPanel.tsx:131` |
| Pourquoi rien n'a été montré | Texte | `CinematicFeedbackPanel.tsx:183` |
| Envoyer à la production, suivre le plan | Bouton | `CinematicFeedbackPanel.tsx:216` |
| Messages des retours | Message | `CinematicFeedbackPanel.tsx:263` |
| Filtrer par testeur | Filtre ou choix | `CinematicFeedbackPanel.tsx:467` |
| L'essentiel | Chiffre ou état | `CinematicFeedbackPanel.tsx:483` |
| Actions ou Analyse | Vue | `CinematicFeedbackPanel.tsx:514` |
| À traiter, Traités, Tous | Filtre ou choix | `CinematicFeedbackPanel.tsx:521` |
| Proposer une fiche par le modèle | Bouton | `CinematicFeedbackPanel.tsx:528` |
| Moments à traiter | Liste | `CinematicFeedbackPanel.tsx:533` |
| Détail d'un moment | Liste | `CinematicFeedbackPanel.tsx:540` |
| Changer d'action | Bouton | `CinematicFeedbackPanel.tsx:567` |
| Traité ou Rouvrir | Bouton | `CinematicFeedbackPanel.tsx:578` |
| Ajouter au banc | Bouton | `CinematicFeedbackPanel.tsx:583` |
| Remplir ou corriger la fiche | Bouton | `CinematicFeedbackPanel.tsx:593` |
| Cinématiques notées (Cinématique, Moyenne, Notes, Mauvais moment, Commentaires, Jouée, Écartée, pourquoi) | Tableau | `CinematicFeedbackPanel.tsx:613` |
| Extraits du film notés (Extrait du film, Moyenne, Notes, Mauvais moment) | Tableau | `CinematicFeedbackPanel.tsx:656` |
| Pourquoi des répliques restent sans cinématique | Graphique | `CinematicFeedbackPanel.tsx:673` |
| Scènes demandées | Liste | `CinematicFeedbackPanel.tsx:688` |
| Trois exports pour la production | Bouton | `CinematicFeedbackPanel.tsx:699` |
| Moments racontés sans image (Personnage, Souvenir, Tours sans image, Appels, Vidéo) | Tableau | `ToldMomentMissingList.tsx:37` |
| Copier le tableau | Bouton | `ToldMomentMissingList.tsx:69` |
| Lecture et copie du tableau | Message | `ToldMomentMissingList.tsx:15` |

### Alertes & latences (151)

**Alertes**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Avertissement : langue publique sans porte | Texte | `admin/AlertsTab.tsx:80` |
| Ouvrir Langues, où se trouve le bilan complet | Bouton | `admin/AlertsTab.tsx:179` |
| Textes en cause de la langue publique sans porte | Texte | `admin/PublicationGatePanel.tsx:60` |
| Langue de session des alertes | Filtre ou choix | `admin/AlertsTab.tsx:49` |
| Rafraîchir les alertes | Bouton | `admin/AlertsTab.tsx:155` |
| Six indicateurs des dernières 24 heures | Chiffre ou état | `admin/AlertsTab.tsx:183` |
| Par langue de session (Langue, Sessions, Erreurs voix, Pannes par fournisseur, Secours, Tours critiques, p95, Modèle en échec) | Tableau | `admin/AlertsTab.tsx:192` |
| Erreurs récentes | Liste | `admin/AlertsTab.tsx:233` |
| Appels de modèle en échec | Liste | `admin/AlertsTab.tsx:248` |
| Dernières pannes (Panne, Début, Appels touchés, Fin, Message Telegram) | Tableau | `admin/IncidentAlertsPanel.tsx:31` |
| Envoyer un message d'essai | Bouton | `admin/IncidentAlertsPanel.tsx:113` |
| Envoyer les alertes de cet environnement | Réglage | `admin/IncidentAlertsPanel.tsx:134` |
| Les cinq seuils des pannes | Réglage | `admin/IncidentAlertsPanel.tsx:23` |
| Chargement des alertes | Message | `admin/IncidentAlertsPanel.tsx:124` |
| Alertes indisponibles | Message | `admin/IncidentAlertsPanel.tsx:121` |
| Surveillance non installée | Message | `admin/IncidentAlertsPanel.tsx:129` |
| Dernière erreur de la surveillance | Message | `admin/IncidentAlertsPanel.tsx:132` |
| Aucune panne relevée | Message | `admin/IncidentAlertsPanel.tsx:163` |
| Listes vides des alertes | Message | `admin/AlertsTab.tsx:198` |
| Alertes Telegram enregistrées | Message | `admin/IncidentAlertsPanel.tsx:89` |
| Message d'essai envoyé | Message | `admin/IncidentAlertsPanel.tsx:102` |
| Essai Telegram refusé | Message | `admin/IncidentAlertsPanel.tsx:98` |

**Latence & blocage**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Périmètre des sessions chargées | Message | `LatencyBlockingTab.tsx:1634` |
| Inclure les sandboxes | Filtre ou choix | `LatencyBlockingTab.tsx:1647` |
| Rafraîchir les sessions | Bouton | `LatencyBlockingTab.tsx:1643` |
| Période | Filtre ou choix | `LatencyBlockingTab.tsx:1675` |
| Du | Filtre ou choix | `LatencyBlockingTab.tsx:1724` |
| Au | Filtre ou choix | `LatencyBlockingTab.tsx:1733` |
| Blocage | Filtre ou choix | `LatencyBlockingTab.tsx:1692` |
| Personnage | Filtre ou choix | `LatencyBlockingTab.tsx:1711` |
| Minimum de tours personnage | Filtre ou choix | `LatencyBlockingTab.tsx:1746` |
| Réinitialiser les filtres | Bouton | `LatencyBlockingTab.tsx:1759` |
| Nombre de sessions et de sessions choisies | Message | `LatencyBlockingTab.tsx:1659` |
| Tout cocher | Bouton | `LatencyBlockingTab.tsx:1771` |
| Tout décocher | Bouton | `LatencyBlockingTab.tsx:1780` |
| Liste des sessions | Liste | `LatencyBlockingTab.tsx:1791` |
| Comparer cette session | Bouton | `LatencyBlockingTab.tsx:1815` |
| Ouvrir le détail de la session | Bouton | `LatencyBlockingTab.tsx:1821` |
| Titre et base de la comparaison | Message | `LatencyBlockingTab.tsx:1873` |
| Sévérité minimale | Filtre ou choix | `LatencyBlockingTab.tsx:1884` |
| Répartition relative | Filtre ou choix | `LatencyBlockingTab.tsx:1901` |
| Début de lecture mesuré, par origine | Chiffre ou état | `LatencyBlockingTab.tsx:108` |
| Étapes mesurées, manquantes et en échec | Chiffre ou état | `LatencyBlockingTab.tsx:65` |
| Attente et durées des services, barres empilées par session | Graphique | `LatencyBlockingTab.tsx:66` |
| Afficher ou masquer les tours | Bouton | `LatencyBlockingTab.tsx:680` |
| Barre de chaque tour, cliquable | Bouton | `LatencyBlockingTab.tsx:717` |
| Légende avec la cible | Message | `LatencyBlockingTab.tsx:740` |
| Parts du cumul des durées de service | Graphique | `LatencyBlockingTab.tsx:755` |
| Ce qui est compté et ce qui est exclu | Message | `LatencyBlockingTab.tsx:610` |
| Fiche d’analyse d’une étape | Bouton | `LatencyBlockingTab.tsx:240` |
| Mesure principale du tableau par service | Filtre ou choix | `LatencyBlockingTab.tsx:828` |
| Comparaison par segment et service (Segment, Service, Modèle, Tours, P50, Moy, Max, Budgets dépassés) | Tableau | `LatencyBlockingTab.tsx:437` |
| Cas extrêmes | Liste | `LatencyBlockingTab.tsx:883` |
| Service affiché, Écoute | Filtre ou choix | `LatencyBlockingTab.tsx:980` |
| Service affiché, Texte du personnage | Filtre ou choix | `LatencyBlockingTab.tsx:980` |
| Service affiché, Voix | Filtre ou choix | `LatencyBlockingTab.tsx:980` |
| Service affiché, Vidéo | Filtre ou choix | `LatencyBlockingTab.tsx:980` |
| Courbes min, médiane, max par session, avec survol | Graphique | `LatencyBlockingTab.tsx:976` |
| Chiffres par session, ligne cliquable (Session, Service, Min, Médiane, Max, Tours) | Tableau | `LatencyBlockingTab.tsx:1108` |
| Rafraîchir le coût en tokens | Bouton | `admin/LLMTokenCostPanel.tsx:117` |
| Appels et tokens | Chiffre ou état | `admin/LLMTokenCostPanel.tsx:111` |
| Coût estimé cumulé | Chiffre ou état | `admin/LLMTokenCostPanel.tsx:146` |
| Tokens par agent et par modèle (Agent / fonction, Modèle, Appels, Entrée, Sortie, Total, Moy./appel, Coût) | Tableau | `admin/LLMTokenCostPanel.tsx:31` |
| Détail de la session ouverte | Message | `LatencyBlockingTab.tsx:1968` |
| Voir la conversation | Bouton | `LatencyBlockingTab.tsx:1981` |
| Fermer le détail | Bouton | `LatencyBlockingTab.tsx:1990` |
| Détail par tour (Écoute (STT), Souvenirs (RAG), Game Master avant réponse, Texte du personnage (LLM), Validateur, Voix (TTS), Vidéo (voix intégrée), Game Master après réponse, Latence, Budget dépassé) | Tableau | `LatencyBlockingTab.tsx:2004` |
| Conversation avec la latence de chaque réponse | Vue | `LatencyBlockingTab.tsx:2051` |
| Historique en chargement | Message | `LatencyBlockingTab.tsx:1644` |
| Historique indisponible ou incomplet | Message | `LatencyBlockingTab.tsx:1457` |
| Sandboxes masquées | Message | `LatencyBlockingTab.tsx:1640` |
| Aucune mesure ou aucune session filtrée | Message | `LatencyBlockingTab.tsx:1797` |
| Aucune session cochée | Message | `LatencyBlockingTab.tsx:669` |
| Couverture ou historique insuffisant | Message | `LatencyBlockingTab.tsx:245` |
| Cible non tenue | Message | `LatencyBlockingTab.tsx:660` |
| Date inconnue | Message | `LatencyBlockingTab.tsx:1080` |
| États du coût en tokens | Message | `admin/LLMTokenCostPanel.tsx:122` |

**Télémétrie interne**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période | Filtre ou choix | `LatencyTelemetryTab.tsx:51` |
| Début | Filtre ou choix | `LatencyTelemetryTab.tsx:367` |
| Fin | Filtre ou choix | `LatencyTelemetryTab.tsx:367` |
| Inclure les sandboxes | Filtre ou choix | `LatencyTelemetryTab.tsx:351` |
| Actualiser | Bouton | `LatencyTelemetryTab.tsx:356` |
| Sept filtres techniques | Filtre ou choix | `LatencyTelemetryTab.tsx:58` |
| D’où viennent les choix des filtres | Texte | `LatencyTelemetryTab.tsx:384` |
| Réinitialiser les filtres | Bouton | `LatencyTelemetryTab.tsx:386` |
| Appliquer les filtres | Bouton | `LatencyTelemetryTab.tsx:387` |
| D’où viennent les chiffres, avec lien vers l’autre onglet | Texte | `LatencyTelemetryTab.tsx:346` |
| Base des statistiques internes | Message | `latency/LatencyDashboard.tsx:204` |
| Titre des statistiques internes | Texte | `LatencyTelemetryTab.tsx:392` |
| Huit tuiles avec médiane, p95, tendance et mini courbe | Chiffre ou état | `latency/LatencyDashboard.tsx:48` |
| Évolution des latences par étape | Graphique | `latency/LatencyDashboard.tsx:51` |
| Médiane ou pire 5 %, évolution par étape | Filtre ou choix | `latency/LatencyDashboard.tsx:92` |
| Étapes affichées | Filtre ou choix | `latency/LatencyDashboard.tsx:235` |
| Où passe le temps d'attente, barres empilées | Graphique | `latency/LatencyDashboard.tsx:273` |
| Comparer les services | Vue | `latency/LatencyDashboard.tsx:297` |
| Étape comparée | Filtre ou choix | `latency/LatencyDashboard.tsx:300` |
| Regrouper par | Filtre ou choix | `latency/LatencyDashboard.tsx:304` |
| Médiane et p95 par service | Graphique | `latency/LatencyDashboard.tsx:309` |
| Chiffres par service (Mesures, p50, p95, Moyenne) | Tableau | `latency/LatencyDashboard.tsx:329` |
| Évolution par service | Graphique | `latency/LatencyDashboard.tsx:339` |
| Médiane ou pire 5 %, évolution par service | Filtre ou choix | `latency/LatencyDashboard.tsx:341` |
| Contrôle interne : couverture et publication | Chiffre ou état | `LatencyTelemetryTab.tsx:605` |
| Décision de publication | Message | `LatencyTelemetryTab.tsx:617` |
| Budget maximum par session | Filtre ou choix | `LatencyTelemetryTab.tsx:618` |
| Six critères de la décision | Liste | `LatencyTelemetryTab.tsx:620` |
| Huit filtres de la chronologie V2 | Filtre ou choix | `VoiceTurnDiagnostics.tsx:23` |
| Appliquer les filtres V2 | Bouton | `VoiceTurnDiagnostics.tsx:29` |
| Tentatives, observations, couverture | Chiffre ou état | `VoiceTurnDiagnostics.tsx:32` |
| p50 et p95 par origine | Chiffre ou état | `VoiceTurnDiagnostics.tsx:33` |
| Tours et évènements dépliables | Liste | `VoiceTurnDiagnostics.tsx:35` |
| Page précédente | Bouton | `VoiceTurnDiagnostics.tsx:40` |
| Page suivante | Bouton | `VoiceTurnDiagnostics.tsx:41` |
| Chargement des mesures internes | Message | `LatencyTelemetryTab.tsx:399` |
| Mesures internes indisponibles | Message | `LatencyTelemetryTab.tsx:266` |
| Lecture limitée | Message | `latency/LatencyDashboard.tsx:206` |
| Aucun tour ou étape non mesurée | Message | `latency/LatencyDashboard.tsx:196` |
| Tendance non calculable | Message | `latency/LatencyDashboard.tsx:109` |
| Mesures V2 indisponibles | Message | `VoiceTurnDiagnostics.tsx:18` |
| Aucune donnée V2 | Message | `VoiceTurnDiagnostics.tsx:34` |
| Limite V2 atteinte | Message | `VoiceTurnDiagnostics.tsx:43` |

**Latences PostHog**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période | Filtre ou choix | `LatencyTelemetryTab.tsx:51` |
| Début | Filtre ou choix | `LatencyTelemetryTab.tsx:367` |
| Fin | Filtre ou choix | `LatencyTelemetryTab.tsx:367` |
| Inclure les sandboxes | Filtre ou choix | `LatencyTelemetryTab.tsx:351` |
| Actualiser | Bouton | `LatencyTelemetryTab.tsx:356` |
| Sept filtres techniques | Filtre ou choix | `LatencyTelemetryTab.tsx:58` |
| D’où viennent les choix des filtres | Texte | `LatencyTelemetryTab.tsx:384` |
| Réinitialiser les filtres | Bouton | `LatencyTelemetryTab.tsx:386` |
| Appliquer les filtres | Bouton | `LatencyTelemetryTab.tsx:387` |
| D’où viennent les chiffres, avec lien vers l’autre onglet | Texte | `LatencyTelemetryTab.tsx:346` |
| Ouvrir dans PostHog | Bouton | `LatencyTelemetryTab.tsx:354` |
| Fraîcheur et période PostHog | Message | `LatencyTelemetryTab.tsx:311` |
| Dashboard projet 137897 | Bouton | `LatencyTelemetryTab.tsx:416` |
| Quatre indicateurs PostHog | Chiffre ou état | `LatencyTelemetryTab.tsx:425` |
| Évolution des latences, p50 et p95 | Graphique | `LatencyTelemetryTab.tsx:89` |
| Mesure de la chronologie | Filtre ou choix | `LatencyTelemetryTab.tsx:438` |
| Décomposition de la latence | Graphique | `LatencyTelemetryTab.tsx:77` |
| Étapes qui bloquent le plus | Graphique | `LatencyTelemetryTab.tsx:481` |
| Tours les plus lents (Heure, Tour, Session, End-to-end, Premier son, Étape qui bloque, Modèle, Sortie voix / vidéo, État) | Tableau | `LatencyTelemetryTab.tsx:536` |
| Ouvrir le détail d’un tour | Bouton | `LatencyTelemetryTab.tsx:550` |
| Détail du tour | Message | `LatencyTelemetryTab.tsx:575` |
| Répartition technique | Graphique | `LatencyTelemetryTab.tsx:496` |
| Dimension technique | Filtre ou choix | `LatencyTelemetryTab.tsx:97` |
| Actions d’expérience | Graphique | `LatencyTelemetryTab.tsx:324` |
| Mêmes mesures dans PostHog et AVA interne (Mesure, PostHog, AVA interne) | Tableau | `LatencyTelemetryTab.tsx:295` |
| Chargement | Message | `LatencyTelemetryTab.tsx:356` |
| PostHog indisponible | Message | `LatencyTelemetryTab.tsx:404` |
| PostHog sans évènement | Message | `LatencyTelemetryTab.tsx:421` |
| Comparaison interne non disponible | Message | `LatencyTelemetryTab.tsx:597` |
| Graphiques sans mesure | Message | `LatencyTelemetryTab.tsx:460` |
| Aucun tour détaillé | Message | `LatencyTelemetryTab.tsx:586` |

### Coûts (92)

**Modèles (LLM)**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période | Filtre ou choix | `admin/UsageRangeBar.tsx:27` |
| Service | Filtre ou choix | `admin/ServicePlanBoard.tsx:112` |
| Période, service, sandboxes et rafraîchir, branchés sur la page | Filtre ou choix | `admin/LLMUsageTab.tsx:209` |
| Inclure les sandboxes | Filtre ou choix | `admin/UsageRangeBar.tsx:48` |
| Rafraîchir | Bouton | `admin/UsageRangeBar.tsx:42` |
| Coût total, du jour, 30 jours, requêtes, tokens | Chiffre ou état | `admin/LLMUsageTab.tsx:45` |
| Ce que compte le montant OpenRouter | Texte | `admin/LLMUsageTab.tsx:220` |
| Modèle | Filtre ou choix | `admin/LLMUsageTab.tsx:242` |
| Fonction (feature) | Filtre ou choix | `admin/LLMUsageTab.tsx:249` |
| Statut | Filtre ou choix | `admin/LLMUsageTab.tsx:256` |
| Recalculer coûts manquants | Bouton | `admin/LLMUsageTab.tsx:107` |
| Coût par jour, barres | Graphique | `admin/LLMUsageTab.tsx:41` |
| Coût par modèle, camembert | Graphique | `admin/LLMUsageTab.tsx:287` |
| Coût par fonction | Graphique | `admin/LLMUsageTab.tsx:300` |
| Derniers appels au modèle (Date, Fonction, Modèle, Prompt, Compl., Total, Coût, Statut) | Tableau | `admin/LLMUsageTab.tsx:322` |
| 100 dernières entrées ou nombre d’appels trouvés | Message | `admin/LLMUsageTab.tsx:365` |
| Quatre indicateurs des erreurs de coût | Chiffre ou état | `admin/LLMUsageTab.tsx:234` |
| Erreurs de coût par type | Graphique | `admin/LLMUsageTab.tsx:371` |
| Dernières erreurs de coût (Date, Type, Source, Generation ID, HTTP, Message) | Tableau | `admin/LLMUsageTab.tsx:384` |
| Erreur de chargement de la consommation | Message | `admin/LLMUsageTab.tsx:79` |
| Erreur de chargement du journal | Message | `admin/LLMUsageTab.tsx:84` |
| Coûts récupérés | Message | `admin/LLMUsageTab.tsx:124` |
| Rien à recalculer | Message | `admin/LLMUsageTab.tsx:109` |
| Aucune donnée de consommation | Message | `admin/LLMUsageTab.tsx:313` |
| Tableaux vides | Message | `admin/LLMUsageTab.tsx:362` |
| Limite des erreurs | Message | `admin/LLMUsageTab.tsx:413` |

**Voix**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période | Filtre ou choix | `admin/UsageRangeBar.tsx:27` |
| Service | Filtre ou choix | `admin/ServicePlanBoard.tsx:112` |
| Période, service, sandboxes et rafraîchir, branchés sur la page | Filtre ou choix | `admin/VoiceUsageTab.tsx:202` |
| Inclure les sandboxes | Filtre ou choix | `admin/UsageRangeBar.tsx:48` |
| Rafraîchir | Bouton | `admin/UsageRangeBar.tsx:42` |
| Cinq indicateurs de la voix | Chiffre ou état | `admin/VoiceUsageTab.tsx:212` |
| Une carte par service de voix | Liste | `admin/VoiceUsageTab.tsx:235` |
| Requêtes, succès, erreurs | Chiffre ou état | `admin/VoiceUsageTab.tsx:248` |
| Taux, latences et texte envoyé | Chiffre ou état | `admin/VoiceUsageTab.tsx:39` |
| Codes HTTP et types d’erreur | Vue | `admin/VoiceUsageTab.tsx:279` |
| Comparer les services de voix (Service, Req., Succès, Erreurs, % succès, FB p50, FB p95, Tot. p50, Tot. p95, Caractères, Coût réel) | Tableau | `admin/VoiceUsageTab.tsx:330` |
| Erreurs récentes de la voix (Date, Service, Type, HTTP, Latence, Message) | Tableau | `admin/VoiceUsageTab.tsx:368` |
| Taux d’erreur au-dessus de 10 % | Message | `admin/VoiceUsageTab.tsx:229` |
| Erreur de chargement de la voix | Message | `admin/VoiceUsageTab.tsx:77` |
| Aucun appel | Message | `admin/VoiceUsageTab.tsx:244` |
| Aucune erreur | Message | `admin/VoiceUsageTab.tsx:401` |
| Coût de la période et reste | Chiffre ou état | `admin/PeriodCostLines.tsx:24` |
| Minutes, crédits et abonnement de la période | Chiffre ou état | `admin/PeriodCostLines.tsx:30` |
| Consommation du cycle tronquée | Message | `admin/PeriodCostLines.tsx:58` |
| Coûts incomplets de la période | Message | `admin/PeriodCostLines.tsx:66` |
| Forfaits et crédits (repli) | Vue | `admin/ServicePlanBoard.tsx:93` |
| Rafraîchir les forfaits | Bouton | `admin/ServicePlanBoard.tsx:119` |
| Règle des abonnements et des crédits | Texte | `admin/ServicePlanBoard.tsx:127` |
| Fiche de chaque forfait | Liste | `admin/ServicePlanBoard.tsx:137` |
| Modifier ou fermer la fiche | Bouton | `admin/ServicePlanBoard.tsx:271` |
| État du forfait | Filtre ou choix | `admin/ServicePlanBoard.tsx:278` |
| Mode du forfait | Filtre ou choix | `admin/ServicePlanBoard.tsx:289` |
| Crédit chargé | Filtre ou choix | `admin/ServicePlanBoard.tsx:300` |
| Valable depuis | Filtre ou choix | `admin/ServicePlanBoard.tsx:302` |
| Prix pour 1 000 caractères ou une minute | Filtre ou choix | `admin/ServicePlanBoard.tsx:306` |
| Comment recharger le crédit | Texte | `admin/ServicePlanBoard.tsx:317` |
| Forfait publié | Filtre ou choix | `admin/ServicePlanBoard.tsx:323` |
| Facturation | Filtre ou choix | `admin/ServicePlanBoard.tsx:354` |
| Payé pour la première année | Filtre ou choix | `admin/ServicePlanBoard.tsx:374` |
| Montant d'un renouvellement | Filtre ou choix | `admin/ServicePlanBoard.tsx:375` |
| Montant utilisé sans ces chiffres | Texte | `admin/ServicePlanBoard.tsx:377` |
| Ce que vous payez par mois | Filtre ou choix | `admin/ServicePlanBoard.tsx:381` |
| Inclus par mois | Filtre ou choix | `admin/ServicePlanBoard.tsx:383` |
| Prix d'une unité au-dessus | Filtre ou choix | `admin/ServicePlanBoard.tsx:384` |
| Début de l'abonnement | Filtre ou choix | `admin/ServicePlanBoard.tsx:386` |
| Prochain renouvellement | Filtre ou choix | `admin/ServicePlanBoard.tsx:390` |
| Fin de cette période | Filtre ou choix | `admin/ServicePlanBoard.tsx:394` |
| À quoi sert la date de fin | Texte | `admin/ServicePlanBoard.tsx:396` |
| Les forfaits passent par la barre Enregistrer | Texte | `admin/ServicePlanBoard.tsx:417` |
| Forfaits non chargés | Message | `admin/ServicePlanBoard.tsx:124` |
| Plus de 5 000 lignes | Message | `admin/ServicePlanBoard.tsx:132` |
| Forfait enregistré | Message | `admin/ServicePlanBoard.tsx:208` |
| Phrases du cycle selon l’état du forfait | Message | `admin/ServicePlanBoard.tsx:465` |
| Phrases « Depuis le début » | Message | `admin/ServicePlanBoard.tsx:490` |

**Avatars vidéo**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période | Filtre ou choix | `admin/UsageRangeBar.tsx:27` |
| Service | Filtre ou choix | `admin/ServicePlanBoard.tsx:112` |
| Période, service, sandboxes et rafraîchir, branchés sur la page | Filtre ou choix | `admin/StreamingAvatarUsageTab.tsx:206` |
| Inclure les sandboxes | Filtre ou choix | `admin/UsageRangeBar.tsx:48` |
| Rafraîchir | Bouton | `admin/UsageRangeBar.tsx:42` |
| Consommation Streaming Avatar | Texte | `admin/StreamingAvatarUsageTab.tsx:199` |
| Cinq indicateurs de la vidéo | Chiffre ou état | `admin/StreamingAvatarUsageTab.tsx:217` |
| Une carte par service vidéo | Liste | `admin/StreamingAvatarUsageTab.tsx:22` |
| Sessions, vidéo réussie, replis | Chiffre ou état | `admin/StreamingAvatarUsageTab.tsx:250` |
| Connexion, première image, première parole, minutes | Chiffre ou état | `admin/StreamingAvatarUsageTab.tsx:44` |
| Motifs de repli | Vue | `admin/StreamingAvatarUsageTab.tsx:268` |
| Sessions récentes (Date, Fournisseur, Mode, Connexion, 1re image, 1re parole, Durée, Repli) | Tableau | `admin/StreamingAvatarUsageTab.tsx:294` |
| Plus de 20 % de replis | Message | `admin/StreamingAvatarUsageTab.tsx:232` |
| Erreur de chargement de la vidéo | Message | `admin/StreamingAvatarUsageTab.tsx:84` |
| Aucune session sur la période | Message | `admin/StreamingAvatarUsageTab.tsx:246` |
| Aucune session avatar | Message | `admin/StreamingAvatarUsageTab.tsx:297` |
| Crédits par minute | Filtre ou choix | `admin/ServicePlanBoard.tsx:400` |

### Modes de test (5)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Voix Gradium pendant la génération | Réglage | `GameMasterConfigTab.tsx:334` |
| Première phrase | Réglage | `GameMasterConfigTab.tsx:342` |
| Détection d'interruption | Réglage | `GameMasterConfigTab.tsx:350` |
| Silence compté depuis | Réglage | `GameMasterConfigTab.tsx:359` |
| Interruption douce | Réglage | `GameMasterConfigTab.tsx:368` |

### Essais voix & mémoire (128)

**Voix**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Choisir l'outil | Vue | `SpeechIntentWorkshop.tsx:184` |
| Réservé aux bacs à sable | Message | `SpeechIntentWorkshop.tsx:184` |
| Recommencer un test | Bouton | `SpeechIntentWorkshop.tsx:193` |
| Essai en 4 étapes | Vue | `SpeechIntentWorkshop.tsx:28` |
| Personnage, langue, passage, texte | Réglage | `SpeechIntentWorkshop.tsx:196` |
| Ce que change une autre langue | Texte | `SpeechIntentWorkshop.tsx:199` |
| Situation du passage | Texte | `SpeechIntentWorkshop.tsx:104` |
| Continuer vers l'émotion | Bouton | `SpeechIntentWorkshop.tsx:206` |
| 10 émotions avec leur recette | Filtre ou choix | `SpeechIntentWorkshop.tsx:208` |
| Émotion choisie | Réglage | `SpeechIntentWorkshop.tsx:208` |
| Revenir au texte | Bouton | `SpeechIntentWorkshop.tsx:210` |
| Continuer vers les fournisseurs | Bouton | `SpeechIntentWorkshop.tsx:210` |
| Rappel de la recette et du texte | Texte | `SpeechIntentWorkshop.tsx:212` |
| Cocher les services à comparer | Filtre ou choix | `SpeechIntentWorkshop.tsx:213` |
| Services comparés | Réglage | `SpeechIntentWorkshop.tsx:213` |
| Aller aux réglages des voix | Bouton | `SpeechIntentWorkshop.tsx:216` |
| Revenir à l'émotion | Bouton | `SpeechIntentWorkshop.tsx:217` |
| Afficher les cartes côte à côte | Bouton | `SpeechIntentWorkshop.tsx:217` |
| Un clic coûte une génération | Texte | `SpeechIntentWorkshop.tsx:220` |
| Une carte par voix, côte à côte | Liste | `SpeechIntentWorkshop.tsx:219` |
| Paramètres appliqués et ignorés | Texte | `SpeechIntentWorkshop.tsx:229` |
| Limite de Gradium, en clair | Texte | `SpeechIntentWorkshop.tsx:228` |
| Service sans voix pour ce personnage | Message | `SpeechIntentWorkshop.tsx:231` |
| Service en échec | Message | `SpeechIntentWorkshop.tsx:234` |
| Générer et écouter, réécouter | Lecteur | `SpeechIntentWorkshop.tsx:232` |
| Arrêter la lecture | Bouton | `SpeechIntentWorkshop.tsx:233` |
| Preuve d'écoute et modèle | Chiffre ou état | `SpeechIntentWorkshop.tsx:235` |
| Noter de 1 à 5 | Filtre ou choix | `SpeechIntentWorkshop.tsx:29` |
| Note et remarque | Réglage | `SpeechIntentWorkshop.tsx:236` |
| Générer le son avant de noter | Message | `SpeechIntentWorkshop.tsx:238` |
| Dire ce qui ne va pas sous 5 | Bouton | `SpeechIntentWorkshop.tsx:239` |
| Essai enregistré | Message | `SpeechIntentWorkshop.tsx:243` |
| Même texte, autre émotion | Bouton | `SpeechIntentWorkshop.tsx:244` |
| Autre texte | Bouton | `SpeechIntentWorkshop.tsx:244` |
| Revenir aux fournisseurs | Bouton | `SpeechIntentWorkshop.tsx:245` |
| Enregistrer l'essai et les notes | Bouton | `SpeechIntentWorkshop.tsx:139` |
| Moyennes par émotion et service (Intention, Gradium, Fish Audio, ElevenLabs, Inworld, Cartesia) | Tableau | `SpeechIntentWorkshop.tsx:247` |
| Recharger les essais | Bouton | `SpeechIntentWorkshop.tsx:171` |
| Exporter le tableau en CSV | Bouton | `SpeechIntentWorkshop.tsx:255` |
| Exporter le tableau en JSON | Bouton | `SpeechIntentWorkshop.tsx:256` |
| Les 20 derniers essais | Liste | `SpeechIntentWorkshop.tsx:257` |
| Reprendre un texte et son émotion | Bouton | `SpeechIntentWorkshop.tsx:182` |
| Chargement | Message | `SpeechIntentWorkshop.tsx:191` |
| Essais illisibles | Message | `SpeechIntentWorkshop.tsx:251` |
| Aucun essai noté | Message | `SpeechIntentWorkshop.tsx:251` |
| Notes changées, non enregistrées | Message | `SpeechIntentWorkshop.tsx:139` |
| Personnages de l'atelier | Réglage | `SpeechIntentWorkshop.tsx:23` |
| Comparaison en 4 étapes | Vue | `SpeechAuditionBench.tsx:214` |
| Réglages changés depuis l'enregistrement | Message | `SpeechAuditionBench.tsx:219` |
| Préparer avec les références actuelles | Bouton | `SpeechAuditionBench.tsx:219` |
| Réplique, état et texte | Réglage | `SpeechAuditionBench.tsx:224` |
| Contexte de la réplique | Texte | `SpeechAuditionBench.tsx:226` |
| Quatre répliques d'Emma | Texte | `SpeechAuditionBench.tsx:49` |
| Ava et Léo sans réplique | Texte | `SpeechAuditionBench.tsx:49` |
| Description de l'état choisi | Texte | `SpeechAuditionBench.tsx:227` |
| Réplique à cocher dans les options | Message | `SpeechAuditionBench.tsx:230` |
| Continuer vers la version actuelle | Bouton | `SpeechAuditionBench.tsx:231` |
| Écouter la version actuelle | Lecteur | `SpeechAuditionBench.tsx:234` |
| Réglage testé et valeur | Réglage | `SpeechAuditionBench.tsx:237` |
| Bornes et effet du réglage | Texte | `SpeechAuditionBench.tsx:241` |
| Ce que le service sait jouer | Texte | `SpeechAuditionBench.tsx:237` |
| Différence comparée | Texte | `SpeechAuditionBench.tsx:131` |
| Écouter l'essai | Lecteur | `SpeechAuditionBench.tsx:242` |
| Nom, hypothèse, notes, avis | Réglage | `SpeechAuditionBench.tsx:26` |
| Quatre notes d'écoute | Bouton | `SpeechAuditionBench.tsx:26` |
| Enregistrer la comparaison et l'avis | Bouton | `SpeechAuditionBench.tsx:168` |
| Arrêter la lecture | Bouton | `SpeechAuditionBench.tsx:252` |
| Revenir au choix de la réplique | Bouton | `SpeechAuditionBench.tsx:252` |
| Réécouter la version actuelle | Lecteur | `SpeechAuditionBench.tsx:252` |
| Réécouter ou modifier l'essai | Bouton | `SpeechAuditionBench.tsx:252` |
| Les deux versions côte à côte | Liste | `SpeechAuditionBench.tsx:253` |
| Preuve d'écoute de chaque version | Chiffre ou état | `SpeechAuditionBench.tsx:253` |
| Comparaisons enregistrées | Liste | `SpeechAuditionBench.tsx:255` |
| Recharger les variantes | Bouton | `SpeechAuditionBench.tsx:176` |
| Charger comme brouillon | Bouton | `SpeechAuditionBench.tsx:195` |
| Exporter le texte lisible | Bouton | `SpeechAuditionBench.tsx:37` |
| Exporter le JSON | Bouton | `SpeechAuditionBench.tsx:37` |
| Options avancées | Texte | `SpeechAuditionBench.tsx:263` |
| Personnage, service, voix, envoi | Réglage | `SpeechAuditionBench.tsx:264` |
| Réglages repris d'un autre service | Texte | `SpeechAuditionBench.tsx:266` |
| Répliques proposées | Filtre ou choix | `SpeechAuditionBench.tsx:269` |
| Cocher les répliques retenues | Filtre ou choix | `SpeechAuditionBench.tsx:270` |
| Enregistrer un brouillon sans écoute | Bouton | `SpeechAuditionBench.tsx:275` |
| Références et différences, 4 liens | Texte | `SpeechAuditionBench.tsx:30` |
| Preuves techniques et JSON | Texte | `SpeechAuditionBench.tsx:282` |
| Vider le son gardé en mémoire | Bouton | `SpeechAuditionBench.tsx:282` |
| Ce panneau change le jeu | Texte | `SpeechAuditionBench.tsx:283` |
| Rendu de la voix par état | Réglage | `SpeechAuditionBench.tsx:283` |
| Choisir l'état du personnage | Vue | `SpeechAuditionBench.tsx:284` |
| Rendu par état, 4 personnages | Tableau | `SpeechAuditionBench.tsx:284` |
| Enregistrer le rendu dans le jeu | Bouton | `SpeechAuditionBench.tsx:203` |
| Chargement des références | Message | `SpeechAuditionBench.tsx:221` |
| Fiche incomplète ou champ manquant | Message | `SpeechAuditionBench.tsx:69` |

**Mémoire**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Essai isolé du jeu | Texte | `RAGLabTab.tsx:322` |
| Personnage, 4 proposés | Filtre ou choix | `RAGLabTab.tsx:339` |
| Exemples tout prêts | Filtre ou choix | `RAGLabTab.tsx:31` |
| Questions fréquentes | Filtre ou choix | `RAGLabTab.tsx:359` |
| Régénérer l'analyse | Bouton | `RAGLabTab.tsx:128` |
| Chiffres de l'analyse des questions | Chiffre ou état | `RAGLabTab.tsx:390` |
| Question choisie, thème et personnages | Liste | `RAGLabTab.tsx:400` |
| Écrire la question | Filtre ou choix | `RAGLabTab.tsx:415` |
| Contexte récent | Filtre ou choix | `RAGLabTab.tsx:423` |
| Index utilisé | Chiffre ou état | `RAGLabTab.tsx:443` |
| Ressemblance minimale | Filtre ou choix | `RAGLabTab.tsx:450` |
| Souvenirs examinés | Filtre ou choix | `RAGLabTab.tsx:455` |
| Souvenirs gardés | Filtre ou choix | `RAGLabTab.tsx:460` |
| Réécrire la question | Filtre ou choix | `RAGLabTab.tsx:467` |
| Trier par pertinence | Filtre ou choix | `RAGLabTab.tsx:471` |
| Couper les textes trop longs | Filtre ou choix | `RAGLabTab.tsx:475` |
| Modèle de tri | Filtre ou choix | `RAGLabTab.tsx:480` |
| Index choisi côté serveur | Texte | `RAGLabTab.tsx:491` |
| Lancer l'expérience | Bouton | `RAGLabTab.tsx:177` |
| Comparer 3 variantes | Bouton | `RAGLabTab.tsx:246` |
| Ce qui manque pour lancer | Message | `RAGLabTab.tsx:177` |
| Reprendre les valeurs du jeu | Bouton | `RAGLabTab.tsx:435` |
| Résultat des 3 variantes (Variante, Attente vue ici, Attente serveur, Candidats, Gardés, Tri appliqué, Erreur, Médiane, Tour lent) | Tableau | `RAGLabTab.tsx:249` |
| Export JSON | Bouton | `RAGLabTab.tsx:65` |
| Tri en échec | Message | `RAGLabTab.tsx:532` |
| Parcours en 4 étapes A à D | Liste | `RAGLabTab.tsx:536` |
| Attente navigateur et serveur, variante | Chiffre ou état | `RAGLabTab.tsx:560` |
| Entrée réellement cherchée | Texte | `RAGLabTab.tsx:565` |
| Question utilisée par le tri | Texte | `RAGLabTab.tsx:569` |
| Candidats à cocher, avec rangs et notes | Filtre ou choix | `RAGLabTab.tsx:56` |
| Aucun candidat au-dessus du seuil | Message | `RAGLabTab.tsx:584` |
| Texte exact envoyé | Texte | `RAGLabTab.tsx:619` |
| Copier le texte envoyé | Bouton | `RAGLabTab.tsx:314` |
| Avant le premier essai | Message | `RAGLabTab.tsx:503` |
| Messages d'erreur et d'attente | Message | `RAGLabTab.tsx:99` |

### Traces & notation (81)

**Traces**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Lancer une session tracée | Bouton | `PipelineTraceTab.tsx:341` |
| Mode d'emploi en 4 étapes et repère | Texte | `PipelineTraceTab.tsx:353` |
| Choisir une session tracée | Filtre ou choix | `PipelineTraceTab.tsx:385` |
| Choisir un tour | Filtre ou choix | `PipelineTraceTab.tsx:396` |
| Réplique et réponse du tour | Texte | `PipelineTraceTab.tsx:396` |
| Rafraîchir la liste | Bouton | `PipelineTraceTab.tsx:404` |
| Télécharger la trace | Bouton | `PipelineTraceTab.tsx:407` |
| Verdict réseau et état de la trace | Message | `PipelineTraceTab.tsx:414` |
| Réessayer l'enregistrement | Bouton | `PipelineTraceTab.tsx:431` |
| Supprimer la trace locale | Bouton | `PipelineTraceTab.tsx:434` |
| Souvenirs interrompus, en clair | Message | `PipelineTraceTab.tsx:94` |
| Chronologie du tour | Graphique | `PipelineTraceTab.tsx:446` |
| Date, schéma et identifiant du tour | Texte | `PipelineTraceTab.tsx:446` |
| Contenu envoyé, chiffres et alertes | Chiffre ou état | `PipelineTraceTab.tsx:474` |
| Budget par section | Graphique | `PipelineTraceTab.tsx:531` |
| Décisions de sélection | Chiffre ou état | `PipelineTraceTab.tsx:544` |
| Candidats de la recherche | Chiffre ou état | `PipelineTraceTab.tsx:550` |
| Raison de chaque rejet | Texte | `PipelineTraceTab.tsx:550` |
| Mémoire avant, ajout, après | Liste | `PipelineTraceTab.tsx:54` |
| Trace ancienne sans budget | Message | `PipelineTraceTab.tsx:578` |
| Coût en tokens et modèle facturé | Chiffre ou état | `PipelineTraceTab.tsx:584` |
| Pas de relevé de tokens | Message | `PipelineTraceTab.tsx:611` |
| Partie 1 : prompts, à copier | Bouton | `PipelineTraceTab.tsx:60` |
| Partie 2 : mémoire injectée | Bouton | `PipelineTraceTab.tsx:635` |
| Partie 3 : Game Master | Bouton | `PipelineTraceTab.tsx:640` |
| Partie 4 : souvenirs et notes | Bouton | `PipelineTraceTab.tsx:649` |
| Partie 5 : message final | Bouton | `PipelineTraceTab.tsx:658` |
| Partie 6 : modèle et tokens | Bouton | `PipelineTraceTab.tsx:669` |
| Partie 7 : réponse produite et diffusée | Bouton | `PipelineTraceTab.tsx:690` |
| Source de la réponse et erreur du modèle | Chiffre ou état | `PipelineTraceTab.tsx:693` |
| Partie 8 : latences | Bouton | `PipelineTraceTab.tsx:699` |
| Chargement, rien à afficher, unités | Message | `PipelineTraceTab.tsx:39` |

**Notation**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Quatre étapes du banc | Vue | `admin/EvalJudgeTab.tsx:375` |
| Tout relire | Bouton | `admin/EvalJudgeTab.tsx:381` |
| Tests précédents | Liste | `admin/EvalJudgeTab.tsx:455` |
| Revoir un ancien test | Bouton | `admin/EvalJudgeTab.tsx:464` |
| Reprendre un test arrêté | Bouton | `admin/EvalJudgeTab.tsx:467` |
| Messages et confirmation | Message | `admin/EvalJudgeTab.tsx:201` |
| Ouvrir la base Notion | Bouton | `admin/evalJudge/EvalCorpusPanel.tsx:45` |
| Questions importées, actives, complètes | Chiffre ou état | `admin/evalJudge/EvalCorpusPanel.tsx:58` |
| Corpus suffisant ou non | Message | `admin/evalJudge/EvalCorpusPanel.tsx:78` |
| Répartition par catégorie | Graphique | `admin/evalJudge/EvalCorpusPanel.tsx:92` |
| Identifiant de la base Notion | Réglage | `admin/evalJudge/EvalCorpusPanel.tsx:27` |
| Enregistrer l'identifiant | Bouton | `admin/evalJudge/EvalCorpusPanel.tsx:124` |
| Importer depuis Notion | Bouton | `admin/evalJudge/EvalCorpusPanel.tsx:125` |
| Comment remplir une ligne | Texte | `admin/evalJudge/EvalCorpusPanel.tsx:129` |
| Questions du test (Ordre, Question, Personnage, Catégorie, État, Ce qui manque) | Tableau | `admin/evalJudge/EvalCorpusPanel.tsx:150` |
| Type de comparaison | Filtre ou choix | `admin/evalJudge/EvalLeversPanel.tsx:97` |
| Personnages testés | Filtre ou choix | `admin/evalJudge/EvalLeversPanel.tsx:116` |
| Réglages utilisés, avec leur lien (Réglage, Valeur, Où le changer) | Tableau | `admin/evalJudge/EvalLeversPanel.tsx:49` |
| Modèles à comparer | Filtre ou choix | `admin/evalJudge/EvalLeversPanel.tsx:144` |
| Quatre autres variantes | Filtre ou choix | `admin/evalJudge/EvalLeversPanel.tsx:184` |
| Modèle juge | Filtre ou choix | `admin/evalJudge/EvalLeversPanel.tsx:233` |
| Tours, appels, coût, durée | Chiffre ou état | `admin/evalJudge/EvalLeversPanel.tsx:247` |
| Raison du blocage | Message | `admin/evalJudge/EvalLeversPanel.tsx:247` |
| Avancement du test | Chiffre ou état | `admin/evalJudge/EvalLeversPanel.tsx:256` |
| Lancer le test | Bouton | `admin/evalJudge/EvalLeversPanel.tsx:259` |
| Mettre en pause | Bouton | `admin/evalJudge/EvalLeversPanel.tsx:262` |
| Reprendre | Bouton | `admin/evalJudge/EvalLeversPanel.tsx:266` |
| Réglages de la référence | Filtre ou choix | `admin/evalJudge/EvalCompareSetup.tsx:20` |
| Réglages du candidat | Filtre ou choix | `admin/evalJudge/EvalCompareSetup.tsx:22` |
| Réglages en JSON invalides | Message | `admin/evalJudge/EvalCompareSetup.tsx:97` |
| Verdict du candidat | Message | `admin/evalJudge/EvalComparisonPanel.tsx:32` |
| Notes, écart et bruit | Chiffre ou état | `admin/evalJudge/EvalComparisonPanel.tsx:58` |
| Notes par personnage | Chiffre ou état | `admin/evalJudge/EvalComparisonPanel.tsx:64` |
| Écart par critère (Critère, Référence, Candidat, Δ) | Tableau | `admin/evalJudge/EvalComparisonPanel.tsx:77` |
| Écart par question (Question, Perso., Réf., Cand., Δ, Critères qui bougent) | Tableau | `admin/evalJudge/EvalComparisonPanel.tsx:100` |
| Export JSON | Bouton | `admin/evalJudge/EvalResultsPanel.tsx:35` |
| Pas encore de résultats | Message | `admin/evalJudge/EvalResultsPanel.tsx:45` |
| Recommandations | Liste | `admin/evalJudge/EvalResultsPanel.tsx:52` |
| Classement des configurations (Configuration, Levier, Note /10, Écart entre passages, Δ vs actuel, Latence méd., Coût $/M, n) | Tableau | `admin/evalJudge/EvalResultsPanel.tsx:84` |
| Ouvrir le détail d'une configuration | Bouton | `admin/evalJudge/EvalResultsPanel.tsx:100` |
| Points faibles par critère | Graphique | `admin/evalJudge/EvalResultsPanel.tsx:128` |
| Points faibles par catégorie | Graphique | `admin/evalJudge/EvalResultsPanel.tsx:144` |
| Réponses et avis du juge | Liste | `admin/evalJudge/EvalResultsPanel.tsx:161` |
| Fermer le détail | Bouton | `admin/evalJudge/EvalResultsPanel.tsx:187` |
| Poids des critères | Réglage | `admin/evalJudge/EvalScoringPanel.tsx:28` |
| Critères expliqués, poids et part | Liste | `admin/evalJudge/EvalScoringPanel.tsx:28` |
| Exemple de calcul | Texte | `admin/evalJudge/EvalScoringPanel.tsx:58` |
| Enregistrer les poids | Bouton | `admin/evalJudge/EvalScoringPanel.tsx:66` |
| Revenir aux poids conseillés | Bouton | `admin/evalJudge/EvalScoringPanel.tsx:69` |

### Voix & écoute (43)

**Voix**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Choisir le service de voix | Vue | `TTSConfigTab.tsx:335` |
| Ce que le service sait jouer | Texte | `TTSConfigTab.tsx:70` |
| Comparer le jeu des 5 services (Service, Émotion entendue, Comment) | Tableau | `TTSConfigTab.tsx:70` |
| Aller écouter et comparer les voix | Bouton | `TTSConfigTab.tsx:337` |
| Aller au service joué par appareil | Bouton | `TTSConfigTab.tsx:342` |
| Aller aux voix de chaque personnage | Bouton | `TTSConfigTab.tsx:347` |
| Fiches des modèles ElevenLabs | Filtre ou choix | `TTSConfigTab.tsx:375` |
| Réglages tout prêts | Bouton | `TTSConfigTab.tsx:362` |
| Réglages ElevenLabs | Réglage | `TTSConfigTab.tsx:378` |
| Rapidité sans effet sur v3 et v4 | Message | `TTSConfigTab.tsx:421` |
| Valeurs enregistrées sans commande | Chiffre ou état | `TTSConfigTab.tsx:362` |
| Fiches des modèles Inworld | Filtre ou choix | `TTSConfigTab.tsx:430` |
| Trois libertés de jeu Inworld | Filtre ou choix | `TTSConfigTab.tsx:448` |
| Réglages Inworld | Réglage | `TTSConfigTab.tsx:427` |
| Réglages Fish Audio, rendu | Réglage | `TTSConfigTab.tsx:491` |
| Réglages Fish Audio, experts | Réglage | `TTSConfigTab.tsx:525` |
| Gradium par personnage | Tableau | `TTSConfigTab.tsx:105` |
| Réglages Gradium par personnage | Réglage | `TTSConfigTab.tsx:587` |
| Réglages Gradium communs | Réglage | `TTSConfigTab.tsx:654` |
| Fiches des modèles Cartesia | Filtre ou choix | `TTSConfigTab.tsx:699` |
| Réglages Cartesia | Réglage | `TTSConfigTab.tsx:688` |
| Revenir aux valeurs par défaut | Bouton | `TTSConfigTab.tsx:94` |
| Messages d'enregistrement et de retour | Message | `TTSConfigTab.tsx:184` |
| Curseur commun à tous les réglages | Réglage | `admin/layout/SliderRow.tsx:30` |

**Écoute**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Choisir le service d'écoute, 4 fiches | Filtre ou choix | `STTConfigTab.tsx:205` |
| Service d'écoute actif | Réglage | `STTConfigTab.tsx:268` |
| Dictionnaire des noms | Réglage | `STTConfigTab.tsx:165` |
| Nombre de noms sur 100 | Chiffre ou état | `STTConfigTab.tsx:165` |
| Services qui lisent le dictionnaire | Liste | `STTConfigTab.tsx:175` |
| Enregistrer le dictionnaire | Bouton | `STTConfigTab.tsx:92` |
| Dictionnaire aux valeurs par défaut | Bouton | `STTConfigTab.tsx:103` |
| Voir les réglages d'un service | Vue | `STTConfigTab.tsx:236` |
| Vérifier les connexions | Bouton | `STTConfigTab.tsx:112` |
| Revenir à Deepgram | Bouton | `STTConfigTab.tsx:148` |
| Messages après un choix | Message | `STTConfigTab.tsx:120` |
| Service pas terminé | Message | `STTConfigTab.tsx:38` |
| Vérification impossible | Message | `STTConfigTab.tsx:113` |
| Réglages Deepgram | Réglage | `stt/ProviderSettingsPanel.tsx:38` |
| Réglages AssemblyAI | Réglage | `stt/ProviderSettingsPanel.tsx:195` |
| Réglages OpenAI Whisper | Réglage | `stt/ProviderSettingsPanel.tsx:210` |
| Gradium : aucun réglage | Message | `stt/ProviderSettingsPanel.tsx:131` |
| Enregistrer les réglages du service | Bouton | `stt/ProviderSettingsPanel.tsx:111` |
| Réinitialiser les réglages du service | Bouton | `stt/ProviderSettingsPanel.tsx:124` |

### Avatars vidéo (40)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Choisir le service vidéo, 5 fiches | Filtre ou choix | `StreamingAvatarConfigTab.tsx:92` |
| Voir les réglages d'un service | Vue | `StreamingAvatarConfigTab.tsx:233` |
| Aller à vidéo ou voix par appareil | Bouton | `StreamingAvatarConfigTab.tsx:175` |
| Aller aux identifiants | Bouton | `StreamingAvatarConfigTab.tsx:180` |
| Aller au service de chaque personnage | Bouton | `StreamingAvatarConfigTab.tsx:182` |
| Délais communs à tous les services | Texte | `StreamingAvatarConfigTab.tsx:211` |
| Service vidéo et délais | Réglage | `StreamingAvatarConfigTab.tsx:187` |
| Voix réellement jouée par appareil | Tableau | `StreamingAvatarConfigTab.tsx:261` |
| Réglages de la voix, un moteur à la fois | Vue | `StreamingAvatarConfigTab.tsx:357` |
| HeyGen : visage, langue, image | Réglage | `StreamingAvatarConfigTab.tsx:300` |
| HeyGen : voix | Réglage | `StreamingAvatarConfigTab.tsx:355` |
| Tavus : essentiel et expression | Réglage | `StreamingAvatarConfigTab.tsx:446` |
| Tavus : avancé | Réglage | `StreamingAvatarConfigTab.tsx:511` |
| Tavus : ce que chaque personnage utilise (Max, Emma, Ava, Léo) | Tableau | `StreamingAvatarConfigTab.tsx:549` |
| Aller régler dans Personnages | Bouton | `StreamingAvatarConfigTab.tsx:577` |
| Vérifier la configuration Tavus | Bouton | `StreamingAvatarConfigTab.tsx:523` |
| Anam : essentiel et jeu | Réglage | `StreamingAvatarConfigTab.tsx:714` |
| Anam : durée, lèvres, région | Réglage | `StreamingAvatarConfigTab.tsx:774` |
| Anam : voix | Réglage | `StreamingAvatarConfigTab.tsx:820` |
| Anam : émotion vers expression (Max, Emma, Ava, Léo) | Tableau | `StreamingAvatarConfigTab.tsx:766` |
| Anam : table des émotions | Réglage | `StreamingAvatarConfigTab.tsx:941` |
| Remettre les expressions de départ | Bouton | `StreamingAvatarConfigTab.tsx:957` |
| Vérifier la configuration Anam | Bouton | `StreamingAvatarConfigTab.tsx:867` |
| Listes de choix Anam | Réglage | `StreamingAvatarConfigTab.tsx:890` |
| LemonSlice | Réglage | `StreamingAvatarConfigTab.tsx:1018` |
| Listes de choix LemonSlice | Réglage | `StreamingAvatarConfigTab.tsx:1069` |
| Nuance Labs | Réglage | `StreamingAvatarConfigTab.tsx:1103` |
| Listes de choix HeyGen et Tavus | Réglage | `StreamingAvatarConfigTab.tsx:1168` |
| Champs communs : nombre, liste, interrupteur | Réglage | `StreamingAvatarConfigTab.tsx:1212` |
| Champs communs, suite | Réglage | `StreamingAvatarConfigTab.tsx:1276` |
| Champ des langues parlées | Réglage | `StreamingAvatarConfigTab.tsx:1300` |
| Réglages temporaires, repérés à part | Texte | `StreamingAvatarConfigTab.tsx:518` |
| Chargement et messages | Message | `StreamingAvatarConfigTab.tsx:148` |
| Tester l'avatar | Bouton | `StreamingAvatarTestPanel.tsx:183` |
| Interrompre l'essai | Bouton | `StreamingAvatarTestPanel.tsx:196` |
| Image de l'avatar pendant l'essai | Message | `StreamingAvatarTestPanel.tsx:207` |
| Résultat et 6 mesures de l'essai | Chiffre ou état | `StreamingAvatarTestPanel.tsx:216` |
| Journal de l'essai, étape par étape | Liste | `StreamingAvatarTestPanel.tsx:17` |
| Avertissement : changements non enregistrés | Message | `StreamingAvatarTestPanel.tsx:202` |
| Phrase jouée pendant l'essai | Texte | `StreamingAvatarTestPanel.tsx:17` |

### Modèles & mémoire (40)

**Modèles**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Modèles utilisés et leur prix | Chiffre ou état | `LLMConfigTab.tsx:187` |
| Filtrer les modèles par gamme | Filtre ou choix | `LLMConfigTab.tsx:28` |
| 13 fiches de modèles, personnages | Filtre ou choix | `LLMConfigTab.tsx:33` |
| Modèle des personnages | Réglage | `LLMConfigTab.tsx:56` |
| Réfléchir avant de répondre | Réglage | `LLMConfigTab.tsx:72` |
| Appliquer un autre modèle | Bouton | `LLMConfigTab.tsx:227` |
| Repères des curseurs | Texte | `LLMConfigTab.tsx:252` |
| Longueur traduite en mots | Chiffre ou état | `LLMConfigTab.tsx:270` |
| Réglages des réponses | Réglage | `LLMConfigTab.tsx:252` |
| Filtrer les modèles du Game Master | Filtre ou choix | `LLMConfigTab.tsx:28` |
| 13 fiches de modèles, Game Master | Filtre ou choix | `LLMConfigTab.tsx:320` |
| Appliquer un autre modèle au Game Master | Bouton | `LLMConfigTab.tsx:349` |
| Repères des curseurs du Game Master | Texte | `LLMConfigTab.tsx:374` |
| Réglages du Game Master | Réglage | `LLMConfigTab.tsx:327` |
| Réglages en cours, au format brut | Texte | `LLMConfigTab.tsx:405` |
| Tout remettre d'origine | Bouton | `LLMConfigTab.tsx:175` |
| Messages d'enregistrement | Message | `LLMConfigTab.tsx:156` |

**Mémoire**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Période des mesures | Filtre ou choix | `RAGConfigTab.tsx:42` |
| Quatre mesures observées en jeu | Chiffre ou état | `RAGConfigTab.tsx:348` |
| Index utilisé et son contenu | Chiffre ou état | `RAGConfigTab.tsx:269` |
| Relire l'état de l'index | Bouton | `RAGConfigTab.tsx:275` |
| Quatre index avec leurs modèles | Liste | `RAGConfigTab.tsx:306` |
| Index utilisé pour les souvenirs | Réglage | `RAGConfigTab.tsx:306` |
| Activer un index existant | Bouton | `RAGConfigTab.tsx:203` |
| Construire et activer | Bouton | `RAGConfigTab.tsx:184` |
| Conseils de recherche | Texte | `RAGConfigTab.tsx:84` |
| Réglages de recherche | Réglage | `RAGConfigTab.tsx:462` |
| Conseils de tri | Texte | `RAGConfigTab.tsx:386` |
| Réglages de tri | Réglage | `RAGConfigTab.tsx:386` |
| Quatre versions des consignes | Filtre ou choix | `RAGConfigTab.tsx:50` |
| Version des consignes | Réglage | `RAGConfigTab.tsx:430` |
| Place réservée aux souvenirs | Chiffre ou état | `RAGConfigTab.tsx:494` |
| Brouillon ou réglages en jeu | Message | `RAGConfigTab.tsx:500` |
| Annuler les modifications, si besoin | Message | `RAGConfigTab.tsx:508` |
| Réglages en cours, résumés | Texte | `RAGConfigTab.tsx:518` |
| Messages, installation incomplète | Message | `RAGConfigTab.tsx:105` |

**Fragments**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Source | Filtre ou choix | `pages/Admin.tsx:584` |
| Textes de l'index | Liste | `pages/Admin.tsx:597` |
| Aucun texte choisi | Message | `pages/Admin.tsx:630` |
| Détail d'un texte | Chiffre ou état | `pages/Admin.tsx:613` |

### Mode d'emploi (53)

**Guide**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Compte et environnement | Texte | `admin/SandboxGuideTab.tsx:18` |
| Tester moi-même | Bouton | `admin/SandboxGuideTab.tsx:30` |
| Inviter un testeur | Bouton | `admin/SandboxGuideTab.tsx:34` |
| En deux mots | Texte | `admin/SandboxGuideTab.tsx:40` |
| Ton compte et tes droits | Texte | `admin/SandboxGuideTab.tsx:51` |
| Ce qui est isolé | Texte | `admin/SandboxGuideTab.tsx:80` |
| Ce qui est partagé | Texte | `admin/SandboxGuideTab.tsx:102` |
| Comment tester | Texte | `admin/SandboxGuideTab.tsx:134` |
| Les 5 bons réflexes | Texte | `admin/SandboxGuideTab.tsx:163` |
| Coûts et métriques | Texte | `admin/SandboxGuideTab.tsx:195` |

**Schéma d'un appel**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Date et portée du schéma | Texte | `ExperienceArchitectureTab.tsx:794` |
| Architecture ou mécanique d'un tour | Vue | `ExperienceArchitectureTab.tsx:812` |
| Suivre un flux | Filtre ou choix | `ExperienceArchitectureTab.tsx:69` |
| Carte des composants | Texte | `ExperienceArchitectureTab.tsx:420` |
| Quatre couches, quatorze blocs | Liste | `ExperienceArchitectureTab.tsx:90` |
| Choisir un bloc | Vue | `ExperienceArchitectureTab.tsx:455` |
| Rôle, échanges et repères d'un bloc | Texte | `ExperienceArchitectureTab.tsx:102` |
| Un échange en sept étapes | Texte | `ExperienceArchitectureTab.tsx:570` |
| Réponse audible | Vue | `ExperienceArchitectureTab.tsx:299` |
| Le directeur part en parallèle | Texte | `ExperienceArchitectureTab.tsx:609` |
| Mémoire et tour suivant | Vue | `ExperienceArchitectureTab.tsx:361` |
| Étape précédente | Bouton | `ExperienceArchitectureTab.tsx:640` |
| Étape suivante | Bouton | `ExperienceArchitectureTab.tsx:649` |
| Étape choisie | Texte | `ExperienceArchitectureTab.tsx:299` |
| Entrées, traitement, sorties | Liste | `ExperienceArchitectureTab.tsx:299` |
| Exemple concret | Texte | `ExperienceArchitectureTab.tsx:674` |
| En cas de problème | Texte | `ExperienceArchitectureTab.tsx:680` |
| Réglages en cause (nouveau) | Bouton | `ExperienceArchitectureTab.tsx:626` |
| La règle de fluidité | Texte | `ExperienceArchitectureTab.tsx:690` |

**Ancien validateur**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Vues anciennes | Réglage | `pages/Admin.tsx:517` |
| Validateur anti-hallucination | Texte | `AntiHallucinationValidatorTab.tsx:138` |
| Réinitialiser | Bouton | `AntiHallucinationValidatorTab.tsx:128` |
| Contrôle non exécuté en direct | Message | `AntiHallucinationValidatorTab.tsx:150` |
| Mode opérationnel | Filtre ou choix | `AntiHallucinationValidatorTab.tsx:155` |
| Mode du contrôle | Réglage | `AntiHallucinationValidatorTab.tsx:145` |
| Ce que fait chaque mode | Texte | `AntiHallucinationValidatorTab.tsx:167` |
| Nombre de faits et de règles | Chiffre ou état | `AntiHallucinationValidatorTab.tsx:174` |
| Ce qui est combiné | Texte | `AntiHallucinationValidatorTab.tsx:186` |
| Faits autorisés | Réglage | `AntiHallucinationValidatorTab.tsx:189` |
| Règles de blocage | Réglage | `AntiHallucinationValidatorTab.tsx:201` |
| Aperçu de la fusion | Texte | `AntiHallucinationValidatorTab.tsx:213` |
| Rafraîchir l'aperçu | Bouton | `AntiHallucinationValidatorTab.tsx:221` |
| Faits, assertions, sujets interdits | Liste | `AntiHallucinationValidatorTab.tsx:233` |
| Règle de fusion | Texte | `AntiHallucinationValidatorTab.tsx:263` |
| Messages et listes vides | Message | `AntiHallucinationValidatorTab.tsx:110` |

**Anciennes mesures**

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Ce que mesurait l'écran | Texte | `HallucinationMetricsTab.tsx:104` |
| Inclure les sandboxes | Filtre ou choix | `HallucinationMetricsTab.tsx:111` |
| Rafraîchir | Bouton | `HallucinationMetricsTab.tsx:115` |
| Quatre chiffres | Chiffre ou état | `HallucinationMetricsTab.tsx:120` |
| Dernier tour local | Texte | `HallucinationMetricsTab.tsx:128` |
| Détail par session (Session, Date, tours, regen, fallback) | Tableau | `HallucinationMetricsTab.tsx:148` |
| Sessions analysées | Texte | `HallucinationMetricsTab.tsx:148` |
| Chargement, aucune trace | Message | `HallucinationMetricsTab.tsx:116` |

### Comparer les environnements (16)

| Fonction | Nature | Fichier d'origine |
|---|---|---|
| Ce que montre la page, date de lecture | Texte | `admin/EnvironmentComparisonTab.tsx:40` |
| Relire | Bouton | `admin/EnvironmentComparisonTab.tsx:85` |
| Lecture, erreur, données absentes | Message | `admin/EnvironmentComparisonTab.tsx:100` |
| Ce qui n'est pas comparé | Texte | `admin/EnvironmentComparisonTab.tsx:134` |
| Réglages vus ou entendus par le joueur (Réglage, Statut, Production, Ulrich, Romed, Benoît, Julien) | Tableau | `admin/EnvironmentComparisonTab.tsx:23` |
| Filtrer les réglages | Filtre ou choix | `admin/EnvironmentComparisonTab.tsx:156` |
| Écarts par environnement | Chiffre ou état | `admin/EnvironmentComparisonTab.tsx:212` |
| Montrer aussi les champs identiques | Filtre ou choix | `admin/EnvironmentComparisonTab.tsx:225` |
| Écarts champ par champ (Champ, Production, Ulrich, Romed, Benoît, Julien) | Tableau | `admin/EnvironmentComparisonTab.tsx:203` |
| Aucun écart, exceptions seulement | Message | `admin/EnvironmentComparisonTab.tsx:230` |
| Qui ne suit pas la sandbox d'Ulrich ? | Liste | `admin/EnvironmentGapsCard.tsx:8` |
| La vidéo sort-elle ? | Texte | `admin/EnvironmentVideoCard.tsx:38` |
| Réglages qui coupent la vidéo | Vue | `admin/EnvironmentVideoCard.tsx:19` |
| Dernières parties | Vue | `admin/EnvironmentVideoCard.tsx:25` |
| Autres messages possibles | Message | `admin/EnvironmentVideoCard.tsx:77` |
| Niveaux du code : bloque, à vérifier, choix | Message | `services/environmentVideoHealth.ts:80` |

## Écarté, et pourquoi

- Ordre des champs : clés techniques de tri des champs, aucun texte affiché.
- Règles de la vidéo : même bloc que « tavus-entrainer » : les règles y sont affichées en liste.
- Règle des versions : texte présent dans la bulle « ? » de la barre de version.
- Onglets Réponses, Questions, Note proposée : placé ailleurs : les trois onglets actuels sont les trois sous-pages de l'écran Questionnaires, par la barre d'onglets du haut (Réponses, Questions, Notes).
- Enregistrer : doublon : la barre commune « Enregistrer » en bas d'écran fait la même chose pour toute la page.
- Enregistrer : doublon : la barre commune « Enregistrer » en bas d'écran fait la même chose pour toute la page.
- Bilan avant publication, déplacé dans Langues : Affiché dans Langues, Publier ; Alertes y renvoie. Décrit par les entrées lan-* de fx_diff.json..
- Bilan avant publication, déplacé dans Langues : Affiché dans Langues, Publier ; Alertes y renvoie. Décrit par les entrées lan-* de fx_diff.json..
- Bilan avant publication, déplacé dans Langues : Affiché dans Langues, Publier ; Alertes y renvoie. Décrit par les entrées lan-* de fx_diff.json..
- Bilan avant publication, déplacé dans Langues : Affiché dans Langues, Publier ; Alertes y renvoie. Décrit par les entrées lan-* de fx_diff.json..
- Branchement du panneau des questions : Simple branchement de panneau : ses fonctions sont relevées une par une dans EvalCorpusPanel..
- Branchement des panneaux du test et de la grille : Simple branchement de panneaux : leurs fonctions sont relevées une par une dans leurs propres fichiers..
- Présentation de l'écran : Remplacé par le titre de la page et les titres de cartes : ce texte annonçait seulement l'ordre des blocs..
- Changer ces 5 réglages ici : Déplacé : ces réglages se changent seulement dans Personnages (demande d'Ulrich, aucun réglage à deux endroits). Ici ils restent visibles en lecture seule, avec le lien..
- Enregistrer la configuration : Remplacé par la barre commune « changements à enregistrer » en bas de page, présente sur tous les écrans..
- Ligne « Joué » par appareil et personnage : Même fonction que « Voix réellement jouée par appareil » (av-voix-jouee) : une seule entrée dans la maquette, avec les 4 personnages..
- Enregistrer : Remplacé par la barre commune « changements à enregistrer » en bas de page..
- Enregistrer : Remplacé par la barre commune « changements à enregistrer » en bas de page..
- Prochaines variables : phrase d'intention sur de futurs réglages, aucune fonction ; elle est dans le plan, pas dans l'écran.
