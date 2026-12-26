# Plan — Nouvel admin d'Ava, sur la base de la proposition Gemini

Approuvé par Ulrich le 23 décembre 2026 (main `81b6eac1`). Remplace les lots B1 à B7 du chantier B de
[plan_audit_technique_et_design_system_admin.md](plan_audit_technique_et_design_system_admin.md).

**État** : lot 0 livré le 23 décembre, puis **repris le même jour** sur les remarques d'Ulrich : personnages choisis deux
fois, réglages du personnage rangés dans Game Master, fonctions perdues dans Surveillance et les écrans vidéo
([maquette V4](maquettes/admin_v4.html), [réglages](inventaire_reglages_admin.md),
[fonctions](inventaire_fonctions_admin.md), [captures](captures/admin_maquette_v4/)). **Maquette V4 validée par Ulrich le
23 décembre** : l'accord porte sur le rangement, pas sur chaque détail.
**Lots 1 et 2 livrés le 23 décembre** ([lot 1](#lot-1--ce-quil-a-livré), [lot 2](#lot-2--ce-quil-a-livré)). Suite :
**[un seul prompt jusqu'à la fin](prompt_admin_v2_jusqu_au_bout.md)** (décision d'Ulrich du 24 décembre) : toutes les pages restantes s'enchaînent, sans attente ; il
prime sur le découpage en lots et le calendrier ci-dessous. L'avis de Romed et Benoît vient après la dernière page.
**Harmonisation sur la V4 livrée le 23 décembre**, à la demande d'Ulrich ([détail](#harmonisation-sur-la-v4--ce-quelle-a-livré)) :
habillage commun des 38 panneaux, Décisions vidéo et Festival & places refaites.

**Trois changements décidés par Ulrich le 23 décembre**, qui priment sur le reste de ce document :
1. Le lot 1 est lancé tout de suite, sans attendre le 30.
2. Les réglages ouverts aux quatre personnages sortent du lot 1 : `deviceServices`, `locale/services` et `locale/avatars` sont lus par
   le jeu. Ils attendent les tests du 29 décembre, avec `environmentComparison`. **Levé par Ulrich le 24 décembre** pour le
   développement et la fusion, pas pour la publication : [livré le même jour](#étape-6--ava-et-léo-ce-quelle-a-livré).
3. « Gel » veut dire : aucune publication Lovable avant le 29 décembre au soir. La fusion sur main reste permise, si main reste
   publiable à tout moment.

**Calendrier** : lot 1 les 23-24 ; lot 2 les 24-25 ; lot 3 les 26-27 si les deux premiers sont solides ; aucune publication les 28-29 ;
dès le 30, copie de tous les réglages, puis publication sur accord d'Ulrich, l'admin actuel restant celui par défaut.

## Contexte

Ulrich abandonne la maquette B1 et retient la proposition V3 de Gemini
(`docs/maquettes/admin_contre_proposition.html`, `docs/audit_et_contre_proposition_admin_ux.md`).

**But** : un admin où Ulrich, Romed et Benoît trouvent vite un réglage pour les tests internes, les testeurs externes
et Soleure (ouverture vers le 22-23 janvier 2027), sans perdre un seul réglage.

**Règle n° 1** : aucun bug, aucune régression, aucun effet sur le jeu. On change la façon d'accéder aux réglages,
jamais leurs clés, leurs valeurs ni ce que le joueur voit. Seul ajout : des entrées pour Ava et Léo, sans effet en jeu.

**Décisions d'Ulrich (23 décembre 2026)** : tout l'admin refait avant Soleure ; Appareils et Langues séparés ; écart
avec la production affiché, sans bouton « Aligner » ; trois niveaux de texte ; rouge pour l'action et l'élément actif ;
**les quatre personnages (Max, Emma, Ava, Léo) prévus partout, Ava et Léo inactifs** en attendant leur activation.

## Avis sur la proposition Gemini

**À garder** : le rangement par tâche, un seul endroit par réglage, « Essentiel » d'abord, le Cockpit, les tests
internes à part avec leur bandeau ambre, la recherche ⌘K, le détail des changements avant d'enregistrer, le look, et
les quatre personnages en colonnes.

**À corriger** :

1. **9 pages sur 20 sont vides**, dont Décisions vidéo (celle du lien), Game Master, Coûts et Modèles.
2. **Encore trop chargé** : 20 entrées de menu, 5 boutons de filtre par page, des pastilles partout, des textes de
   10 à 13 px.
3. **Langues n'y est pas vraiment** : 4 cartes. Il manque les traductions, le bilan avant publication, l'écoute et la
   voix par langue. Or l'allemand doit être public à Soleure.
4. **Portées fausses**, dangereuses car elles rassurent à tort : les traductions sont partagées avec la production ;
   l'identité des avatars aussi ; les forfaits des coûts aussi. Les fiches de personnage sont, elles, surtout propres à
   chaque environnement. « Réglages des voix » change aussi ce que joue la sandbox.
5. **Ava y est montrée active et répondant aux appels.** Aujourd'hui, le jeu n'accepte que Max et Emma.
6. **Déplacer les modes de test crée deux écrans qui écrivent le même objet** : l'un peut effacer l'autre.

## Ce que l'on construit

### Menu (21 pages, 14 visibles au départ)

Les deux derniers groupes sont repliés, avec mémoire par navigateur. Cela remplace « Vue Équipe / Vue Complète ».

| Groupe | Page | Onglets actuels repris (ids de `adminNavigation.ts`) |
|---|---|---|
| — | **Cockpit** (accueil, nouveau) | lecture seule, plus « Voix partout » et le mot de passe du site public (26 décembre) |
| Expérience | Personnages | character-runtime, character-editor, character-ids, sync, plus « Attitude et parole » : la partie de gm-settings et de gamemaster qui décrit le personnage ; et « Répliques » (25 décembre), la base des répliques de référence |
| | Appel & rythme | gamemaster (durée, mains libres, fin de partie, newsletter) |
| | Game Master | gm-settings, sans la liste des personnages ni les réglages du personnage |
| | Cinématiques & extraits | video-triggers, extracts, videos, video-import |
| Diffusion | Festival & places | festival + places simultanées (aujourd'hui dans gamemaster) |
| | Appareils | devices + interrupteur vidéo général (aujourd'hui en tête de Technique) |
| | Langues | locales |
| | Accès & invitations | test-invitations + mot de passe public |
| Retours | Parties | sessions |
| | Questionnaires | questionnaires |
| | Décisions vidéo | video-decisions |
| Surveillance | Alertes & latences | alerts, latency, latency-telemetry |
| | Coûts | usage, voice-usage, avatar-usage |
| Tests internes (replié) | Modes de test (nouveau) | interrupteurs de test de gamemaster et video-triggers |
| | Essais voix & mémoire | speech-workshop, max-test |
| | Traces & notation | pipeline, eval-judge |
| Moteurs (replié) | Voix & écoute | stt, voice |
| | Avatars vidéo | streaming-avatar |
| | Modèles & mémoire | llm, rag, embeddings, réglages sans écran (lecture seule) |
| Pied | Mode d'emploi | sandbox-guide, architecture, validator, metrics |

`compare-environments` s'ouvre depuis le sélecteur d'environnement et le Cockpit.

### Règles d'écran (contre la surcharge)

- **Niveaux** : un seul choix en haut de page, « Essentiel · Réglages fins · Tout », mémorisé. Un niveau fermé reste
  visible sur une ligne (« Réglages fins · 7 · 2 modifiés ») : rien n'est caché sans le dire.
- **Aide** : une bulle « ? » par réglage (survol, clavier, toucher). Aucun paragraphe d'explication à l'écran.
- **Pastilles** : seulement l'exception. « Partagé avec la production », « Effet immédiat », « Test actif ».
- **Texte** : 14 px au moins pour un réglage, 13 px pour l'aide, contraste ≥ 4,5:1 ; contour de champ ≥ 3:1.
- **Enregistrer** : une barre en bas, avec la liste des changements (avant → après).
- **Doublons** : « vidéo ou voix » et « personnages actifs » dépendent de plusieurs réglages différents, tous utiles.
  On ne les fusionne pas : on affiche le **résultat réel et sa raison** (« Tablette : voix, car plafond du jour
  atteint »), avec un lien vers le réglage en cause.
- **Écart avec la production** : filtre « Différent de la production (N) », en lecture seule, chargé à la demande.

### Les deux pages jugées trop touffues

- **Appareils** : trois cartes (Smartphone, Tablette, Ordinateur). En tête, ce que le joueur aura vraiment. Dessous,
  Sortie et Avatar. Replié : **un seul tableau des voix**, 4 personnages × 3 appareils, au lieu d'un bloc répété par
  appareil. Moteur de repli et transcription dans « Réglages fins ».
- **Langues** : une ligne par langue (statut, textes validés, écoute, voix). La langue choisie commande trois
  sous-pages : **Publier**, **Traduire**, **Écouter et parler** (voix et répliques des 4 personnages).

### Personnage ou Game Master

**Règle : un réglage qui décrit le personnage est dans Personnages. Game Master ne contient que ce que fait le Game Master et
comment il est réglé, lui.**

- **Un seul interrupteur** dit qu'un personnage peut être appelé : « Actif », dans Personnages. La liste de Game Master
  (`activeCharacters`) disparaît de l'écran ; sa valeur reste en base, telle quelle.
- **« Attitude et parole »** (onglet de Personnages) reprend le cadre de l'appel, l'attitude au départ, la vitesse à laquelle il
  se confie, les repères de temps, les consignes film vu ou non vu et la longueur des réponses. Ils valent pour les quatre.
  Les premiers restent enregistrés dans la version du Game Master : l'onglet le dit et y mène pour publier. Clés inchangées.
- **Deux onglets écrivent donc la même version.** La page partage un seul brouillon entre les deux, sinon l'un efface l'autre.
- La suite, dans le jeu lui-même (un seul verrou, attitude propre à chaque personnage), est proposée à part :
  [plan_mecanique_game_master.md](plan_mecanique_game_master.md).

### Les quatre personnages

**Règle : partout où un écran liste des personnages, les quatre y sont**, dans l'ordre du registre
(`AVA_CHARACTER_KEYS`, `src/services/characterRegistry.ts`). Aucun nom écrit en dur dans le nouvel admin.

- **Préparer** est permis dès maintenant pour Ava et Léo : accueil, portrait, voix, tempérament, état, vidéo,
  identifiants, voix par appareil et par langue, répliques traduites. Même colonne et mêmes réglages que Max et Emma.
- **Activer** reste fermé. Ava et Léo portent l'état « Inactif ». L'interrupteur est visible mais verrouillé, avec la
  raison : « Manque : fiche, voix… » (`loadCharacterPublicationGaps`, `src/services/characterReadiness.ts`), puis « Pas
  encore ouvert dans le jeu » tant que le registre les déclare `unavailable`.
- **Personnages** : quatre colonnes égales ; deux sur deux si l'écran est étroit.
- Filtres des Parties, Décisions vidéo, Traces et notation : les quatre aussi, à zéro tant qu'il n'y a pas de partie.

À étendre de deux à quatre personnages (réglages seulement) : `deviceServices.ts`, `locale/services.ts`,
`locale/avatars.ts`, `environmentComparison.ts`, et les écrans `GameMasterConfigTab`, `CharacterRuntimeSettingsTab`,
`TTSConfigTab` (Gradium), `StreamingAvatarConfigTab`, `SpeechIntentWorkshop`, `CharacterLinesPanel`,
`EffectiveVoiceSummary`. Pour Max et Emma, le résultat doit rester strictement identique. L'ancien admin continue
d'afficher ses deux personnages, sans effacer ce qui a été préparé pour Ava et Léo.

**À ne pas toucher ici** : `availability` dans le registre et `normalizeActiveCharacters`
(`src/services/experienceOrchestration.ts:14`). Une version du Game Master sans liste active prend tous les personnages
« active » du registre : changer ce mot ouvrirait Ava et Léo d'un coup.

**L'ouverture dans le jeu est un chantier séparé**, à dater par Ulrich : une vingtaine de fichiers du jeu limités à
Max et Emma (types, mémoire, appels, écran de choix), la contrainte `active_character` de la base à vérifier, et les
contenus (fiches Notion, voix, visages, portraits). Il s'appuiera sur
`docs/prompt_reprise_personnages_ids_lot_2.md`, dont la partie admin est reprise dans ce plan.

## Garde-fous techniques

1. **Deux admins côte à côte.** `src/App.tsx` charge un nouveau `src/pages/AdminEntry.tsx`, qui choisit l'admin
   classique (`src/pages/Admin.tsx`, inchangé) ou le nouveau (`src/pages/admin-v2/`). Choix par `?admin=v2` ou
   `?admin=classique`, gardé dans le navigateur, jamais en base. Un bouton dans chacun pour passer à l'autre.
   L'ancien reste celui par défaut jusqu'à l'accord d'Ulrich.
2. **Aucune adresse ne change.** Un sous-onglet du nouvel admin garde l'adresse et l'id d'aujourd'hui ; seul le menu
   regroupe autrement (`ADMIN_V2_MENU` dans `src/services/adminV2Menu.ts` : le joueur télécharge `adminNavigation.ts`). Les liens Telegram, les consignes
   Notion et les redirections existantes marchent sans y toucher. Seules adresses neuves : Cockpit, Modes de test,
   réglages sans écran. Une adresse par sous-onglet est aussi nécessaire à la garde des brouillons, qui ne compare que
   le chemin (`src/components/admin/unsaved/UnsavedChanges.tsx:22`).
3. **Une page non refaite fonctionne quand même** : elle affiche le panneau actuel, tel quel. À tout moment, le
   nouvel admin est complet.
4. **Une seule logique, deux présentations.** Pour une page refaite, l'état et l'enregistrement du panneau actuel
   passent dans un hook partagé ; l'ancienne vue l'utilise aussi. Ses tests doivent rester verts sans modification.
5. **Un seul écrivain par objet.** Nouveau `src/services/adminSettingsRow.ts` : relire l'objet, appliquer seulement
   les champs changés, écrire l'objet **complet** par **la fonction d'enregistrement propre à la clé** (par défaut
   `saveEnvironmentSetting`, `src/services/environmentContext.ts`), relire. Quatre clés ont la leur, qu'il ne faut jamais
   contourner : `ava_streaming_avatar_settings`, `ava_speech_performance`, `ava_tts_character_voices`,
   `billing.service_plans`. Le joueur prend la ligne de sandbox entière : un objet partiel
   changerait le jeu. Cela corrige deux défauts actuels, où une copie ancienne peut écraser un réglage récent :
   `RAGConfigTab.tsx:172` et `StreamingAvatarConfigTab.tsx:146`.
6. **Styles séparés du joueur.** Tout sous `html[data-admin="v2"]`, posé et retiré par le nouvel admin (nécessaire
   pour les menus et bulles rendus hors de la page). On ne touche ni aux jetons `:root` ni aux règles globales de
   `src/index.css`, ni aux classes de `ui/button`, `ui/input`, `ui/dialog`, `ui/label`, `ui/checkbox`, que le joueur
   utilise.
7. **Ouvrir l'admin n'écrit rien.** Le nouvel admin appelle `hydrateAllSettings({ readOnly: true })` ; aujourd'hui
   l'ouverture peut réécrire les réglages des modèles (`settingsService.ts:388`).
8. **Une seule page montée à la fois**, chargée à la demande : pas de mesures ni de requêtes en double.

**À réutiliser** : `src/components/admin/layout/` (`AdminPanelHeader`, `AdminSection`, `AdminActionBar`, `SliderRow`,
`InfoHint`), `src/components/admin/unsaved/`, `ui/command.tsx` (recherche), `environmentComparison.ts` et
`environmentComparisonReader.ts` (écarts), `effectiveVoice.ts` et `environmentVideoHealth.ts` (résultat réel),
`conversationSeats.ts` (places), `gmSettingsChanges.ts` (nombre de modifiés).

## Lots

Un lot = un nouveau chat, une PR, une relecture par un sous-agent neuf, puis arrêt. **Dans ce chat, après accord :
lot 0 seulement.**

| Lot | Contenu | Quand |
|---|---|---|
| **0. Maquette V4** (documents seuls) | `docs/maquettes/admin_v4.html`, à partir du fichier de Gemini : les corrections ci-dessus et **toutes les pages dessinées avec les vrais réglages**. `docs/inventaire_reglages_admin.md` : chaque réglage, sa clé, sa portée, son mode d'enregistrement, sa nouvelle place ; les points non vérifiés de l'exploration y sont levés. Les deux fichiers de Gemini sont versés au dépôt. Plan enregistré. | maintenant |
| *Gel* | Aucune publication Lovable. Fusion sur main permise si main reste publiable. Romed et Benoît essaient 5 tâches « trouve ce réglage ». | → 29 déc. au soir |
| **1. Filet et socle** | Tests et captures de référence (voir Vérification), `adminSettingsRow`, jetons, composants (`SettingRow`, `Stat`, bulle d'aide, repli unique, niveaux), catalogue `/__preview/admin-catalogue`. Rien de visible. | 23-24 déc., **livré** |
| **2. Nouveau cadre** | Menu, en-tête, recherche (anciens noms compris), bascule entre les deux admins, **les 38 onglets actuels montés tels quels** (36 et les 2 anciens). | 24-25 déc., **livré le 23** |
| **3. Soleure** | Cockpit, Appareils, Langues, Accès & invitations. Festival & places : fait le 23, sauf ses quatre graphiques. | 26-27 déc., si 1 et 2 sont solides |
| **Quatre personnages** (sorti du lot 1) | Réglages des appareils et des langues ouverts à Ava et Léo. L'admin classique continue de montrer Max et Emma. | 24 déc., **livré** |
| **4. Expérience 1** | Personnages (4 colonnes, Ava et Léo inactifs), Appel & rythme. « Attitude et parole » attend le lot 5, avec Game Master. | ensuite |
| **5. Expérience 2** | Game Master et « Attitude et parole » ensemble (même version), Cinématiques & extraits, Modes de test. | ensuite |
| **6. Retours et surveillance** | Parties, Questionnaires, Alertes & latences, Coûts. Décisions vidéo : fait le 23. | ensuite |
| **7. Tests et moteurs** | Essais, Traces & notation, Voix & écoute, Avatars, Modèles & mémoire, Mode d'emploi. | ensuite |
| **8. Recette** | Écarts avec la production, règles de lint, 5 tâches avec Romed et Benoît. Le nouvel admin devient celui par défaut **sur accord d'Ulrich**. | au plus tard le 15 janvier |
| **9. Ménage** | Retrait de l'ancien admin et du code mort. | après Soleure |

**Arrêt des changements d'admin le 15 janvier**, avant la répétition générale. Si un lot n'est pas prêt, ses pages
gardent leur panneau actuel dans le nouveau menu : on ne force rien avant le festival.

**Publication Lovable** : jamais d'office. Chaque lot se termine par « prêt à publier », Ulrich décide.

## Points délicats

- **Modes de test** : la page écrit par `adminSettingsRow`, comme les pages d'origine, qui n'affichent plus qu'un
  rappel avec un lien. « Valeurs par défaut » de Cinématiques remet aussi les modes de test à zéro, comme aujourd'hui :
  le bouton le dira et demandera confirmation.
- **« Voix partout » dans le Cockpit** : relire le budget juste avant d'écrire, car il est aussi modifié dans Festival.
- **Langues** : un seul état parent. Les traductions chargées décident si « Publique » est permise.
- **Festival** : les places restent affichées même si le rapport de budget est en erreur.
- **Alertes & latences** : quatre sous-pages, jamais empilées. **Les deux sources de latence restent** : la télémétrie interne et
  PostHog. Traces et Latence lisent le même `?session=`.
- **Réglages des voix** garde sa lecture seule à l'ouverture et sa vérification de version.

## Vérification

**Avant de toucher aux écrans (lot 1), puis à chaque lot :**

- **Rien ne se perd** : un test compare la liste des réglages de l'inventaire aux champs présents dans le nouvel admin,
  et les 38 ids d'onglets aux pages du menu. Un réglage absent fait échouer la CI.
- **Aucune fonction ne se perd** : même test avec [l'inventaire des fonctions](inventaire_fonctions_admin.md). Chaque bouton,
  filtre, colonne, chiffre, graphique et message des écrans actuels y a sa ligne. Une page n'est « refaite » que si toutes ses
  lignes sont là ; sinon elle garde son panneau actuel.
- **Une relecture par page, code ouvert à côté** : les tests voient qu'un bouton manque, pas qu'un chiffre est calculé autrement.
  Celle de la maquette a trouvé une latence faite de la somme des services au lieu de l'attente du joueur, un seul champ de voix
  au lieu d'un par service, la voix jouée annoncée différemment sur trois pages, des résultats de notation incohérents entre eux, et des
  aides raccourcies qui perdaient une règle. Un chiffre montré sur plusieurs pages vient d'un seul calcul. À vérifier sur chaque page : le calcul de chaque
  chiffre, les réglages « par service » ou « par personnage », tous les statuts des filtres, chaque règle des textes au survol.
- **Aucun réglage en double** : un test échoue si le même réglage se modifie à deux endroits. Deux exceptions voulues : « Voix partout »
  (Cockpit et Festival, arrêt d'urgence) et la fiche d'une vidéo, la même fiche ouverte depuis deux listes. Ailleurs, on montre la valeur
  en lecture seule avec un lien, comme les réglages de test dans Cinématiques.
- **Rien ne change en base** : pour chaque clé, on modifie un champ dans l'ancien puis dans le nouvel admin ; l'objet
  enregistré doit être identique (clé, environnement, tous les champs). Seul ajout permis : les entrées d'Ava et Léo.
  Ouvrir chaque page ne produit aucune écriture.
- **Quatre personnages** : un test vérifie que chaque écran concerné montre les quatre ; que tout régler pour Ava et
  Léo ne les rend ni choisissables ni appelables dans le jeu ; que la voix et la vidéo de Max et d'Emma sont résolues
  comme avant ; qu'enregistrer depuis l'ancien admin garde les entrées d'Ava et Léo.
- **Le joueur ne voit rien** : `src/services/locale/frenchScreens.test.tsx` reste vert sans mise à jour ; captures des
  écrans joueur avant/après identiques (ordinateur, iPhone, iPad) ; contrôle que toute nouvelle règle de style est sous
  `html[data-admin="v2"]`.
- **Anciennes adresses** : `Admin.navigation.test.ts` et `tests/e2e/admin-navigation.spec.ts` verts tels quels, plus
  un test équivalent pour le nouvel admin.

**Commandes, sous Node 22** : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Puis CI verte
sur le HEAD exact et fusion par `.github/scripts/ship-pr.mjs`.

**Dans le navigateur** : chaque page refaite, en sombre et en clair, sur ordinateur et tablette, au clavier et à la
souris ; brouillon non enregistré puis changement de page ; captures jointes à la PR. Après publication acceptée : une
vraie partie dans sandbox-ulrich, avant et après un changement de réglage.

**Lot 0** : la maquette s'ouvre, chaque page du menu est dessinée, chaque ligne de l'inventaire y a sa place, aucun
fichier de `src/` n'est modifié.

## Limites

Base Caractères Notion en lecture seule. Lovable seule chaîne de livraison. Aucune action en production sans accord.
Aucun accès au Trousseau. Gami DigiDouble exclu. PR #24 préservée. Ava et Léo sont préparés, pas activés ; aucune fiche
Notion, voix ni visage n'est créé pour eux. Aucune nouvelle façon d'écrire un réglage (« Aligner » est écarté).

## Lot 0 : ce qu'il a appris

- **493 réglages et 47 clés**, au lieu des estimations de l'exploration. 61 suffisent au quotidien (« Essentiel »).
- **Quatre objets sont écrits depuis plusieurs pages** : réglages d'appel, cinématiques, avatars, jeu des voix
  (`ava_speech_performance`). C'est la raison d'être de `adminSettingsRow` (garde-fou 5).
- **La comparaison d'environnements ne lit qu'une soixantaine de champs.** Le filtre « Différent de la production » doit comparer
  tous les champs de la page, ou dire lesquels ne le sont pas. Jamais « aucun écart » sur une page à moitié lue.
- **Un brouillon du Game Master n'est pas protégé** si deux personnes le modifient en même temps. À traiter au lot 5.
- **Le jeu et l'admin ne complètent pas un bac à sable de la même façon.** Un objet partiel changerait le jeu.
- **Trente et un réglages n'ont aucun écran, dont 18 changent le jeu.** Ils sont montrés en lecture seule, et une page refaite doit
  les garder dans l'objet qu'elle enregistre. Quatorze champs manquaient au premier relevé : une relecture neuve, puis une
  comparaison par programme avec le code, les ont trouvés.
- **Quatre défauts d'affichage actuels** sont notés dans l'inventaire (son des cinématiques, Gemini 2.5 Pro, Top P, fenêtre de
  traduction). Aucun n'est corrigé : ce sont des choix à demander à Ulrich, page par page.
- **Une liste de réglages ne suffit pas à ne rien perdre.** La première maquette avait tous les réglages, mais des colonnes, filtres,
  boutons et graphiques manquaient. La reprise part d'un relevé automatique de chaque texte et de chaque commande des écrans
  actuels, comparé par programme à la maquette.
- Le niveau de chaque réglage est une proposition. Romed et Benoît le corrigeront mieux que le code.

## Lot 1 : ce qu'il a livré

Rien de visible. Le site construit est le même qu'avant : CSS identique octet pour octet, une constante vide en plus dans le script.

- **Références** : `src/services/adminSettings.references.test.ts` fige ce que l'admin actuel enregistre pour ses 31 clés, dans trois
  situations (production, bac à sable avec sa ligne, bac à sable sans ligne). Cas partagés : `src/test/adminSettingsCases.ts`.
- **Écrivain unique** : `saveAdminSettingChanges(clé, [{ path, value }])` dans `src/services/adminSettingsRow.ts`. Mêmes objets que
  l'admin actuel. Il rend la valeur relue et `adjusted`, les champs que la clé a bornés ou refusés : **à montrer**, jamais « enregistré »
  sans eux. Une lecture ratée n'écrit rien. Il refuse une clé sans fonction connue (tables, mot de passe public, réglages sans écran).
- **Limite connue** : la base n'a pas de verrou. Deux personnes qui enregistrent le même objet dans la même seconde peuvent encore se
  gêner, sauf pour le jeu des voix, dont la version est contrôlée.
- **Changer d'environnement** : attendre `settingsSavesDone()`. La fonction d'enregistrement des avatars écrit deux fois et relit
  l'environnement actif entre les deux : une bascule à ce moment-là écrirait le bac à sable dans la production. Défaut déjà présent
  aujourd'hui, masqué parce que l'admin actuel recharge la page. Garder ce rechargement ; corriger la fonction après le 29 décembre.
- **Identifiants (lot 4)** : l'écran actuel recopie aussi les voix dans les fiches techniques (`profilesToSync`). L'écrivain ne le fait
  pas : la nouvelle page devra le faire.
- **Composants** : `src/components/adminV2/` (`SettingRow`, `SettingCard`, `Stat`, `HelpTip`, `Fold`, `LevelPicker`, `SettingLevels`).
  Catalogue : `npm run dev`, puis `/__preview/admin-catalogue` ; il n'existe pas dans le site publié.
- **Tests d'inventaire** : `adminV2.inventory.test.ts` échoue si une clé disparaît du code, si un champ d'un objet de réglages n'a pas
  d'entrée, ou si un écran actuel gagne un bouton, un champ, un onglet ou une colonne. Ce dernier point se règle dans
  `inventaire_fonctions_admin.json`, champ `elements`. Une page refaite s'inscrit dans `redonePages.ts` et devient alors bloquante.
- **Piège** : Tailwind lit tous les fichiers de `src/`. Un simple `!light` dans du code a créé une classe dans le CSS du joueur.
  Comparer le CSS construit avant et après à chaque lot.

## Lot 2 : ce qu'il a livré

L'admin actuel reste celui par défaut. Un bouton de plus : « Essayer le nouvel admin ». Rien ne change pour le joueur.

- **Aiguillage** : `src/pages/AdminEntry.tsx`. `?admin=v2` ou `?admin=classique`, choix gardé dans le navigateur
  (`ava_admin_version`), jamais en base. Un choix illisible donne l'admin actuel. La bascule garde la page et respecte un brouillon. Si
  le nouvel admin tombe en panne, un bouton ramène à l'actuel.
- **Menu** : `src/services/adminV2Menu.ts`. 21 pages ; les 38 onglets y sont une fois chacun. Cockpit et Modes de test ne sont pas
  montrés, puisqu'ils sont vides : 19 pages visibles, dont 5 dans les deux groupes repliés.
- **En-tête, recherche** : toutes les fonctions actuelles, plus ⌘K. La liste des réglages cherchés (`searchSettings.json`, 42 Ko) se
  charge à la première recherche. Elle vient de l'inventaire ; un test échoue si elle n'est plus à jour. Pour la refaire :
  `UPDATE_ADMIN_SEARCH=1 npx vitest run src/pages/admin-v2/adminV2Search.test.tsx`.
- **Panneaux** : `src/pages/admin-v2/panels.tsx`, un par onglet. Trois réglages qui n'avaient pas d'onglet à eux sont sur leur page du
  plan : places simultanées (Festival), vidéo générale (Appareils), mot de passe public (Accès, en production). **Pour remplacer un
  panneau par une page refaite, changer sa ligne dans ce fichier.**
- **Déménagement** : ce que `Admin.tsx` contenait en propre est dans `src/components/admin/frame/`, sans changement, et sert aux deux.
- **Ouvrir l'admin n'écrit rien** : prouvé avec le faux client du lot 1, et dans un navigateur sur les 38 onglets (aucune écriture de
  table). La même ancienne copie des réglages des modèles est réécrite par l'admin actuel. `LLMConfigTab` a une option `readOnlyLoad`
  pour cela. **Une exception, déjà là aujourd'hui** : ouvrir « Essais voix & mémoire › Mémoire » demande les questions fréquentes à
  `rag-question-corpus`, qui peut refaire son analyse et son cache côté serveur, avec un appel payant. À revoir au lot 7.
- **Défaut trouvé, déjà présent, non corrigé** : l'accès aux deux anciens onglets (Validateur, Métriques) n'est jamais journalisé, alors
  que l'écran dit « journalisé ». L'enregistrement est préparé, mais pas envoyé (`useLegacyAccessLog.ts`). À décider au lot 7.
- **Limites** : les panneaux gardent leurs textes et leurs défauts d'aujourd'hui, comme les renvois à d'anciens menus et les avis jaunes
  presque illisibles en mode clair. Dans « Écoute », un texte tapé avant la fin du chargement est effacé. Changer d'admin pendant une synchro Notion en cache le suivi, comme recharger la page. Sur un écran
  de 1 440 px, le nouveau bouton fait passer la barre de l'admin actuel sur une deuxième ligne pour un compte ordinaire.

## Harmonisation sur la V4 : ce qu'elle a livré

Demande d'Ulrich du 23 décembre : la V4 est plus lisible, s'en inspirer partout, sans perdre la qualité de vues comme Latences PostHog.
Tout se voit seulement dans le nouvel admin.

- **Habillage commun** : `src/components/adminV2/admin-v2-panels.css`, sous `html[data-admin="v2"]`. Les panneaux gardent leur code et
  leur mise en page ; cartes, champs, onglets, étiquettes, tableaux et avis prennent les couleurs de la V4. Texte jamais sous 13 px, trois
  niveaux de texte, une couleur par sens. Les courbes gardent leurs couleurs. Les avis jaunes se lisent en mode clair.
- **Décisions vidéo** : `src/pages/admin-v2/decisions/`. Une couleur par thème, la même d'une vidéo à l'autre et pour toute la période ;
  une seule échelle, donc une colonne plus basse compte moins de vidéos ; chiffres en tableau ; synthèse en barres.
- **Festival & places** : `src/pages/admin-v2/festival/`. D'abord ce qui se passe (places, minutes, coût, coupe-circuit, stations), puis
  les 18 réglages, repliés par sujet. Les places restent utilisables si le budget ne se lit pas.
- **Une logique, deux présentations** : `useVideoDecisions.ts` et `src/components/admin/festival/`, partagés avec l'admin classique.
  Leurs tests sont verts sans modification. Même objet enregistré.
- **Morceaux à reprendre** pour les pages suivantes : `Segments`, `Bars`, `Stat` avec jauge, `Fold` avec note, `adm2-split`, `adm2-table`.
- **Écarts avec la maquette** : les quatre graphiques « nouveau » de Festival (minutes par heure, conversations par heure, coût cumulé,
  historique par poste) ne sont pas faits, car leurs données n'existent pas encore. `REDONE_PAGES` reste donc vide.
- **Défaut trouvé, déjà présent, non corrigé** : si les places ne se lisent pas en base, l'écran montre les valeurs par défaut,
  modifiables, sans le dire.

## Étape 1 : Diffusion et Cockpit, ce qu'elle a livré

Accès & invitations, Appareils, Langues et Cockpit. Socle pour les pages suivantes :
- `useSettingForm` + `SettingField` : un champ prend son nom, son aide, ses limites et son niveau dans l'inventaire (`settingFacts.json`,
  régénéré par `UPDATE_ADMIN_SEARCH=1 npx vitest run src/components/adminV2/facts.test.ts`) ; seuls les champs changés sont écrits.
- `ChangesInBar` : avant → après, annulation champ par champ. `useConfirm` : question avant une action qui efface ou se voit du public.
- `useRead` : une lecture de page ; l'erreur est toujours montrée. Les chargeurs de réglages reprennent la copie du navigateur si la base ne
  répond pas : une page qui affirme quelque chose vérifie d'abord la base (`checkSettingsReadable`).
- Page sans équivalent actuel : `OWN_PATHS` dans `adminV2Menu.ts`. L'admin classique ignore son adresse et ouvre Sessions.
- Tests d'une page entière : `renderAdmin`, `missingSettings`, `fakeAdminClient`.

Choix : `/admin` ouvre le Cockpit dans le nouvel admin, Sessions dans le classique. Quatre personnages visibles dans le Cockpit ; Max et Emma
seulement dans Appareils et Langues jusqu'à l'étape 6. Coût total et médiane sans objectif, faute de « dépense du jour » et d'« objectif » en base.

## Étapes 2 et 3 : expérience, ce qu'elles ont livré

Personnages, Appel & rythme, Game Master, Modes de test, Cinématiques & extraits ; Mode d'emploi et Comparer pris d'avance sur l'étape 5.
- **Un seul interrupteur « Actif »** par personnage, dans Personnages › Réglages. La liste gardée dans la version du Game Master reste dans un
  volet expert ; un message n'apparaît que si elle contredit les interrupteurs.
- **Game Master et « Attitude et parole »** : même version enregistrée, donc même brouillon. Un champ changé entre-temps par quelqu'un d'autre
  n'est jamais écrasé sans être montré. Reste une fenêtre de quelques millisecondes entre la relecture et l'écriture.
- **Identifiants** : les voix sont aussi recopiées dans les profils techniques ; si cette copie échoue, la page le dit et permet de la refaire.
- **Modes de test** : seule page qui les écrit ; les pages d'origine montrent la valeur et un lien. « Valeurs par défaut » de Cinématiques les
  remet aussi : le bouton le dit et la question liste chaque valeur.
- **Vidéos** : plusieurs fiches modifiables à la fois ; les brouillons survivent au filtre, au tri et au rechargement.

## Étapes 4, 5 et 7 : retours, surveillance, tests, moteurs et recette

Toutes les pages du menu sont refaites.
- **Deux personnes sur le même réglage** : protection commune dans `changedFieldsSaver` et `saveAdminSettingChanges`. Le premier
  enregistrement s'arrête, dit la valeur de l'autre personne et garde la saisie ; enregistrer de nouveau la remplace.
- **« Différent de la production ? »** : à la demande, en lecture seule, sur les pages qui ont des réglages. Un réglage enregistré d'un seul
  côté est dit à part. Les champs viennent de `settingSources.json`, régénéré avec `UPDATE_ADMIN_SEARCH=1`.
- **Lectures** : « non lu » n'est jamais montré comme zéro ; une liste coupée à 1 000 lignes (limite du serveur) le dit.
- **Alertes & latences** : quatre sous-pages séparées, les deux sources de latence restent. Traces et Latence lisent la même `?session=`.
- **Actions payantes ou partagées** (essai d'avatar, notation, index de la mémoire, forfaits, identifiants partagés) : une question avant.
- **Essais › Rendu dans le jeu** : lecture seule jusqu'à « Modifier », contrôle de version identique à l'admin classique.
- **Choix** : Modèles liste une fois les 13 modèles ; « Sans écran aujourd'hui » montre 31 réglages en lecture seule ; Ava et Léo sont dans
  Voix (identifiants seulement), sans « voix jouée ». L'étape 6 ajoute la voix prévue.

- **Festival** : trois des quatre graphiques « nouveau » sont faits, par jour, avec des données déjà lues. « Coût cumulé et prévision » attend un
  coût par jour côté serveur.

## Étape 6 : Ava et Léo, ce qu'elle a livré

Les quatre personnages, dans l'ordre du registre, partout où le nouvel admin les liste. Ava et Léo portent « Inactif » et se préparent
sans aucun effet sur le jeu : `availability` et `normalizeActiveCharacters` n'ont pas bougé.
- **Ce qui se prépare** : moteur par appareil, moteur et voix par langue, voix du visage, tempérament, phrase d'accueil traduite, essais de
  voix. Ce qui est prévu est annoncé « Prévu : … », jamais comme entendu ; sinon « Aucune voix choisie ».
- **Objet enregistré** : l'entrée d'Ava ou de Léo n'est écrite que si elle est réglée. Sans réglage, ou une
  fois le réglage enlevé, l'objet est le même qu'avant. Un bac à sable remplace la production par appareil et par langue entiers : une
  entrée enlevée ne revient pas.
- **Admin classique** : montre Max et Emma, garde les entrées d'Ava et Léo. Comme pour tout réglage, un onglet
  classique ouvert **avant** la préparation, ou avant la publication, les effacerait en enregistrant : recharger la page d'abord.
- **Jeu** : le code en ligne lit ces réglages comme s'ils n'existaient pas (même lecture avec et sans, essayée sur le code publié).
- **Comparer** : le visage vidéo d'Ava et Léo est comparé et marqué « préparé » ; il ne compte pas dans les écarts que le joueur voit.
- **Encore pour Max et Emma seulement** : condition de publication d'une langue (ce qu'un joueur peut entendre), phrases de rappel et de
  secours (pas écrites pour Ava et Léo), rendu par état, fiche d'une partie. Essai du Game Master et notation les listent, sans choix possible.
- **Code** : `characterSettings.ts` (types), `preparedCharacters.ts` (montrer les quatre, n'écrire que ce qui est réglé), `CharacterName.tsx`.

## Avis de Romed et Benoît sur le menu (à la fin du chantier)

Demande et réponses : [page Notion](https://app.notion.com/p/44062322e59581bd98e0ed559659e83a), rien à remplir ici. Quatre réglages à trouver dans le nouvel
admin en ligne, sans rien modifier : durée maximale de l'appel, phrase d'accueil d'Emma, tout le monde en voix, anglais ouvert au
public. Le cinquième essai de la maquette (couper la note des vidéos) a été retiré avant l'arrivée de la page « Modes de test ».
