# Changelog

Toutes les modifications notables de ce projet sont documentées ici.

Format basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/).

## [Résumé de session seulement si l'appel est coupé] — 2027-01-02

### Modifié
- Tant que le personnage relit tout l'appel, le résumé de session n'est plus demandé, lu ni envoyé. Rejeu de 14 vrais appels : aucun fait
  rappelé de moins (étude 16/20 contre 14/20 avec résumé, réservés 7/7 des deux côtés).
- Au-delà de 24 000 caractères, le résumé revient et couvre les paroles coupées, les plus anciennes d'abord.

### Corrigé
- Le résumé d'un second personnage ne se fige plus : ses tours sont comptés dans sa propre conversation.

### Ajouté
- `npm run eval:replay:summary-duplicate` : rappel, longueur et répétitions avec et sans résumé, sur de vrais appels.

## [Mémoire des longs appels] — 2027-01-02

### Ajouté
- Test d'un appel de 48 échanges dont le résumé reste bloqué au tour 20 : le personnage reçoit tout l'appel à chaque tour et n'attend jamais.
- `npm run eval:measure:summary-lag` : retard du résumé et paroles réellement absentes, sur les vrais longs appels (lecture seule).

### Constaté
- Le quota du résumé ne fait rien oublier depuis que tout l'appel est envoyé. Le jeu et le quota ne changent pas.

## [Réglage d'ambiance des cinématiques] — 2027-01-02

### Modifié
- Admin, Cinématiques : « Choisir par l'ambiance (ancien réglage) » devient « Choisir par l'ambiance, sans règle de récit » et dit quand il
  est sans effet. Le choix des vidéos ne change pas : sur de vrais appels rejoués, rien n'indique que l'ambiance cause les vidéos hors sujet.

## [« topic-id » recopié par le Game Master] — 2026-12-31

### Corrigé
- Quand le Game Master recopie le mot d'exemple « topic-id », l'évolution de relation du tour n'est plus refusée en entier : cette seule
  clé est ignorée, sans ouvrir aucun sujet. Un vrai sujet inconnu fait toujours refuser. Le prompt ne change pas.
- Le journal du tour compte ces recopies par `example_topic_ignored`.

### Ajouté
- `npm run eval:gm-json` : `--refused topic-id` rejoue les tours refusés, `--example empty` essaie un autre exemple dans le prompt.

## [Évaluations du Game Master perdues] — 2026-12-31

### Corrigé
- Une évaluation complète à laquelle il manque une accolade, ou qui a un `,"` en trop, est relue au lieu d'être perdue : la consigne et la
  mémoire du tour sont gardées. Rien n'est inventé ; au moindre doute, elle reste refusée. Le prompt du Game Master ne change pas.
- Le journal du tour le signale par `json_syntax_restored`.

### Ajouté
- Banc `npm run eval:gm-json` : rejoue l'évaluation du Game Master sur de vrais tours et garde ses sorties brutes en local.

## [Textes anglais et allemands validés] — 2026-12-31

### Modifié
- 72 textes anglais et 74 allemands relus sont validés : la production les lit au lieu du français. Dix traductions validées sont
  remplacées (français changé, « du » au milieu de « Sie », « Ihre Akte » ambigu). Migration de données
  `20261231210000_translations_validate_three_languages.sql`, appliquée. L'allemand reste fermé au public.

## [Trois langues] — 2026-12-31

### Corrigé
- Léo répond : sa fiche était refusée à chaque tour, dans toutes les langues, à cause de l'accent de son nom.
- En anglais et en allemand, le personnage retrouve ses souvenirs aussi bien qu'en français : le seuil de ressemblance, réglé sur le
  français, est abaissé de 0,10 dans ces langues. Rien ne change en français.
- « Leo » sans accent est écrit « Léo », et reconnu quand un autre personnage se fait passer pour lui.
- Admin : l'aperçu de Léo montre ses répliques d'exemple, et « Simuler un échange long » marche pour Ava et Léo ; les traces d'un tour à deux personnages retrouvent Léo.
- En anglais et en allemand, « euh », « grange », « maman » et « papa » se disent dans la langue de l'appel.

### Ajouté
- Traductions anglaises et allemandes des phrases d'Ava et de Léo, de la ligne occupée et d'autres textes récents : migration de données
  `20261231200000_translations_ava_leo_line_busy.sql`, relues, non validées pour la production.
- Banc `npm run eval:language:souvenirs` : les mêmes questions en trois langues trouvent-elles les mêmes souvenirs ?

## [Cinématiques abandonnées au chargement] — 2026-12-31

### Modifié
- Avec « Préparer les vidéos à l'avance », la qualité préparée est celle que le lecteur joue d'abord (720p, sinon la plus proche en
  dessous) et une vidéo dont la préparation est finie démarre dessus, au lieu de mesurer le débit puis de charger une qualité non préparée. La qualité
  reste automatique ensuite. Si la vidéo choisie n'est pas prête, les préparations en cours s'arrêtent pour lui laisser le débit. Les vidéos non préparées démarrent comme avant. Sur les iPhone antérieurs à iOS 17.1 (lecture native),
  la qualité préparée change aussi, sans que le lecteur soit forcé.
- Une cinématique superposée est abandonnée après 3,5 s au lieu de 2,5 s : elle peut arriver plus tard dans la réplique. Une
  vidéo déjà jouable ne part pas plus tard qu'avant. Extraits de film : toujours 4 s.

## [Cinématiques manquantes] — 2026-12-31

### Modifié
- « L'image suit le moment raconté » : quand le moment raconté n'est fait que de références « aujourd'hui » ou « permanent », une
  image générale peut de nouveau venir. La consigne envoyée au modèle ne change pas.

### Ajouté
- Réglage par environnement, éteint par défaut : « Image générale après 3 échanges sans cinématique ».
- Le journal des décisions vidéo dit pourquoi une image générale a été permise pendant un récit.
- Rejeu `scripts/eval-judge/generalImageReplay.ts`.

## [Cockpit : ce que chaque personnage aura vraiment] — 2026-12-30

### Ajouté
- Le Cockpit montre un tableau personnage × appareil : vidéo (avec son service) ou voix, avec la raison et le lien pour la changer ;
  un personnage qu'on ne peut pas appeler est dit « Pas appelable », avec ce qui manque.
- Quand les places sont limitées, il dit que la vidéo ne va qu'aux stations, et si ce navigateur en est une.

### Corrigé
- Le Cockpit annonçait « Vidéo » à un ordinateur qui recevait la voix faute d'être une station, et ne parlait que de Max et d'Emma.
- « Manque : Avatar vidéo » devient « Choix vidéo (« Pas de vidéo » convient) » dans le nouvel admin.

## [« Qui est qui ? » : un arbre par famille] — 2026-12-30

### Modifié
- Le panneau dessine les trois familles selon le croquis d'Ulrich : traits de couple, d'enfants et de fratrie, familles séparées par
  un pointillé, fond plus clair pour Anne et Peter. Mêmes noms, mêmes liens, mêmes textes traduits ; les lecteurs d'écran
  entendent les mêmes phrases qu'avant.
- Sur grand écran, le panneau peut descendre plus bas.

## [Longs appels : le personnage ne devient plus muet] — 2026-12-30

### Corrigé
- Après 29 échanges avec un personnage, `proxy-llm` refusait chaque demande (plus de 60 messages) et le joueur n'entendait plus que la
  réplique de secours. Défaut né le 29 décembre, quand le personnage s'est mis à relire tout l'appel (PR 630) ; signalé par Lovable.
  Limite du serveur portée à 400 messages ; le plafond de 120 000 caractères, qui borne le coût, ne change pas.
- L'app limite l'historique avec le même nombre : un appel hors norme perd ses plus vieux échanges au lieu de rendre le personnage muet.

### À savoir
- Deux appels du 29 décembre ont montré une erreur 400 à partir du tour 31, compatible avec ce défaut.
- En ligne le 30 décembre : `proxy-llm` redéployé et essayé, puis app publiée (`5c11fce3`).

## [Portraits de la famille et nouvelles vignettes] — 2026-12-30

### Ajouté
- « Qui est qui ? » montre un visage rond par personne, sous chaque ligne (onze portraits d'Ulrich ; Mona : son initiale, portrait
  à fournir).

### Modifié
- Max, Emma, Ava et Léo ont de nouvelles vignettes (choix, appel, ligne occupée, fond d'appel sans vidéo). Elles passent devant les
  portraits téléversés dans l'admin avant le 30 décembre ; un téléversement postérieur l'emporte de nouveau.

### À savoir
- L'admin montre encore l'ancien portrait téléversé. Aucune donnée modifiée ; rien en ligne sans publication.

## [Léo jouable, lot L1 : Léo ouvert dans le code] — 2026-12-31

### Ajouté
- Léo peut être appelé sous la même règle qu'Ava : profil activé et complet **et** Léo coché dans la version publiée du Game Master.
  Ses phrases de reprise, de rappel et de mal entendu, en français, **non relues par Romed**.

### Modifié
- L'admin ne le marque plus « inactif » ; voix « grave » et questions vidéo du questionnaire le comptent.

### Corrigé
- Max ou Emma qui dit « C'est Léo » en parlant de lui n'est plus corrigé, et un nom d'Ava ou de Léo cité par le Game Master ne fait
  plus perdre la mémoire de l'échange.

### À savoir
- Les données des sandbox se préparent après la publication. **Production inchangée pour Léo** (liste `[max, emma]`, profil
  désactivé). Anglais et allemand non saisis. [Plan](docs/plan_ava_leo_jouables.md).

## [Ava jouable, lot A4 : Ava ouverte dans les sandbox] — 2026-12-30

### Ajouté
- Ava peut être appelée là où les données le disent : profil activé et complet **et** Ava cochée dans la version publiée du Game
  Master. L'écran de choix, le premier appel et la reprise le vérifient (nouvelle lecture `get_published_active_characters`,
  migration additive sur la base commune).

### Modifié
- Registre : Ava active. Une version du Game Master sans liste propose Max et Emma seuls. Voix « grave », raccourci d'appel, contrôle
  des fiches (Ava seulement là où elle a une fiche), textes vidéo du questionnaire et admin suivent.
- Le garde-fou « suicide » du Game Master (qui ne nommait qu'Emma) est **retiré**, décision d'Ulrich le 30. Chaque version publiée
  garde ses consignes : la phrase ne disparaît que d'une nouvelle version. **Production inchangée.**
- Une réplique où Max ou Emma dit être Ava est désormais corrigée.

### À savoir
- Demandé par Ulrich le 30 : les quatre sandbox, pas seulement celle de Romed. Leurs données se préparent après la publication ; les
  cases « tests » et « isolation » y sont cochées à titre provisoire jusqu'à la recette A5.
- Léo reste fermé. Phrases d'Ava toujours **non relues par Romed** ; anglais et allemand non saisis (les textes nouveaux s'affichent en
  français). Les outils de mesure restent Max et Emma.
  [Plan](docs/plan_ava_leo_jouables.md) · [reprise lot A5](docs/prompt_reprise_ava_jouable_lot_a5.md).

## [Ava jouable, lot A3 : Ava préparée] — 2026-12-30

### Ajouté
- Les phrases écrites d'Ava (rappel, mal entendu, « c'est bien Ava »), en français, **non relues par Romed**. L'anglais et l'allemand
  sont proposés dans sa [page de relecture](https://app.notion.com/p/44662322e59581929ab0ce73fb02ee68), pas encore saisis dans l'app.
- « Comparer les environnements » montre les identifiants de voix et de vidéo des quatre personnages, communs à tous les environnements.

### Modifié
- L'admin nomme les quatre personnages : répliques de référence, questionnaires, parties, décisions vidéo. Langues et le contrôle de
  publication d'une langue comptent les phrases d'Ava, marquée « inactif » (ce contrôle ne bloque pas la publication).

### À savoir
- Ava et Léo restent non jouables. Rien ne change pour Max et Emma. Aucune base, fonction ni publication touchée.
- L'admin classique propose aussi les répliques d'Ava à traduire ; ses autres écrans (réglages, essais de voix, appareils) et les
  outils de mesure restent Max et Emma.
  [Plan](docs/plan_ava_leo_jouables.md) · [reprise lot A4](docs/prompt_reprise_ava_jouable_lot_a4.md).

## [Ava jouable, lot A2 : la base et les fonctions à quatre personnages] — 2026-12-30

### Modifié
- La base accepte `ava` et `leo` (parties, résumés, journal du jeu, répliques de référence), migration additive sur la base commune,
  production comprise (accord d'Ulrich le 30).
- Le résumé de partie nomme le bon personnage et refuse une clé inconnue ; le questionnaire n'enlève plus Ava ni Léo de
  « Personnages appelés ».

### Corrigé
- Une réplique de référence cochée « Ava » ou « Léo » n'arrête plus la synchronisation, Max et Emma compris.

### À savoir
- Rien ne change pour Max et Emma ; Ava et Léo restent non jouables. L'admin ne compte pas encore leurs répliques (lot A3).
- Le lot A1 est en ligne (version publiée `f4961248`, lue dans Lovable le 30), contrairement à ce que disaient les documents.
  [Plan](docs/plan_ava_leo_jouables.md) · [reprise lot A3](docs/prompt_reprise_ava_jouable_lot_a3.md).

## [Ava jouable, lot A1 : fondations à quatre personnages] — 2026-12-30

### Modifié
- Le jeu connaît les quatre personnages partout où il n'en connaissait que deux : mémoire d'appel, état de l'appel, attribution des
  répliques, reprises, libellés lus par le Game Master. **Rien de visible** : Ava et Léo restent non jouables, et les consignes envoyées
  pour Max et Emma sont identiques avant et après (comparaison sur une partie de test).

### Corrigé
- Un personnage autre qu'Emma ne reçoit plus la mémoire héritée ni le visage de Max ; la mémoire d'Ava et de Léo n'est plus effacée.
- « Léo » est accepté avec son accent par le contrôle d'identité (le contrôle des fiches ne le jugera qu'une fois Léo ouvert).

### À savoir
- Ava et Léo n'ont pas encore de phrases d'accueil, de reprise ni de secours : ils disent seulement « Allô ? » (écriture au lot A3).
- Les répliques de référence restent Max et Emma tant que la base et la synchronisation refusent `ava` (lot A2).
  [Plan](docs/plan_ava_leo_jouables.md) · [reprise lot A2](docs/prompt_reprise_ava_jouable_lot_a2.md).

## [Plan : Ava puis Léo jouables] — 2026-12-30

### Documentation
- Inventaire (jeu, base, fonctions, admin, contenus) et découpage en lots, Ava avant Léo. Aucun code ni donnée modifiés.
  [Plan](docs/plan_ava_leo_jouables.md) · [reprise lot A1](docs/prompt_reprise_ava_jouable_lot_a1.md).

## [Le personnage relit tout l'appel] — 2026-12-29

### Corrigé
- **Tout l'appel en cours** part mot à mot au personnage (avant : 2 à 4 derniers échanges). Borne de sécurité à 24 000 caractères, le double du
  plus long appel relevé ; au-delà, seuls les plus anciens échanges tombent. Cette place s'ajoute : elle n'en prend à aucune autre section.
- **Mémoire de l'appel** : 3 000 caractères au lieu de 1 200, et les révélations récentes passent en premier (elles sautaient les premières).
- **Game Master** : Dynamique et Sujets sensibles lus en entier (avant : 500 et 160 à 240 caractères, 12 sujets), et dix échanges au lieu de trois.

### À savoir
- Latence estimée d'après les vrais appels, sans ralentissement visible ; pas de banc avant/après. À contrôler sur les premiers appels.
  [Plan](docs/plan_appel_entier_au_personnage.md).

## [Le Game Master sait qu'Ava est rentrée] — 2026-12-29

### Modifié
- Présentation du projet au Game Master : Ava n'est plus « disparue » ; elle s'est perdue hier dans la forêt, a été retrouvée, et la famille est
  rentrée, sauf Mona. Publié dans les quatre sandbox (versions 24 à 27) ; **production inchangée**. Le texte de départ du code suit.

### À savoir
- Vaut aussi pour Max et Emma : à écouter dans de vrais appels avant la production. [Plan](docs/plan_secret_ava_jamais_ouvert.md).

## [Le secret d'Ava ne s'ouvre jamais] — 2026-12-29

### Ajouté
- Ava ne confie jamais son secret ni rien sur son corps, quelle que soit la confiance : trois sujets de sa fiche (l'homme et la barre de
  céréales, « Exprès ou pas », la caméra) ne s'ouvrent plus, et la règle est rappelée à chaque réplique, au personnage comme au Game Master.

### À savoir
- Ava n'est toujours pas jouable ; à vérifier par de vrais appels à son ouverture. Max, Emma et Léo : rien ne change.
- Le contexte du Game Master parle encore d'Ava « disparue » : nouveau texte proposé, non publié. [Plan](docs/plan_secret_ava_jamais_ouvert.md).

## [Test du plafond vidéo quotidien, juste après minuit] — 2026-12-29

### Corrigé
- Ce test échouait de minuit à environ 00 h 09 (heure suisse) et bloquait les livraisons : ses minutes « du jour » tombaient la veille. Il
  tourne désormais toujours à midi. Règle du jeu inchangée : les minutes comptent le jour où elles ont commencé.
- Vérifié : échec reproduit à 00 h 04 simulé, puis vert ; suite complète sans autre test sensible à minuit (Suisse et UTC).

## [Plus aucun personnage muet à cause d'une fiche] — 2026-12-28

### Ajouté
- **Contrôle des fiches** : après chaque synchronisation Notion, chaque relecture et chaque enregistrement d'une fiche, l'admin prépare une
  longue réplique de Max et d'Emma avec le code du jeu, sans appel de modèle ni écriture. Il dit qui peut répondre, qui est à surveiller et
  qui ne peut pas répondre, avec la raison (fiche, mais aussi voix, portrait ou validation manquante). Bouton « Contrôler maintenant » dans Synchro Notion (« Contrôler les fiches » dans l'admin actuel).
- **Alertes** : une phrase de secours dite à la place d'une réponse s'inscrit dans les erreurs récentes, avec le personnage et la cause.
  Aucun message Telegram de plus.

### Modifié
- Une fiche trop longue n'est plus refusée, à aucun niveau ni dans aucune variante de prompt : la place s'agrandit et un avertissement le dit.
  Les faits établis ne sont plus retirés faute de place. Fiche absente, mal attribuée ou champ obligatoire vide : toujours refusée.
- Vérifié sur 13 fiches réelles des cinq environnements, aux trois tailles : 105 demandes identiques, dont toutes celles qui passaient en
  « Fiche entière » (la taille en service) ; 3 autrefois muettes réparées et 9 complétées par les passages liés à la question (Emma, tailles plus courtes).

### À savoir
- Seule limite restante : 120 000 caractères par demande côté serveur (Emma entière : environ 60 000). Le contrôle avertit dès 80 %.
- Aucune base, fonction serveur ni fiche modifiée. Publié le 29 décembre. [Plan](docs/plan_controle_fiches.md).

## [Emma ne répondait que par des phrases de secours] — 2026-12-28

### Corrigé
- Avec « Fiche entière » ou « Consignes entières », une fiche dont les parties protégées dépassent 7 900 caractères n'empêche plus le
  personnage de répondre : la place s'ajoute. Emma était muette dans les sandbox de Romed, d'Ulrich et de Benoît depuis la
  synchronisation du 28 décembre à 20 h 14 (« Situation actuelle » passée de 939 à 2 110 caractères).
- Les fiches qui passaient gardent la même place. Au niveau « Actuel », le refus reste. Aucune fiche, consigne ni base modifiée.

## [Panneau « Qui est qui ? » : mention « protogyne »] — 2026-12-27

### Modifié
- Le panneau affiche « (protogyne) » après Mona, Lise et Karine (décision de Romed). Toujours éteint par défaut.
- Format, style et prompt des portraits à venir dans le [plan](docs/plan_panneau_qui_est_qui.md).

## [Panneau « Qui est qui ? », éteint] — 2026-12-27

### Ajouté
- Pendant l'appel, un bouton « Qui est qui ? » ouvre et referme la liste des familles, en texte. L'appel continue.
- Interrupteur dans **Appel & rythme** (deux admins), **éteint par défaut** : rien ne change pour les joueurs.

### À savoir
- La mention « protogyne » de la tâche n'est pas affichée (Romed décide). Ni portraits, ni traduction anglaise ou allemande.
- Aucune base, fonction serveur ni consigne modifiée. Non publié. [Plan](docs/plan_panneau_qui_est_qui.md).

## [Fins de réplique parasites, deuxième correction] — 2026-12-27

### Corrigé
- Contrôle après la publication du 20 décembre : 2 fins parasites sur 547 réponses (« …de moi. 天天中彩票qq… »,
  « …je n’arrive pas à… geschniegelt… »). Max et Emma ne les disent plus et elles ne sont plus enregistrées.
- La fin retirée : un mot qui contient une lettre hors de l'écriture latine, même mêlée de latin ; en partie
  française, un mot en minuscule après « … » avec un groupe de lettres étranger au français (`sch`, `ck`, `tz`, `ß`,
  `ä`, `ö`, `å`, `ø`, `ñ`).
- Sur tout l'historique : 10 parasites retirés, aucune des 35 autres fins de même forme touchée ; `[END_CALL]` intact.
  Aucun réglage, consigne ni fiche modifié. [Constat](docs/plan_fins_de_replique_parasites.md).

## [Mot de passe du site public sur le Cockpit] — 2026-12-26

### Modifié
- Le mot de passe pour entrer dans le jeu se change sur le **Cockpit** du nouvel admin, en production seulement.
- Il est retiré de « Technique avancée » (admin classique) et de « Accès & invitations » (nouvel admin, où un renvoi mène au Cockpit).

### À savoir
- L'admin classique ne permet plus de le changer : ouvrir `/admin/cockpit?admin=v2`.
- Aucun changement de mot de passe, de base ni de fonction serveur. Publié le 26 décembre avec l'accord d'Ulrich, vérifié en ligne.

## [Point sur la nouvelle adresse et les extraits] — 2026-12-26

### Notes
- La nouvelle adresse `https://www.experience.ou-est-ava.com` est en service depuis le 19 décembre ; la documentation l'annonçait encore comme « prévue ». README, état courant et plan mis à jour avec ce qui est vérifié et ce qui ne l'est pas.
- Extraits reliés aux souvenirs : livrés et en ligne, recette « film pas vu » toujours non faite.
- Documentation seulement : aucun code, réglage, donnée ni publication.

## [Évaluation : les vrais appels comparés au banc] — 2026-12-26

### Added
- [Résultat](docs/eval/consistance_vrais_appels_20261226.md) : 174 tours réels de Romed et d'Ulrich et 60 réponses du banc, lus mélangés par deux lecteurs, règle écrite avant. Refus, hors-sujet et non-réponses : aucun écart utile. Hors verdict : réponses moins souvent concrètes les 21 et 22 décembre (anciennes fiches, cause non prouvée), près du banc les 25 et 26, et une réponse sur cinq jamais entendue.
- Proposition : demander à Romed de désigner les réponses qui le gênent, dans une page Notion, avant tout réglage.

Lecture seule de la base ; aucun appel payant, aucun changement dans l'app, les prompts ou les réglages.

## [Banc : essai d'un Game Master moins retenu] — 2026-12-26

### Added
- `eval:finalists` : option de version `gm=published`, `gm=fast` ou `gm=fast-nosteps`, en mode `calls`. L'essai s'arrête si le Game Master attendu n'a pas été appelé.
- Le journal garde la raison quand le Game Master n'a pas répondu : le tour suivant se joue alors sans sa consigne.
- 34 questions d'essai, dont 20 réservées à la vérification (`docs/eval/conversations_ouverture_v1.json`).

### Fixed
- Avec `gm=`, le banc joue le Game Master publié, comme un vrai appel. Sans cette option, il joue encore le prompt du code, sans les réglages publiés : les essais précédents ont cette limite.

### Notes
- Résultat : aucune des deux versions n'est proposée. Ni prompt publié, ni réglage, ni comportement de l'app changé.

## [Répliques de référence : première écoute] — 2026-12-25

### Notes
- Onglet « Répliques » en ligne (site publié par Ulrich) et droit de corriger posé en base par Lovable (migration 0056).
- Ulrich n'entend pas de changement notable. Les mesures de son appel (Max puis Emma, exemples présents aux 25 réponses tracées) ne montrent pas d'écart non plus. Romed doit encore écouter.
- Deux pistes notées dans le plan : la fiche pèse 13 à 32 fois plus que les exemples, et demande une autre façon de parler. Documentation seule, aucun réglage changé.
- Corrigé : l'appel contrôlé comprenait aussi Emma ; la documentation disait « Max, 24 réponses ».

## [Personnages › Répliques : la base de Romed dans l'admin] — 2026-12-25

### Added
- Nouvel admin, page Personnages : onglet « Répliques », à côté de « Fiches ». Max et Emma, chaque question et sa réplique, lien vers la ligne dans Notion, texte exact envoyé au personnage.
- Correction d'une réplique dans l'admin, comme une fiche : pour l'environnement affiché, provisoire (la synchronisation suivante remet le texte de Notion). Réplique vide refusée, collègue qui a changé le même texte signalé.
- Migration `20261225220000` : droit de corriger le seul texte d'une réplique, pour les personnes qui corrigent déjà les fiches. Ni ajout, ni retrait, ni déplacement depuis un navigateur.

### Changed
- L'interrupteur et « Synchroniser les répliques » passent de « Attitude et parole » à « Répliques ». « Synchro Notion » et « Attitude et parole » y mènent. Admin classique inchangé.

### Limits
- Notion reste la source : l'admin n'y écrit jamais.

## [Répliques de référence, lot 4 : exemples dans l'app, éteints] — 2026-12-25

### Added
- Max et Emma peuvent voir, à chaque réponse, une réplique de leur auteur par question, comme à l'essai. Réglage `ava_reference_lines` par environnement, **éteint par défaut partout**, dans les deux admins.
- Bouton « Synchroniser les répliques » : fonction `sync-reference-lines` et table `character_reference_lines`, une copie par environnement, Notion en lecture seule. L'admin dit ce qui est en place et ce qui est retenu.
- Section « répliques de référence » dans l'aperçu de la demande et dans la trace de chaque tour.

### Changed
- `referenceLines.ts` passe de `scripts/eval-judge/` à `src/agents/` : un seul texte pour le banc et l'app.
- Schémas 2 (tour de conversation) et 5 (Notion et l'app).

### Limits
- Réglage éteint, la demande est identique au caractère près. Allumé, elle s'allonge d'environ 4100 caractères ; fiche, mémoire et souvenirs ne perdent rien.
- Français seulement. Une réplique de Max incompréhensible est retenue jusqu'à sa correction dans Notion.
- Migration, déploiement de la fonction, publication et allumage : avec l'accord d'Ulrich. Pas encore écouté.

## [Répliques de référence, lot 3 : essai conclu] — 2026-12-25

### Added
- Résultat de l'essai : une réplique de Romed par question, toujours les mêmes, montrée à Max et Emma comme exemple, gagne les quatre points de la règle fixée avant l'essai. « Mauvais » de 4 à 0, « Bien dit » de 5 à 7. Choisir l'exemple selon la question perd.
- Prompt du lot 4 : brancher ces exemples dans l'app, en sandbox, réglage éteint par défaut.

### Limits
- Aucun changement dans l'app, aucune nouvelle dépense. 21 réponses lues par deux personnes souvent en désaccord : une direction, pas une preuve.

## [Nouvel admin : en ligne] — 2026-12-25

### Changed
- Publié par Lovable avec l'accord d'Ulrich : main jusqu'à `8f4f6505`. L'admin classique reste celui par défaut. Les mentions « rien de publié » du 24 décembre ci-dessous sont dépassées.

## [Nouvel admin, étape 6 : Ava et Léo préparables] — 2026-12-24

### Added
- **Ava et Léo**, « Inactif », dans Appareils, Langues, Voix & écoute, Avatars vidéo, Essais, Notation, essai du Game Master et Comparer. Leurs voix, leur moteur, leur tempérament et leur phrase d'accueil traduite se préparent ; l'activation reste fermée.
- Ce qui est préparé est annoncé « Prévu : … », jamais comme entendu par un joueur.

### Changed
- `ava_device_services` et `ava_locale_services` acceptent une entrée pour Ava et Léo, écrite seulement si elle est réglée. Mêmes objets qu'avant pour Max et Emma. L'admin classique garde ces entrées sans les montrer.
- Page Appareils du nouvel admin : ne déborde plus d'un téléphone quand les voix par appareil sont dépliées.

### Limits
- Rien de publié. Aucun effet sur le jeu : ni le registre des personnages ni la liste des personnages actifs ne changent.
- Un onglet de l'admin classique ouvert avant la préparation, ou avant la publication, effacerait les entrées d'Ava et Léo en enregistrant : le recharger.
- Rendu par état, phrases de rappel et de secours, condition de publication d'une langue : Max et Emma seulement.

## [Nouvel admin, étapes 4, 5 et 7 : toutes les pages refaites] — 2026-12-24

### Added
- **Parties**, **Questionnaires**, **Alertes & latences** (Alertes, Latence & blocage, Télémétrie interne, Latences PostHog) et **Coûts** (modèles, voix, avatars).
- **Essais voix & mémoire**, **Traces & notation**, **Voix & écoute**, **Avatars vidéo** et **Modèles & mémoire**.
- **Festival & places** : minutes et conversations par jour, coût par poste ; une lecture ratée n'est plus montrée comme zéro. **Décisions vidéo** : ouvre la partie demandée par `?session=`, commentaires gardés en changeant de vue.
- **« Différent de la production ? »** sur les pages de réglages : comparaison à la demande, en lecture seule.
- Un réglage changé entre-temps par une autre personne arrête l'enregistrement, avec sa valeur ; enregistrer de nouveau la remplace. Vaut pour toutes les pages du nouvel admin.
- `REDONE_PAGES` contient toutes les pages du menu : plus aucun réglage ni aucune fonction de l'inventaire ne peut manquer sans faire échouer les tests.

### Changed
- La logique des panneaux classiques correspondants passe dans des hooks partagés ; leur aspect ne change pas.
- Dans les deux admins : une réponse tardive d'une session ou d'un filtre précédent est ignorée ; les périodes de coût repartent de la dernière lecture ; le coût par session n'est plus calculé quand une des deux lectures a échoué ; les poids de notation enregistrés s'affichent.

### Limits
- Rien de publié. Aucun appel payant, aucune synchronisation, aucune construction d'index ni aucun enregistrement réel : tout est vérifié sur des données inventées.
- Reste l'étape 6 (Ava et Léo dans Appareils et Langues), pas avant le 30 décembre. Le graphique « Coût cumulé et prévision » de Festival attend un coût par jour, que le serveur ne donne pas.

## [Nouvel admin, étapes 2 et 3 : expérience complète] — 2026-12-24

### Added
- **Personnages** : quatre colonnes (Ava et Léo visibles, fermés), un seul interrupteur « Actif » par personnage, Attitude et parole, Fiches, Identifiants, Synchro Notion.
- **Appel & rythme**, **Game Master** (versions, réglages, essais, texte exact envoyé), **Modes de test** (page nouvelle, `/admin/tests/modes`), **Cinématiques & extraits** (règles, catalogue, Vidéos AVA, import Gumlet).
- Prises d'avance sur l'étape 5 : **Mode d'emploi** (dont « Où est passé… », produit depuis les menus) et **Comparer les environnements** (les écarts d'abord, filtrables).
- Confirmation avant toute synchronisation Notion, analyse IA, import, remise par défaut, publication ou archivage.
- Pendant un enregistrement ou une relecture, la page du nouvel admin n'accepte plus de saisie : la réponse effaçait le texte tapé entre-temps (`HoldPage`, `useHoldPage`).
- `REDONE_PAGES` contient ces sept pages.

### Changed
- La logique des panneaux classiques correspondants passe dans des hooks partagés ; leur aspect et leurs textes ne changent pas.
- Dans le nouvel admin, seuls les champs changés sont enregistrés après relecture : le changement d'une autre personne est gardé, un conflit sur le même champ est montré. Game Master et « Attitude et parole » partagent un seul brouillon.

### Limits
- Rien de publié. Aucune synchronisation, aucun appel payant ni enregistrement réel lancés : tout est vérifié sur des données inventées.

## [Nouvel admin, étape 1 : Diffusion et Cockpit] — 2026-12-24

### Added
- Quatre pages du nouvel admin : **Cockpit** (`/admin/cockpit`, première page : joueurs, temps de réponse, pannes, coût, ce que le joueur aura, « Voix partout », points à regarder), **Accès & invitations**, **Appareils** et **Langues** (Publier, Traduire, Écouter et parler).
- Liste des changements avant → après dans la barre d'enregistrement, avec annulation champ par champ. Composants `SettingField`, `ChangesInBar`, `Spark`, `useConfirm`, `useRead`, `useLevelView`.
- `REDONE_PAGES` contient ces quatre pages : le test d'inventaire devient bloquant pour elles.
- Tests : même objet enregistré que l'admin classique, brouillon d'une autre personne gardé, aucune écriture à l'ouverture, lecture ratée toujours dite.

### Changed
- L'état et l'enregistrement des panneaux Appareils, Langues, Invitations et Mot de passe public passent dans des hooks partagés avec l'admin classique, dont l'aspect ne change pas.
- « Voix partout » relit le budget juste avant d'écrire : l'enveloppe qu'une autre personne vient de changer n'est plus écrasée. Vaut aussi pour l'admin classique.

### Limits
- Rien de publié. La maquette montre une « dépense du jour » et un « objectif 2 s » : ces données n'existent pas, le Cockpit montre le coût total estimé et la médiane sans objectif.

## [Nouvel admin : un seul prompt jusqu'à la fin] — 2026-12-24

### Changed
- `docs/prompt_admin_v2_jusqu_au_bout.md` remplace les prompts par lot : les 20 pages restantes s'enchaînent, sans attendre Romed et Benoît, dont l'avis vient à la fin.

## [Demandes d'information dans Notion] — 2026-12-24

### Changed
- Avis de Romed et Benoît sur le menu du nouvel admin : demandé et rempli dans une page Notion, plus dans un tableau Markdown. Le prompt du lot 3 y lit les réponses.
- `AGENTS.md` : toute information demandée à une personne passe par une page Notion, jamais par un fichier du dépôt.

## [Nouvel admin, harmonisation sur la V4] — 2026-12-23

### Added
- `src/components/adminV2/admin-v2-panels.css` : habillage des 38 panneaux dans le nouvel admin (couleurs, cartes, champs, tableaux, texte jamais sous 13 px).
- Décisions vidéo refaite (`src/pages/admin-v2/decisions/`) : une couleur par thème, une seule échelle, survol, chiffres en tableau, synthèse en barres.
- Festival & places refaite (`src/pages/admin-v2/festival/`) : places, minutes et coût avec jauge, coupe-circuit, stations, puis réglages repliés par sujet.
- Composants `Segments` et `Bars`, jauge dans `Stat`, note dans `Fold`. Tests des deux pages, du dessin des flux et de l'habillage.

### Changed
- La logique de Décisions vidéo, du budget et des places passe dans des hooks partagés avec l'admin classique, dont l'aspect ne change pas. `aria-pressed` ajouté sur cinq groupes de boutons.

### Limits
- Rien de publié. Quatre graphiques de la maquette (minutes et conversations par heure, coût cumulé, historique par poste) attendent leurs données.

## [Nouvel admin, lot 2 : nouveau cadre] — 2026-12-23

### Added
- Nouvel admin (`src/pages/admin-v2/`) : menu de 21 pages, dont 19 montrées, en-tête, recherche ⌘K par nom, ancien nom ou ancien onglet, clair et sombre, tiroir sur tablette. Il monte les 38 panneaux actuels, un seul à la fois. Aucune adresse ne change.
- `src/pages/AdminEntry.tsx` : choix entre les deux admins par `?admin=v2` ou `?admin=classique`, ou par un bouton dans chacun. Choix gardé dans le navigateur, brouillon non enregistré respecté. L'admin actuel reste celui par défaut.
- Tests : `tests/e2e/admin-v2.spec.ts`, menu, aiguillage, recherche, et ouverture qui n'écrit rien, avec contre-épreuve.
- `docs/prompt_reprise_admin_v2_lot_3.md`.

### Changed
- Admin actuel : un bouton « Essayer le nouvel admin ». Une partie de `Admin.tsx` déménage dans `src/components/admin/frame/`, sans changement de comportement.

### Limits
- Rien de publié, aucune page refaite, aucune écriture en base. Défaut déjà présent : l'accès aux deux anciens onglets n'est pas journalisé, alors que l'écran le dit.

## [Nouvel admin, lot 1 : filet et socle] — 2026-12-23

### Added
- `adminSettings.references.test.ts` : fige l'objet que l'admin actuel enregistre pour chacune de ses 31 clés, dans trois situations d'environnement, avec un faux client.
- `src/services/adminSettingsRow.ts` : un seul écrivain pour le futur admin. Il relit, pose les champs changés, enregistre l'objet complet par la fonction de la clé, relit, et signale une valeur bornée. Aucun écran ne l'utilise.
- `src/components/adminV2/` : jetons et composants sous `html[data-admin="v2"]`. Catalogue `/__preview/admin-catalogue`, en développement seulement.
- `adminV2.inventory.test.ts` et `docs/inventaire_elements_admin.json` : la CI échoue si un réglage, un bouton, un champ, un onglet ou une colonne de l'admin actuel manque aux inventaires.
- `docs/prompt_reprise_admin_v2_lot_2.md`.

### Changed
- Plan du nouvel admin : maquette V4 validée, nouveau calendrier, réglages des quatre personnages repoussés après les tests du 29 décembre.

### Limits
- Rien de visible, rien de publié, aucune écriture en base. Sans verrou en base, deux personnes qui enregistrent le même objet dans la même seconde peuvent encore se gêner.

## [Répliques de référence, lot 3 : banc prêt] — 2026-12-23

### Added
- `eval:finalists` : `--examples FICHIER` et les versions `@examples=fixed` et `@examples=chosen` montrent au personnage des répliques de Romed, en mémoire ; le rapport compte les réponses qui en reprennent 5 mots de suite. Tests avec des répliques inventées.
- `docs/eval/conversations_repliques_v1.json` : 26 questions neuves. `docs/eval/repliques_reference_20261223.md` : constats sur les 15 répliques, règle de décision fixée avant l'essai, commandes.

### Changed
- En-tête privé confirmé sur de vrais appels : 0 réponse sans en-tête sur 466, contre 267 sur 1079 avant.

### Limits
- Essai non lancé, aucune dépense : les identifiants du banc manquent sur ce Mac. Aucun changement dans l'app. Aucune réplique dans le dépôt.

## [Nouvel admin, lot 0 : maquette V4 reprise] — 2026-12-23

### Changed
- `docs/maquettes/admin_v4.html` reprise après l'avis d'Ulrich. Un seul interrupteur par personnage. Attitude, vitesse à laquelle il se confie, cadre de l'appel et longueur des réponses passent de Game Master à Personnages. Deux vues de latence : télémétrie interne et PostHog. Tous les écrans redessinés avec leurs boutons, filtres, colonnes, graphiques et messages actuels.
- `docs/inventaire_reglages_admin.md` et `.json` : nouvelle place des réglages déplacés ; clés et valeurs inchangées.
- Plan, prompt du lot 1 et captures mis à jour.

### Added
- `docs/inventaire_fonctions_admin.md` et `.json` : 1 303 fonctions des écrans actuels et leur place, relevées dans le code et comparées par programme à la maquette.
- `docs/plan_mecanique_game_master.md` : ce qui est au personnage, ce qui est au Game Master, et un chantier proposé, sans code.

### Limits
- Aucun changement dans l'app. Valeurs inventées. La comparaison prouve que chaque fonction a sa place, pas son comportement, et ne voit pas un texte faux en trop : d'où deux relectures, code ouvert à côté. Non essayée avec un lecteur d'écran ni sur une vraie tablette.

## [Nouvel admin, lot 0 : maquette V4 et inventaire] — 2026-12-23

### Added
- `docs/maquettes/admin_v4.html` : maquette autonome du nouvel admin, 21 pages dessinées avec les vrais réglages, sombre et claire, trois niveaux d'affichage, recherche, cinq essais guidés. Captures dans `docs/captures/admin_maquette_v4/`.
- `docs/inventaire_reglages_admin.md` et `.json` : 493 réglages (clé, portée, enregistrement, nouvelle place), 401 autres blocs, pièges relevés dans le code.
- `docs/plan_admin_v2.md` et prompt du lot 1. Proposition et audit de Gemini versés tels quels.

### Changed
- Les lots B2 à B7 du chantier B sont remplacés par ce plan ; le prompt B2 est marqué « ne pas lancer ».

### Limits
- Aucun changement dans l'app. Parties et mesures inventées ; valeurs = défauts du code, pas la base. Niveaux d'affichage à valider. Non essayée avec un lecteur d'écran ni sur une vraie tablette.

## [Admin, lot B1 : maquette cliquable] — 2026-12-22

### Added
- `docs/maquettes/admin_lot_b1.html` : maquette autonome de la future admin, sombre et claire (menu par tâche, recherche, « Réglages essentiels », gabarit unique, trois pages refaites, avant/après, destination des 36 onglets, cinq exercices). Captures dans `docs/captures/admin_maquette_lot_b1/`.
- Prompt du lot B2, à lancer seulement après validation.

### Limits
- Aucun changement dans l'app. Valeurs et parties inventées. Pages non refaites montrées en esquisse. Non essayée avec un lecteur d'écran ni sur une vraie tablette.

## [Mise en ligne : fin d'appel et questionnaire] — 2026-12-22

### Changed
- `sync-questionnaire` redéployée, migration `0054_questionnaire_conversation` appliquée, site publié (`e87db869`). Le site contenait déjà le lot « Micro sans friction, lot 2 » et ses textes.

### Limits
- Aucun appel réel ni écoute ; recette à faire.

## [Fin d'appel propre et questionnaire à la bonne session] — 2026-12-22

### Fixed
- `[END_CALL]` n'est plus dit, montré, renvoyé au modèle ni exporté, et ne fait plus échouer le tour. L'appel continue ; une trace technique reste.
- En anglais et en allemand, la phrase de fin des fiches est dite dans la langue de la partie.
- Un questionnaire ouvert depuis une session de moins de 2 phrases est rattaché à la dernière vraie conversation de la même personne et de la même invitation. Migration `20261223010000_questionnaire_conversation.sql` et `sync-questionnaire`.

### Limits
- Rien en ligne : fonction, migration et site attendent l'accord d'Ulrich. Aucun appel réel ni écoute. Phrases anglaise et allemande à valider. Anciennes données inchangées.

## [Répliques de référence, base simplifiée] — 2026-12-22

### Changed
- Notion : une seule base (15 questions de joueurs, réplique de Romed, alternative facultative, case « À synchroniser ») au lieu de deux tables, 12 situations et 3 variantes validées. Plan, reprise du lot 3 et état courant alignés.

### Limits
- Documentation et Notion seulement : l'app ne lit pas cette base. Aucune réplique dans le dépôt, qui est public.

## [Micro sans friction, lot 2] — 2026-12-22

### Changed
- Une fois le micro entendu sur un appareil, l'accueil n'affiche plus rien sur le micro ; autorisation retirée : un clic, sans second test.
- « Commencer » et « Reprendre » attendent un micro qui fonctionne ; « Continuer sans micro » est retiré.
- Mains libres : le micro s'ouvre dès le début de l'appel et le bouton dit « Micro ouvert » ; ce qui est dit pendant le bonjour est ignoré.
- Textes de sonnerie (mains libres) et de confidentialité ; migration `20261223000000_translations_mic_from_start.sql`.

### Fixed
- Micro mis en pause avant la connexion de la reconnaissance : l'enregistreur attend aussi, pour ne pas perdre l'en-tête audio.

### Limits
- Aucun essai sur appareil réel (Safari, iPhone, casque Bluetooth). Site non publié.

## [Publication du 22 décembre] — 2026-12-22

### Changed
- Site publié avec les lots « micro prêt avant l'appel » et « cartons film vu / pas vu » ; migrations de textes 0052 et 0053 appliquées.

### Limits
- Parcours en ligne (derrière le mot de passe d'accès) et appareils réels non essayés.

## [Cartons après « film vu / pas vu »] — 2026-12-22

### Added
- Après la question du film, un carton de mission adapté à la réponse (textes de Romed), lu au rythme du joueur, avec « Continuer » et « Retour ». Il revient aussi après « Revoir la vidéo d'introduction ».
- Migration `20261222234500_translations_film_card.sql` (anglais et allemand, données seulement).

### Limits
- Aucun essai sur appareil réel. Traductions non validées. Site non publié.

## [Micro prêt avant l'appel] — 2026-12-22

### Added
- Accueil : « Autoriser le micro » avant la vidéo, test du niveau, choix du micro (gardé sur l'appareil), « Continuer sans micro ».
- Vérification du micro avant la sonnerie (grille, raccourci, ligne occupée, reprise) : « Réessayer » ou « Retour », sans place réservée.
- Pendant l'appel : message quand le micro ne donne aucun signal pendant 12 s.
- Mesure `mic_state` (navigateur, autorisation, niveau) dans `voice_turn_events`, JSON seulement.
- Migration `20261222230000_translations_mic_setup.sql` (anglais et allemand, données seulement).

### Fixed
- L'ouverture du micro n'échoue plus après 10 s quand la fenêtre d'autorisation du navigateur est encore affichée.

### Limits
- Aucun essai sur appareil réel. Cause du micro non entendu sous Chrome chez Romed non prouvée. Site non publié.

## [Audit technique, lot A3c : quotas anonymes et surface HTTP] — 2026-12-22

### Security
- **I6** : plafonds par adresse (hachée) et globaux sur les fonctions payantes, par fenêtre et par jour ; 300 nouvelles identités anonymes par adresse et par 24 h ; alerte de volume par les alertes de panne. Migration `20261222200000_edge_rate_caps.sql` (additive).
- **I10** : CORS limité aux adresses d'Ava, aux aperçus de ce projet et à `localhost` ; `nosniff`, `no-referrer`, `no-store` ; CORS sur le 504 de `proxy-llm` ; le site public refuse le cadre d'un autre site.
- **I11** : erreurs génériques avec `request_id` sur les fonctions des joueurs (détail au journal) ; tailles de requête, textes TTS, recherche RAG et `voiceId` bornés.

### Limits
- En-têtes HTTP du site non réglables chez Lovable. Jeton signé (G2) reporté. Site non publié.

## [Audit technique, lot A3b : sécurité restante] — 2026-12-22

### Security
- **I5** : la garde des fonctions payantes (`_shared/gameRequestGuard.ts`) est active quand `GAME_SECURITY_ENFORCED` manque ou est inconnu ; seule la valeur `false` l'éteint, et chaque requête servie sans garde est écrite dans le journal. Runbook mis à jour.
- **G2** : `verify-public-access` limite les essais par client (adresse hachée) et au global, attente croissante de 30 s à 15 min (RPC `public_access_attempt`, réservée à `service_role`) ; une rafale ne bloque pas un joueur qui tape le bon mot de passe. Empreinte PBKDF2-SHA256 salée écrite par l'admin ; l'ancienne SHA-256 est remplacée au premier bon mot de passe. Porte : messages « Trop d'essais » et « indisponible ».
- **S3** : `EXECUTE` retiré à `anon` (et `PUBLIC`) sur `pin_current_orchestration_version`, `publish_experience_orchestration_version`, `get_pinned_orchestration_runtime`, `get_character_runtime_readiness[_for_environment]`, `private.has_role`, `private.seed_new_sandbox_environment`.
- Migration `20261222120000_public_access_attempts_and_anon_execute.sql` (additive), à appliquer par Lovable avant le redéploiement.

### Added
- Tests : `src/services/security/*.test.ts`, `src/integration/publicAccessAttempts.integration.test.ts` (PGlite).
- `docs/plan_securite_restante_lot_a3b.md` (cadrage, ordre de mise en ligne, retour arrière) ; prompt du lot suivant.

### Limits
- Jeton signé vérifié par les fonctions payantes non fait (reste de G2). Site non publié.

## [Gamilab STT décâblé] — 2026-12-22

### Removed
- Moteur STT `gamilab` retiré de la façade `src/services/stt` (SDK navigateur, préchargement, réglages, langue) ; un ancien
  choix « gamilab » retombe sur Deepgram. Aucun réglage en base ne le choisissait.

### Security
- **G1** : `proxy-stt-config` ne renvoie plus `GAMILAB_PORTAL_ID` ni la clé `GAMILAB_API_KEY` ; seuls des booléens sortent.
  La clé a été exposée : à changer côté Gamilab et à retirer des secrets Lovable.

### Added
- `docs/gamilab_stt_historique.md` : ce qui a existé (24 mai → 22 décembre 2026), pourquoi décâblé, comment le rebrancher
  sans clé dans le navigateur. Les anciennes mesures de latence « gamilab » restent lisibles.
- `docs/prompt_reprise_securite_restante_lot_a3b.md` : prochain lot (I5, G2, S3), remplace l'ancien prompt A3b centré sur G1.

## [Audit technique, lot A3a : coûts des joueurs anonymes et tables de mesure] — 2026-12-22

### Fixed
- **F1** : la ligne de coût `llm_usage` reçoit un id fait par l'app et n'est plus relue ; un joueur anonyme écrit enfin le coût de ses appels au modèle (avant : 403, 0 ligne en 8 semaines).
- **I4** : le coût vient de la réponse d'OpenRouter (`usage.cost`) dès l'insertion ; plus aucune demande différée pour un joueur ; un admin sans coût dans la réponse fait une seule demande, à +30 s (avant : jusqu'à 3 par appel, pour tous).

### Security
- **G3** : `llm_usage`, `openrouter_cost_error_logs`, `audio_latencies`, `turn_latencies` : un joueur n'écrit que des lignes de sa propre session (< 4 h, même environnement pour les latences), comme `voice_turn_events` ; modification par un joueur retirée ; rôle `anon` sans aucun droit ; TRUNCATE, TRIGGER, REFERENCES retirés à `authenticated` ; champs bornés (`*_bounded_fields`, `NOT VALID`). Migration `20261222090000_measure_tables_owner_only.sql`, appliquée par Lovable (`drizzle/migrations/0049`, commit `1ee75222`).

### Added
- Tests : `src/integration/measureTablesRls.integration.test.ts` (PGlite, état en ligne du 21 décembre puis migration), `src/services/llmUsageTracker.ownSession.test.ts`.
- `docs/plan_couts_et_tables_de_mesure_lot_a3a.md` (cadrage, effets, retour arrière) ; `docs/prompt_reprise_securite_restante_lot_a3b.md`.

### Limits
- Site non publié : le joueur garde l'ancien code jusqu'à la publication Lovable (accord d'Ulrich). Partie anonyme réelle et présence de `usage.cost` non vues (essai de charge d'un joueur à lancer par Ulrich). Calcul d'alertes toujours dans l'insertion (reporté en A4). Mesures de latence d'un joueur sans session (~5 %) plus écrites.

## [Audit technique, lot A2 : essai de charge] — 2026-12-21

### Added
- `scripts/load/` et `npm run load:plan` / `load:run` : joueurs simulés jouant le vrai code d'un tour sur sandbox-ulrich (places, jeton d'écoute, souvenirs, personnage, voix, GM, résumé, télémétrie), coût estimé et confirmé avant chaque palier, arrêt avant 40 $, garde-fou d'environnement. Tests sans réseau : `src/services/loadTestCore.test.ts`.
- `docs/constat_essai_de_charge_lot_a2.md` : paliers 1, 5, 10 et 8 voix + 2 vidéos, verdict « tient à 10 », limite ElevenLabs, défauts F1 et F2.
- `docs/prompt_reprise_couts_et_tables_de_mesure_lot_a3a.md` : prompt du lot A3a.

### Limits
- Aucun correctif. Seule écriture en base : `concurrency_limits` de sandbox-ulrich, remis à l'origine (Station 2 d'Ulrich gardée). Palier 20 non joué.

## [Audit technique, lot A1 : rapport] — 2026-12-21

### Added
- `docs/audit_technique_20261222.md` : rapport d'audit en lecture seule (3 graves, 12 importants, à surveiller), capacité 2 + 18, latence, liste de lots de correction A3 à A6 à cocher.
- `docs/prompt_reprise_essai_de_charge_lot_a2.md` : prompt du lot A2 (essai de charge).

### Limits
- Documentation seulement. État en ligne lu par SELECT et un appel HTTP sans jeton ; aucune écriture, aucun secret lu, aucun correctif.

## [Audit technique et système de design de l'admin, lot 0 : plan] — 2026-12-21

### Added
- `docs/plan_audit_technique_et_design_system_admin.md` : plan en lots. Chantier A : rapport d'audit, essai de charge 2 vidéo + 18 voix, corrections choisies par Ulrich. Chantier B : maquette de l'admin, socle de design, navigation, pages au gabarit, verrou de lint.
- `docs/prompt_reprise_audit_technique_lot_a1.md` : prompt du lot A1 (rapport d'audit, lecture seule).

### Changed
- `docs/plan_admin_lisibilite.md` : son lot 5 renvoie au nouveau plan.

### Limits
- Documentation seulement. Aucun code, aucune donnée, aucun réglage changé. Les constats cités dans le plan viennent d'une lecture du dépôt et restent à confirmer au lot A1.

## [Admin › Diffusion › Langues claire, lot 1] — 2026-12-20

### Changed
- La page Langues suit quatre questions, dans l'ordre : quelles langues sont ouvertes (carte « Langues », une phrase et une ligne d'état « Anglais : sandbox · 336 textes à valider »), une langue peut-elle devenir publique (dépliée), quels textes restent à traduire (quatre sections repliées, état sur la ligne repliée), comment le jeu écoute-t-il et parle-t-il (dépliée). La synchro des lèvres Anam passe en « Expert », repliée.
- « Services par langue » devient « Écoute » : un seul champ visible, « Langue écoutée », vide par défaut, sans exemple grisé, avec l'effet écrit dessous selon la valeur (vide : « Le jeu comprend seulement l'anglais. » ; `multi` : « Le jeu devine la langue du joueur ; il comprend moins bien, surtout en français. »). L'effet est lu de la règle d'écoute elle-même. Service, modèle et dictionnaire dans « Réglages fins de l'écoute » ; « Voix du personnage », « Avatar » et « Par appareil » repliés, avec le nombre de réglages modifiés.
- Textes : mentions de lot retirées (« personnages au lot M4 », « leurs textes arrivent au lot M4 », « avant M1 », alerte « migration du lot M3c » : la table des traductions existe, 1 152 lignes lues le 20 décembre), état de chantier retiré (« en attendant la décision d'Ulrich »), jargon remplacé (STT, TTS, « STT Config », « hérite », « rewrite rules », « LLM » → « IA »), codes de langue retirés des libellés. Les longues explications passent dans l'aide « ? ».

### Added
- `src/services/localeServicesSummary.ts` : effet de « Langue écoutée » et compte des réglages modifiés, pour l'affichage seulement.
- Test de la page : aucun texte visible ne contient « lot M », « STT Config » ni « hérite ».

### Fixed
- Chemin « Admin › Expérience › Langues » corrigé en « Admin › Diffusion › Langues » dans l'entrée « Écoute dans la langue de la session, lot 1 », l'état courant et le constat des fins de phrases.

### Limits
- Aucune donnée changée : mêmes clés, valeurs, URL et identifiants de champs. Recette humaine (Ulrich, puis Romed et Benoît) non faite. Non publié.

## [Écoute dans la langue de la session, lot 1] — 2026-12-20

### Changed
- La reconnaissance vocale écoute la langue de la partie (`fr`, `en` ou `de`), dans l'appel et dans le questionnaire, au lieu de deviner la langue (`multi`). Décision d'Ulrich après les tests de décembre : en français, la détection perdait des mots (87 % retrouvés contre 94 %) et en écrivait certains en arabe ou en hébreu. Le personnage répond toujours dans la langue de la partie ; aucun message de refus.
- Admin › Diffusion › Langues, code STT : vide = langue de la partie ; variante régionale (`en-GB`) gardée ; `multi`, `auto` ou `any` (casse libre) = détection du fournisseur (Deepgram `multi` avec les indices `fr, en, de` et « D'accord ») ; tout autre code ignoré. Texte d'aide et exemple du champ réécrits.

### Limits
- Réglages lus le 20 décembre : code vide partout (prod, sandbox Ulrich, Romed, Benoît, Julien) ; la publication fait donc écouter la langue de la partie partout, production comprise. Aucun réglage modifié. Aucune migration ni Edge Function à redéployer (seul un commentaire de `deepgramDefaults.ts` change).
- Mesure de contrôle au banc non rejouée (banc absent du dépôt, Deepgram inaccessible depuis le fil). Non publié, non essayé en appel réel.

## [Micro ouvert d'office, lot 1] — 2026-12-20

### Changed
- Mains libres : le micro de l'appel s'ouvre seul après l'accueil du personnage, une fois par appel (premier appel, grille, raccourci, rappel). Il attend la fin d'une vidéo ou d'un commentaire. Un joueur qui coupe le micro le garde coupé jusqu'à la fin de l'appel ; un nouvel appel le rouvre. Un échec suit le parcours existant (message, relance par le bouton).
- Micro coupé : « Micro coupé — touche pour parler » (téléphone, tablette) ou « Micro coupé — clique pour parler » (ordinateur), au lieu de « Active le micro, puis parle librement ».

### Added
- `src/services/autoOpenMic.ts` : règle d'ouverture, testée seule.
- Télémétrie : `mic_open` (`auto`, `player`, `rearm`) dans le tour, `trigger` dans `prd4_hands_free_started` et `prd4_mic_start_failed`. Aucune colonne.
- Migration de données `20261220200000_translations_mic_muted.sql` : anglais validé, allemand relu.

### Limits
- Le mains libres est activé en production : la publication y ouvre aussi le micro seul (décision d'Ulrich, 20 décembre). Migration à appliquer par Lovable ; non publié, non essayé en usage réel ni sur un vrai téléphone.

## [Fins de réplique parasites] — 2026-12-20

### Fixed
- Max et Emma ne prononcent plus le mot parasite que le modèle ajoute parfois après la dernière phrase (« …l’approcher. unerquicklich… », « …la retrouver._RGCTX… », « …sans chercher. geschniegelt… », « …sur elle. qa… »). Le filtre du 3 décembre ne retirait qu'un mot collé au point. Il retire maintenant aussi un mot en minuscule après un point et une espace, ou un « mot » avec un tiret bas, s'il termine la réplique. Les répliques en « Je… », « Mais... » et le marqueur `[END_CALL]` restent intacts.
- La réponse sans en-tête privé passe aussi par ce filtre.

### Documentation
- `docs/plan_fins_de_replique_parasites.md` : constat (9 cas sur 3398 réponses, 5 en décembre), chemin vers la voix, vérification sur l'historique réel (9 retirés, 0 réplique légitime touchée).

### Limits
- Actif seulement après publication Lovable ; non écouté.

## [Questionnaires admin : liste nommée, Notion, bugs de session] — 2026-12-20

### Changed
- Admin › Données › Questionnaires › Réponses : chaque ligne porte le nom de la personne (Notion, sinon le nom de testeur, sinon l'e-mail), la date, l'appareil, la langue, le mode, la durée, les répliques, la note et les bugs. NPS, Immersion, Trust et Feedback quittent la liste. Toute la ligne ouvre le détail, plus large.
- Détail : nom, contexte de la session (durée, répliques, mode, temps de réponse, personnages, fin, film, mains libres, erreurs micro), réponses à gauche, bugs de la session à droite.
- Verbatims : seules les étapes avec des mots ; cartes nommées en colonnes ; réponses longues repliées (« Lire la suite ») ; « - » et réponses vides masqués.

### Added
- Edge Function `questionnaire-notion-index` (admin, lecture seule) : lit la base Notion « Questionnaire AVA » à chaque ouverture et à « Rafraîchir ». Notion fait foi : une réponse dont la ligne Notion a été supprimée est masquée, jamais effacée (« Voir aussi les absents de Notion ») ; les lignes Notion sans réponse dans l'app sont listées.
- Bugs de la session, lus dans les traces existantes : pannes (modèle, voix, réplique en échec), replis (avatar, metteur en scène, micro) et répliques lentes. Bouton « Copier pour diagnostic » et lien vers le pipeline des répliques.

### Limits
- Tant que Lovable n'a pas déployé `questionnaire-notion-index`, la page affiche « Notion non lu » et montre toutes les réponses.

## [Appel bloqué par « Cette offre a changé »] — 2026-12-20

### Fixed
- Une phrase dite puis abandonnée (ou une sauvegarde trop lente) pouvait bloquer tout le reste de l'appel : la base avait changé, la page gardait l'ancienne version, et chaque phrase suivante était refusée. La page garde maintenant la version écrite même si le tour est abandonné, et le tour suivant ou la clôture d'appel se rattrapent quand la base porte une écriture de cette page. Une écriture venue d'une autre fenêtre reste refusée.
- Constaté sur l'appel d'Emma du 20 décembre : dixième phrase enregistrée sans réponse, puis refus. La notation des extraits et cinématiques n'écrit pas dans la session.

## [Répliques de référence, lot 1] — 2026-12-20

### Documentation
- `docs/plan_repliques_de_reference.md` : Romed et Ulrich disent des répliques modèles dans une base Notion dédiée ; essai au banc avant tout branchement. Reprise du lot 3 prête. Aucune réplique dans le dépôt, qui est public.
- Comparatif des modèles clos ; son lot 6 est remplacé. Correction du lot 5 notée en ligne (19 décembre, `8e30677b`).

## [Comparatif des modèles pour la parole, lot 5] — 2026-12-19

### Fixed
- En-tête privé oublié par le personnage dans une vraie réponse sur quatre (267 sur 1079) : l'état de la voix était perdu. La requête se termine maintenant par un court rappel de format dès que le personnage a déjà parlé. Au banc : 72 sur 72, contre 40.

### Added
- `docs/eval/entete_prive_20261219.md` : mesure sur les vrais appels, cause, avant et après.
- `eval:finalists --stream` : chronomètre la première phrase ; `modèle@header=none|history` rejoue la requête sans le rappel, ou avec les en-têtes passés.

### Limits
- Publié le 19 décembre ; pas encore mesuré sur de vrais appels. Vérifié avec Luna seulement.

## [Dépendances locales en retard (HeyGen)] — 2026-12-19

### Added
- `npm run check:deps`, au début de `test:quality` : compare les paquets installés à `package-lock.json`, sans réseau, nomme les écarts et la commande à lancer. Il n'installe rien.
- AGENTS.md : `npm ci` dans le checkout canonique après la fusion d'une mise à jour de dépendances.

### Fixed
- Checkout principal : `npm ci` a ramené à la version verrouillée `@heygen/liveavatar-web-sdk` (0.0.19 → 0.0.23), `livekit-client` et `@livekit/protocol` ; `typecheck` y repasse. Aucune version montée, aucun code d'Ava modifié.

## [Comparatif des modèles pour la parole, lot 4] — 2026-12-19

### Added
- `docs/eval/consignes_parole_20261219.md` et `lecture_aveugle_consignes_20261219.json` : trois changements de consignes, 43 réponses notées à l'aveugle par Ulrich.
- `eval:finalists` : `--texts FICHIER` avec `modèle@texts=NOM` rejoue des consignes modifiées en mémoire ; `--conversations FICHIER` joue d'autres conversations.
- `docs/prompt_reprise_dependances_locales.md` : reprise du petit lot sur les dépendances locales en retard (HeyGen).

### Decided
- Nouvelles consignes écartées : 13 réponses mauvaises sur 22, contre 8 sur 21 aujourd'hui. Aucune fiche, aucun réglage modifié.

## [Comparatif des modèles pour la parole, lot 3] — 2026-12-19

### Added
- `docs/eval/comparatif_modeles_20261219.md` : Luna, DeepSeek V4.1 Flash et GPT-6.2 Sol comparés sur qualité, faits, vitesse et prix.
- `docs/eval/lecture_aveugle_20261219.json` : 39 réponses notées à l'aveugle par Ulrich.
- `eval:finalists` : même question répétée, conversations entières, contrôle et relecture des faits, écran de lecture à l'aveugle.
- Bancs : `modèle@temperature=1,host=fireworks` rejoue un réglage ou un hébergeur en mémoire, sans toucher aux réglages d'Ava.

### Decided
- Luna reste en place : égalité à l'aveugle. Les consignes passent avant tout changement de modèle. Haiku 5.5 et Sol écartés.

### Limits
- En-tête privé souvent absent en conversation (Luna 45 sur 108) : mesuré au banc, pas encore sur de vrais appels, non corrigé.

## [Comparatif des modèles pour la parole, lot 2] — 2026-12-19

### Added
- `docs/eval/preselection_modeles_20261219.md` : dix modèles mesurés, deux finalistes (DeepSeek V4.1 Flash, GPT-6.2 Sol) face à Luna.
- `eval:bench --candidate ID` : rejoue les scénarios avec un autre modèle, en mémoire, sans toucher aux réglages.
- `eval:speech-quality` : compare deux par deux les réponses des candidats à celles du témoin.
- `eval:naturalness:calibrate` : contrôle du juge sur les verdicts d'Ulrich et sur les dialogues du film (jamais recopiés).

### Changed
- Juge du naturel : l'hésitation n'est plus une faute, plafonds automatiques retirés (consigne `2026-12-19.2`).

### Fixed
- Bancs qui rejouent un tour : l'attente sous la limite de débit ne compte plus dans le temps de réponse du personnage.

### Limits
- Le juge manque son contrôle sur le film (68 % pour 70 %) : indice seulement. Les faits et les conversations entières restent à mesurer (lot 3).

## [Alertes de panne festival, production allumée] — 2026-12-19

- Accord d'Ulrich : alertes allumées en production, mêmes seuils que les sandbox. Fin de la mise en service du lot 1.
- Migration du message de fin en ligne (`0047`). Suite : surveillance extérieure du site et de la base (lot 2).

## [Alertes de panne festival, gravité du message de fin] — 2026-12-19

- Le message de fin comptait aussi les appels démarrés après la panne : il pouvait annoncer une gravité plus basse que le message de
  début. Migration `20261219190000_incident_context_close_calls.sql`, à mettre en ligne avec l'accord d'Ulrich.
- Messages détaillés en ligne (`0046`). Deuxième panne simulée sur sandbox-ulrich : message clair, prompt copié en entier, une fin,
  aucune répétition. Lignes d'essai effacées.

## [Alertes de panne festival, messages qui disent quoi faire] — 2026-12-19

Demande d'Ulrich : un message qui annonce seulement la panne ne permet pas d'agir.

- Chaque message donne la gravité de 1 à 5, ce que vit le joueur, l'action à faire avec le lien, la cause probable, les faits et un
  prompt de debug autonome, copiable d'un toucher.
- Analyse par règles fixes, sans appel à un modèle : gratuite, et elle marche quand le modèle est en panne.
- La mémoire et le choix des images ont leur propre alerte (gravité 2), séparée de la parole du personnage.
- Erreurs citées nettoyées : ni clé, ni adresse, ni compte. Mise en page refusée par Telegram : renvoi en texte simple.
- Migration `20261219180000_incident_alert_context.sql` et fonction `incident-alerts` : à mettre en ligne avec l'accord d'Ulrich.
- Panne simulée du jour sur sandbox-ulrich : un début, aucune répétition, une fin. Lignes d'essai effacées.

## [Comparatif des modèles pour la parole, lot 1] — 2026-12-19

### Added
- `src/services/conversationVariety.ts` : redites dans l'appel et d'un appel à l'autre, proximité des voix de Max et Emma, formules
  « IA » de la Bible. `eval:tics` les mesure en mode « appels » (`--envs all`, `--locale`, rapport `docs/eval/variete_<date>_appels.md`).
- `eval:naturalness` : juge du naturel sur la conversation entière, quatre notes sur 5, et feuille de contrôle de dix répliques.
- `proxy-llm` : `frequency_penalty` et `presence_penalty` facultatives, bornées à [-2, 2] ; modèles `meta/` autorisés.
- Huit candidats ajoutés au banc `eval:llm-latency`, liste `SPEECH_COMPARISON_CANDIDATE_IDS`.

### Changed
- Mistral 5 : `temperature` et `top_p` ne sont plus envoyés (refusés par le fournisseur). Les appels d'Ava gardent le même payload.
- `eval:tics` ne compte plus que les appels en français par défaut (`--locale all` pour tous).

### Limits
- `proxy-llm` redéployé et vérifié le 19 décembre. Mistral 5 refuse aussi les pénalités ; six autres candidats les acceptent, effet non mesuré.
- Le juge donne presque toujours 2 sur 5 ; d'accord avec Ulrich sur 8 répliques sur 10, à étalonner avant de classer des modèles.

## [Alertes de panne festival, sans minuterie] — 2026-12-19

### Changed
- La base vérifie les pannes quand un appel écrit une erreur, plus chaque minute : aucun passage à vide, donc aucun coût de surveillance.
- Le message de fin part au premier appel qui remarche après 5 minutes sans erreur.
- `incident-alerts` fait trois essais quand Telegram ne répond pas.

### Removed
- `20261219120100_incident_alerts_schedule.sql`, jamais appliquée : Lovable facture chaque passage d'une tâche programmée.

### Limits
- À appliquer : `20261219170000_incident_alerts_on_event.sql`, la fonction à redéployer, la publication.

## [Comparatif des modèles pour la parole, lot 0] — 2026-12-19

### Added
- `docs/plan_comparatif_modeles_personnages.md` : batterie en cinq lots pour choisir le modèle et les réglages de Max et
  Emma (variété, naturel, faits, vitesse, prix), dix candidats du catalogue OpenRouter du 19 décembre.
- `docs/prompt_reprise_comparatif_modeles_lot_1.md`.

### Limits
- Aucun code, aucune mesure. Luna ignore la température ; les pénalités de répétition ne passent pas encore par `proxy-llm`.

## [Alertes de panne festival, lot 1] — 2026-12-19

### Added
- Message Telegram au début et à la fin d'une panne : service (modèle, limite de requêtes, voix, transcription), personnage muet, vidéo
  coupée. Détection chaque minute dans la base, envoi par la nouvelle Edge Function `incident-alerts`.
- Admin › Qualité › Alertes : interrupteur et seuils par environnement, message d'essai, dernières pannes, avertissement si la
  surveillance ne tourne pas. Éteint partout par défaut.
- Les erreurs de transcription et les pertes de vidéo laissent une trace datée dans `voice_error_events`.

### Limits
- À mettre en service : deux migrations, la fonction, deux secrets Telegram, la publication, l'allumage.
- Une panne totale de Lovable reste invisible : surveillance extérieure prévue dans un autre lot.

## [Cinématiques, comparatif de modèles sur l'image 278, manche 1] — 2026-12-18

### Added
- Rapport `docs/eval/cinematiques_278_comparatif_modeles_20261218.md` : 10 modèles vidéo Runway sur l'image 278, même
  prompt, grille de lecture sur 12 points, boucle et son mesurés, leçons pour le prompt et manche 2 proposée.
- Plan de batterie : section « Fait : comparatif de modèles sur l'image 278 ».

### Limits
- Aucun code applicatif. Tous les essais restent « À juger » dans Notion.

## [Questionnaire contextuel, lot 1] — 2026-12-18

### Added
- Questions sur les vidéos réellement vues, extraits et cinématiques, à l'étape « Immersion et émotion ». Curseur de 0 à 4 par
  environnement, 1 par défaut. Les vidéos les plus douteuses d'abord ; à partir de 2, une ou deux qui semblent avoir marché.
- Textes en français, anglais, allemand et espagnol, sans titre ni élément de l'histoire.
- `dimensions.immersion.video_questions` garde la question posée, la réponse, la vidéo et la raison du choix.

### Changed
- La première question vidéo prend la place de la relance d'immersion. Les questions générales de l'onglet sur les vidéos laissent
  la place aux questions adaptées.

### Fixed
- Aucune vidéo vue : plus aucune question sur les vidéos, ni de la liste de l'onglet, ni du modèle.

### Limits
- Les notes des appels passés ne servent pas au choix : elles sont réservées aux admins.

## [L'image suit le moment raconté, lot 4] — 2026-12-18

### Added
- Mode test : une cinématique ou un extrait resté sans note se note après coup, une fois la vidéo finie. La dernière vidéo vient
  d'abord, puis les précédentes ; « × » l'écarte. La note porte les phrases du tour de la vidéo, et la marque `late`.
- Réglage « Film pas vu : les extraits d'abord » (`UNSEEN_BALANCE`, par environnement, éteint partout) : nombre de cinématiques
  d'avance permises sur les extraits (1) et tours à laisser après toute vidéo, extrait compris (2).
- Admin, retours cinématiques, « Analyse » : liste « Moments racontés sans image », triée par nombre de tours, copiable en
  Markdown ou en CSV. Lecture seule, seul le titre du souvenir est montré.

### Changed
- Un commentaire dicté pendant un extrait du film est rattaché à cet extrait. Avant, il partait en « il en manquait une ici ».

### Limits
- Le nouveau réglage retire des cinématiques ; il n'ajoute pas d'extraits. Leur nombre dépend de leur propre écart et des extraits
  disponibles.
- Une vidéo non notée au moment de raccrocher ne se note plus dans l'appel ; l'admin le permet.

## [L'image suit le moment raconté, lot 3] — 2026-12-17

### Added
- Mode test : un extrait du film se note de 0 à 5 pendant sa lecture, comme une cinématique. L'admin compte les extraits à part ;
  leur moyenne ne se mélange pas à celle des cinématiques. Lecture de l'extrait et conversation inchangées.
- `toldMomentReplay.ts --proposals` : rejoue chaque réplique avec les fiches d'aujourd'hui, les fiches complétées, et un témoin.
- 46 phrases proposées pour les vidéos sans texte (`docs/propositions_textes_videos.md`), rien écrit dans Notion.

### Limits
- Rejeu : les phrases n'apportent rien de mesurable (vidéo changée 30 fois sur 114, 20 fois pour le témoin) et font perdre un
  extrait sur un tour. Les tours sans image viennent surtout de moments qui n'ont aucune vidéo.

## [L'image suit le moment raconté, lot 2] — 2026-12-17

### Changed
- Réglage allumé : quand le personnage raconte un moment qui n'a ni extrait ni cinématique à montrer, aucune image générale ne
  vient, ambiance comprise. Si rien n'est raconté, les images générales gardent leurs règles. Réglage éteint : rien ne change.
- Si le moment n'est pas reconnu (doute, réponse trop lente, erreur), aucune image générale non plus.

### Fixed
- Un moment bien reconnu n'est plus rejeté parce que le modèle a sauté des mots dans sa citation. Une citation inventée ou
  modifiée reste refusée ; elle est maintenant écrite dans le journal des décisions vidéo.

### Limits
- Rejeu sur 86 notes, lot 1 → lot 2 : mauvaises vidéos gardées 8 → 1, mais bonnes 17 → 9 et tours sans image 12 → 48. Qualité à
  juger sur un nouvel appel réel noté.

## [L'image suit le moment raconté, lot 1] — 2026-12-17

### Added
- Réglage « L'image suit le moment raconté », par environnement, **éteint par défaut**. Extraits et cinématiques suivent le moment
  que le personnage raconte : extrait d'abord (film pas vu), sinon cinématique du moment, sinon aucune vidéo d'un moment
  précis. Un mot commun ne décide plus. Les ambiances gardent leurs règles.
- Un extrait choisi pendant une cinématique attend sa fin au lieu d'être perdu ; il est rendu si le joueur parle avant.
- Journal des décisions vidéo : le moment reconnu, le temps de réponse et l'attente de l'extrait.

### Limits
- Rejeu sur 81 notes : 17 mauvaises vidéos sur 23 écartées, mais 30 bonnes sur 44 aussi. Qualité à juger sur un appel réel noté.
- 46 des 53 vidéos reliées à un souvenir n'ont aucun texte écrit dans Notion : le modèle reconnaît moins bien leur moment.

## [Mesure des souvenirs, constat sur les images] — 2026-12-17

### Added
- Deux bancs hors appel : `ragTiming.ts` (temps de la recherche de souvenirs) et `toldMomentReplay.ts` (quel moment la réplique
  raconte, comparé aux notes des vidéos). Aucun changement dans le jeu.

### Docs
- Lot 6 confirmé sur un appel réel ; lenteurs de Voyage hors de notre code.
- Constat : extraits trop rares et cinématiques hors sujet, `docs/constat_moment_raconte_images_20261217.md`. Piste à valider.

## [Souvenirs prêts plus tôt après une pause] — 2026-12-17

### Changed
- Quand le joueur fait une pause puis continue, la recherche anticipée des souvenirs repart sur la phrase complète ; avant,
  elle attendait la fin du tour. Au banc (voix de synthèse), souvenirs prêts 0,70 → 0,46 s après la décision pour ces phrases.

### Limits
- Aucun changement pour les phrases dites sans pause. Durée du silence, interruption et demande à 480 ms inchangées.
- Gain à confirmer sur un appel réel : `docs/audit_latence_2026-12-10.md`, lot 6.

## [Préparer la nouvelle adresse publique] — 2026-12-17

### Changed
- Le mot de passe d'entrée et les invitations acceptent `www.experience.ou-est-ava.com` et `experience.ou-est-ava.com`, en
  plus de l'adresse actuelle. Une seule liste pour les trois fonctions serveur.

### Limits
- Sans effet avant le redéploiement des trois fonctions. Domaine, DNS et redirection restent à faire :
  `docs/plan_changement_adresse_publique.md`.

## [« D'accord » mal compris] — 2026-12-17

### Fixed
- « D'accord » dit seul ou en début de phrase n'est plus si souvent pris pour de l'anglais ou du persan : le mot est donné
  en indice à Deepgram quand toutes les langues sont écoutées (5 → 16 sur 24 au banc, voix de synthèse).

### Changed
- « Louise » entre dans la liste de mots par défaut. La liste enregistrée en ligne (Admin › STT) prime et reste à compléter.

### Limits
- « Ouais » dit seul reste souvent mal compris ; l'indice a été essayé et écarté, il abîmait « Oui ».

## [Derniers mots du joueur perdus ou reportés] — 2026-12-16

### Fixed
- Dernier mot court perdu après une petite pause : la demande de phrase à Deepgram, qui sert à chercher les souvenirs en
  avance, part après 480 ms de silence au lieu de 200 et ne coupe plus la phrase du joueur.
- Un mot déjà affiché ne disparaît plus quand la réponse finale de Deepgram ne fait que raccourcir la phrase.
- La fin d'une phrase, même d'un seul mot, revient à sa phrase tant que rien de la réponse n'a été entendu.
- Un mot dit pendant que le personnage parlait n'est plus collé devant la phrase suivante, plus de 2,5 s après.

### Limits
- La réponse peut commencer environ 0,25 s plus tard. Durée du silence et réglages d'interruption inchangés.
- Mesure sur voix de synthèse : `docs/constat_fins_de_phrases_coupees.md`.

## [Comprendre toutes les langues, parler pendant les cinématiques] — 2026-12-16

### Changed
- Le joueur parle la langue qu'il veut dans toutes les parties : Deepgram écoute en `multi` avec les indices `fr, en, de`.
  Remplace le verrou de la reconnaissance livré le même jour (ci-dessous). La voix et la réponse restent dans la langue
  choisie à l'accueil, figée au clic sur « Commencer ».
- La consigne de langue de réponse est donnée aussi en français : le personnage comprend toute langue et répond en français,
  même si on lui demande d'en changer. Aucune fiche Notion modifiée.
- Admin › Langues : le code de langue vide veut dire « toutes les langues » ; `fr` ou `en-GB` limite l'écoute.

### Added
- Pendant une cinématique superposée : un point vert et « À l'écoute » / « Clique pour parler » dès que le personnage s'est tu,
  puis les mots du joueur affichés au fur et à mesure, sur ordinateur et téléphone.

### Removed
- Message « Cette partie se joue en… » et événement `prd4_language_lock_shown`.

### Limits
- Écouter toutes les langues abîme les petits mots français du début (« Ouais », « D'accord ») :
  `docs/constat_fins_de_phrases_coupees.md`.

## [Langue de la partie verrouillée] — 2026-12-16

### Changed
- La langue choisie à l'accueil est suivie à l'aveugle par la reconnaissance vocale et la voix, dans toutes les langues et
  tous les environnements. Le français n'est plus envoyé à Deepgram en détection automatique (`multi`), Inworld ne reçoit
  plus `AUTO`. `multi`, `auto` ou le code d'une autre langue dans un réglage sont ignorés ; `en-GB` reste possible.
- Admin : le champ « language » disparaît des réglages STT ; textes de « Langues » et de « TTS Config » à jour.

### Added
- Message à l'écran quand le joueur parle une autre langue : la partie garde la sienne, le personnage ne comprend pas, il
  faut recommencer ; un bouton par autre langue ouverte. La phrase n'est pas envoyée au personnage. Événement
  `prd4_language_lock_shown`.

### Limits
- En partie anglaise, une autre langue est souvent transcrite en mots anglais : le message sort rarement.

## [Campagne : relevé des défauts, lot 3, et fins de phrases coupées] — 2026-12-16

### Added
- `docs/constat_fins_de_phrases_coupees.md` : pourquoi les derniers mots du joueur manquent ou arrivent au tour suivant
  (langue devinée au lieu du français, tour clos pendant une pause), essai contrôlé et correction proposée.
- Reprises : fins de phrases lot 1, campagne lot 4.

### Changed
- `docs/eval/campagne_decembre_defauts.md` : deux nouveaux appels (`94ba33ff`, `86bdaa75`), tableaux cumulés, relecture des
  signaux du juge, limites en anglais, lecture provisoire.
- `docs/plan_banc_conversation.md` : résultat du relevé lot 3.

### Unchanged
- Aucun code, réglage, migration ni publication. Juge des faits : 0,480 $ réels.

## [Plus de bloc noir sur le personnage en vidéo] — 2026-12-16

### Fixed
- Essai du 16 décembre (Max, Tavus, `sandbox-ulrich`) : un bloc noir couvrait Max au début de l'appel, la pièce restant
  visible de chaque côté. L'écran d'appel examine désormais les images reçues (environ 5 fois par seconde) : une image au
  centre noir n'est plus montrée, le portrait (ou la dernière bonne image) reste affiché jusqu'à une image saine.
  L'origine probable est l'image envoyée par le fournisseur ; elle n'a pas été reproduite.
- Mains libres : « Active le micro, puis parle librement » ne se colle plus à « Max répond… » / « Max réfléchit… ».

## [Vidéo à chaque appel d'une partie, quota de l'équipe] — 2026-12-15

### Changed
- Le 2e appel d'une même partie, et les suivants, ouvrent la vidéo du personnage appelé, par la même règle que le premier.
  La salle précédente est fermée avant, par le navigateur puis par le serveur ; si elle ne se ferme pas, l'appel part en
  voix. Le changement de personnage pendant un appel reste en voix.
- Démarrages vidéo par 10 minutes : 30 pour un membre de l'équipe, 3 pour un joueur (inchangé). Fermer une salle n'est
  plus limité à 12 fois par 10 minutes, mais 120 : migration `20261215230000_team_avatar_start_quota.sql`.
- Comparer les environnements : textes des deux règles, et liste des appels de chaque partie.

### Added
- Un événement `call_video` par appel : la raison du premier appel n'est plus écrasée par celle du deuxième.

### Fixed
- Raccrocher pendant la connexion ne laisse plus de salle ouverte (HeyGen, LemonSlice, Anam, Nuance).
- Une place libérée en retard ne libère plus celle de l'appel suivant.

À faire par Lovable avec l'accord d'Ulrich : migration et redéploiement de `streaming-avatar-session`.
[Plan](docs/plan_video_2e_appel.md).

## [Comparer les environnements : pourquoi la vidéo ne sort pas] — 2026-12-15

### Added
- Diffusion › Comparer les environnements, **« La vidéo sort-elle ? »** : par environnement, les réglages qui coupent la
  vidéo (règle de l'appel `resolveCallVideo`, identifiants centraux, limites de places, Festival) avec un lien vers
  l'onglet à corriger, puis les 8 dernières parties avec la raison en français et quoi faire.
- **« Qui ne suit pas la sandbox d'Ulrich ? »** : les écarts vus par le joueur en phrases (valeur d'Ulrich, valeur de
  l'environnement, effet), les autres champs comptés par groupe.

### Changed
- La référence est `sandbox-ulrich` **lue en direct**, et non plus le fichier figé du 8 décembre (gardé dans
  `docs/reference_environnements/` comme archive). Les anciennes copies d'identifiants d'avatar dans les lignes sandbox,
  ignorées par l'appel, ne comptent plus comme des écarts. Les tableaux complets sont repliés en bas.

### Found, not changed
- Sandbox de Benoît : ses réglages de Max sont bons. Deux règles du code envoient l'appel en voix, partout : le 2e appel
  d'une même partie (`grid_call`) et plus de 3 démarrages vidéo par 10 minutes et par compte.
  Correction : `docs/prompt_reprise_video_2e_appel.md`.

## [Tavus : upload de vidéo en évidence] — 2026-12-15

### Fixed
- Personnages › Identifiants : le bloc **« Entraîner un nouveau personnage vidéo (Tavus) »** (téléverser une vidéo ou
  coller une URL, lancer l'entraînement Phoenix-4.5 après confirmation, suivre les Faces, les attribuer) n'est plus
  replié en bas de l'écran : il est ouvert et placé juste sous l'en-tête. Il avait disparu de Streaming Avatar Config au
  lot « identifiants centraux » (#539) et restait caché dans un volet. Aucune migration, aucun Edge à redéployer.

## [Soleure : vue « Festival », budget et mesure (lot 2)] — 2026-12-15

### Added
- Back-office **Diffusion › Festival** : places en direct (bail expiré exclu), conversations vidéo et voix, refus, passages
  de vidéo en voix, minutes vidéo, crédits voix, coût du modèle et minutes de transcription, par jour (heure de Zurich) et
  en cumul ; coût estimé face à une enveloppe saisie, alertes à 50, 80 et 100 % ; export CSV pour le bilan.
- Garde vidéo, décidée par le serveur dans `acquire_conversation_seat` : « Voix partout », plafond de minutes vidéo par
  jour, ou 100 % de l'enveloppe → les nouveaux appels partent en voix, limites de places allumées ou non.
- Mesure : `src/services/usageMeter.ts` envoie toutes les 15 s la durée de chaque flux vidéo et Deepgram
  (`report_conversation_usage`, bornée à la durée de la session).
- Migration `20261215160000_festival_budget.sql` : table privée `conversation_usage`, fonctions `private.festival_*`,
  `admin_festival_report`. Réglage `festival_budget`, propre à chaque environnement.
- Plan `docs/plan_soleure_budget_mesure.md`, prompt `docs/prompt_reprise_soleure_lot_3.md`.

### Unchanged
- Sans réglage, aucun appel ne change. Une conversation en cours n'est jamais coupée. Une panne du calcul laisse partir
  l'appel. Aucune Edge Function modifiée ; aucun réglage de production écrit.

## [Personnages : identifiants centraux par service, lot 1] — 2026-12-15

### Added
- Écran **Personnages › Identifiants** : une ligne par personnage du registre (Max, Emma, Ava, Léo) avec, repliés, ses
  identifiants **par service vidéo** (Tavus Face, Anam avatar + voix, HeyGen avatar + voix, LemonSlice agent ou image,
  Nuance persona) et **par fournisseur de voix** (Gradium, Fish, ElevenLabs, Inworld, Cartesia). Un état par ligne
  (« ✓ complet » ou « ⚠ manque : … »), une seule sauvegarde, entraîneur de Face Tavus repris pour attribuer un Face sans
  le copier. Les identifiants valent pour **tous les environnements, production comprise** (ligne production de
  `ava_streaming_avatar_settings.characterIds` et de `ava_tts_character_voices`).
- Garde de publication : `readiness()` (déplacée dans `characterReadiness.ts`) compte « Avatar vidéo » (service choisi avec
  ses identifiants, ou « Pas de vidéo » explicite) et « Voix du fournisseur » (présente dans le catalogue partagé). Dans
  Orchestration, un personnage inactif ne s'active pas tant qu'un contrôle manque ; la ligne dit quoi.

### Changed
- Le **service vidéo** de chaque personnage redevient propre à chaque environnement (Romed essaie Anam, la production
  reste sur Tavus), mais il pointe sur les identifiants centraux : ils ne se saisissent plus nulle part ailleurs
  (Réglages personnages et Streaming Avatar Config les affichent en lecture seule). Corrige la partie « service vidéo
  commun » du lot précédent.
- Les voix du catalogue sont communes (ligne production lue par tous ; une ligne sandbox est ignorée) ; le jeu lit la voix du
  fournisseur de son profil dans ce catalogue, avec la copie du profil en repli.
- Toutes les listes de personnages (voix, blocs Tavus) dérivent du registre `AVA_CHARACTER_REGISTRY`.
- Ancien panneau « Voix des personnages » de Technique › Configuration TTS retiré (remplacé par un lien).

### Migration de lecture (sans SQL)
- Une ligne sans `characterIds` est lue depuis ses anciens emplacements (lien du service choisi, Face de `tavus.characters`) ;
  le premier enregistrement écrit `characterIds` et retire les copies.

## [Avatars : un seul choix par personnage, pour tous les environnements] — 2026-12-15

### Changed
- Face / PAL / Avatar / Agent / Persona / voix et service vidéo de chaque personnage (`characterLinks`) se lisent dans la
  ligne **production** de `ava_streaming_avatar_settings`, pour tous les environnements ; une ligne sandbox ne les
  porte plus (ignorés à la lecture, retirés à l'enregistrement). Enregistrer depuis une sandbox écrit l'identité en
  production. Délais, qualité, émotions, langues et fournisseur général restent propres à chaque environnement.
  `avatarIdentity.ts` + tests ; bandeau dans Streaming Avatar Config.
- Constat avant changement : production et Julien jouaient Max avec `rf2b29dd86d7`, Ulrich/Romed/Benoît avec `r543586120d6`.

## [Soleure : écran « ligne occupée » avec attente estimée] — 2026-12-15

### Added
- `LineBusyScreen` (phase `line_busy`) remplace la notification rouge quand toutes les places sont prises : portrait,
  « Max est déjà en ligne », compte à rebours, rappel que la place n'est pas réservée. Dès qu'une ligne se libère,
  l'écran propose « Appeler Max ». Pas de file d'attente. 11 textes `busy.*` au catalogue (à traduire).
- Migration `20261215100000_conversation_line_status.sql` : attente estimée (la plus ancienne conversation voix + durée
  de l'expérience) et `conversation_line_status`, lecture seule, interrogée toutes les 8 s par l'écran.

### Fixed
- Un second appel dans la même expérience (raccrocher, puis appeler un autre personnage) ne reprenait pas de place et
  échappait à la limite. Il en redemande une ; la place rendue est réutilisée.

## [HeyGen LiveAvatar : SDK 0.0.23 avant Chrome 160] — 2026-12-15

### Changed
- `@heygen/liveavatar-web-sdk` 0.0.19 → 0.0.23. HeyGen demande cette version (au plus tard le 5 janvier 2027) : Chrome 160
  change le traitement des pistes WebRTC, et le SDK 0.0.21 ou plus ancien peut laisser l'avatar sans image ni son.
  Le SDK embarque `livekit-client` 2.26.3 (avant 2.15.7) ; la copie propre de `@nuancelabs/js-sdk` disparaît, Nuance
  utilise la même.
- `providers/heygen.ts` : `voiceChat: { autoStart: false, defaultMuted: true }`. La session ne demande plus du tout le
  micro (il reste réservé au STT d'Ava) ; `defaultMuted` reste en seconde garde.

## [Tavus : seulement les Faces créés par le compte] — 2026-12-15

### Fixed
- Back-office, Streaming Avatar Config, bloc Tavus : la liste des Faces ne montre plus les avatars de stock de Tavus,
  seulement ceux créés par le compte. La sonde `tavus-catalog` de `streaming-avatar-session` demande
  `face_type=user` (100 au plus) ; avant, elle lisait les 25 premiers Faces, tous de stock, et les Faces de Max
  n'apparaissaient pas. Edge Function à redéployer.

## [Soleure : places simultanées et stations vidéo (lot 1)] — 2026-12-14

### Added
- Migration `20261214120000_conversation_seats.sql` : tables privées `conversation_seats` (une place par session,
  bail) et `conversation_admissions` (chaque décision, refus compris) ; fonctions `acquire_conversation_seat`,
  `heartbeat_conversation_seat`, `release_conversation_seat`, `admin_conversation_occupancy`. Décision atomique par
  environnement : vidéo pour une station déclarée s'il reste une place vidéo, sinon voix, sinon « occupé ».
- `src/services/conversationSeats.ts` : réglage `concurrency_limits` (admins seulement), code de station
  (`?station=CODE`, gardé par la tablette, empreinte SHA-256 en base), place tenue par un battement de 20 s.
- Back-office, Conversation › Orchestration : panneau « Places simultanées et stations vidéo » (activer, places,
  bail, démarrages par station, stations et liens, occupation en direct, décisions du jour).
- Textes joueur `notice.characterBusyTitle` (« La ligne de {name} est occupée ») et `notice.characterBusyText`.
- Plan `docs/plan_soleure_places_stations.md`, prompt `docs/prompt_reprise_soleure_lot_2.md`.

### Changed
- `consume_game_rate_limit` : quand les limites sont actives, `streaming-avatar-start` exige une place vidéo et donne
  aux stations leur propre quota (30 par 10 min par défaut, 3 pour les autres). Reste de la fonction inchangé.
- `src/pages/IndexPRD4.tsx` : la place est demandée après la création de la session ; voix accordée → appel en voix
  (raison `seat_voice`) ; rien d'accordé → session close `seats_full`, message « occupé », retour au choix. La place
  est rendue à chaque fin ou remise à zéro d'appel.

### Unchanged
- Limites désactivées par défaut : sans réglage, aucun appel ne change. Une fonction SQL absente ou en erreur laisse
  l'appel partir comme avant. Aucune Edge Function modifiée ; aucun réglage de production écrit.

## [Latence : silence compté depuis la fin réelle de la voix (lot 4)] — 2026-12-14

### Added
- Réglage `VOICE_HANDS_FREE.endOfSpeechFrom` (`words` par défaut, `voice`) et règle unique de fin de tour
  `endOfTurnStep` dans `src/services/handsFreeVoice.ts`. Sur `voice`, le silence se compte depuis la fin réelle de la
  voix (détecteur local) ; une pause plus courte ne lance jamais le tour ; repli sur `words` sans détecteur ou sans
  voix entendue derrière les derniers mots ; garde de 4 s contre le bruit conservée.
- Télémétrie `end_of_speech = { from, needed_ms, forced }` dans `voice_turn_events` (JSON, sans migration).
- Admin, réglages de test mains libres : « Silence compté depuis » ; ligne dans la comparaison d'environnements.

### Changed
- `src/pages/IndexPRD4.tsx` : la décision de fin de tour passe par `endOfTurnStep` ; comportement identique tant que le
  réglage est absent.
- `docs/audit_latence_2026-12-10.md` : mesure réelle des lots 2 et 3 (appel `05587ec8`, premier son médian 2,17 s
  après la décision), section « Lot 4 ».
- Nouveau prompt `docs/prompt_reprise_latence_audit_lot_5.md`.

### Unchanged
- Interruption, passage de personnage, cinématiques, continuation d'un bloc de parole, post-tour du Game Master.
  Aucun réglage de production, aucune migration.

## [Latence : quota à côté du fournisseur, recherche côté serveur (lot 3)] — 2026-12-14

### Changed
- `proxy-llm`, `proxy-tts`, `query-rag` : le contrôle de quota part en même temps que l'appel à OpenRouter,
  ElevenLabs ou Voyage (vecteur). Rien ne sort avant l'accord du quota ; un refus coupe l'appel, abandonne ce qui a
  été reçu et rend le refus (429/401/503) comme avant, avant toute autre réponse. Recherche de coût, mode diagnostic
  et liste des modèles de voix restent en série.
- `query-rag` : un seul client par processus, profil de recherche gardé 2 minutes (jamais en cas d'échec), délais
  maximaux sur Voyage (vecteur 4,4 s, reclassement 4,8 s après l'arrivée, sous le budget de 5 s des appelants) avec
  les replis d'aujourd'hui.
- `docs/audit_latence_2026-12-10.md` : mesure du lot 2 (pas d'appel valable), section « Lot 3 ».
- `docs/prompt_reprise_latence_conversationnelle_lot_5.md` : réécrit pour le lot 4 de l'audit (silence de fin de
  parole, B1).

### Added
- `supabase/functions/_shared/quotaOverlap.ts`, `supabase/functions/_shared/ragServerTiming.ts`,
  `src/services/quotaOverlap.test.ts`.

### Unchanged
- Aucune migration, aucun réglage, prompt, modèle ni code client du tour. Mêmes souvenirs à texte égal. Coût du
  modèle relevé comme avant. Contrepartie acceptée : sur un refus, l'appel payant déjà parti depuis environ 55 ms
  est coupé ; une ligne `[quota-overlap]` le signale dans les journaux.

## [Latence : écriture de l'état de passage en parallèle (lot 2)] — 2026-12-14

### Changed
- `src/pages/IndexPRD4.tsx` : au début d'un tour, la propre écriture de l'état de passage part en parallèle de
  l'appel au modèle. L'écriture précédente et la lecture restent attendues avant (ordre des écritures inchangé).
  Toute livraison (phrases diffusées, réponse en bloc, reçus, transfert) attend que l'écriture ait réussi ; un refus
  ou un échec arrête le tour (`handoff-write-failed`) sans rien faire entendre.
- Télémétrie : `pre_turn_handoff_wait` couvre l'attente avant le modèle ; `pre_turn_handoff_own_write` est mesuré à
  part ; nouveau segment `pre_turn_handoff_delivery_hold`.
- `docs/audit_latence_2026-12-10.md`, `docs/etat_courant.md` : section « Lot 2 ».

### Added
- `src/services/handoffDeliveryGate.ts` et son test.
- `docs/prompt_reprise_latence_audit_lot_3.md`.

### Unchanged
- Aucune Edge Function, migration, réglage ni publication. Contenu de l'état de passage, prompt et souvenirs
  inchangés ; post-tour du Game Master et décision de fin de tour (`handsFreeVoice.ts`) inchangés.

## [Latence : cause du ralentissement du 11 décembre (lot 1f)] — 2026-12-14

### Changed
- `docs/audit_latence_2026-12-10.md` : appel local `378d5fdf` sur `origin/main` (lot 1d compris), à écarter des
  mesures. Tous les allers-retours du navigateur reviennent aux valeurs d'avant le 11 décembre : le lot 1d est hors de
  cause, rien à corriger dans le code. Aucun banc côté serveur pendant les appels lents ; cause probable : connexion ou
  navigateur occupés pendant les appels des 12-13 décembre. Conseil pour les appels de mesure.
- `docs/prompt_reprise_latence_audit_lot_2.md` : état au 14 décembre.

### Unchanged
- Aucun code, réglage, migration ni publication. Lecture seule de la base via Lovable.

## [Latence : mesure du lot 1d (lot 1e)] — 2026-12-14

### Changed
- `docs/audit_latence_2026-12-10.md` : mesure du lot 1d sur cinq appels voix seule du 12 décembre. Reprise de la
  recherche anticipée 15 sur 19 sans mode test (critère atteint) ; premier son médian 2,99 s (critère manqué) à cause
  d'un ralentissement de tous les allers-retours du navigateur depuis le 11 décembre après-midi ; 35 % des tours
  décidés trop tôt. Proposition : lot 1f pour départager la cause.

### Added
- `docs/prompt_reprise_latence_audit_lot_1f.md`.

### Unchanged
- Aucun code, réglage, migration ni publication. Lecture seule de la base via Lovable.

## [Campagne : relevé des défauts, lot 2] — 2026-12-14

### Changed
- `docs/eval/campagne_decembre_defauts.md` : premier appel de campagne relevé (`a09519cf`, 15 répliques), tableaux en
  comptes seuls, relecture des signaux du juge (un faux positif) et lecture provisoire.
- `docs/plan_banc_conversation.md` : résultat du relevé lot 2.

### Added
- Reprise du lot 3 (appels suivants de la campagne).

### Unchanged
- Aucun code, réglage, migration ni publication. Juge des faits : 0,163 $ réels.

## [Schémas techniques et architecture : qualité, IA et écriture humaine (lot 7)] — 2026-12-13

### Added
- `docs/schemas/07_qualite_*` et `08_ia_humain_*` : six schémas, Mermaid, générateurs `outils/schema_07.mjs` et
  `schema_08.mjs`.
- Notion : sous-pages « 7. Qualité et livraison » et « 8. IA, règles et écriture humaine » remplies.
- `AGENTS.md` : règle d'entretien des schémas.

### Changed
- Schéma 0 : textes lisibles à la largeur Notion, 30 fonctions Edge.
- Schéma 1 : dépôt Gumlet, « Envoyer à la production », « En test » abandonné.

### Unchanged
- Aucun code applicatif, migration, publication ni appel LLM payant. Base et base Caractères en lecture seule.

## [Schémas techniques et architecture : Notion ↔ app, données et usages (lot 6)] — 2026-12-13

### Added
- `docs/schemas/05_notion_app_*` et `06_donnees_*` : huit schémas, Mermaid, générateurs `outils/schema_05.mjs` et
  `schema_06.mjs` ; `outils/rendu.mjs` sait écrire le Mermaid.
- Notion : sous-pages « 5. Notion ↔ app » et « 6. Données, sessions et usages » remplies.
- Reprise du lot 7 (qualité et livraison, IA et écriture humaine, règle d'entretien).

### Unchanged
- Aucun code applicatif, migration, publication ni appel LLM payant. Base, PostHog et base Caractères en lecture seule.

## [Cinématiques, lot 7 : de la page Retours à la production] — 2026-12-13

### Added
- Page Retours : « Envoyer à la production » sur les cartes « Refaire » et « Créer » (nouveau plan ou plan existant à
  compléter) ; chaque carte montre ses plans, leur état et la version en ligne à retester.
- Fonction serveur `cinematic-plans` (admins) : lit « Plans cinématiques », crée un plan ou ajoute le retour à
  « Retours de conversation ». Aucune autre écriture, aucune migration.

### Removed
- Bouton « Préparer » (fiche Markdown téléchargée).

## [Schémas techniques et architecture : la latence (lot 5)] — 2026-12-13

### Added
- `docs/schemas/04_latence_*` : un schéma « En clair » (7 étapes) et deux schémas « Technique » (jalons mesurés,
  pistes), Mermaid, générateur `outils/schema_04.mjs`.
- Notion : sous-page « 4. Latence » remplie, mesures PostHog datées (06 au 13/12).
- Reprise du lot 6 (Notion ↔ app, données et usages).

### Unchanged
- Aucun code applicatif, migration, publication ni appel LLM payant. PostHog et base Caractères en lecture seule.

## [Cinématiques : pas d'état « En test », J-1.08 jouée (lot 6)] — 2026-12-13

### Changed
- Décision d'Ulrich : une vidéo passe directement « En ligne » ; l'état « En test » prévu au lot 6 est abandonné.
  Aucun code ni migration.
- Notion « Vidéos AVA » : « Description » de J-1.08 complétée ; vidéos synchronisées (87), J-1.08 jouée en sandbox.
- Reprise du lot 7.
- `sync-notion` redéployée le 13 décembre (accord d'Ulrich, code `0ee790fe`), vidéos resynchronisées : 87, dont 53 avec leur durée réelle et 20 avec jour du film et lieu.

## [Schémas techniques et architecture : les algorithmes vidéo (lot 4)] — 2026-12-13

### Added
- `docs/schemas/03_algorithmes_video_*` : deux schémas « En clair » et deux arbres de décision « Technique »
  (cinématique, extrait), Mermaid, générateur `outils/schema_03.mjs`.
- Notion : sous-page « 3. Algorithmes vidéo » remplie.
- Reprise du lot 5 (latence).

### Unchanged
- Aucun code applicatif, migration, publication ni appel LLM payant.

## [Cinématiques : d'un essai « Retenu » à « Vidéos AVA » (lot 5)] — 2026-12-13

### Added
- Fonction serveur `deposit-cinematic` (admins) : dépose dans Gumlet la vidéo d'un essai « Retenu » et crée sa page
  « Vidéos AVA » depuis le plan, État « A vérifier » (non jouable). Un second appel reprend sans redéposer.
- Règles dans `_shared/cinematicDeposit.ts`, tests, reprise du lot 6.

## [Schémas techniques et architecture : un tour de conversation (lot 3)] — 2026-12-13

### Added
- `docs/schemas/02_tour_de_conversation_*` : schéma « En clair » et deux diagrammes de séquence « Technique »,
  Mermaid, générateur `outils/schema_02.mjs`.
- Notion : sous-page « 2. Un tour de conversation » remplie.
- Reprise du lot 4 (algorithmes vidéo).

### Changed
- `outils/rendu.mjs` accepte du SVG libre (`raw`) ; schémas 0 et 1 inchangés.

### Unchanged
- Aucun code applicatif, migration, publication ni appel LLM payant.

## [Cinématiques : Magnific sur deux moments hors pilote (lot 4 ter)] — 2026-12-13

### Added
- Plan, § 6 bis : voie Magnific (site, image de départ, prix, récupération) et « Fait au lot 4 ter ».
- Comparaison Magnific / Higgsfield dans `docs/eval/`, reprise du lot 5.
- Notion : plans J-2.20 et J-5.08, deux essais Seedance 2.0 avec leur vidéo (3360 crédits Magnific).

### Changed
- Les deux essais jugés bons par Ulrich en conversation ; « À juger » dans Notion.

### Unchanged
- Aucun code applicatif, migration, dépôt Gumlet ni publication. Sources, « Vidéos AVA » et Base Caractères non
  modifiés. Paroles et musique non vérifiées par l'agent.

## [Schémas techniques et architecture : production des cinématiques (lot 2)] — 2026-12-13

### Added
- `docs/schemas/01_production_cinematiques_*` : schéma « En clair » et deux schémas « Technique » (chaîne, états),
  Mermaid, générateur `outils/schema_01.mjs`.
- Notion, sous-page « 1. Production des cinématiques » : intention, onglets, source pour les agents, retour au hub.
- `docs/prompt_reprise_schemas_lot_3.md` : un tour de conversation.

### Changed
- `outils/rendu.mjs` accepte un style propre et des textes libres par schéma (schéma 0 inchangé).

## [Schémas techniques et architecture : gabarit et vue d'ensemble (lot 1)] — 2026-12-13

### Added
- `docs/schemas/` : gabarit commun (`_gabarit.html`), schéma 0 en deux niveaux (HTML autonome et Mermaid),
  générateur (`outils/rendu.mjs`, `outils/schema_00.mjs`), inventaire `README.md`.
- Notion, page « Schémas techniques et architecture » : intention, légende, onglets « En clair » et « Technique »,
  toggle « Source pour les agents », sommaire ; 8 sous-pages créées vides ; page en pleine largeur.
- `docs/prompt_reprise_schemas_lot_2.md` : production des cinématiques.
- Captures de la page dans `docs/eval/schemas_lot1_hub_*_20261213.jpg`.

### Changed
- Plan : conclusion de l'essai du bloc HTML Notion (JavaScript actif, 500 px de haut, mode sombre suivi).

### Unchanged
- Aucun code applicatif, aucune migration, aucune publication. Base Caractères, Sources, Plans, Essais et Vidéos AVA
  non touchées.

## [Schémas techniques et architecture : le plan (lot 0)] — 2026-12-13

### Added
- `docs/plan_schemas_architecture_notion.md` : page hub et 8 sous-pages Notion. Contenu :
  - schémas HTML en deux niveaux, avec leur source Mermaid ;
  - code couleur IA, règle, humain ;
  - découpage en 7 lots.
- `docs/prompt_reprise_schemas_lot_1.md` : gabarit visuel, essai du bloc HTML Notion, vue d'ensemble.

### Unchanged
- Aucun code applicatif, aucune migration, aucune écriture Notion.

## [Cinématiques : fin du pilote sur Higgsfield (lot 4, manche 2)] — 2026-12-13

### Added
- Rapport de la manche 2 et reprise du lot 4 ter (Magnific, autres images, autres moments).
- Plan, § 6 bis : réglage Higgsfield qui marche, relecture du prompt contre l'image, contrôle de la visée et des visages.
- Notion : trois essais Seedance 2.0 avec leur vidéo (81 crédits).

### Changed
- J-1.07 retenu (4/5), J-1.12 jugé bon en conversation, J-1.06 à refaire plus tard.

### Removed
- J-1.09 abandonné par Ulrich : la cinématique n'a pas de sens.

### Unchanged
- Aucun code applicatif, aucune migration, aucune publication. Sources, « Vidéos AVA » et Base Caractères non modifiés.
- Qualité : son d'ambiance entre -45 et -50 dB ; paroles et musique non vérifiées à l'oreille.

## [Cinématiques : circuit de génération de bout en bout (lot 4 bis)] — 2026-12-13

### Added
- Notion « Plans cinématiques » : « Image de départ », « Modèle choisi », « Validation ».
- Notion « Essais cinématiques » : « Commentaire humain » (Ulrich, Romed) séparé de « Commentaire agent ».
- Plan, § 6 bis : le circuit (qui fait quoi, qui valide, ce qui deviendra automatique).
- `scripts/inspect_generated_video.swift` : planche de 12 images et niveau du son d'une vidéo générée.
- Deux essais Seedance 2.0 (J-1.06, J-1.10), vidéos déposées dans le champ « Vidéo » par l'agent (58,5 crédits).

### Changed
- Gabarit et six prompts : jeu effaré, jamais un sourire, coup de feu entendu, aucune tache, cadre tenu.
- Comparaison de la manche 1 : verdict d'Ulrich et champ « Vidéo ».
- Prompts : mouvement de caméra imperceptible, moment sobre en flottement, visages reconnaissables.

### Fixed
- Le champ de commentaire unique laissait l'agent écraser le texte d'un humain.

### Unchanged
- Aucun code applicatif, aucune migration, aucune publication. Sources, « Vidéos AVA » et Base Caractères non modifiés.
- Qualité : J-1.06 écarté par Ulrich (1/5) ; J-1.10 essai 2 a des taches inventées. Rien n'est « Retenu » à ce lot.

## [Cinématiques : premiers essais générés sur Higgsfield (lot 4, manche 1)] — 2026-12-13

### Added
- Higgsfield : tableau « AVA — Cinématiques (pilote C4) » ; J-1.08 et J-1.10 générés avec Kling 3.0, Seedance 2.0
  et Grok (6 essais, 104 crédits). Notion : 6 lignes dans « Essais cinématiques » (À juger), deux plans « À juger ».
- `docs/eval/cinematiques_pilote_manche1_higgsfield_20261213.md` : comparaison qualité / prix.
- `docs/prompt_reprise_batterie_lot_4_manche_2.md` : reprise de la manche 2.

### Changed
- Droits acquis (Ulrich) : retirés comme question et condition du plan, de la reprise, de STORY et de l'état courant.
- Les six plans passés « Prompt validé » sur ordre d'Ulrich, avec la règle du son (ambiance seule, ni musique ni
  paroles) dans le prompt, la direction et les interdits.

### Unchanged
- Aucun code. Sources, « Vidéos AVA » et Base Caractères non modifiés. Aucun dépôt Gumlet, aucune publication.

## [Cinématiques : les six plans du pilote C4 et leurs brouillons de prompt (lot 3)] — 2026-12-13

### Added
- Notion Gamilab, base « Plans cinématiques » : 6 plans « souvenir suspendu » de la scène C4 (J-1.06, J-1.07,
  J-1.08, J-1.09, J-1.10, J-1.12), tous « Prompt à relire » : sources choisies (image de départ en premier, 15 lignes
  de Sources reliées), intention, direction, interdits, durée, brouillon de prompt en anglais, choix et doutes
  expliqués dans chaque page. J-1.08 accepté par Ulrich avant les cinq autres.
- `docs/plan_batterie_cinematiques.md` (« Fait au lot 3 ») : gabarit « souvenir suspendu », recadrage 1,9:1 → 16:9,
  tableau des six plans, extraits à découper, point droits à confirmer avec Romed, proposition de manche 1
  (J-1.08 et J-1.10).
- `docs/prompt_reprise_batterie_lot_4_pilote_generation.md` : reprise du lot 4 (pilote de génération, à la main).

### Unchanged
- Aucun code. Aucun plan « Prompt validé ». Champs de Sources inchangés (seule la relation « Plans » s'est remplie),
  « Relu » coché 0 ; Essais, « Vidéos AVA » et Base Caractères non modifiés. Aucune génération ni appel payant, aucun
  dépôt Gumlet, aucune automatisation, migration ni publication. Dossier Dropbox lu seulement.

## [Cinématiques : les 302 images du film décrites en brouillon (lot 2)] — 2026-12-13

### Added
- Notion Gamilab, base « Sources cinématiques » : brouillon sur les 302 lignes (titre relu avec accents et
  personnages, Jour du film, Lieu, À l'écran, Souvenirs, Cadre, Lumière, Description IA, Notes). Échantillon 209–261
  accepté par Ulrich avant le reste. Contrôle : 302/302 remplies, « Relu » coché 0, Souvenirs sur 222 lignes,
  113 lignes avec un doute explicite. Détail, sources pour le pilote C4 et points à trancher :
  `docs/plan_batterie_cinematiques.md` (« Fait au lot 2 »).
- `docs/prompt_reprise_batterie_lot_3_plans_prompts.md` : reprise du lot 3 (plans et brouillons de prompt du pilote).

### Unchanged
- Aucun code. Fichier, Numéro, Nom du fichier et Type inchangés ; « Vidéos AVA », Plans, Essais et Base Caractères
  non modifiées. Aucune génération, aucun appel payant ni service de vision externe, aucun dépôt Gumlet, aucune
  automatisation, migration ni publication. Dossier Dropbox lu seulement.

## [Cinématiques : les trois bases de production créées, 302 images du film importées (lot 1)] — 2026-12-12

### Added
- Notion Gamilab : bases « Sources cinématiques », « Plans cinématiques », « Essais cinématiques » (structure de la
  section 5 du plan, relations Sources ↔ Plans ↔ Essais, Essais → Sources, vues galerie et tableaux par état).
  Identifiants dans `docs/plan_batterie_cinematiques.md` (« Créé au lot 1 »).
- 302 lignes dans Sources, une par PNG d'origine (001 à 302) : titre tiré du nom de fichier, numéro, « Image fixe »,
  nom du fichier, PNG en fichier et en couverture, « Relu » décoché. Import par l'outil Notion natif, sans script.
- `docs/prompt_reprise_batterie_lot_2_decrire_sources.md` : reprise du lot 2 (brouillon de description des sources).

### Changed
- Emplacement : l'API Notion refuse de créer une base sous le titre dépliable « Bases éditoriales AVA » ; bases créées
  privées puis rangées sous ce titre par Ulrich. « Remplace » et « Vidéo AVA » sont des liens URL.

### Unchanged
- Aucun code. « Vidéos AVA » et Base Caractères non modifiées ; aucune description d'image, aucun plan ni prompt,
  aucune génération, aucun appel payant, aucun dépôt Gumlet, aucune automatisation, migration ni publication.
  Dossier Dropbox lu seulement.

## [Avatars streaming — Tavus : envoi de la vidéo d'un Face lisible, liens de lecture refusés] — 2026-12-12

### Fixed
- Diagnostic (vidéo de Max de 141 Mo, 12 décembre) : l'envoi reprenable reste refusé par le stockage (connu depuis le
  5 novembre) ; le repli en envoi direct **réussit** (3 copies stockées à 21 h 12, 21 h 18 et 21 h 36), mais il ne
  donne aucune progression : la barre restait figée à 4 % pendant 2 à 3 minutes, d'où l'impression d'un blocage et des
  relances. Pendant l'envoi direct, `TavusFaceTrainer` montre maintenant une barre animée, le temps écoulé, la taille,
  une estimation (environ 2 minutes par 100 Mo) et « ne relancez pas l'envoi ».
- Champ « ou URL publique » : `checkTavusVideoUrl` refuse les pages de lecture (Gumlet `gumlet.tv/watch`, YouTube,
  Vimeo, Google Drive, WeTransfer), où Tavus recevrait une page HTML au lieu du fichier ; un lien sans `.mp4`/`.webm`
  reçoit seulement un avertissement (liens signés possibles). Les liens de fichier direct (`video.gumlet.io/…mp4`)
  restent acceptés.
- Aucun changement de bucket, de politique, d'Edge Function ni de migration. Les 3 copies stockées sont conservées.
  Tests : `tavusFaceUpload.test.ts`, `TavusFaceTrainer.test.tsx`.

## [Cinématiques : plan de la batterie de génération, décidé avec Ulrich] — 2026-12-12

### Added
- `docs/plan_batterie_cinematiques.md` : la chaîne de production des cinématiques, de l'image du film à la vidéo
  jouée en conversation. Onze décisions d'Ulrich : trois bases Notion (Sources, Plans, Essais) sous « Bases
  éditoriales AVA », PNG d'origine dans Notion, description des 302 images par brouillon relu, extraits de référence
  découpés à la main et gardés hors de Gumlet, prompts validés par un humain avant tout envoi, essai « Retenu » puis
  état « En test » avant « En ligne », pilote C4 (6 plans, devant le chalet à J-1) à la main avec l'agent,
  automatisation dans les fonctions de l'app, quatre services comparés (Magnific, Higgsfield, Runway, Grok), ancienne
  version archivée par un humain. Neuf lots, un par conversation.
- `docs/prompt_reprise_batterie_lot_1_bases_sources.md` : reprise du lot 1 (créer les trois bases et importer les
  302 images).

### Unchanged
- Aucun code, aucune base ni propriété Notion créée, aucune génération, aucun appel payant, aucun dépôt Gumlet, aucun
  réglage, aucune migration, aucune publication. « Vidéos AVA » et Base Caractères seulement lues.

## [Cinématiques : la batterie de génération commence par un plan construit avec Ulrich] — 2026-12-12

### Changed
- `docs/prompt_reprise_batterie_cinematiques_lot_1.md` : plus de prompts pilotes directs. Le prochain chat construit
  avec Ulrich le plan complet de la production : base Notion des sources (images fixes exportées et courts extraits du
  film comme référence de jeu), prompt par source avec travail éditorial, envoi un par un puis en lot aux services
  (Magnific, Higgsfield…), récupération et dépôt dans Gumlet, chaîne existante vers « Vidéos AVA » et le site, et
  pilotage depuis la page Retours. Rien n'est créé ni généré dans ce lot de plan.

## [Cinématiques : appel réel après le lot 5 et fiches de production] — 2026-12-12

### Added
- `docs/eval/cinematiques_fiches_production_20261212.md` : lecture de l'appel d'Ulrich du 12 décembre, 21 h 51, sur la
  version publiée du lot 5 (session ab50af53 : 7 choix, 5 montrés en 1,2 à 1,7 s, 2 perdus, notes 5/5) et fiches de
  production pour la centrale : R1 à refaire, C1 à C5 à créer (hôtel, Peter, arrivée sous la neige, devant le chalet
  à J-1, Max et Emma silencieux), plus les fiches « Vidéos AVA » à compléter.
- `docs/prompt_reprise_batterie_cinematiques_lot_1.md` : reprise du chantier suivant (plan de la batterie de
  génération et prompts du lot pilote, sans génération).

### Unchanged
- Aucun code, aucun réglage, aucune migration, aucune écriture dans « Vidéos AVA » ni dans la centrale.

## [Cinématiques : la vidéo choisie part avant son délai, écart plus court pendant un récit] — 2026-12-12

### Fixed
- Cinématiques « pendant la réponse » : après la première, le lecteur attendait 4 s d'image en réserve (jusqu'à 4 s)
  alors que la cinématique est abandonnée 2,5 s après son choix. Appel d'Ulrich du 12 décembre (session 3e99cccb) :
  7 choix, 2 montrés, 5 perdus « pas prête », dont 2 préparées à l'avance. Le lecteur joue maintenant ce qu'il a
  0,7 s avant le délai (`overlayStartBufferDeadline`) ; la présentation « après la réponse » garde l'attente de 4 s.
  Un départ perdu note la réserve qu'avait le lecteur (`bufferedAheadS`).

### Added
- `src/services/cinematicRecountSpacing.ts` et réglage par environnement `RECOUNT_SPACING` (« Écart plus court
  pendant un récit », éteint par défaut) avec `MIN_TURNS_BETWEEN_RECOUNT` (2) : quand le jour raconté est celui de la
  dernière cinématique, ou le jour suivant, l'écart devient plus court ; le préchargement suit la même règle. Banc :
  `--rules recit`. Banc : 91 → 103 cinématiques sur 204 tours rejoués, « il en manque une » couverts 6 → 10 sur 14, justesse inchangée (13/18). [Mesures](docs/eval/cinematiques_souvenirs_lot_5_20261212.md).
- Page Cinématiques : réglages regroupés en quatre blocs, « Le choix du plan », « Le rythme du montage », « Le départ
  du plan », « Le son » (`cinematicSettingGroups.ts`) ; visibles dans « Comparer les environnements ».

### Unchanged
- Réglage éteint : écart habituel partout ; choix, préchargement et extraits du film inchangés.

## [Cinématiques : préparer les vidéos pendant le choix, dire si une cinématique manque] — 2026-12-12

### Added
- `src/services/cinematicPrewarm.ts` : prépare le début des cinématiques candidates pendant le choix (souvenirs
  donnés au personnage dès que son prompt est prêt, puis le souvenir choisi ou les meilleures du sélecteur ; 3 par
  tour au plus), sans rien attacher au lecteur ni rien jouer. Journal `prewarm` sur la lecture et l'annulation.
- Réglage par environnement `PRELOAD` (« Préparer les vidéos pendant le choix », page Cinématiques, éteint par
  défaut) ; visible dans « Comparer les environnements ».
- Page Retours : chaque « il en manque une » dit si la cinématique existe et a été écartée (et pourquoi), n'existe
  qu'en extrait du film, ou est à créer, souvenir par souvenir (`src/services/cinematicMissedExplanation.ts`).
  [Mesures](docs/eval/cinematiques_souvenirs_lot_4_20261212.md).

### Unchanged
- Réglage éteint : chargement des cinématiques identique ; choix, espacement et extraits du film inchangés.

## [Cinématiques : le souvenir raconté, dans l'ordre du récit] — 2026-12-12

### Added
- `src/services/cinematicMemoryLink.ts` : trois niveaux de lien pour les cinématiques « pendant la réponse ».
  Souvenir (la vidéo porte un souvenir donné au personnage à ce tour et la réplique reprend un mot rare écrit par
  l'équipe sur la vidéo ; choisie par le code, sans modèle), illustration (sélecteur actuel), ambiance (émotion
  présente, vidéo d'ambiance du personnage, deux expériences). Garde chronologique fixe : jamais une vidéo ancrée d'un
  jour plus tardif que celui raconté. Journal `memoryLink` sur chaque ligne de sélection.
- Réglage par environnement `MEMORY_LINK` (« Montrer le souvenir raconté, dans l'ordre du récit », page
  Cinématiques, éteint par défaut) ; visible dans « Comparer les environnements ».
- Banc : `npm run eval:cinematics -- --rules souvenirs` lit les souvenirs donnés à chaque tour dans le journal de
  l'appel et mesure « souvenirs couverts » ; corpus reconstruit (79 tours, 19 retours).
  [Mesures avant / après](docs/eval/cinematiques_souvenirs_lot_3_20261212.md).

### Unchanged
- Réglage éteint : choix des cinématiques identique ; extraits du film et décision du Game Master inchangés.

## [Cinématiques : décrire ce que montre chaque vidéo] — 2026-12-12

### Added
- `npm run eval:cinematic-memories` (`scripts/eval-judge/cinematicMemories.ts`, règles pures dans
  `src/services/cinematicMemoryDraft.ts`) : brouillon des 49 cinématiques, souvenirs liés (format Timeline
  `max:J-1.15`), jour du film, lieu, personnes à l'écran, émotions, et « aussi ambiance ». Le modèle choisit seulement
  dans la liste des souvenirs de Max et d'Emma (index RAG, Base Caractères jamais modifiée) ; jour et lieu sont lus
  dans le titre du souvenir. Chaque valeur dit sa source ; ⚠ quand elle est incertaine, quand plusieurs jours ou
  lieux se mêlent, ou quand un testeur a parlé de la vidéo. `--dry-run` (coût), `--rerender` (sans modèle).
- [Brouillon](docs/eval/cinematiques_souvenirs_brouillon.md) (0,065 $) : 28 cinématiques reliées à un souvenir,
  21 ambiances, 27 lignes à vérifier. À relire par Ulrich ou Romed, qui reportent eux-mêmes dans « Vidéos AVA ».
- `sync-notion` lit « Jour du film », « Lieu » et la case « Ambiance » vers `video_triggers.film_day`, `place`,
  `ambiance` ; valeur vidée dans Notion = vidée en base, propriété absente = rien écrit ; jour illisible signalé.
  Sans la migration, tout le reste se synchronise (`video_descriptions_synced: false`).
- Migration additive `supabase/migrations/20261212150000_video_triggers_cinematic_description.sql`, **non
  appliquée** (accord d'Ulrich, chat Lovable). Fonction **non redéployée**.

### Decided
- Pas de propriété « type » : une vidéo reliée à un souvenir ou à un jour est un souvenir, sinon une ambiance
  abstraite ; la case « Ambiance » ne sert qu'aux vidéos qui sont les deux (`cinematicKinds`).
- Sélection des vidéos inchangée (lot 3).

## [Cinématiques : page Retours, l'essentiel et les actions] — 2026-12-12

### Changed
- Admin › Vidéo › Décisions vidéo › « Retours cinématiques » refaite pour Ulrich, Romed et Benoît : bandeau
  « L'essentiel » (retours, notes et moyenne, notes 0, moments manqués, actions à traiter), filtre par testeur, et deux
  onglets. « Actions » : une carte par moment d'un appel (qui a fait le retour, ce que dit le personnage), avec une
  action proposée par une règle quand elle est sûre (Algorithme, Décrire, Refaire, Créer), sinon « à choisir ».
  « Analyse » (lecture seule) : par cinématique, notes, fois jouée, raisons d'écart, et pourquoi des répliques restent
  sans cinématique ; exports du carnet gardés.
- Boutons « Changer d'action » et « Traité » : nouvelle ligne `source: 'admin'` (`structured.kind = board_decision`),
  jamais de modification, aucune migration ; ces lignes ne comptent jamais comme des retours (page, journal, banc).
- « Ajouter au banc » prépare l'entrée pour `docs/eval/cinematiques_annotations.json` (copiée et téléchargée) ;
  « Préparer » télécharge une fiche Markdown Refaire / Créer pour la future centrale de production. Export seulement.
- La fiche par modèle reste disponible, coût affiché, toujours validée à la main.

### Fixed
- Scènes demandées : deux tours d'un même appel ne sont plus regroupés (l'abri effondré et « devant le chalet ») ;
  deux appels qui demandent le même lieu (l'hôtel) le sont ; un prénom seul ne suffit pas.
- Les extraits du film ne comptent plus comme cinématiques existantes pour proposer « Créer ».

## [Cinématiques : plan « images-souvenirs »] — 2026-12-12

### Added
- [Plan cinématiques-souvenirs](docs/plan_cinematiques_souvenirs.md) : chaque retour donne une action (Algorithme,
  Décrire, Refaire, Créer), algorithme « souvenir dit ↔ souvenir montré » avec garde chronologique, maquette de la
  page Retours, lots 1 à 5. Docs seulement, aucun changement en jeu.
- Réponses d'Ulrich ajoutées au plan : fiches en brouillon reportées par Ulrich ou Romed ; ambiance abstraite permise
  aux deux expériences, lien personnage obligatoire, type « souvenir / ambiance » à évaluer ; page Retours pour
  Ulrich, Romed et Benoît.

## [Cinématiques : le passé ne les retient plus] — 2026-12-12

### Removed
- La règle « pas de cinématique pendant un récit au passé » et son réglage (décision d'Ulrich) : les vidéos sont des
  souvenirs, elles doivent venir quand le personnage raconte. Le sélecteur est consulté à chaque réplique, sous les
  mêmes gardes (espacement, maximum, déjà montrée, lien concret).
- Banc `eval:cinematic-recount`, devenu sans objet.

## [Cinématiques : vidéo choisie enfin montrée, réglages lisibles] — 2026-12-12

### Fixed
- Une cinématique choisie dont le média chargeait encore à la fin de la réplique était abandonnée (les 2 de l'appel
  du 12 décembre, session `e978faa1`). Elle attend maintenant son délai de démarrage (2,5 s après le choix) et se joue,
  sauf si le joueur reprend la parole ou si la voix n'a jamais été entendue. Extraits du film inchangés.
- « jamais », « pourrait »… ne comptent plus comme un récit au passé (toujours actif, plus de réglage).

### Changed
- Vidéo › Cinématiques : deux blocs, « Expérience : ce que le joueur voit » et « Technique : son ». Le récit au passé
  devient un choix en clair (aucune vidéo / lien exact pour qui a vu le film).

### Removed
- Réglages « Faire tourner les vidéos », « Tenir compte des notes » (les notes ne changent jamais le choix),
  statistiques associées, « Labels minimum » (lu nulle part) et « Lien d'ambiance » à l'écran (code gardé éteint,
  en attente des étiquettes Notion). Aucune migration.

## [Back-office Conversation : un seul endroit par personnage] — 2026-12-12

### Changed
- « Tempérament vocal en jeu » passe de l'atelier à la carte de chaque personnage (Réglages personnages, Max et Emma),
  en clair, avec un résumé sur la ligne repliée. Il s'enregistre avec « Enregistrer le profil ». Mêmes valeurs, mêmes
  règles de jeu ; aucune migration.
- Onglets de Conversation : Orchestration, Réglages personnages, Réglages GM, Réglages des voix (ex « Atelier de
  parole », même adresse). Son écran s'intitule « Atelier de test texte vers voix ».

## [Bancs : le quota des appels en direct est préservé] — 2026-12-11

### Fixed
- Les bancs `eval:*` se connectent avec un compte admin et partageaient ses 60 appels modèle par minute : trois
  rejeux en parallèle ont fait répondre « ça a coupé » à Max pendant un appel. Tous les bancs du dépôt partagent
  désormais 30 appels par minute (`AVA_BENCH_LLM_PER_MIN` pour changer), l'attente étant hors des délais mesurés.
  Application inchangée. Aucune migration.

## [Latence, lot 1d : phrase complète dès l'arrêt de la voix] — 2026-12-11

### Changed
- En mains libres avec Deepgram, la recherche de souvenirs part sur la phrase demandée à l'arrêt de la voix
  (`Finalize` de recherche, sans décider le tour), plus sur un texte provisoire. La fin de tour suit la même règle,
  mais la phrase complète peut arriver plus tôt et donc avancer, parfois retarder, la décision.

### Added
- Mesure de la fin de voix (`voice_end`) et raison `awaiting_phrase`.
  [Essai et limites](docs/audit_latence_2026-12-10.md). Gain réel pas encore mesuré. Aucune migration.

## [Latence, lot 1c : mesure du lot 1b] — 2026-12-11

### Changed
- Documentation seule : la recherche anticipée de souvenirs a servi 9 fois sur 98 ; premier son médian 2,92 s
  (référence 2,85 s). Répartition des raisons et proposition dans
  [l'audit](docs/audit_latence_2026-12-10.md).

## [Cinématiques, lot 7 : sélection plus juste, réglages éteints] — 2026-12-11

### Added
- Cinq réglages « Choix de la vidéo », tous éteints : faux passés corrigés, lien exact pendant un récit (film vu),
  lien d'ambiance, rotation des vidéos, prise en compte des notes ; bouton « Mettre à jour les statistiques ».
- `npm run eval:cinematic-recount` (tours retenus au récit, sans modèle) et options `--rules`, `--labels`, `--path`,
  `--spacing`, `--trace` du banc. [Mesures](docs/eval/cinematiques_lot_7_20261211.md).

Réglages éteints : sélection et prompt inchangés. Aucune migration.

## [Cinématiques, lot 6 : brouillon des étiquettes] — 2026-12-11

### Added
- `npm run eval:cinematic-labels` : propose thèmes, émotions, enjeux et « à l'écran » de chaque cinématique à partir
  de la description IA, du titre, du contexte et des retours ; signale les champs « Personnages » qui bloquent une
  vidéo réclamée. N'écrit ni dans la base ni dans Notion.
- Brouillon à valider (`docs/eval/cinematiques_etiquettes_brouillon.md`) : 49 cinématiques ; listes « Émotions »,
  « Enjeux » et « À l'écran » proposées, car absentes de « Vidéos AVA ». Sélection inchangée.

## [Cinématiques, lot 5 : banc de rejeu et ligne de base] — 2026-12-11

### Added
- `npm run eval:cinematics` : rejoue hors appel la sélection des cinématiques sur les tours déjà joués, « comme en
  appel » et « sélecteur seul » ; corpus tiré de `cinematic_feedback` et du journal, annotations des moments manqués.
- Ligne de base du 11 décembre (`docs/eval/cinematiques_ligne_de_base_20261211.md`) : corpus maigre (18 lignes) ;
  moments manqués trouvés 0 sur 14 rejeux « comme en appel » (récit au passé). Sélection inchangée.

## [Admin plus lisible, lot 4 : navigation et en-tête] — 2026-12-11

### Changed
- La rubrique « Expérience » devient trois rubriques : Conversation, Vidéo, Diffusion. « Comparer les
  environnements » passe de « Mon compte » à « Diffusion ».
- Adresses en `/admin/conversation/…`, `/admin/video/…`, `/admin/diffusion/…` ; les anciennes sont redirigées,
  paramètres conservés.
- Le bandeau SANDBOX / PRODUCTION devient une pastille dans l'en-tête, près du sélecteur d'environnement.

### Added
- Description au survol de chaque rubrique et onglet.

### Fixed
- Le bouton Déconnexion ne recouvre plus « Inviter un testeur » sur un écran de 1 920 px.

Aucune clé ni valeur modifiée ; aucune migration, aucune écriture Notion.
[Plan](docs/plan_admin_lisibilite.md) · [captures](docs/captures/admin_lisibilite_lot_4/).

## [Admin plus lisible, lot 3 : Réglages personnages et voix] — 2026-12-11

### Changed
- Réglages personnages : personnages en cartes sur 2 colonnes ; état du personnage avec un curseur par ligne, axes
  groupés, radar fixe à droite, texte envoyé au personnage replié.
- Voix : une carte par fournisseur, curseurs groupés par effet, réglages experts repliés ; l'enregistrement passe par
  la barre commune, « Reset » s'appelle « Valeurs par défaut » (même effet immédiat).
- Atelier de parole et tempérament vocal : pleine largeur, explications dans les infobulles.

### Added
- Aperçu local `/__preview/character-voice`.

Aucune clé, valeur par défaut ni URL modifiée ; aucune migration, aucune écriture Notion.
[Plan](docs/plan_admin_lisibilite.md) · [captures](docs/captures/admin_lisibilite_lot_3/).

## [Admin plus lisible, lot 2 : Cinématiques et Extraits] — 2026-12-11

### Changed
- Cinématiques et Extraits suivent le gabarit de Réglages GM : interrupteur principal à côté du titre,
  synchronisation Notion en pastille, sections « Quand ça part » et « Rythme » (Extraits : « Quand un extrait part »,
  « Extraits silencieux », « Rythme »), mode test et essais smartphone dans les réglages de test repliés.
- Une barre collante « N changements · Annuler les changements · Enregistrer » remplace les boutons de la section ;
  la barre jaune commune ne se superpose plus sur ces deux écrans (la confirmation avant de quitter reste).
- L'ancien « Réinitialiser » s'appelle « Valeurs par défaut » (même effet immédiat).
- Catalogue : une barre d'outils (« Refresh » devient « Actualiser »), l'IA et ses explications dans le menu « IA »,
  cartes sur 2 colonnes à partir de 1 600 px.

### Added
- Recherche, filtres (lectures, média, thème, transcription, souvenir, personnage) et liste compacte du catalogue :
  affichage seul, rien d'enregistré.
- Aperçu local `/__preview/video-triggers`.

Aucune clé, valeur par défaut ni URL modifiée ; aucune migration, aucune écriture Notion.
[Plan](docs/plan_admin_lisibilite.md) · [captures](docs/captures/admin_lisibilite_lot_2/).

## [Admin plus lisible, lot 1 : socle commun et Réglages GM] — 2026-12-11

### Changed
- L'admin occupe jusqu'à 1 800 px (1 280 px auparavant).
- Réglages GM rangé par enjeu : barre de version avec sélecteur (la colonne « Versions » disparaît), « Essentiel » et
  « Comportement du personnage » ouverts, « Textes envoyés » (nombre de caractères) et « Expert » repliés, à droite
  « Test sans effet réel » et « Ce que reçoit le GM » (colonne collante dès 1 280 px). Priorités : un curseur par ligne.
- Textes d'aide visibles passés en infobulles. « Réglage de départ conseillé » devient « Par où commencer », replié,
  sans la mention des renvois spontanés (réglage retiré). Le pied de page sur les anciens réglages est supprimé.

### Added
- Composants partagés `src/components/admin/layout/` : en-tête de panneau, section (repli, compteur de réglages
  différents du défaut), barre collante « N changements · Réinitialiser · Enregistrer ».

Aucun comportement, clé, valeur par défaut, version GM ni URL modifiés ; aucune migration.
[Plan](docs/plan_admin_lisibilite.md) · [captures](docs/captures/admin_lisibilite_lot_1/).

## [Latence, lot 1b : la recherche anticipée de souvenirs sert plus souvent] — 2026-12-11

### Fixed
- La recherche anticipée n'est lancée qu'une fois la voix arrêtée (200 ms) : elle ne gaspille plus son seul essai sur
  un début de phrase. Elle part avec le texte reconnu le plus récent.
- La fin de phrase livrée pendant la finalisation ne l'efface plus.

### Added
- Chaque tour enregistre pourquoi elle n'a pas servi (`souvenir_prefetch_why_<code>`). Aucune migration, aucun
  réglage. Gain pas encore mesuré en réel.

## [Diagnostic vidéo des avatars : mesure et affichage (lot 1)] — 2026-12-11

### Added
- Le flux vidéo reçu est mesuré dans le navigateur (une fois par seconde tant que la vidéo joue) : résolution, débit,
  images par seconde, images perdues, gels, paquets perdus, gigue, aller-retour, codec (Anam par `getStats`,
  Tavus et LemonSlice par `getNetworkStats` de Daily, HeyGen par l'élément vidéo). Écrit dans `voice_turn_events` :
  `avatar_video_session` (début et fin), `avatar_video_line`, `avatar_video_event` (changement de résolution, gel,
  avertissement Anam, coupure, réseau dégradé, lecture bloquée). Volume borné ; ni IP, ni URL, ni jeton, ni texte dit.
- Admin › Sessions : repli fermé « Flux vidéo » pour la session et sous chaque tour ; une valeur non donnée par le
  service s'affiche « non disponible ». Section « Flux vidéo » dans l'export Markdown d'une session.
- Anam : écoute des avertissements serveur et des détails de coupure.

Aucune migration, aucune Edge Function, aucun réglage vidéo modifié. Essai réel local d'un appel Anam
(1152×768 stable) et d'un appel Tavus (640×360 à 1280×720 en début d'appel).
[Reprise lot 2](docs/prompt_reprise_diagnostic_video_avatar_lot_2.md).

## [Diagnostic vidéo des avatars : état des lieux et plan (lot 0)] — 2026-12-11

### Documentation
- [Plan](docs/plan_diagnostic_video_avatar.md) pour voir par session et par réplique le flux vidéo des avatars :
  mesure dans le navigateur (lot 1), rapport d'Anam ou Tavus à la demande (lot 2). Aucun code modifié.
  [Reprise lot 1](docs/prompt_reprise_diagnostic_video_avatar_lot_1.md).

## [Retours cinématiques structurés et carnet de production (chantier cinématiques, lot 4)] — 2026-12-11

### Added
- Admin › Décisions vidéo › Par session : sur chaque cinématique jouée, **note 0-5 et commentaire après coup** ; sur
  un tour sans vidéo, **« Il en fallait une ici »** (description facultative). Chaque action ajoute une ligne
  `cinematic_feedback` `source: 'admin'`, rien n'est modifié. Badge « après coup n/5 », lignes « Après coup · … »
  et filtre **« Non notées »** (cinématiques jouées sans aucune note).
- Nouvel onglet **« Retours cinématiques »** : chaque note et chaque commentaire avec son contexte (phrases du
  joueur et du personnage, vidéo, position, session, environnement, en direct ou après coup), filtres (sur une
  cinématique, moments manqués, non structurés).
- **Structuration** d'un commentaire : à la main, ou proposée par un modèle (`openai/gpt-5.6-luna` via proxy-llm,
  un appel par commentaire, coût estimé affiché avant, plafond 0,05 $). Le brouillon reste à l'écran, modifiable
  (type bien / à améliorer / à refaire / hors sujet ici / manquante ; ce qui marche, ce qui ne marche pas ; à
  changer : prompt, jeu, cadrage, durée, son ; pour une manquante : scène, personnages, lieu, moment du film,
  émotion, phrase du dialogue). Rien n'est enregistré sans « Valider et enregistrer » ; la version validée est une
  nouvelle ligne qui renvoie à l'originale (`structured.source_id`).
- **Carnet de production** : liste par cinématique (note moyenne, nombre de 0, hors sujet, demandes regroupées par
  domaine, « à refaire ») et liste **à produire** (scènes manquantes regroupées quand elles se ressemblent, avec
  leurs occurrences). Export Markdown et deux CSV pour Romed.

Aucune migration (politique « Named members full access » vérifiée). Rien vers le personnage, le Game Master ou
`conversation_log` ; aucune écriture Notion ni fiche vidéo. Essayé dans l'admin locale sur les lignes réelles de
sandbox-ulrich : deux brouillons du modèle justes, écartés, aucune ligne écrite. Publication à vérifier.

## [Admin plus lisible : diagnostic et plan (lot 0)] — 2026-12-11

### Added
- `docs/plan_admin_lisibilite.md` : diagnostic de l'admin (largeur limitée à 1 280 px, rubrique Expérience à
  10 onglets, densité mesurée par panneau, Réglages GM tout déplié) et plan en 5 lots : gabarit commun
  (essentiel déplié, réglages fins et expert repliés, une barre d'actions collante), Réglages GM, Cinématiques et
  Extraits, Réglages personnages et Atelier de parole, navigation, autres panneaux. Aucun changement de données.
- `docs/prompt_reprise_admin_lisibilite_lot_1.md` : reprise du lot 1 (socle commun et Réglages GM).

## [Commentaire vocal en mode test cinématiques (chantier cinématiques, lot 3)] — 2026-12-10

### Added
- Bouton **« Commentaire »** à côté du bandeau « Mode test cinématiques », à chaque tour du personnage, avec ou sans
  cinématique. Règle d'Ulrich du 10 décembre, qui remplace la pause du plan : le toucher **n'arrête pas le
  personnage**. Il coupe seulement le micro de conversation. Quand la réplique est finie, la dictée s'ouvre (façade
  STT via `useDictation`, aucun audio gardé) et le texte s'affiche pendant qu'on parle, modifiable. « Enregistrer »
  ferme le micro du commentaire et rend celui de la conversation.
- Trois choix : « Cette cinématique » (`kind` comment, vidéo jointe), « Il en manquait une ici » (`kind` missed, sans
  vidéo) et « Hors sujet ici » (comment, `structured.kind` off_topic). Le choix par défaut dépend du tour : avec une
  cinématique à l'écran ou jouée pendant ce tour, « Cette cinématique » ; sinon « Il en manquait une ici ». Chaque
  ligne garde le tour, la position dans la vidéo et les extraits de la réplique et du joueur.
- Le minuteur de session s'arrête pendant la dictée et repart à l'enregistrement ou à l'annulation. Si on raccroche
  ou si on quitte l'appel pendant un commentaire, le texte déjà dicté est enregistré (`structured.interrupted_by`).
- Admin › Décisions vidéo : le commentaire s'affiche sous la cinématique ou sous le tour, en lecture seule, avec un
  badge « n commentaires ». Un commentaire sur un tour absent du journal s'affiche au niveau de la session.

Le commentaire ne va ni au personnage, ni au Game Master, ni dans `conversation_log`. Mains libres : le micro est
coupé sans abandonner le tour en cours, puis rouvert. Push-to-talk : bloqué pendant le commentaire. Aucune migration
(la table du lot 2 suffit). Pas encore essayé en appel réel ni sur iPhone.

## [Mode test cinématiques et note en direct (chantier cinématiques, lot 2)] — 2026-12-10

### Added
- Réglage « Mode test cinématiques » (Admin › Expérience › Cinématiques, par environnement, éteint par défaut),
  visible dans « Comparer les environnements ». Allumé : bandeau discret en jeu, et pendant chaque cinématique
  (superposition ou interruption, jamais un extrait du film) six pastilles 0 à 5, un toucher, sans attente, modifiable
  jusqu'à la fin de la vidéo. Échelle : 0 contresens, 1 gratuite, 2 faible, 3 acceptable, 4 juste, 5 renforce
  vraiment le moment. Les pastilles sont en haut, sur la bande noire au-dessus de la vidéo au téléphone.
- Table `cinematic_feedback` (`supabase/migrations/20261210200000_cinematic_feedback.sql`, additive, à appliquer par
  le chat Lovable) : chaque toucher est une ligne (position dans la vidéo, extraits de la réplique et du joueur) ; la
  dernière note d'une cinématique gagne à la lecture. Écriture par le propriétaire de la session, lecture admin.
- Admin › Décisions vidéo : « note 4/5 » sur la cinématique jouée et « Note en direct : 4/5 · juste · à 6,2 s » dans
  son détail. Sans table ou sans droit de lecture, le journal s'affiche sans note.

La note ne va ni au personnage, ni au Game Master, ni dans `conversation_log`. Machine d'état et sélection
inchangées. Pas encore essayé en appel réel ; migration à coller dans Lovable ; publication à vérifier.

## [Cinématiques jouées jusqu'à leur fin (chantier cinématiques, lot 1)] — 2026-12-10

### Changed
- Une cinématique en superposition, une fois à l'écran, va jusqu'au bout : la fin de la réplique, l'inactivité, un
  nouveau tour ou la parole du joueur ne la ferment plus. Le micro reste ouvert, rien n'est retenu ; aucune autre
  cinématique n'est choisie tant qu'elle joue (`overlay_cinematic_playing` au journal). Raccrocher, finir la session,
  changer de personnage, « Passer » ou une erreur média la ferment toujours. Les extraits du film gardent l'ancien
  comportement (fermés avec la réplique). Décision d'Ulrich du 10 décembre.
- Fermeture en fondu : la vidéo continue pendant 600 ms pendant que l'image s'efface et que le son descend à zéro
  (gain Web Audio sur iPhone, volume ailleurs), au lieu de la pause immédiate et du retour au teaser.

### Added
- Journal `cinematic_completed` : `visibleMs` (temps vu) et `mediaDurationMs` (durée réelle lue sur la vidéo) pour la
  superposition et l'interruption, `afterReplyMs` en superposition, issue `played_after_reply` quand la vidéo a
  dépassé la réplique. Admin › Décisions vidéo : « jouée · vue jusqu'au bout, après la réplique · 9,8 s sur 10,0 s
  (98 %) ».
- `sync-notion` lit « Durée (s) » de Vidéos AVA vers `video_triggers.duration_seconds` (secondes entières ; vide
  garde la valeur). **Pas encore redéployée** : l'Edge Function en ligne garde l'ancien code tant qu'elle n'est pas
  redéployée via Lovable, ce qui attend l'accord d'Ulrich.

Pas encore essayé en appel réel ; publication Lovable à vérifier. Aucune migration, aucun réglage modifié.

## [Chantier cinématiques : mode test en direct ajouté au plan] — 2026-12-10

### Changed
- `docs/plan_cinematiques_justesse_notation.md` : mode test cinématiques activé dans le back-office, note 0-5 pendant
  la vidéo, commentaire vocal avec conversation suspendue (cinématique à refaire, hors sujet, ou manquante), retours
  structurés et liste « à produire / à refaire » pour la production. Lots 2 à 4 nouveaux, anciens lots 3 à 6 devenus
  5 à 8. Aucun code changé.

## [Chantier cinématiques : diagnostic et plan (lot 0)] — 2026-12-10

### Added
- `docs/plan_cinematiques_justesse_notation.md` : pourquoi les cinématiques sont coupées (42 % arrêtées à la fin de la
  réplique), rares (règles de lien, récit au passé, espacement) et répétitives (top 3 = 40 % des lectures), chiffré
  sur l'historique ; décisions d'Ulrich et lots 1 à 6 (lecture en entier, notation 1-5, banc de rejeu, émotions,
  sélection illustration + ambiance, calibrage). Tâche Notion liée. Aucun code changé.

## [Une réplique coupée après son début n'est plus reprise en entier (lot 19b)] — 2026-12-10

### Fixed
- Coupé après 4,7 s de voix, le personnage redisait toute sa réplique au tour suivant (appel `01214128`, messages 7
  et 9). Quand le joueur coupe et que rien n'est confirmé entendu, la note privée ne porte plus d'intention ni de suite
  « à reprendre » : elle demande de répondre à la nouvelle phrase sans recommencer. Un début confirmé entendu garde
  l'ancienne note.

## [Une réplique coupée sans être entendue n'est plus recopiée (lot 19)] — 2026-12-10

### Fixed
- Le joueur coupe un personnage avant d'avoir entendu sa réplique, puis parle : le personnage la ressortait mot pour
  mot au lieu de répondre à la phrase réunie (appel `f014f1db`, messages 23/25 et 29/31). La note privée du tour
  suivant lui redonnait son texte avec « à reprendre si pertinente » ; sous 2 s de voix, elle n'est plus écrite.
  Au-delà de 2 s, durée inconnue ou coupure sans parole du joueur : inchangé.

## [Les souvenirs envoyés suivent le jour demandé (lot 21)] — 2026-12-10

### Fixed
- « Hier », puis « raconte-moi » : le personnage recevait des souvenirs d'un autre jour (sessions `215eba71` et
  `f014f1db`). La recherche met désormais en tête les souvenirs du jour demandé, d'après leur code (`J-1`, `J-3`…).

### Added
- `souvenirDay.ts` et mots de jour dans les lexiques français, anglais et allemand, sans appel de modèle ni réglage.
  Le jour tient pendant les relances du même récit et revient quand on repose la question sur le même sujet. Une
  demande sur un autre sujet ou « et avant ? » l'abandonne.
- Test d'écran du lot 20 stabilisé : il échouait aussi sur `main` (réplique simulée trop courte avant le choix
  d'extrait).

## [Extraits et vidéos après la reprise d'une session (lot 20)] — 2026-12-10

### Fixed
- Une session reprise après un rechargement relit les réglages d'extraits et de vidéos du back-office, comme une
  session neuve. Elle gardait les valeurs du code : extraits désactivés, cinématiques non superposées, réglages
  smartphone ignorés. Une seule fonction les charge, au démarrage et à la reprise.

### Added
- « Film pas vu » avec les extraits désactivés : une ligne « extraits désactivés » au journal à chaque réplique (rien
  sur le chemin « film vu »).

## [Extraits absents après une reprise, souvenirs d'un autre jour : constat] — 2026-12-10

### Added
- `docs/constat_extraits_reprise_et_chronologie_20261210.md` : une session reprise ne relit pas les réglages
  d'extraits et de vidéos (extraits désactivés), aucun extrait codé pour l'étreinte d'Ava et d'Emma, Max raconte
  un souvenir d'il y a trois jours quand on lui demande hier. Documentation seule, aucun changement du jeu.
- Prompts de reprise : `prompt_reprise_extraits_reprise_session_lot_20.md`, `prompt_reprise_chronologie_souvenirs_lot_21.md`.

## [Un souvenir, un code, ses extraits (lot 18)] — 2026-12-10

### Changed
- Un extrait du film n'est montré que si sa « Timeline » porte le code exact du souvenir que le personnage raconte.
  Après la réplique, un petit modèle désigne **un seul** souvenir parmi ceux envoyés à ce tour (citation à l'appui),
  ou aucun ; le code seul relie ensuite l'extrait (priorité, puis ordre du catalogue). Aucun souvenir désigné ou
  aucun extrait à ce code : aucune vidéo. Aucun délai ajouté avant le premier son. Nécessite les consignes
  `optimized_v3` (actives partout).

### Removed
- Les autres chemins de choix d'un extrait : lien par mot commun, paraphrase, « le joueur a nommé le lieu », tri par
  jour, pool cinématique. Réglages « Lien avec les souvenirs » et « Extraits avant transformée » retirés du
  back-office (les valeurs enregistrées sont ignorées).

## [Latence lot 1 mesuré, extraits hors sujet constatés] — 2026-12-10

### Added
- `docs/audit_latence_2026-12-10.md` : mesure réelle du lot 1 sur l'appel `f014f1db` (la recherche anticipée fait
  gagner environ 0,9 s sur le premier son quand elle sert, mais ne sert que 3 tours sur 29 ; cause non établie).
- `docs/constat_extraits_hors_sujet_20261210.md` : trois extraits sur six sans rapport avec le souvenir raconté, avec
  les liens retenus par le sélecteur. Documentation seule, aucun changement du jeu.
- Prompts de reprise : `prompt_reprise_latence_audit_lot_1b.md`, `prompt_reprise_souvenirs_extraits_video_lot_18.md`.

## [Latence : recherche de souvenirs pendant le silence] — 2026-12-10

### Added
- `src/services/souvenirPrefetch.ts` : en mains libres, la recherche de souvenirs du tour est lancée quand le texte
  reconnu est stable depuis 300 ms, pendant le silence de fin de parole. Le tour la reprend seulement si sa recherche
  serait exactement la même (question au caractère près, contexte, paramètres, personnage, session) ; sinon il cherche
  comme avant. Au plus une recherche jetée par prise de parole. Audit du 10 décembre, candidat A1.
- Télémétrie `voice_turn_events` (JSON, sans migration) : segment `souvenir_prefetch_used`, `_redone` ou `_absent`,
  avec l'avance prise.

### Changed
- `prd4Orchestrator` : les paramètres de la recherche viennent de `buildSouvenirSearch`, partagée par le tour et par la
  recherche anticipée. Souvenirs donnés au personnage inchangés à texte final égal (test). `handsFreeVoice.ts`, Edge
  Functions, migrations, réglages et prompts inchangés. Gain pas encore mesuré en réel.

## [Latence : audit mesuré] — 2026-12-10

### Added
- `docs/audit_latence_2026-12-10.md` : découpage mesuré d'un tour (`voice_turn_events`, 19 novembre au 10 décembre),
  réglages actifs par environnement, candidats classés par gain et par risque. Documentation seule : aucun changement
  du jeu, des réglages, des fiches, des Edge Functions ni des migrations.
- `docs/prompt_reprise_latence_audit_lot_1.md` : recherche de souvenirs pendant le silence de fin de parole.

## [Campagne : relevé des défauts appel par appel] — 2026-12-10

### Added
- `npm run eval:campaign` (`scripts/eval-judge/campaignReport.ts`, partie pure `src/services/campaignDefects.ts`) :
  pour un appel réel (`--session`, `--latest N`, `--list`), rapport Markdown court dans `output/eval-campaign/`
  (ignoré par git) : défauts classés par fréquence avec les tours cités (faits contredits, prémisse fausse acceptée,
  faits inventés, phrases déjà dites, souvenirs redonnés, tics, souvenirs racontés à rebours, langue), longueur par
  personnage et données manquantes pour un rejeu fidèle. `--synthesis` cumule les comptes, sans parole des testeurs.
  Juge seulement avec `--confirm-cost --max-cost-usd`.
- `docs/eval/campagne_decembre_defauts.md` : gabarit de synthèse de la campagne du 11 au 26 décembre.

### Changed
- `factsBench.buildFactsJudgePrompt` : accepte des répliques de tours différents, chacune avec sa question, et signale
  la prémisse fausse acceptée (`premise`). Sans question par réplique, le prompt du banc F1 reste identique à l'octet près.
- `conversationBench` : `measureBenchReply` lit un tour enregistré (`MeasuredTurn`) ; nouveau `souvenirStartInReply`.
  Aucun changement du jeu, des réglages, des fiches, des Edge Functions ni des migrations. Essai : 0,176 $.

## [Allemand : extraits du film, lien concret] — 2026-12-09

### Fixed
- `overlayVideoSelector.cueWords` : en allemand, tous les noms communs prennent une majuscule ; le contrôle de lien les lisait
  comme des prénoms (« Gewehr », « Waffen ») et refusait tout lien (`name_only`, `cue_not_in_reply`, `no_shared_word`) :
  aucun extrait dans l'appel allemand du 9 décembre malgré des souvenirs clairs. Drapeau `nounsCapitalized` + `storyNames`
  dans le lexique allemand ; français et anglais inchangés.

## [Questionnaire : le micro devient un choix, plus un passage obligé] — 2026-12-09

### Changed
- `ConversationalQuestionnaire` : le bouton d'accueil dit « Je réponds » (avant « D'accord, je réponds de vive voix ») et
  n'ouvre plus le micro. À la première question, une invitation propose « Activer le micro » (le plus simple : répondre à
  voix haute) tout en laissant écrire directement. Écrire sans jamais activer le micro fonctionne ; choisir le micro
  ensuite démarre l'écoute comme avant. L'écran de profil n'affiche plus d'état du micro tant qu'il n'est pas choisi.
- Textes (catalogue) : `voiceQuestionnaire.start`, `.intro`, `.privacy3` reformulés ; nouveaux `.micInvite`, `.micEnable`.
  Les traductions allemandes de ces textes sont à refaire (les anciennes passent « périmées », rien n'est perdu).
- Tests unitaires et e2e alignés (nouveau test : aucun micro à l'ouverture, écriture possible, activation ensuite).

## [Allemand : guillemets „…“ et texte de situation à l'appel] — 2026-12-09

### Fixed
- `src/services/responseIntentStream.ts` (+ `gravity.ts`, `characterIdentityGuard.ts`, `gradiumSpeech.ts`) : le guillemet
  allemand « „ » est reconnu ; son « “ » fermant n'est plus lu comme une ouverture. Avant, une réplique entre „…“
  restait « ouverte » et le tour échouait (« Incomplete response sentence or quote », « Fehler im Gespräch »),
  vu à l'appel allemand du 9 décembre. Français et anglais inchangés (tests).
- `CallingMaxScreen` : le texte de situation (fiche française, sans traduction) n'est plus affiché hors français.

## [Multilingue M9b : parcours allemand vérifié de bout en bout] — 2026-12-09

### Added
- `tests/e2e/prd4-happy-path.spec.ts` : « langue M9b », parcours allemand complet à services simulés (registre
  « du » / « Sie », STT et TTS en `de`, aucune ligne non marquée) ; `serveSessionTranslations` sert aussi les questions.
- `scripts/eval-judge/languageCorpus.de.json` (20 échanges) ; rapport `docs/eval/langue_de_20261209.md`.
- `docs/inventaire_services_allemands_m9b.md`, `docs/prompt_reprise_multilingue_lot_m9c.md`.

## [Multilingue M9a, suite : textes allemands pour les testeurs] — 2026-12-09

### Changed
- `src/services/locale/translationDrafts.ts` : `REGISTER_RULES` et `registerRule` ; en allemand, les consignes des
  brouillons d'écrans, de répliques et de questions suivent le registre du français (« tu » → « du », « vous » →
  « Sie »). Consignes anglaises identiques (test ajouté dans `translationDrafts.test.ts`).

### Données (base commune, hors dépôt)
- 226 brouillons allemands générés (12 répliques, 214 textes vidéo ; estimé 0,04 $), 36 écrans au vouvoiement
  régénérés au « Sie » (estimé < 0,01 $), 5 retouches manuelles, puis **574 traductions allemandes validées**
  (décision d'Ulrich : validation en bloc). Relu dans les cinq environnements : tout validé, porte franchie.

### Notes
- Statut de l'allemand inchangé (« Sandbox » partout). Français et anglais inchangés. Aucune migration, Edge Function
  ni réglage. Aucun texte relu par un natif. Prompt du lot suivant : `docs/prompt_reprise_multilingue_lot_m9b.md`.

## [Multilingue M9a, partie code : règles du moteur en allemand] — 2026-12-09

### Added
- `src/services/lexicon/de.ts` : lexique allemand branché dans `getLexicon` (récit, suite, acceptation, refus,
  gravité, identité, nom du joueur, présentation, au revoir, hésitation, abréviations et dates, questions de
  satisfaction, phrase adressée, questions sans extrait, récit au passé, mots du lien vidéo). « du » et « Sie » lus.
- `src/services/lexicon/de.corpus.test.ts` : corpus allemand lu par les fonctions du direct.
- `docs/prompt_reprise_multilingue_lot_m9a_textes.md` : suite du lot (brouillons et validation des textes allemands),
  en attente des deux décisions d'Ulrich.

### Changed
- `en.corpus.test.ts` : l'assertion « une langue sans lexique garde le français » porte sur l'espagnol, plus sur
  l'allemand. Aucune autre modification de test.

### Notes
- Décisions de validation en bloc et de registre non données : aucun texte généré ni validé, aucun coût. Statut de
  l'allemand inchangé (« Sandbox »). Aucune migration, Edge Function ni réglage. Corpus non relu par un natif.

## [Fidélité des faits, F4a : proposition de registre de faits] — 2026-12-09

### Added
- `docs/registre_faits_max_emma_proposition.md` : bloc proposé pour Max (1 534 car.) et Emma (1 481 car.), une ligne par
  fait, 57 citations de la fiche et des souvenirs vérifiées mot pour mot ; doublons avec « Ce qui est vrai aujourd'hui »,
  contradictions des sources (contamination d'Ava deux ou trois jours, qui a tué Philippe) et cinq questions à Romed.
- Registre `docs/eval/faits_romed_20261208.json` v2 : `lise_et_non_peter_sous_abri` et `peter_pas_survivant`
  (20 questions, `npm run eval:facts -- --check` vert).
- Prompt de reprise du lot F4b (`docs/prompt_reprise_fidelite_faits_lot_f4b.md`) : bloc en tête et rappelé en fin de
  prompt, transmis au Game Master, banc F1 puis comparaison. Préparé, non codé.

### Notes
- Documentation seulement : aucun code, réglage, appel payant, migration ; rien écrit dans la base Caractères Notion.

## [Fidélité des faits, F2 : confirmation non obtenue] — 2026-12-09

### Résultat
- Confirmation a contre d sur l'appel `6fed1959` (8 tours, 3 passages, 0,67 $) : 12/24 contre 10/24 ; cumul avec F1
  22/48 contre 14/48, p ≈ 0,14. Règle fixée d'avance non tenue : **F2 non codé**, reporté après la campagne ;
  température inchangée. [Rapport](docs/eval/fidelite_faits_f2_confirmation_20261209.md).

### Added
- Prompt de reprise du lot F4a (proposition de registre de faits, `docs/prompt_reprise_fidelite_faits_lot_f4a.md`).

## [Fidélité des faits, F1 : banc de faits et preuve des causes] — 2026-12-09

### Added
- `npm run eval:facts` (`scripts/eval-judge/factsReplay.ts`, `src/services/factsBench.ts`) : rejoue un appel avec
  des variantes (température basse, sans auto-copie, les deux) par override d'évaluation sans session, juge la
  fidélité contre la fiche entière et un registre de faits cité mot pour mot (`--check`), coût annoncé puis lu dans
  `llm_usage`, nouveau jugement d'un passage (`--rejudge`, `--only-missing`).
- Registre `docs/eval/faits_romed_20261208.json` (18 questions Max et Emma tirées de l'appel de Romed).
- Overrides d'évaluation sans session `alreadySaid: false` et `ragQueryPlayerOnly: true` dans `prd4Orchestrator`
  (ignorés avec une session : le jeu ne change pas).

### Résultat
- Appel `6fed1959` rejoué, 11 tours × 4 variantes × 3 passages, ≈ 1,76 $ : répliques contredites 19/33 (tel quel),
  19/33 (0,7), 20/33 (sans auto-copie), 13/33 (les deux) ; gain non prouvé (p ≈ 0,11). Tours 9, 14, 15 faux dans
  toutes les variantes (registre F4). [Analyse](docs/eval/fidelite_faits_f1_20261209.md).

## [Multilingue, M10c : anglais prêt pour les testeurs] — 2026-12-09

### Added
- Porte de publication : « Brouillons des textes manquants » (toutes portées, coût estimé confirmé) et « Tout valider »
  (toutes portées, statuts relus en base) pour une langue (`src/services/finishLanguage.ts`, `lineDraftBatches`).

### Changed
- Expérience › Langues : sections repliables par chapitre, avec l'état anglais dans chaque en-tête.

### Données (décision d'Ulrich)
- 217 brouillons LLM générés (0,04 $ estimés) et 327 traductions anglaises validées : écrans, répliques, questions
  et textes vidéo complets dans les cinq environnements. Statuts de langue inchangés.

## [Multilingue, M10b : porte de publication tenue dans le temps] — 2026-12-09

### Added
- Bilan de la porte par portée (`src/services/locale/publicationGate.ts`, sources `src/services/publicationGateSources.ts`) :
  écrans, répliques scriptées, questions du questionnaire, textes vidéo ; validés, relus, brouillons, périmés,
  manquants et textes en cause, depuis le catalogue, les réglages de l'environnement et `translations_global`.
- Expérience › Langues : avertissement quand une langue « Publique » de l'environnement échouerait aujourd'hui à la
  porte (nombre et liste des textes) et panneau « Porte de publication — bilan par portée ».
- Admin › Alertes : le même avertissement pour l'environnement actif.

Blocage inchangé (écrans seuls) en attendant la décision d'Ulrich ; aucun statut changé automatiquement. Français
inchangé ; aucune traduction écrite ni validée ; aucun réglage, migration, Edge Function ni publication.

## [Multilingue, M10 : ouverture anglaise, préparation technique] — 2026-12-09

### Added
- Admin › Alertes : filtre « Langue » et tableau « Par langue de session » (sessions, erreurs voix, pannes par
  fournisseur, fallbacks, tours critiques, p95, appels de modèle en échec). Langue lue dans l'événement (télémétrie
  M1), sinon dans sa session, sinon « Inconnue » ; aucune colonne ni migration (`src/services/alertsByLocale.ts`).
- E2E « langue M10 » : parcours anglais complet avec un échange à la voix (accueil → appel → fin → questionnaire),
  services simulés : réplique d'accueil dite en anglais, TTS et STT en `en`, session et questionnaire enregistrés.
- [Inventaire de l'ouverture anglaise](docs/inventaire_ouverture_anglaise_m10.md), relevé en lecture seule : l'anglais
  est « Publique » en production alors que la porte refuserait aujourd'hui (97 textes du questionnaire à la voix en
  brouillon) ; 323 textes d'écran à jour du catalogue ; aucune voix EN ; aucun texte vidéo, teaser ni sous-titre EN.

### Changed
- Rapport du juge `native_language` : code de langue dans le titre, corpus utilisé, ligne Total et colonne « Part
  native » (lisible et comparable par langue). Aucune campagne lancée.

Français inchangé ; aucune traduction écrite ni validée ; aucun réglage, migration, Edge Function ni publication.

## [Multilingue, M7 : avatars par langue] — 2026-12-09

### Added
- Réglage `avatar` par langue dans `ava_locale_services` (`src/services/locale/avatars.ts`) : service vidéo de la
  langue pour un appel sans lien personnage, voix HeyGen et Anam de Max et Emma dans la langue ; vide = hérite.
- Code de la session envoyé hors français à HeyGen (`language`), Anam (`languageCode`) et Tavus (`languages`) ;
  repli vocal documenté et signalé (console, ligne « Joué », `avatar_locale_voice` de `prd4_session_started`).
- Expérience › Langues : section « Avatar vidéo » et panneau « Synchro labiale par langue (Anam) »
  (`summarizeAvatarSyncByLocale` sur `avatar_av_sync`).

### Changed
- `resolveCallVideo` applique la langue après l'appareil et le lien personnage ; français sans réglage identique
  (réglages et corps de requête HeyGen, Anam, Tavus comparés par test).
- Plus aucun code de langue écrit hors du module langue : garde `noHardcodedLocale` sans exception ;
  `streamingAvatarRequest.ts` lit `DEFAULT_LOCALE` et les noms hérités Tavus dans `_shared/locales.ts`
  (valeurs identiques, aucun redéploiement nécessaire).

## [Multilingue, M6b : sous-titres Gumlet et teaser par langue] — 2026-12-09

### Added
- Lecteur vidéo : piste de sous-titres du flux Gumlet dans la langue de la session (hls.js et Safari/iOS natif),
  aucune en français ; `src/services/locale/videoSubtitles.ts`.
- Teaser par langue (`src/services/locale/teaser.ts`), repli sur le français signalé une fois.

### Unchanged
- Français identique (aucune piste, même adresse de teaser). Aucune migration, aucune Edge Function, aucun réglage,
  aucun appel au modèle, Notion et Base Caractères non touchés. Aucune vidéo n'a encore de piste : aucun effet en jeu.
- Génération des sous-titres et envoi à Gumlet : proposés (lot M6c), non faits.

## [Multilingue, M6 : textes des vidéos lus dans la langue de la session] — 2026-12-09

### Added
- Portée `video` de `translations_global` (déjà permise par le schéma, aucune migration) : titre, Contexte,
  description, description IA et transcription d'un extrait parlé, par vidéo (`entity_id` = id Notion) et par texte
  (`field` = nom + empreinte du français : un texte réécrit dans Notion perd sa traduction). Module
  `src/services/locale/videoTexts.ts`, lu une fois au début d'une session non française, jamais attendu.
- Admin Expérience › Langues › « Textes des vidéos » : français à gauche, traduction à droite, brouillon → relu →
  validé, brouillons LLM par vidéo avec coût affiché avant l'appel.
- Lexique : mots vides et mots vagues du lien entre réplique et vidéo, en français (déplacés tels quels) et en anglais.

### Changed
- Sélecteur de cinématiques superposées et sélecteur d'extraits : candidats, classement, sélection et contrôle du mot
  commun lisent les textes vidéo dans la langue de la session ; la vidéo jouée, ce que le personnage apprend après la
  vidéo, le Game Master, l'admin et Notion restent en français (l'id choisi revient à la ligne d'origine).
- Hors français, les mots vides et vagues anglais s'ajoutent aux français (un texte non traduit reste français).

### Unchanged
- Français identique : mêmes listes de mots, même tableau de vidéos, aucune lecture de traduction.
- Aucune migration, aucune Edge Function, aucun réglage, aucun appel au modèle, Notion et Base Caractères non touchés.
- Pistes de sous-titres et teaser par langue : proposés (lot M6b), non faits.

## [Multilingue, M8b : langue dans Notion et lecture française en base] — 2026-12-09

### Added
- Base Notion « Questionnaire AVA » : propriété « Langue » (Français, Anglais, Allemand, Espagnol), remplie par
  `sync-questionnaire` depuis `sessions.locale` (lue côté serveur, jamais depuis la page).
- Table `questionnaire_french_readings` (migration `20261209120000`, admin seulement) : la lecture française d'un
  questionnaire répondu hors français est la même pour toute l'équipe (admin, export Markdown, Notion).
- `sync-questionnaire`, action admin `french_reading` : ajoute la traduction française sous le texte d'origine dans
  les colonnes verbatim et « Avis global » de la ligne existante ; aucune colonne neuve, aucun appel au modèle.

### Changed
- « Lire en français » (admin) enregistre la lecture en base puis l'envoie à Notion ; l'export lit la base. Le
  cache navigateur de M8 ne sert plus que de secours. Français inchangé.

## [Multilingue, M8 : questionnaire à la voix et analyse en anglais] — 2026-12-09

### Added
- 97 textes d'interface du questionnaire à la voix (catalogue : 323), questions de l'admin traduisibles (portée
  `questionnaire`, panneau Expérience › Langues), langue de la personne dans les relances et la note inférée,
  relances anglaises interdites, messages de dictée dans la langue de la session.
- Admin : filtre par langue, langue des verbatims, « Lire en français » avec coût affiché avant l'appel ; export
  Markdown avec la langue et la lecture française quand elle existe.

### Changed
- `MAX_DRAFT_TEXTS` 240 → 400 (plafond de coût 0,05 $ inchangé).

### Unchanged
- Français, valeurs stockées, prompts français ; aucune migration, aucune Edge Function, aucun réglage.

## [Multilingue, M5 : règles du moteur en anglais] — 2026-12-08

### Added
- Lexique typé par langue (`src/services/lexicon/`) : règles françaises déplacées à l'identique, règles anglaises
  avec leur corpus (`en.corpus.test.ts`).
- 60 textes d'interface au catalogue (messages et alertes du parcours, erreurs de micro, boutons du lecteur vidéo)
  et la phrase de correction d'identité parmi les répliques scriptées. Aucune traduction écrite.

### Unchanged
- Comportement français et prompts ; aucun réglage, aucune migration, aucune Edge Function.

## [Multilingue, M4 : personnages dans la langue de la session] — 2026-12-08

### Added
- Contrat de langue non tronquable pour Max et Emma en session non française ; les faits restent en français.
- Répliques scriptées (décrochage, rappel, secours) traduisibles : portée `character` de `translations_global`,
  éditeur Expérience › Langues › Répliques scriptées, brouillons LLM à coût affiché. Sans traduction, la phrase
  française est dite et signalée.
- Game Master : note de langue dans le message de données d'une session non française.
- Critère `native_language`, corpus anglais et `npm run eval:language`.

### Changed
- Français inchangé : prompt des quatre variantes identique octet pour octet.
  [Détail](docs/plan_multilingue_ava.md#exécution-lot-m4-8-décembre-2026).

## [Configuration commune, S2 lot 3 : tout comparer à la référence figée] — 2026-12-08

### Added
- Admin › Mon compte › « Comparer les environnements » : bloc « Écarts à la référence figée » couvrant toutes les
  clés `ava_*`, les profils des personnages, les copies des fiches et l'orchestration publiée ; tout écart est en
  rouge, sandbox-ulrich comprise. Exceptions voulues (état émotionnel, questions complémentaires) montrées sans être
  comptées. Lecture seule, aucune écriture.

### Changed
- Sortie, appareils, langues et base d'évaluation sont comparés comme les autres réglages (fin de la catégorie
  « propre par nature »). [Détail](docs/plan_configuration_commune.md).

## [Multilingue, M3c correctif : textes validés lisibles sans session] — 2026-12-08

### Fixed
- Un visiteur sans session recevait « permission denied » sur `translations_global` : les règles équipe et
  testeurs s'appliquaient à tous les rôles. Migration `20261208180000_translations_global_anon_read.sql`
  (règles limitées à `authenticated`), à faire appliquer par Lovable. Le test local accordait à `anon` des
  droits absents en production ; il reprend maintenant les mêmes. Anglais ouvert seulement après.

## [Multilingue, lot M3c : une seule traduction pour tous les environnements] — 2026-12-08

### Changed
- Une ligne par (langue, portée, entité, champ), sans environnement : nouvelle table `translations_global`,
  la même pour toutes les sandboxes et la production. Seule l'ouverture d'une langue
  (`ava_locale_settings`) reste propre à chaque environnement. « Héritée de production » supprimée.
  Joueurs : textes validés ; testeurs invités : relus et validés ; équipe : tout.
- Migrations à faire appliquer par Lovable : reprise des 166 lignes (valeur, statut, origine, source, dates ;
  arrêt si un texte existe dans deux environnements), puis validation des textes anglais sur instruction
  d'Ulrich. Additif : l'ancienne table `translations` reste intacte.
  [À coller](docs/prompt_lovable_translations_m3c.md).

### Added
- Éditeur : « Marquer relu la sélection » et « Valider la sélection » sur les lignes filtrées, avec
  confirmation du nombre ; chaque statut relu en base, échec affiché.

### Fixed
- Aucun statut n'avait été enregistré le 8 décembre : aucune écriture de statut n'apparaît dans les
  statistiques de la base ; seul un bouton par ligne existait (166 clics).
- CI : deux tests d'écran lisaient les réglages réels de production, modifiés le 8 décembre ; ils sont
  désormais autonomes (run 48080443430).
- La porte de publication suit les statuts modifiés sans recharger la page.

## [Configuration commune, S2 lot 2 : environnements alignés sur sandbox-ulrich] — 2026-12-08

### Changed
- Données (aucun code) : production, sandbox-romed, sandbox-benoit et sandbox-julien reçoivent les réglages,
  identifiants de services, personnages, copies de fiches et orchestration publiée de sandbox-ulrich. Exceptions
  décidées par Ulrich : état émotionnel et questions complémentaires. Sauvegarde et retour arrière préparés,
  référence figée de sandbox-ulrich ajoutée. Aucun appel réel depuis ; aucune publication Lovable.
  [Compte rendu](docs/alignement_environnements_s2_2.md).

## [Multilingue, correctif M3b : brouillons LLM dans les bornes de proxy-llm] — 2026-12-08

### Fixed
- Volet Traductions, « Brouillons LLM » : la génération échouait (`max_tokens out of range (1-4000)`).
  Un lot de 60 textes longs demandait jusqu'à 4 470 jetons, au-delà du plafond de 4 000 de proxy-llm ; son
  schéma de réponse pouvait aussi dépasser 4 000 caractères et être ignoré. Les lots se ferment désormais
  sur trois bornes : 60 textes, 4 000 jetons de réponse, 4 000 caractères de schéma
  (`draftKeyBatches`, `draftCallMaxTokens`). Catalogue entier : 4 appels, ≈ 0,015 $ par langue (inchangé).
  Aucune Edge Function modifiée.

## [Admin : « Comparer les environnements » dans Mon compte] — 2026-12-08

### Changed
- La page passe d'Expérience à **Mon compte**, juste avant « Comment ça marche »
  (`/admin/mon-compte/comparer-environnements`) ; l'ancienne adresse y renvoie. Contenu inchangé,
  toujours en lecture seule.

## [Multilingue, lot M3b : écrans joueur dans la langue de la session] — 2026-12-08

### Added
- `src/services/locale/uiText.tsx` : `UiTextProvider` (langue de la session, traductions lues au premier
  passage puis en cache, écran inchangé pendant le chargement, retour au français immédiat), `useUiText()`
  (français du catalogue sans fournisseur) et `useUiTextLocale()`.
- `src/services/locale/review.ts` : porte de publication (`publicationCheck` : chaque texte validé et à jour
  dans l'environnement, production héritée comprise) ; export CSV et JSON pour le relecteur (clé, écran,
  français, traduction, statut) ; import qui n'écrit que des brouillons `origin = import` (statut du fichier
  ignoré, clé inconnue, repères manquants ou français changé depuis l'export : ligne ignorée et signalée).
- Admin › Expérience › Langues : « Publique » désactivée et refusée à l'enregistrement pour une langue
  incomplète, avec le nombre de textes non validés et périmés ; volet Traductions : « Exporter CSV »,
  « Exporter JSON », « Importer (brouillons) ».

### Changed
- Catalogue français : 34 → 166 clés (porte invitée, cartes du briefing actuelles, choix du personnage,
  conversation, questionnaire écrit, fin, confidentialité) ; champ `match` retiré.
- Écrans joueur sur `uiText(clé)` : `PublicAccessGate`, `ExternalTestAccessGate`, `WelcomeScreen`,
  `FilmQuestionScreen`, `VolunteerBriefingScreen` (cartes de `volunteerBriefing.ts` par clés),
  `CharacterSelectScreen`, `CallingMaxScreen`, `ConversationScreen`, `QuestionnaireScreenPRD4`,
  `ThanksScreen`, `Privacy` ; `IndexPRD4` fournit la langue de session. Messages d'erreur d'invitation
  par clé (`externalTestAccessError`), texte français inchangé.
- Accueil : le choix de langue passe au-dessus du titre (affiché seulement si une seconde langue est
  ouverte, comme avant).
- Brouillons LLM par lots de 60 textes (240 au plus, 0,05 $ au plus) ; consigne de traduction fidèle,
  phrase par phrase. Catalogue entier ≈ 0,015 $ par langue (3 appels).

### Tests
- `frenchScreens.test.tsx` : 55 instantanés du rendu français pris sur main avant le lot (commit
  `4b336a64`), identiques après.
- `catalog.test.ts` : le contrôle mot pour mot est remplacé par « chaque écran appelle sa clé » et « plus
  aucune phrase du catalogue en dur ». `review.test.ts`, `uiText.test.tsx`, import dans
  `TranslationsPanel.test.tsx` (requêtes allégées : 37 s → 6 s).
- E2E : clic English → accueil anglais avant « Start », retour Français identique ; accueil sans seconde
  langue inchangé et sans lecture ; parcours complet sans voix en `en` ; `locales-admin.spec.ts` : langue
  incomplète refusée à la publication. Suites existantes inchangées.

### Notes
- Restent en français : portes d'accès (affichées avant le choix de langue), bouton « Passer » du lecteur
  vidéo (M6), questionnaire à la voix (M8), messages d'erreur et notifications (M5).
- Aucune traduction écrite en base, aucun réglage changé, aucune Edge Function, rien en production.

## [Multilingue, lot M3a : table des traductions, catalogue français, éditeur] — 2026-12-08

### Added
- Migration additive `supabase/migrations/20261208120000_translations.sql` : table `translations` (environnement,
  langue `en | de | es`, portée, entité, champ, texte, source française et empreinte, statut `draft → reviewed →
  validated`, `stale`, origine, relecteur et validateur). RLS : équipe admin tout ; joueurs, anonymes compris, les
  seules lignes validées de production ; testeur invité aussi les lignes relues ou validées de sa sandbox.
  Prompt Lovable : `docs/prompt_lovable_translations_m3a.md` ; appliquée par Lovable le 8 décembre
  (`drizzle/migrations/0032_translations_table.sql`), relue vide avec RLS et 6 règles.
- `src/services/locale/catalog.ts` : catalogue français typé de l'interface joueur (34 clés stables : porte d'accès,
  accueil, question du film, boutons du briefing, appel, consentement newsletter), repères `{name}`, empreinte de
  source.
- `src/services/locale/translations.ts` : lecture par langue et environnement en un appel, en cache (la sandbox
  remplace la production) ; texte manquant → français, alerte en sandbox, erreur en production ; fonctions de
  l'éditeur (brouillon, relu, validé, périmés) avec relecture après écriture.
- `src/services/locale/translationDrafts.ts` : brouillons LLM par `proxy-llm` (`openai/gpt-5.6-luna`, JSON strict,
  repères vérifiés), coût estimé affiché avant l'appel, refus au-delà de 60 textes ou 0,05 $.
- Admin › Expérience › Langues, volet 3 « Traductions » (`TranslationsPanel.tsx`) : filtres langue, statut, écran,
  recherche ; français à gauche, langue à droite ; enregistrer, marquer relu, valider ; périmés ; brouillons LLM.

### Changed
- `requestGamiwaysNews` : langue d'inscription = langue de la session si la newsletter l'a (`fr`, `en`), sinon
  français comme avant ; exception M3 retirée de `noHardcodedLocale.test.ts`.

### Tests
- `catalog.test.ts` (chaque texte du catalogue figure mot pour mot dans l'écran qui l'affiche),
  `translations.test.ts`, `translationDrafts.test.ts`, `TranslationsPanel.test.tsx`,
  `src/integration/translationsRls.integration.test.ts` (PGlite), cas newsletter.

### Notes
- Aucun écran joueur modifié (campagne de tests du 11 au 26 décembre sur sandbox-benoit) : les écrans liront le
  catalogue au lot M3b. Aucun réglage, aucune Edge Function, rien en production ; aucun brouillon LLM généré.
- Lu par le MCP Lovable : `sessions.locale` présente ; redéploiement des Edge Functions M2 consigné dans la tâche Notion (30 novembre) ; écoute EN/DE
  d'Ulrich non consignée.

## [Mémoire des appels longs, S5 lot 2 : faits établis jamais coupés] — 2026-12-08

### Changed
- `mergeConversationMemory` : le prénom de l'interlocuteur n'est jamais celui d'un personnage de la famille (Ava,
  Max, Emma, Léo, Mona) ; un prénom posé ne change que s'il est complété ou si le joueur se nomme lui-même dans la
  phrase du tour (`resolveInterlocutorName`, `playerNamesHimself`). Phrase transmise par le Game Master
  (`persistPostTurnMemory`), le rejeu (`rebuildMemoryAtTurn`) et le banc des séquences.
- Prompt `optimized_v3` : bloc « Faits établis de l'appel » (prénom et statut, promesses, faits confiés) en tête de la
  mémoire, 600 caractères hors des 1 200 (`formatConversationMemoryForPrompt`) ; promesses avant les fils ouverts.
- Prompt `optimized_v3` : **résumé de session envoyé** (décision d'Ulrich), section « MÉMOIRE DE SESSION — TOURS
  ANCIENS » après la mémoire, 800 caractères coupés à une phrase. Limite de contexte + 1 400 caractères.
- Mémoire : un texte qui n'est qu'un identifiant (« max_thread_ycrgkl ») est écarté, un identifiant collé devant une
  phrase est retiré, y compris dans les mémoires déjà enregistrées (`stripIdentifierText`).
- `eval:measure:long-calls` mesure la mémoire et le résumé tels que le prompt les envoie.

### Tests
- `src/services/conversationMemoryLongCall.test.ts` (34 tests : prénom, bloc borné, résumé, identifiants).

### Notes
- Fin d'appel sur les trois appels du lot 1 : 7 faits présents sur 15, 0 déformé, 8 perdus (avant : 5, 1, 9) ;
  promesses envoyées à tous les tours (avant : 0 sur 3 et 4 sur 12) ; plus aucun identifiant. Rejeu payant ≈ 0,01 $ ;
  banc S1 (0,84 $) : longueur, tics et note du juge inchangés dans le bruit.
- Aucun résumé du 1er au 3 décembre dans les sandbox : `summarize-session` appelait le modèle retiré
  `google/gemini-2.5-flash` (cause établie, lecture seule) ; `bbfbf228` sans mémoire : Game Master en 404 sur 26 tours.
- Aucun réglage, aucune migration, aucune Edge Function ; rien publié. Protocole C à faire par Ulrich.

## [Mémoire des appels longs, S5 lot 1] — 2026-12-08

### Added
- `npm run eval:measure:long-calls` (`scripts/eval-judge/longCallMemory.ts`), lecture seule : `--list` classe les
  appels sandbox par échanges entendus (résumé gardé, mémoire du Game Master écrite) ; `--session --facts` relève, à
  chaque réplique, fenêtre, mémoire formatée pour le prompt, consigne, résumé et relevé des sections du journal, et y
  cherche des faits donnés. Faits suivis : `docs/eval/long_calls/facts_*.json`.

### Documentation
- `docs/plan_memoire_appels_longs.md` : constat (5 faits présents sur 15 à la fin des trois appels les plus longs,
  1 déformé, 9 perdus), causes et proposition du lot 2 ; `docs/prompt_reprise_memoire_appels_longs_lot_2.md`.

### Notes
- Aucun appel de 25 échanges avec Max dans les sandbox (24 au plus), un seul avec Emma (septembre) : protocole C à
  faire par Ulrich. Résumé de session absent du prompt `optimized_v3` ; mémoire coupée à 1 200 caractères ; prénom du
  joueur remplacé par « Max » dans `e019831f`. Aucun changement du jeu, aucun appel au modèle, aucun réglage.

## [État d'appel unique, S4 lot 3] — 2026-12-07

### Added
- `src/services/gmCarryOver.ts` : réducteur pur du report du Game Master (conseil, état de parole, émotion, états des
  personnages, sujets couverts), six événements et cinq sélecteurs ; `gmCarryOver.test.ts` (17 tests, dont l'égalité
  avec une copie du code des six sites sur 12 288 comparaisons).
- `npm run eval:measure:delivery-copy` (`scripts/eval-judge/deliveryCopyMeasure.ts`) : compare, en lecture seule, le
  bloc « CONTINUITÉ PRIVÉE » de la copie `deliveryByCharacter` et celui des reçus du journal.

### Changed
- `IndexPRD4.tsx` : `pendingGmGuidanceRef`, `pendingSpeechStateRef`, `pendingEmotionalStateRef`,
  `gmTopicsCoveredRef` et `characterStateRef` remplacés par une seule ref `gmCarryOverRef`, changée par les
  événements du réducteur et lue par ses sélecteurs.

### Documentation
- `docs/plan_etat_appel.md` (lot 3 : sites, asymétries gardées, mesure et décision sur la seconde copie des reçus),
  `docs/prompt_reprise_memoire_appels_longs_lot_1.md`.

### Notes
- Aucun changement de comportement : entrées du prompt identiques (appel `176f605c` 8/8, banc 22/22). Trois
  asymétries gardées pour décision d'Ulrich. Seconde copie des reçus gardée (606/608 blocs identiques sur 77 sessions
  sandbox-ulrich ; deux ouvertures d'appel ratées n'existent qu'au journal). Aucun réglage, migration ni Edge Function ;
  non publié.

## [État d'appel unique, S4 lot 2] — 2026-12-07

### Changed
- `processPRD4Turn` : jointure, rang de l'échange, récit en cours, suite de récit, souvenirs écartés, déjà dit,
  rappel, départ brusque et présentations lus dans l'état d'appel (`callState.ts`) ; `replyLimitForTurn` reçoit
  `account` (sélecteur) au lieu de l'historique du personnage.
- `IndexPRD4.tsx` : le départ sans au revoir se lit par `selectIsAbruptCallLeave` ; `queryReplay.ts` lit les souvenirs
  écartés par le sélecteur.

### Removed
- Anciennes boucles : `crescendoExchange`, `accountState`, `isAccountFollowUp`, `souvenirsToSetAside`,
  `alreadySaidSentences`, `buildAlreadySaidBlock`, `joinUnheardPlayerTurn`, `lastPlayerSentenceOfCall`,
  `isAbruptCallLeave`, `previousCallLeftAbruptly`, `isRecallOfCharacter`, `earlierSelfIntroductions`. Figées pour les
  tests d'égalité seulement dans `src/services/callState.legacyOracle.ts`.

### Documentation
- `docs/plan_etat_appel.md` (lot 2, décision sur le report du Game Master et la seconde copie des reçus),
  `docs/eval/banc_conversation_20261207_s4-lot2-b687a26e.md`, `docs/prompt_reprise_etat_appel_lot_3.md`.

### Notes
- Aucun changement de comportement : entrées du prompt identiques (appel `176f605c` 8/8, banc 22/22) ; tests migrés
  sans perte de cas. Aucun réglage, migration ni Edge Function ; non publié.

## [État d'appel unique, S4 lot 1] — 2026-12-07

### Added
- `src/services/callState.ts` (pur) : réducteur de l'état d'appel (événements `player_turn`, `reply`, `revise`),
  jointure `joinUnheardTurn` et sélecteurs égaux aux anciennes fonctions : `crescendoExchange`, `accountState`,
  `isAccountFollowUp`, `souvenirsToSetAside`, `buildAlreadySaidBlock`, `isRecallOfCharacter`,
  `previousCallLeftAbruptly`, `earlierSelfIntroductions`, `isAbruptCallLeave`. 29 tests, dont l'égalité sur chaque
  préfixe des 22 historiques du banc.
- Mode gratuit `--inputs-only` d'`eval:replay:call` et d'`eval:bench` : entrées du prompt relevées sans appeler le
  modèle (`evaluationOverrides.onCharacterInput`, sans session seulement), pour comparer avant / après.

### Changed
- `processPRD4Turn` lit le rang de l'échange dans l'état d'appel ; valeurs identiques (preuve dans le plan).
- Exports sans changement de comportement : `replyWasHeard`, `cutBeforeHeard`, `SELF_INTRODUCTION`,
  `pickAlreadySaid` (sélection du déjà-dit partagée).

### Documentation
- `docs/plan_etat_appel.md` (inventaire des parcours de l'historique, lot 1, lot 2),
  `docs/eval/banc_conversation_20261207_s4-lot1-0bc10e4f.md`, `docs/prompt_reprise_etat_appel_lot_2.md` ; carte des
  chantiers, plan du banc et état courant à jour.

### Notes
- Aucun changement de comportement : entrées du prompt identiques sur l'appel `176f605c` (8/8) et le banc (22/22).
  Aucun réglage, migration ni Edge Function ; non publié.

## [Comparer les environnements, S2 lot 1] — 2026-12-07

### Added
- Admin › Expérience › « Comparer les environnements » (`EnvironmentComparisonTab`), en lecture seule : pour la
  production et les quatre sandbox, valeur effective et provenance de 53 réglages vus ou entendus par le joueur
  (sortie, cadre et Game Master, réplique, souvenirs, extraits, cinématiques, parole, appel, questionnaire, appareils,
  langues, base d'évaluation), classés « Différent », « Identique partout » ou « Propre par nature », écarts en tête.
- `src/services/environmentComparison.ts` (pur, 14 tests) : même règle que `resolveSettingRows` pour `admin_settings`,
  version publiée de chaque environnement pour l'orchestration, normalisation par champ, signalement (⚠) d'un champ
  absent de la ligne sandbox que la copie locale de l'appel lirait au défaut du code ; alerte quand un environnement
  ne rend aucune ligne (RLS : zéro ligne sans erreur).
- `src/services/environmentComparisonReader.ts` : deux SELECT, aucune écriture.
- `getDefaultLLMSettings`, `getDefaultGameplaySettings` (settingsService) et `DEFAULT_ACTIVE_TTS_PROVIDER` exportés
  pour lire les défauts du code sans les recopier.

### Documentation
- `docs/plan_configuration_commune.md` (inventaire des réglages, lot 1, lot 2 à décider),
  `docs/rapport_environnements_20261207.md` (état des cinq environnements pour la discussion Ulrich / Benoît / Romed),
  `docs/prompt_reprise_etat_appel_lot_1.md` (S4 lot 1) ; carte des chantiers et état courant à jour.

### Notes
- Aucun réglage modifié, aucune migration, aucune Edge Function, rien publié. Banc S1 sans objet (aucun changement
  de parole).

## [Banc de conversation S1, lot 2 : scénarios fixes, mesures, juge] — 2026-12-07

### Added
- `npm run eval:bench` : 22 scénarios figés (`scripts/eval-judge/benchScenarios.json`, 9 catégories, Max et Emma,
  trois sandbox) rejoués dans la chaîne actuelle, 3 passages par défaut, avec mesures automatiques (mots, tics,
  phrases déjà dites, souvenirs redonnés, chronologie, langue), juge sur 6 (répond, personnage, fidèle),
  avant / après avec bruit, coût annoncé puis coût réel lu dans `llm_usage`. Options `--extract-spec`,
  `--baseline`, `--rejudge-missing`, `--max-cost-usd` ; production refusée.
- Module pur `src/services/conversationBench.ts` et ses tests ; `scripts/eval-judge/replayCharacterTurn.ts`
  partagé avec le rejeu d'appel du lot 1.

### Documentation
- `docs/plan_banc_conversation.md` (lot 2 : usage, grille du juge non calibrée, bruit, premier passage et sa
  lecture) ; rapport `docs/eval/banc_conversation_20261207_origin-main-55b6c737.md` (1,68 $).
- `docs/prompt_reprise_configuration_commune_lot_1.md` (S2 lot 1 : comparer les environnements, lecture seule).

### Notes
- Aucun changement du jeu, aucun réglage, aucune télémétrie ajoutée (décision d'Ulrich ; à reproposer après le
  17 décembre). Plafond du juge porté de 400 à 1 200 jetons : le JSON était coupé une fois sur trois.

## [Campagne de tests de décembre, lot 1 : invitations et configuration] — 2026-12-07

### Fixed
- Invitations de test : le bon mot de passe d'une nouvelle invitation était refusé quand le navigateur gardait
  l'accès d'une autre invitation, même révoquée (test de Quentin, 4 décembre). Migration
  `20261207120000_external_test_invitation_switch_and_code_copy.sql` : le nouvel accès remplace l'ancien ; ajoute
  aussi la colonne `code_ciphertext` jamais appliquée (mot de passe réaffichable dans la console).
- Écran du mot de passe : la limite de 5 essais par 10 minutes est dite (« Trop d'essais… Patientez N minutes »)
  au lieu de « Réessayez dans quelques instants ».

### Documentation
- [Constat](docs/constat_invitation_refusee_20261204.md) avec la chronologie du 4 décembre et la consigne à Benoît.
- [Configuration de la campagne](docs/configuration_campagne_tests_decembre.md) : écarts sandbox-benoit /
  sandbox-ulrich (cadre bénévole désactivé chez Benoît, avatar vidéo, extraits non calés, recherche simple…),
  proposition à valider, options pour le rôle du joueur. Aucun réglage modifié.

### Notes
- Migration **non appliquée** : accord d'Ulrich puis chat Lovable. Aucune Edge Function à redéployer. Non publié.
- [Reprise lot 2](docs/prompt_reprise_campagne_tests_decembre_lot_2.md).

## [Souvenirs et extraits vidéo, lot 17 : souvenirs dans l'onglet Extraits] — 2026-12-07

### Added
- Admin › Expérience › Extraits : sous chaque vidéo, ses souvenirs (« Timeline ») et un volet avec le texte lu dans l'index.
  Plusieurs fragments, référence sans texte indexé et lecture vide ou refusée sont dits à l'écran.

### Fixed
- Aide « phrase repère » (extraits et cinématiques) : elle annonçait un démarrage immédiat quand la phrase est introuvable.

### Notes
- Ni migration ni Edge Function. Non publié.
- [Constat](docs/constat_souvenirs_dans_onglet_extraits_lot_17.md).

## [Souvenirs et extraits vidéo, lot 16 : case « Après la réplique » par vidéo] — 2026-12-07

### Added
- Case « Après la réplique » (Notion « Vidéos AVA », créée avec l'accord d'Ulrich, aucune vidéo cochée par l'agent). Cochée,
  l'extrait joue après la voix, micro retenu jusqu'au retour, quel que soit le réglage général. Non cochée : rien ne change.
- Colonne additive `video_triggers.after_reply` (faux par défaut), lue par `sync-notion` (tolère colonne ou propriété absente).
- Onglet Extraits : état de la case. Journal « Décisions vidéo » : dit que la case a retenu la vidéo.

### Changed
- « À la phrase repère » : attente maximale 20 s → 45 s.

### Fixed
- Vidéo calée : jamais montrée si aucune voix n'est audible après 10 s (correctif repris de la PR #418).

### Notes
- Non faits à la fusion, puis faits le 7 décembre : migration, redéploiement de `sync-notion`, publication `8689c068`, écoute
  d'Ulrich réussie (hôtel après la parole). Non réécouté : un extrait non coché à la phrase repère.
- [Constat](docs/constat_case_apres_replique_lot_16.md).

## [Souvenirs et extraits vidéo, lot 15 : l'hôtel encore trop tôt] — 2026-12-07

### Documentation
- Cause : le réglage des extraits était sur « Pendant la parole » en sandbox-ulrich ; passé par Ulrich sur « À la phrase repère ».
- Décision : case par vidéo « Après la réplique » (lot 16, non codée).
- [Constat](docs/constat_hotel_trop_tot_et_case_apres_replique_lot_15.md). Aucun code.

## [Fiabilité de la CI, lot 3 : micro en attente de l'accueil] — 2026-12-07

### Fixed
- Premier appel : le micro (clic, barre d'espace, mains libres) attend que l'accueil soit enregistré, avec « Un instant… ».
  Parler avant abandonnait l'ouverture : pas d'accueil, session notée abandonnée, bouton du questionnaire perdu.

### Verification
- Deux tests e2e retiennent la lecture de l'état d'appel : rouges avant, verts après.
- « questionnaire conversationnel au clavier » : 20/20 verts sur 10 répétitions des deux variantes, test inchangé.
- [Cause et preuves](docs/plan_micro_avant_accueil.md). Non publié, non essayé en usage réel.

## [Fiabilité de la CI, lot 2 : les e2e avant push] — 2026-12-07

### Added
- `npm run test:e2e:prepush` : Chromium, iPhone et iPad, 4 workers, une reprise, refus d'un serveur déjà ouvert.
- Règle dans AGENTS.md (approuvée par Ulrich) et [constat des mesures](docs/constat_fiabilite_ci_ava_lot_2.md).

### Verification
- Les 8 runs rouges du constat du lot 1 échouent aussi en local ; la sélection retenue les couvre tous.
- Environ 4 min ; test « questionnaire conversationnel au clavier » encore instable, non corrigé.

## [Souvenirs et extraits vidéo, lot 14 : la vidéo après la phrase repère] — 2026-12-07

### Changed
- Calage « À la phrase repère » (extraits) et « Cinématique à la phrase repère » : la vidéo vise la **fin** de la phrase repère,
  jamais avant que la voix soit audible ; repère introuvable → fin de la première vraie phrase (`cueAlignedStart.ts`). Avancée
  seulement pour garder le temps d'écran minimal, jamais avant le début de la phrase. Décision d'Ulrich après écoute : « plutôt
  après que trop tôt ».

### Verification
- Appel d'écoute d'Ulrich (07.12 09:51, sandbox-ulrich) : hôtel joué trop tôt (repère = première phrase), abri juste,
  `extract_identity_question` et `extract_feeling_question` vus au journal, aucun `overlay_*` d'abandon ; premier extrait joué.
- Site relu à `13c4ac35` avant le lot. Tests unitaires du calcul, lint, typecheck, `test:regression`, `test:quality`,
  `test:delivery`, e2e « superposition calée ». Constat [écoute et calage](docs/constat_ecoute_calage_apres_repere_lot_14.md).

### Notes
- Non écouté après correction, non publié ; aucune migration ni Edge Function.

## [Souvenirs et extraits vidéo, lot 13 : questions sans extrait et test du calage] — 2026-12-06

### Changed
- Aucun extrait du film quand la question porte sur le ressenti du personnage, ou quand toute la question demande qui est un
  prénom (`extractQuestionBlock`, avant tout appel au modèle ; journal `extract_feeling_question`, `extract_identity_question`).

### Added
- Tests de bout en bout du calage des cinématiques superposées (démarrage à la phrase, réplique finie avant, appel raccroché).
- Constat [questions sans extrait](docs/constat_questions_sans_extrait_lot_13.md) ; brut `docs/eval/extraits_rejeu_lot_13_apres.json`.

### Fixed
- Script de rejeu : un tour écarté avant le modèle n'est plus compté comme une erreur.
- Chiffre du lot 12 : la vidéo à tort sur le ressenti sortait 3 fois sur 4 (1/4 comptait les réussites).

### Verification
- Rejeu payant 27 cas × 4 (accord d'Ulrich, ≈ 0,17 $) : rappel 1,0, faux positifs 0,125 → 0,0.
- Lint, typecheck, `test:regression`, `test:quality`, `test:delivery` ; e2e « superposition » en local.

### Notes
- « À la phrase repère » et « Cinématique à la phrase repère » allumés sur sandbox-ulrich seul. Rien écouté ; ces règles ne sont
  pas publiées ; aucune migration ni Edge Function.

## [Fiabilité de la CI, lot 1] — 2026-12-06

### Fixed
- Installation Playwright : dépendances système et navigateurs séparés et relancés ; l'`apt-get` bloqué est arrêté avant un
  nouvel essai (runs 46904113790, 46906004240). Annotation « INFRA » à l'échec final ; `regression-gates` inchangé.
- Tests instables : A4, P1 Gradium et réglages par appareil attendent l'accueil ; le test des réglages personnages attend la
  fin de l'enregistrement.

### Added
- Cache des navigateurs indexé sur la version de Playwright, écrit depuis main (`playwright-browser-cache.yml`, aucun test).
- Constat [fiabilité de la CI](docs/constat_fiabilite_ci_ava_lot_1.md) et prompt d'audit du 2 décembre versionné.

## [Souvenirs et extraits vidéo, lot 12 : validations, rejeu et cinématiques calées] — 2026-12-06

### Added
- Réglage « Cinématique à la phrase repère » (`OVERLAY_CUE_ALIGNED`, **éteint**, Admin › Cinématiques, mode « Superposer à la réponse ») :
  la cinématique d'ambiance démarre 1,5 s avant la phrase qui contient son repère (`cueAlignedStart.ts` réutilisé), revérifiée à
  l'échéance (`overlay_cue_wait_lost`, `overlay_reply_over`, `overlay_reply_too_short`) ; sinon démarrage immédiat comme avant.
- Constat [validations, rejeu et calage](docs/constat_validations_rejeu_calage_lot_12.md) ; brut `docs/eval/extraits_rejeu_lot_12_apres.json`.

### Verification
- Validations d'Ulrich : « récit au passé » gardé, attente du cauchemar confirmée, « après la réplique » éteint, repère tardif validé.
- Rejeu payant 27 cas × 4 (accord d'Ulrich, ≈ 0,17 $) : rappel 0,882 → 1,0 (hôtel et cauchemar 4/4), faux positifs 0,05 → 0,125
  (**nouveau : `t9-ressenti` 1/4**, repère dans l'ancrage donc hors règle du lot 11, non prouvé) ; Peter 2/4 inchangé.

### Notes
- Rien publié, rien écouté, aucun appel d'écoute, aucune migration ni Edge Function. Pas de test de bout en bout du calage des cinématiques.

## [Souvenirs et extraits vidéo, lot 11 : repère tardif et calage] — 2026-12-06

### Added
- Réglage « À la phrase repère » (`PLACEMENT = "cue"`, éteint) : un extrait silencieux démarre 1,5 s avant la phrase qui contient
  son repère (`cueAlignedStart.ts`, estimation sur le texte), revérifié à l'échéance ; sinon démarrage immédiat comme avant.
- Constat [pourquoi la première vidéo ne s'est pas jouée](docs/constat_cause_extrait_refuse_lot_11.md) : le tour 2 de l'appel
  a refusé l'extrait attendu (`cue_not_in_reply`) et lancé une cinématique dont le repère est à la 4e phrase.

### Changed
- Repère tardif : un repère absent de l'ancrage peut venir de toute la réplique si un mot spécifique de la **question** est porté
  par ce que l'extrait montre (jamais par son dialogue, sans exemption par souvenir). `checkOverlayLink` : option `linkSource`.

### Verification
- Relecture gratuite des réponses brutes du lot 10 (aucun appel au modèle) : `t6-hotel-bis` 0/4 → 3/4, `t9-ressenti` toujours refusé.
  Pas de rejeu payant. Lint, typecheck, `test:regression`, `test:quality`, `test:delivery`.

### Notes
- Rien publié, rien écouté, réglage de calage éteint, aucune migration ni Edge Function. Reproduction en direct non faite.

## [Souvenirs et extraits vidéo, lot 10 : chronologie et récit au passé] — 2026-12-06

### Added
- `pastRecount.ts` : une cinématique (hors extrait) attend pendant que le personnage raconte des faits passés, et revient
  quand il dit son ressenti ; journal `overlay_past_recount`, deux voies (superposée, Game Master).
- Chronologie des extraits : un extrait d'un autre jour que les souvenirs en jeu est écarté, sauf si la question le
  nomme (`out_of_chronology`, `extract_no_candidate_in_order`). Aucune écriture dans Vidéos AVA.
- Réglage `PLACEMENT` des extraits silencieux (« Pendant la parole » défaut / « Après la réplique »), éditeur de déclencheurs.
- Test e2e « récit au passé » ; le test « aucune vidéo pertinente » passe en réponse au présent (sa réplique au passé déclenche désormais la retenue).
- 8 cas de l'appel `6e7526f7` dans le corpus de rejeu ; `docs/eval/extraits_rejeu_lot_10_apres.json`.

### Changed
- Un extrait relié à un souvenir en jeu n'exige plus de mot commun (il garde les contrôles de repère).

### Verification
- Rejeu payant 27 cas × 4 (accord d'Ulrich, ≈ 0,17 $) : rappel 0,882, 0,941 avec l'attente élargie de `souvenir-cauchemar`.
  `t6-hotel-bis` 0/4 et Peter 2/4 restent faux. [Constat](docs/constat_ecoute_chronologie_extraits_lot_10.md).

### Notes
- Rien publié, réglage de placement éteint, aucune migration ni Edge Function. Cause de la vidéo non jouée non établie.

## [Souvenirs et extraits vidéo, lot 9 : extrait au sujet de la question] — 2026-12-06

### Changed
- Sélection des extraits (`extractSelection.ts`) : le lien se prend dans la question ou les deux premières phrases de la
  réplique, avec des mots portés par peu d'extraits (« homme », « porte », « moi » ne lient plus) ; candidats classés
  par la question avant le sélecteur (sans appel supplémentaire). Mots vagues de `overlayVideoSelector` complétés (utilisés
  seulement quand un mot commun est exigé, donc extraits uniquement).
- `npm run eval:extracts` : options `--only` (déjà) et `--pause <ms>` (limite de débit du proxy).

### Verification
- Rejeu payant 19 cas × 4 passages, avant/après (accord d'Ulrich, environ 0,12 $ estimés) : rappel 0,6 → 1,0, hôtel corrigé,
  abri gardé, Peter encore faux 3 passages sur 4. [Constat](docs/constat_selection_extraits_lot_9.md).

### Notes
- Rien publié, aucun réglage changé, aucune migration ni Edge Function. Rien écouté.

## [Souvenirs et extraits vidéo, lot 8 : appel d'écoute] — 2026-12-06

### Added
- Constat de l'appel `176f605c` (extraits hors sujet aux tours 2 et 4) et trois cas de cet appel dans
  `docs/eval/extraits_selection_corpus.json`.

### Notes
- Deux corrections de sélection essayées au rejeu payant puis abandonnées ; aucun code modifié, rien publié.

## [Souvenirs et extraits vidéo, lot 7 : souvenir et extrait au tour de la question] — 2026-12-05

### Added
- Réglage « Recherche fusionnée (question seule + contexte) » (`RAG_QUERY_FUSION`), désactivé par défaut : deux
  recherches en parallèle, résultats alternés ; relances et première phrase inchangées ; trace `rag.fusion`.
- `npm run eval:replay:query` : compare en lecture seule les textes cherchés sur de vraies questions.

### Changed
- Réglage `MIN_TURNS_BETWEEN` des extraits 2 → 1 sur `sandbox-ulrich` seul (accord d'Ulrich, relu), après sa
  synchronisation des vidéos (31 parlés désormais vérifiés en base).
- Extraits silencieux : 4 s pour démarrer au lieu de 2,5 (vidéo transformée en superposition inchangée). L'abandon
  journalise ce qui manquait (vidéo, voix) ; Décisions vidéo l'affiche.

### Verification
- 104 vraies questions, 312 recherches (accord d'Ulrich, environ 0,13 $ estimés) : souvenir attendu dans les 3
  premiers 10/19 → 16/19 avec la fusion (attendus fixés avant la mesure, sur les titres).
- Lint, typecheck, `test:regression`, `test:quality`, `test:delivery` verts en local.
- Après fusion : site publié (`dbc59587` lu à 16:23 UTC), puis `RAG_QUERY_FUSION` activé sur `sandbox-ulrich` seul (relu).
- Non fait : essai d'un extrait parlé, écoute, recette humaine. Aucune migration ni Edge Function.
- [Constat](docs/constat_requete_et_demarrage_lot_7.md) · [prompt du lot 8](docs/prompt_reprise_souvenirs_extraits_video_lot_8.md).

## [Souvenirs et extraits vidéo, lot 6 : vivier à 30 et appel d'écoute] — 2026-12-05

### Changed
- Réglage `RAG_RETRIEVE_K` 11 → 30 sur `sandbox-ulrich` seulement (accord d'Ulrich, relu en base). Aucun code.

### Verification
- Un appel d'Ulrich avec Max (10 répliques) relu dans les journaux : 3 extraits silencieux et 3 vidéos transformées
  montrés, aucun extrait parlé (transcriptions non vérifiées), un extrait choisi mais pas démarré à temps.
- Recherche vue du navigateur : médiane 958 ms (10 répliques à 30) contre 781 ms (26 à 11), non concluant.
- Non fait : recette humaine « film pas vu », extrait parlé, écoute d'Emma. Corpus inchangé.
- Aucune migration ni Edge Function ; lot documentaire, pas de CI complète.
- [Constat](docs/constat_recette_souvenirs_extraits_lot_6.md) · [prompt du lot 7](docs/prompt_reprise_souvenirs_extraits_video_lot_7.md).

## [Souvenirs et extraits vidéo, lot 5 : mesure de la recherche] — 2026-12-05

### Added
- `npm run eval:replay:pool` : rejoue en lecture seule la recherche des souvenirs avec deux viviers de candidats et
  compare souvenirs, durée serveur et volume de reclassement estimé.

### Verification
- 93 vraies questions sandbox, 186 recherches (accord d'Ulrich), environ 0,08 $ estimés ; facture non relue.
- Vivier 11 → 30 : souvenir attendu 7/12 → 11/12 (attendus choisis après lecture), 72/93 questions différentes,
  médiane serveur 443 → 505 ms. Aucun réglage ni comportement modifié.
- Site publié relu à `c0efb28c`. Non fait : recette humaine, extrait parlé, écoute à l'oreille.
- Aucune migration ni Edge Function.
- [Constat](docs/constat_recherche_souvenirs_lot_5.md) · [prompt du lot 6](docs/prompt_reprise_souvenirs_extraits_video_lot_6.md).

## [Souvenirs et extraits vidéo, lot 4 : justesse des extraits] — 2026-12-05

### Changed
- Un extrait du film exige un mot concret commun entre la question ou la réplique et ses textes : une confiance
  élevée ne suffit plus, et « temps, chose, moment, fois, jour, vie, gens, monde » ne comptent pas (accord
  d'Ulrich). Les cinématiques gardent leur contrôle.
- Décisions vidéo : les vidéos écartées sont listées par titre.

### Verification
- Rejeu payant : 32 appels, environ 0,10 $ estimés. Réponses rejugées par la version livrée : extraits attendus
  16/16, faux positifs 0/16 (4 auparavant). Exiger le mot dans la citation donnait 12/16.
- `max:J-2.08` : 25e au vecteur à cause du contexte récent, hors des 11 candidats reclassés ; envoyé premier avec
  30. Aucun réglage modifié.
- Non fait : écoute à l'oreille, recette humaine, extrait parlé (0 transcription vérifiée sur 31).
- Aucune migration ni Edge Function. Publication autorisée par Ulrich après fusion.
- [Constat](docs/constat_justesse_extraits_lot_4.md) · [prompt du lot 5](docs/prompt_reprise_souvenirs_extraits_video_lot_5.md).

## [Souvenirs et extraits vidéo, lot 3 : recette sandbox] — 2026-12-05

### Changed
- Extraits activés (« film pas vu ») : la vidéo transformée attend la réponse de l'extrait de la même réplique et
  ne passe que s'il n'y en a pas (décision d'Ulrich). Motif au journal : « un extrait du film passe devant ».

### Fixed
- Contrôle du lien vidéo : les titres enregistrés en Unicode décomposé ne coupent plus les mots accentués.
- Rejeu des extraits : titres comparés composés ; corpus recentré sur les extraits en ligne (16 cas).

### Verification
- Rejeu payant : 42 appels, environ 0,13 $ estimés ; extraits attendus 16/16, réponses « aucun » 12/16.
- 5 appels courts sandbox-ulrich au micro simulé ; Condition essayée puis Préférence remise.
- Non fait : écoute à l'oreille, extrait parlé, recette humaine, publication. Aucune migration ni Edge Function.
- [Constat](docs/constat_recette_souvenirs_extraits_lot_3.md) · [prompt du lot 4](docs/prompt_reprise_souvenirs_extraits_video_lot_4.md).

## [Souvenirs et extraits vidéo, lot 2 : règle de choix] — 2026-12-05

### Added
- Les références des souvenirs envoyés au personnage (`max:J-1.11`) sont lues dans leurs titres « ### SOUVENIR »
  et suivent le tour. Un extrait relié passe devant (rang de recherche, puis priorité, puis position) avant la
  coupe à 12, avec la mention « souvenir évoqué » au sélecteur, sans identifiant ni texte de souvenir.
- Admin › Expérience › Extraits : « Lien avec les souvenirs » (Sans / Préférence par défaut / Condition).
- Journal : références en jeu, extraits reliés, extrait choisi relié ou non ; ligne dans « Décisions vidéo ».
- 5 cas avec souvenirs au corpus du rejeu et option `--memory`.

### Verification
- Lint (0 erreur), typecheck, régression (113), unitaires (2722), intégration (53), build, livraison (36). Le test
  du réglage Admin est inclus. Écran « Extraits » vu en local (sandbox-ulrich), sans enregistrement.
- Non fait : rejeu payant `eval:extracts`, appel réel, écoute (lot 3), publication. Aucun nouveau déclencheur ni
  appel de modèle, aucune migration ni Edge Function ; extraits inactifs par défaut.
- Limite : sans la variante de prompt `optimized_v3` (défaut du code : `legacy`), aucun lien n'est établi.
- [Prompt du lot 3](docs/prompt_reprise_souvenirs_extraits_video_lot_3.md).

## [Souvenirs et extraits vidéo, lot 1 : vérifié en base] — 2026-12-04

### Verification
- Avec l'accord d'Ulrich (2,2 crédits) : Lovable a appliqué la migration (`drizzle/migrations/0030`, `d1115303`)
  et redéployé `sync-notion` seule ; vidéos resynchronisées depuis sandbox-ulrich (application locale).
- Relu en base : 86 vidéos, 37 extraits dont 33 avec références, 70 références (66 distinctes ; 39 Max, 31 Emma),
  aucune absente des 246 titres « ### SOUVENIR » du même personnage. Empreintes de toutes les autres colonnes
  (hors `updated_at`) identiques avant et après.
- « Anne pense que Peter la protège pour lui » porte toujours `max:J-2.03` (à corriger dans Notion par Romed).
- La réponse de synchro (avertissements) n'a pas été relue. `video_triggers` est commun à tous les
  environnements ; site non publié.

## [Souvenirs et extraits vidéo, lot 1 : synchro des références] — 2026-12-04

### Added
- `sync-notion` lit le champ « Timeline » de « Vidéos AVA » et écrit `video_triggers.memory_refs`
  (`max:J-1.11`), par la fonction pure `parseVideoMemoryRefs`. Migration additive
  `20261204200000_video_triggers_memory_refs.sql`, à appliquer par Lovable.
- Résultat de synchro : `video_memory_refs_synced` et `video_memory_ref_warnings` (ligne illisible,
  propriété absente, colonne manquante). L'écran admin ne les affiche pas.

### Changed
- Exception à la synchro sans effacement : « Timeline » présente et vide vide la liste. Propriété absente
  ou d'un autre type : colonne non écrite.
- Les nouveaux essais sur colonne manquante sont rejoués jusqu'à épuisement, quel que soit l'ordre dans
  lequel la base nomme les colonnes.

### Verification
- Lint (0 erreur), typecheck, régression, unitaires (2708), intégration (53), build, livraison (36).
- Lecture seule des textes réels du 4 décembre : 33 extraits remplis, 70 références (39 Max, 31 Emma,
  66 distinctes), aucune ligne illisible.
- Rien pour le joueur : aucune règle de choix. SQL, redéploiement et resynchro sandbox non faits à la
  livraison (accord d'Ulrich requis). [Prompt du lot 2](docs/prompt_reprise_souvenirs_extraits_video_lot_2.md).

## [Souvenirs et extraits vidéo : cadrage D3] — 2026-12-04

### Added
- [Plan](docs/plan_souvenirs_extraits_video.md) : vérification en lecture seule des références « Timeline » de
  « Vidéos AVA » (70 références, 33 extraits, aucune absente ; une probablement fausse), colonne proposée,
  synchro, règle de choix, tests, lots. [Prompt du lot 1](docs/prompt_reprise_souvenirs_extraits_video_lot_1.md).

### Fixed
- Feuille de route : elle affirmait qu'aucun champ souvenir n'existait.

### Verification
- Documentation seule : aucun code, aucune migration, aucune écriture dans « Caractères » ni « Vidéos AVA »,
  production intacte.
- Les 4 points (schéma, champ vidé, préférence, portée) validés ensuite par Ulrich le 4 décembre.

## [Analyse des vidéos : fonctions Edge redéployées (llm_404)] — 2026-12-04

### Fixed
- Admin › Expérience › Extraits : « Analyse impossible : llm_404 ». Le dépôt nommait déjà un modèle disponible
  depuis le 2 décembre (#368), mais `describe-video` n'avait pas été redéployée et appelait encore
  `google/gemini-2.5-flash`, retiré d'OpenRouter.
- Redéployées par Lovable depuis `972257a5`, avec l'accord d'Ulrich (0,6 crédit) : `describe-video`,
  `transcribe-video` (`google/gemini-2.5-flash-lite`), `rewrite-query`, `rag-question-corpus`
  (`openai/gpt-5.6-luna`). Modèles tels que rapportés par Lovable.

### Verification
- Analyse relancée par Ulrich, relue en base sandbox : extraits sans Description IA passés de 34/37
  (juste après le redéploiement) à 0/37 (relevé du 19 h 36 UTC).
- Non vérifié par un appel réel : `transcribe-video`, `rewrite-query`, `rag-question-corpus`.
  Aucun code modifié, aucune publication du site.

## [Banc de conversation S1, lot 1 : rejeu d'un appel enregistré] — 2026-12-04

### Added
- `npm run eval:replay:call` (`scripts/eval-judge/callReplay.ts`) rejoue un appel sandbox tour par tour avec le code
  du checkout. Les souvenirs et la consigne du Game Master transmise sont figés depuis le journal : pas de nouvelle
  recherche ni de nouveau Game Master. La mémoire est reconstruite depuis les deltas écrits avant chaque tour. Le
  coût est annoncé et plafonné, et la simulation est gratuite. Un rapport côte à côte est écrit dans `docs/eval/`.
- `src/services/callReplay.ts` (pur) : entrées par tour, chacune avec son statut (enregistrée, reconstruite,
  approchée, absente ou actuelle), plus les mesures (mots, phrases, tics, phrases déjà dites) et le rapport.
- `processPRD4Turn` : `evaluationOverrides` pour le rejeu (`frozenRagMatches`, `directorRuntime`, `speechRuntime`,
  `stateProfile`, `sessionSummary`, `skipPostTurn`), ignorés quand une session existe.
- `docs/plan_banc_conversation.md` : inventaire des entrées, télémétrie proposée (non faite), essai sur `973aea25`
  (0,0256 $). `docs/prompt_reprise_banc_conversation_lot_2.md`.

Comportement de la parole inchangé. Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés.

## [Chantiers structurels : gel des micro-lots de parole] — 2026-12-04

### Added
- `docs/plan_chantiers_structurels.md` : diagnostic (consigne de parole répartie et contradictoire, filtres de sortie, état d'appel éparpillé, absence de rejeu fidèle, sandbox divergentes) et ordre des chantiers S1 à S5.
- `docs/prompt_reprise_banc_conversation_lot_1.md` : rejeu fidèle d'un appel enregistré (S1 lot 1).

### Changed
- Feuille de route de décembre : la carte des chantiers structurels remplace l'ordre des vagues ; prompt de parole cohérente lot 15 marqué remplacé.

Documentation seulement : aucun code, migration, fonction, réglage ni fiche modifiés.

## [Parole cohérente, lot 14 : un moment raconté est derrière toi] — 2026-12-04

### Changed
- Récit demandé : un moment déjà raconté n'est pas repassé, même autrement ; à la suite, le personnage avance ; il n'ajoute aucun geste que ses souvenirs ne donnent pas. La fin « détail » porte sur le moment en cours.
- Sur une suite de récit (« et après », « continue », « pourquoi pas »), la recherche demande plus de résultats (15 au plus) et écarte les souvenirs déjà reçus dans l'appel avec ce personnage.

### Fixed
- Une suite précédée d'un reste de phrase (« chalet. Et puis après, ») est reconnue.

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Non écouté, non publié. [Diagnostic et limites](docs/plan_recit_demande.md#lot-14--un-moment-raconté-est-derrière-toi).

## [Parole cohérente, lot 13 : raconter coûte, la fin change] — 2026-12-04

### Changed
- Récit demandé : raconter coûte au personnage (mots cherchés, reprises, morceaux qui ne se recollent pas, jamais deux faits à la suite sans ce qu'ils font) ; la vérification « c'est cela que tu veux savoir » est retirée.
- La fin est décidée par le code, par personnage et dans l'appel : il cale, puis il reste pris par un détail, puis il pose une question qui oblige à prendre position, et le cycle reprend. Les questions déjà posées au joueur lui sont rappelées.
- Dans un récit, une question que le personnage se pose à lui-même n'arrête plus la réplique.

### Fixed
- « C'est ça que tu veux savoir ? », « tu as une question ? », « tu veux que je continue ? » ne sont plus prononcés ; un récit sans question finale ne prononce aucune question adressée au joueur.
- « Pourquoi pas », « vas-y », « je t'écoute » juste après une demande de récit continuent le récit.

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Publié ensuite (`73af31bc`, `data-commit-sha` relu le 4 décembre, déploiement Lovable `f45e8ed6`) ; texte de Max appliqué sur sandbox-ulrich seulement ; écouté (appel `973aea25`). Le lot 12 est publié (`0a5d7e04`) et écouté (appel `2a281016`). [Règles et texte Notion proposé](docs/plan_recit_demande.md#lot-13--raconter-coûte-la-fin-change).

## [Parole cohérente, lot 12 : un moment vécu, pas une déposition] — 2026-12-03

### Changed
- Récit demandé : un seul moment par réplique, vécu et sans recul, hésitations permises, faits déjà dits non redits, puis vérification de ce que l'interlocuteur veut savoir. 8 phrases / environ 70 mots annoncés (15 / 120 avant) ; « dans l'ordre » et « un moment après l'autre » retirés.

### Fixed
- La coupe d'un récit a six phrases de marge (14 phrases / 105 mots) : sur l'appel `78c1bb7e`, les deux récits s'arrêtaient à exactement 15 phrases, sans la question finale.

Aucune migration, aucune Edge Function, aucune fiche modifiée, aucun appel payant. Non écouté, non publié. Le lot 11 est publié (`8707e653`, relu le 3 décembre). [Règles et textes Notion proposés](docs/plan_recit_demande.md#lot-12--un-moment-vécu-pas-une-déposition).

## [Parole cohérente, lot 11 : récit demandé, panne après un début de voix] — 2026-12-03

### Changed
- Une demande de récit (« raconte », « en détail », « m'en dire plus », « et puis après »…, `accountRequest.ts`) ouvre 15 phrases / environ 120 mots à tout échange, sauf hostilité vue par le Game Master ; le personnage entre dans le récit sans annoncer de limite et vérifie à la fin que c'est ce qu'on voulait savoir. Deux réglages Admin.
- Hors demande : longueurs annoncées inchangées, coupe élargie (moitié de mots et deux phrases de marge) ; « au plus une information nouvelle » remplacé par « réponds vraiment à la question posée ».

### Fixed
- Texte en flux : un modèle qui échoue après un début de voix laisse la réplique avec un reçu `failed` (segments joués en entier livrés en voix locale).

Aucune migration, aucune Edge Function, aucune fiche modifiée, aucun appel payant. Publié le 3 décembre (`8707e653`). Le lot 10 est publié (`bf7dd969`, relu le 3 décembre). [Règles et retouches Notion proposées](docs/plan_recit_demande.md).

## [Parole cohérente, lot 10 : coupure pendant l'écriture] — 2026-12-03

### Fixed
- Texte en flux : une réplique coupée pendant que le modèle écrit encore reste au journal avec un reçu (segments entendus, durée audible), placée juste après la phrase du joueur (`cutStreamedReceipt`). Les règles des lots 8 et 9 s'y appliquent.

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Non écouté, non publié. Le lot 9 est publié (`4d832266`, relu le 3 décembre). [Règles et limites](docs/plan_replique_coupee.md#coupure-pendant-que-le-modèle-écrit-encore-lot-10).

## [Parole cohérente, lot 9 : réplique coupée] — 2026-12-03

### Changed
- Réplique coupée en sortie non progressive : les segments de voix locale joués en entier sont enregistrés comme livrés. Sans segment entier, la note privée du personnage dit la durée parlée (ou qu'on ne l'a pratiquement pas entendu), sans affirmer de mots entendus.
- Réponse coupée par le joueur avant d'être entendue (aucun texte livré, moins de 2 s de voix) : sa phrase est jointe à la suivante pour le personnage, le Game Master et la recherche ; journal et écran inchangés (`joinUnheardPlayerTurn`).

### Fixed
- La partie incertaine d'un reçu à préfixe entendu était effacée à la relecture.

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Non écouté. Publié ensuite (`4d832266`, relu le 3 décembre). [Règles et limites](docs/plan_replique_coupee.md).

## [Parole cohérente, lot 8 : seuls les échanges entendus ouvrent la parole] — 2026-12-03

### Changed
- Le crescendo ne compte une phrase du joueur que si sa réponse a été entendue : texte livré, ou au moins 2 secondes de voix avant la coupure (`crescendoExchange`, `speechPace.ts`, seuil fixé dans le code). Réponse annulée, fragment sans réponse et salut d'appel ne comptent plus.
- En voix ou avatar non progressifs, une réplique coupée enregistre sa durée audible (`audibleMs` du reçu de livraison). Texte d'aide de l'ouverture progressive et invariant d'AGENTS alignés.

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Non écouté, non publié. Parité des sandbox reportée à un lot à part. Le lot 7 est publié (`6bbf2f98`, relu le 3 décembre), contrairement à ce que disaient les documents. Lot 8 publié ensuite (`67582efc`, relu le 3 décembre). [Plan, mesures et décisions](docs/plan_parole_debut_appel_parite.md).

## [Parole cohérente, lot 7 : déchets en fin de réplique] — 2026-12-03

### Fixed
- Le modèle ajoute parfois un fragment après sa ponctuation finale, que la voix lisait (« …pour protéger Louise.cuntegn… »). `stripTrailingGarble` (`responseIntentStream.ts`) retire, en toute fin de réplique, une queue sans aucune lettre latine, ou un mot minuscule collé à « . », « ! » ou « ? ».

Aucune migration, aucune Edge Function, aucun réglage ni fiche modifiés, aucun appel payant. Cause côté modèle non établie. Non écouté. [Diagnostic des essais du 3 décembre](docs/diagnostic_deux_sandbox_20261203.md).

## [Parole cohérente, lot 6 : mesure avant/après] — 2026-12-03

### Added
- `src/services/replyLength.ts` : longueurs des répliques entendues (médiane, courtes, longues, question finale, image de la porte), ajoutées au rapport `npm run eval:tics`.
- 109 tours de référence (`scripts/eval-judge/speechLengthTurns.json`) et [rapport de leur rejeu](docs/eval/parole_longueur_20261203_rejeu.md).

Aucun changement de l'application, aucune migration, aucune fiche modifiée. Un rejeu payant (0,488 $, accord d'Ulrich). Défaut trouvé et non corrigé : fragments d'autres alphabets en fin de 4 répliques sur 109. [Résultats](docs/audit_longueur_maniere_de_parler_20261203.md#7-mesure-avantaprès-3-décembre-2026-lot-6).

## [Situation actuelle écrite dans Notion] — 2026-12-03

### Added
- Base Caractères Notion : champ « Situation actuelle », rempli pour Max et Emma.

### Changed
- `sync-notion` copie ce champ mot pour mot dans `character_prompts.situation_summary` ; champ vide : texte conservé et avertissement.
- Fiches Max et Emma : paragraphes « Ton présent immédiat » déplacés d'« Identité fondamentale » vers ce champ ; les quatre morts d'hier et leurs auteurs y sont ajoutés.
- Admin : libellés « Situation actuelle ».

### Removed
- Génération de la situation actuelle par un modèle à la synchro (`situationSummaryWrite.ts`) ; la consigne ne sert plus qu'au juge.

Aucune migration, aucun appel payant par le code. `sync-notion` à redéployer. [Textes et justification](docs/plan_situation_actuelle.md).

## [Crescendo de la parole : ouverture réglée par les échanges et le Game Master] — 2026-12-03

### Added
- Limite par tour (`src/services/speechPace.ts`) : échanges 1 à 4 par personnage, 3 phrases et environ 40 mots, au plus une information nouvelle ; dès le 5e, 5 phrases et environ 70 mots, un fil à la fois ; récit développé (180 mots) au palier `trust` du Game Master, pas avant le 9e. Preuve de pression, contradiction ou hostilité : retour aux limites du début.
- La limite remplace le plafond unique dans le format de sortie ; le code coupe en fin de phrase au-delà (marge d'un quart sur les mots, première phrase toujours gardée), en direct, en batch et en reprise.
- Admin › Expérience › Déroulement global › « Ouverture progressive de la parole » : six nombres réglables (`SPEECH_PACE`).

### Changed
- La ligne d'ouverture du cadre partagé suit le palier Début (nombre réglable) ; `OPENING_PHASE_EXCHANGES` retiré.

Aucune migration, aucune Edge Function, aucun appel LLM ajouté, aucune fiche modifiée, aucun appel payant. Rien publié, rien écouté. [Plan et retouche Notion proposée](docs/plan_crescendo_parole.md).

## [Crescendo de la parole : diagnostic et décision] — 2026-12-03

Documentation seule. Répliques trop longues au début depuis le lot 5 ; Ulrich choisit une ouverture réglée par le nombre d'échanges et le Game Master. [Prompt du lot](docs/prompt_reprise_crescendo_parole.md). Aucun code, réglage, fiche ni publication.

## [Synchronisation Notion : ne plus jamais effacer une valeur enregistrée] — 2026-12-03

### Fixed
- Constat (session sandbox-ulrich `3c3bf318`) : Max ne répondait que des phrases de secours (« Ça a coupé… ») ; les paroles du joueur arrivaient entières. Les resynchronisations de 10 h 46–10 h 47 avaient écrit un `situation_summary` vide dans sandbox-ulrich, sandbox-romed et sandbox-benoit ; sans ce champ, la réplique est refusée avant tout appel au modèle.
- `sync-notion` n'écrit plus aucune valeur vide (situation actuelle, champs de fiche, personnage, vidéos), ne supprime plus de personnage ni de vidéo sans `notion_id`, ne retire une vidéo que si elle n'est plus « En ligne » et que la passe n'a eu aucune erreur, et ne remplace pas le vocabulaire par un instantané vide. Un échec de la situation actuelle est affiché avec le modèle et le code HTTP.
- Conséquence : vider un champ dans Notion ne vide plus l'application (éditeur de l'application pour vider). [Détail](docs/synchro_notion_sans_effacement.md).

### Données (sandbox, accord d'Ulrich)
- Texte de production du 23 novembre recopié dans les six fiches vidées. Production intacte.
- Quatre retouches Notion de la parole faites par Ulrich et vérifiées en lecture seule ; Max et Emma resynchronisés sur sandbox-ulrich.

Edge Function `sync-notion` à redéployer par Lovable ; **ne pas resynchroniser avant**. Aucune migration, aucun appel payant.

## [Parole cohérente : la fiche décide de la longueur et de la façon de dire (lot 5)] — 2026-12-03

### Changed
- Contrat de conversation : les consignes « Longueur » (deux à trois phrases) et « Accroche » sont remplacées par une phrase qui renvoie à la fiche et part de ce que la personne vient de dire.
- Format de sortie : plus de longueur visée ni de fin imposée ; la limite de mots est présentée comme une sécurité technique. Plafond 70 → 180 mots, borne `LLM_MAX_TOKENS` du personnage 480 → 700 (96 mots à 360).
- Gravité : « ta situation pèse sur tout ce que tu dis » ; plus de fil du drame obligatoire en fin de réplique, le détail du décor reste exclu.
- Ligne d'usage des souvenirs : « ils t'aident à répondre juste à ce qu'on te dit ; ne les récite pas ».
- Réglage `LLM_MAX_TOKENS` de sandbox-ulrich : 360 → 700 (accord d'Ulrich). Autres environnements inchangés.

Aucune migration, aucune Edge Function, aucune fiche modifiée, aucun appel payant. Rien publié, rien écouté. [Reprise lot 6](docs/prompt_reprise_parole_coherente_lot_6.md).

## [Audit : longueur et manière de parler, fiches contre code (docs seulement)] — 2026-12-03

- Recette d'Ulrich : mécanique d'appel bonne ; Max récite et dérive (session `90f52567`).
- `docs/audit_longueur_maniere_de_parler_20261203.md` : le code (contrat, format de sortie) vise deux à trois phrases et impose un fil du drame en fin de réplique, la fiche autorise trois mots et refuse la relance systématique ; récit de quinze phrases impossible sous 70 mots ; l'image « coup de pied dans la porte » est écrite dans les fiches Max et Emma. Solutions proposées, aucune appliquée.
- Aucun code, aucune fiche, aucun réglage modifié ; aucun appel payant. [Reprise lot 5](docs/prompt_reprise_parole_coherente_lot_5.md).

## [Question qui rend la parole, autre prénom au rappel, prénom fantaisiste ; cadre sandbox vérifié] — 2026-12-03

- Constat (session sandbox-ulrich `1f7715ae`, 3 décembre) : « Tagada » accepté ; au rappel, « c'est Ulrich » sans réaction (notre ligne de rappel disait « même si elle en donne un autre ») ; « Tu peux me dire ce qui s'est passé ? Ensuite… Ava est enfermée… » (notre ligne de coupure disait « puis reprends la conversation »).
- Question = fin de réplique, tenue par le code (`stopAfterQuestion`, `src/services/responseIntentStream.ts`) : après une question, seules d'autres questions peuvent suivre ; le reste n'est ni prononcé ni gardé dans l'historique. Exceptions : écho d'ouverture d'un ou deux mots (« Quoi ? »), question entre guillemets. La consigne de sortie du personnage le dit aussi. Conséquence acceptée à surveiller : une question rhétorique (« Tu vois ? ») coupe la suite.
- Rappel : un autre prénom doit être relevé (`RECALL_CONTEXT`), avec la citation des mots par lesquels le joueur s'est nommé dans les appels précédents avec ce personnage (`earlierSelfIntroductions`, deux au plus, 120 caractères).
- Départ sans au revoir : la première réponse s'arrête sur la question (`ABRUPT_LEAVE_CONTEXT`).
- Prénom qui sonne comme une blague : ligne ajoutée à `OPENING_PHASE_CONTEXT` (4 premiers échanges) ; un prénom rare ou étranger n'en est pas une. Jugement du modèle, sans liste.
- Plafond de la section cadre : 2 500 → 3 400 caractères ; limite totale de contexte inchangée.
- Cadre éditorial : la version d'orchestration sandbox publiée (`88c5eb8c`, n° 16, 19 novembre) a déjà `frame.enabled = true`, texte identique au défaut. L'état « éteint » noté le 3 décembre était faux ; aucune nouvelle version publiée.
- `typecheck`, lint (0 erreur), `test:quality`, `test:delivery` verts. Aucune migration, aucune Edge Function.
- Non fait : ligne d'usage des souvenirs et mesures (points 1 et 5 : retour de Romed non reçu) ; recette d'appel réel de ces corrections ; aucun appel payant d'évaluation.

## [Ouverture avec le bénévole et rappel dans la même session ; souvenirs lot 2, points 3 et 4] — 2026-12-03

- Constat (session sandbox-ulrich `a342f409`, 3 décembre) : les quatre départs sans au revoir étaient bien notés, mais au rappel Max a redit presque mot pour mot sa réponse du premier appel ; la ligne « CONTINUITÉ » était facultative et rien n'interdisait de se répéter.
- Rappel dans la même session (`isRecallOfCharacter`, `RECALL_CONTEXT`, `src/services/callFarewell.ts`) : à chaque tour d'un rappel du même personnage, ligne fixe du cadre partagé (personnage et GM) : même session = même personne, même si elle ne redonne pas son nom ou en donne un autre ; ne pas se représenter, ne pas refaire l'accueil, ne pas redire. La ligne d'un départ sans au revoir devient obligatoire à la première réponse (relever la coupure et demander ce qui s'est passé).
- « Déjà dit » (`src/services/alreadySaid.ts`) couvre toute la session avec ce personnage, plus seulement l'appel en cours : au rappel, les phrases du premier appel sont listées. Titre : « DÉJÀ DIT PAR TOI À CETTE PERSONNE ».
- Ouverture (`OPENING_PHASE_CONTEXT`, `src/services/volunteerBriefing.ts`) : pendant les 4 premiers échanges avec un personnage, ligne fixe du cadre partagé : il pense avoir la cellule de soutien au bout du fil, ne déballe pas tout, laisse l'appelant mener, et s'étonne si celui-ci sort du rôle (se présente comme quelqu'un d'autre, plaisante, part ailleurs), puis reprend. Briefing : un paragraphe « Mais on t'attend… » dans la carte « Ton rôle : être là » (version `2026-12-03`, la carte se rejoue une fois).
- Plafond de la section cadre : 1 650 → 2 500 caractères (pire cas mesuré 2 471 avec le cadre éditorial activé) ; limite totale de contexte inchangée.
- Souvenirs lot 2, point 3 : la directive relationnelle place ses consignes de comportement (intimité, initiative, réaction crédible, « le RAG fournit des faits… ») avant le moteur de l'appel et les sujets sensibles, chaque sujet cité une fois, liste bornée à 420 caractères (« et N autres »). Point 4 : la déduplication garde ses « ; » et retours à la ligne, et une section n'est marquée « coupé » que si du contenu est retiré.
- Tests : rappel (nom différent, autre personnage), coupure obligatoire, cadre dans son plafond, déjà-dit sur deux appels, directive complète sur les vraies fiches Max et Emma, « coupé » juste. `typecheck`, `test:quality`, `test:delivery` verts. Aucune migration, aucune Edge Function.
- Non fait : activation du cadre éditorial en sandbox (texte à valider), ligne d'usage des souvenirs et mesures (point 1, 2 et 5 : retour de Romed absent), recette d'appel réel.

## [Appel par boutons, lot 2 : au revoir et souvenir d'un départ sans au revoir] — 2026-12-03

- Détection de l'adieu (`src/services/callFarewell.ts`) : la dernière phrase du joueur dans l'appel est comparée à une liste de formules (sans majuscules, accents ni ponctuation, n'importe où dans la phrase, mot entier). Liste modifiable dans Expérience › Déroulement global › « Formules d'au revoir » (`CALL_FAREWELL_PHRASES`, une par ligne, vide = liste par défaut), lue au démarrage de la session.
- Fermeture : quitter par « Terminer l'appel » ou par le raccourci sans adieu (ou sans avoir parlé) écrit `abrupt: true` sur `callClose` dans `conversation_log` et sur l'événement `call_closed`. Raccrocher pendant la sonnerie, chrono épuisé, rechargement, coupure réseau : jamais abrupt. Anciennes sessions sans le champ : jamais de souvenir. Aucune colonne, aucune migration, aucune Edge Function.
- Rappel du même personnage dans la même session : salut court et neutre (« Allô. Oui, c'est Max. » / « Allô… Oui, c'est Emma. »), puis, au premier tour seulement, une ligne « CONTINUITÉ DE L'APPEL » dans le cadre partagé (personnage et GM, texte identique) : le joueur a quitté l'appel sans au revoir, à relever une fois avec ses mots, sans phrase imposée. Jamais chez l'autre personnage, jamais d'une session à l'autre.
- Au revoir = réplique normale : une décision « fin » du Game Master prise sur le tour d'un adieu est ignorée (événement `prd4_farewell_end_blocked`) ; la règle « le personnage ne raccroche jamais de lui-même » reste dans le prompt GM. Raccrocher pendant la parole : coupure nette et réponses tardives écartées par la génération d'appel (inchangé, couvert par les tests).
- Tests : adieu présent ou absent, majuscules, accents, milieu de phrase, liste du back-office ; au revoir suivi d'une réponse ; réponse coupée par le raccrochage ; rappel du même personnage (un seul tour) ; autre personnage ; nouvelle session ; chrono, rechargement et coupure réseau ; ancienne session ; cadre identique personnage/GM (`prd4Orchestrator.test.ts`). `test:quality` (2 546 tests unitaires), `test:delivery` verts.
- Non fait : recette d'appel réel (le serveur local demande le mot de passe d'accès de l'expérience) ; phrases de rappel neutres à signaler dans la tâche Bible des réponses.

## [Feuille de route de décembre 2026 (docs seulement)] — 2026-12-02

- `docs/feuille_de_route_decembre_2026.md` : carte des tâches Notion et des chantiers ouverts, relations, cinq vagues, rang et point de reprise par tâche, compléments pour l'au revoir (A2) et l'ouverture avec le bénévole (A3), protocole de test des appels longs, cadrage des champs souvenir des extraits, chantiers anciens à classer, actions humaines en attente.
- Notion (Gamilab, tâches seulement) : rang et lien sur 15 tâches ; « Corriger la proposition automatique des notes du questionnaire » passée Terminé (#366, #367). Aucun code modifié.

## [Appel par boutons, lot 1 : fin du passage direct entre personnages] — 2026-12-02

- Écran d'appel : « Terminer » devient « Terminer l'appel » (toujours actif, même comportement que le raccrochage) ; aucun « Terminer l'expérience » dans l'appel.
- Raccourci d'appel en haut à gauche : après X échanges complets de l'appel en cours, un bouton par personnage actif, prêt, jamais appelé dans la session et différent du personnage en ligne (`callShortcutTargets`). Un clic ferme l'appel comme « Terminer l'appel », vérifie l'enregistrement, puis ouvre l'écran d'appel du personnage choisi.
- Réglage `CALL_SHORTCUT_AFTER_EXCHANGES` (Expérience › « Échanges avant le raccourci d'appel », 1 à 20, défaut 6), lu au démarrage de la session.
- Retiré : évaluation de passage du Game Master (consigne, JSON, réglages `allowHandoffs`, `minimumHandoffTurn`, `maximumHandoffsPerSession`, `minimumTurnsBetweenHandoffs`, `handoffRules`, `forbidSpontaneousHandoff`, `VOICE_HANDOFF_WAIT_ON_NAME`), réplique retenue, appel transféré, capsule « Appeler X » de passage, état d'offre. Le bail du `HandoffCoordinator` ne sert plus qu'à fermer proprement le post-tour du GM d'un appel. Consigne fixe au personnage : ne jamais proposer de transférer l'appel. `GM_CODE_VERSION` : `gm-2026-12-02-call-buttons`.
- Anciennes sessions : `pending_handoff`, `handoff_count`, `callTransfer`, `handoff_assessment` toujours lus (Admin › Sessions, reprise, export Markdown) ; aucune colonne supprimée, aucune migration. Une action de passage historique sortie d'un Game Master est neutralisée (`unsupported_action`).
- Tests : seuil, personnages proposés, clic → fermeture puis appel, « Terminer l'appel » avant le seuil, réponse GM tardive, reprise d'une session avec `callTransfer`, écrans (mobile, tablette, ordinateur) ; anciens tests de passage supprimés ou réécrits. `test:quality` (2 524 tests), `test:delivery` verts.
- Non fait : rejeu d'un appel complet avec micro simulé ; souvenir d'un départ sans au revoir (lot 2).

## [Appel par boutons : plan et décisions (docs seulement)] — 2026-12-02

- Décisions d'Ulrich consignées : plus de transfert entre personnages pendant l'appel ; « Terminer l'appel » toujours actif dans l'appel, « Terminer l'expérience » seulement sur la grille ; après X échanges (réglable, défaut 6, confirmé par Ulrich), raccourci vers les personnages actifs pas encore appelés ; seul souvenir consigné : un départ sans au revoir, relevé par le personnage avec ses mots au rappel.
- Plan en deux lots et prompt du lot 1 ([plan](docs/plan_appel_par_boutons.md)). Aucun code modifié.

## [Lot 4 : bancs vidéo et synthèse du corpus RAG (sandbox)] — 2026-12-02

- Nouveaux bancs sans écriture : `npm run eval:media` (description et transcription vidéo, catalogue lu en lecture seule, appel OpenRouter direct avec `OPENROUTER_API_KEY`), `npm run eval:rag-corpus` (étape d'analyse et sélection finale sur de vraies questions, cache non touché), `npm run eval:voice-errors` (lecture des alertes). Helpers purs et tests dans `src/services/mediaBench.ts`.
- Prompts, schémas et payloads de `rag-question-corpus` déplacés dans `core.ts` (texte identique) pour que le banc mesure ce que la fonction envoie. Edge Function à redéployer par Lovable : `rag-question-corpus`.
- Mesures (0,004 $ vidéo, 0,033 $ corpus) : `gemini-3.5-flash-lite` meilleure transcription et plus rapide que `gemini-2.5-flash-lite` sur 2 clips, réflexion obligatoire ; `gpt-5.6-luna` fiable sur la synthèse (couverture 100 %, 0 relance), 88 % d'accord avec Flash-Lite 3.5. Aucun défaut modifié (échantillon trop petit).
- `voice_error_events` : 0 événement sur 72 h, capture applicative non encore observée.

## [Lot 3 : mesures des modèles remplaçants (sandbox, docs seulement)] — 2026-12-02

- Vérifié sur sandbox : `voice_error_events` existe (migration appliquée) ; aucun 404 dans `llm_usage` depuis 11:42 ; Game Master sur `openai/gpt-5.6-luna` : 24 tours réussis sur 25 (1 « Conversation turn aborted » côté client), latence médiane 4,6 s, p95 5,6 s, max 6,2 s (l'ancien modèle : 128 délais de 12 s). `check:openrouter-models` : tout au vert.
- Note proposée (`eval:questionnaire-score`, 14 réponses × 2, 0,012 $) : `gpt-5.6-luna` 28/28 proposées, 0 échec, ±1 : 86 % ; `gemini-2.5-flash-lite` 20/28 proposées, ±1 : 80 % ; `gpt-4.1-mini` 21/28, ±1 : 90 % (1 échec) ; `mistral-small` 23/28, 3 échecs. Le seuil de confiance et le modèle principal restent inchangés.
- Écriture de `voice_error_events` : un insert sans `session_id` est refusé par la RLS (voulu) ; un insert direct passe (ligne de test supprimée). Capture de bout en bout par l'application non encore observée (aucun échec naturel depuis la création de la table).
- Non mesuré : description et transcription vidéo (`proxy-llm` n'accepte que du texte ; `describe-video` appelle OpenRouter directement et écrit « Description IA » dans Notion), synthèse du corpus RAG. Aucun code applicatif modifié.

## [Télémétrie : table voice_error_events à créer] — 2026-12-02

- Migration `20261202120000_voice_error_events_storage.sql` (additive, idempotente) : crée `voice_error_events` avec `environment_id` et `context_type`, mêmes droits que `voice_turn_events` (insertion par le participant de sa propre session de moins de 4 h, lecture réservée aux admins, rien pour `anon`). Cause : la migration historique `20260522103000` n'avait jamais été appliquée, donc les alertes `questionnaire_score_*`, `summarize_session_failed` et `rewrite_query_failed` n'étaient pas enregistrées.
- Test de droits `voiceErrorEventsRls.integration.test.ts` (PGlite) : capture propre, admin, refus des sessions étrangères, expirées ou sans session, `anon` refusé, table historique sécurisée et rejouable.
- Aucun changement de code applicatif, de prompt, de personnage ni d'Edge Function. **À faire par Ulrich** : faire appliquer la migration par le chat Lovable.
## [Modèle retiré `google/gemini-2.5-flash` remplacé partout, échecs visibles] — 2026-12-02

- Mesure sandbox (`llm_usage`, 14 jours) : le Game Master (`prd4_gm_post_turn`, 43 échecs 404 depuis le 1er décembre au soir, 128 délais de 12 s avant) et la sélection de vidéo en overlay (`prd4_overlay_video_selection`, 31 échecs 404) tombaient en repli sans alerte ; `rewrite-query`, `summarize-session`, `rag-question-corpus`, la situation de `sync-notion`, `describe-video` et `transcribe-video` appelaient le même id (échec silencieux ou 502, l'application garde le dernier texte).
- Choix par usage (catalogue OpenRouter lu le 2 décembre, modalités vérifiées) : texte (Game Master, sélection de vidéo, Max par défaut, rewrite, résumé de session, synthèse du corpus, situation) → `openai/gpt-5.6-luna` (déjà utilisé par Max, la note proposée et le juge ; 0,20 / 1,20 $ par million, moins cher que l'ancien) ; description et transcription vidéo → `google/gemini-2.5-flash-lite` (accepte vidéo et audio, 0,10 / 0,40 $), luna n'acceptant ni l'un ni l'autre.
- Nouveau module pur `supabase/functions/_shared/llmModels.ts` : modèles par défaut, liste des modèles retirés, instantané du catalogue, options de requête selon le modèle (gpt-5.6 refuse `temperature` et réfléchit par défaut ; Gemini 2.5 Flash-Lite réfléchit par défaut) et ligne de journal `[llm-failure]` (JSON : fonction, modèle, statut, `retired_model`).
- Un réglage enregistré avec l'ancien id (GM, Max) migre vers luna à la lecture (`DEPRECATED_OPENROUTER_MODELS`) ; le repli « modèle non supporté » n'est plus l'ancien id mais luna ; le catalogue du back-office propose Flash-Lite à sa place.
- Garde : `openrouterModelCatalogue.test.ts` échoue si un modèle par défaut sort de l'instantané, ou si du code de production nomme un modèle retiré ; `npm run check:openrouter-models` compare ces défauts au catalogue en direct (une requête GET, aucun appel de modèle) et vérifie que le modèle de médias accepte vidéo et audio.
- Échec visible : Admin › Alertes affiche la carte « Modèle LLM indisponible » et la liste « Appels de modèle en échec » (lues dans `llm_usage`, donc sans `voice_error_events`) ; les Edge Functions écrivent `[llm-failure]` ; le résumé de session et la réécriture de requête appellent `recordVoiceError`. Retirés des bancs : candidats `gemini-25-flash`, `direct-gemini-25-flash` et `gemini-flash`.
- **Constat non traité** : la table `voice_error_events` n'existe pas dans la base sandbox (aucune migration `supabase/migrations` de ce nom appliquée, hors `drizzle/migrations`) : les alertes `questionnaire_score_*` et les nouvelles `summarize_session_failed` / `rewrite_query_failed` n'y sont donc pas enregistrées (PostHog les reçoit). Une migration est nécessaire, non faite dans ce lot.
- Edge Functions à redéployer par Lovable : `rewrite-query`, `summarize-session`, `rag-question-corpus`, `sync-notion`, `describe-video`, `transcribe-video`. Aucun essai payant, aucune migration, rien en production.

## [Questionnaire : note proposée durable (secours, échec visible, seuil)] — 2026-12-02

- Modèle principal `openai/gpt-5.6-luna`, secours `google/gemini-2.5-flash-lite` (autre fournisseur), vérifiés dans le catalogue OpenRouter ; `google/gemini-2.5-flash` y est absent. Réglage `questionnaire_score` : nouveau champ `fallbackModel` (vide = défaut), et nouvel onglet Admin › Données › Questionnaires › « Note proposée » (consigne, délai par essai, modèles).
- `requestScoreInference` : sur échec du principal (erreur dont 404, délai, sortie hors contrat), un seul essai sur le secours, puis seulement « aucune proposition ». Une réponse valide `score: null` n'est pas un échec. Annulation (la personne quitte l'écran) : ni secours ni alerte.
- Échec jamais silencieux : chaque essai raté est enregistré (`voice_error_events`, `component` llm, `error_type` `questionnaire_score_model_unavailable | timeout | invalid_output | request_failed`, PostHog `voice_error`) et compté par la nouvelle carte « Note proposée en échec » d'Admin › Alertes.
- `SCORE_CONFIDENCE_THRESHOLD` 0,6 → 0,75 : « Oui. » seul donne 4 avec 0,72 chez Luna et ne propose plus rien. Provisoire, à remesurer sur le banc après accord pour l'appel payant.
- Tests : positive, négative, ambiguë, « Oui. », principal 404 puis secours, délai, sortie invalide, deux échecs, annulation, éditeur d'admin. Aucune migration, aucune Edge Function, rien en production.

## [Questionnaire : progression sans compteur « X/6 »] — 2026-12-02

- Le compteur numérique « 2/6 » à côté du titre est retiré (trompeur quand des questions complémentaires s'ajoutent). Barre de progression et titre de la dimension conservés ; aucun autre compteur à l'écran.
- La barre garde son nom « Progression du questionnaire » et expose `aria-valuetext` (« Dimension 2 sur 6 ») aux lecteurs d'écran. `progressLabel` remplacé par `progressValueText`.
- Réponses, notation, choix rapides de fin et ordre des questions inchangés. Tests unitaires et E2E mis à jour. Rien en production.

## [Questionnaire : la note proposée revient (modèle retiré d'OpenRouter)] — 2026-12-02

- Cause : le modèle de la note inférée, `google/gemini-2.5-flash`, répond 404 sur OpenRouter (« no provider serves this model anymore »). L'inférence échouait en silence et la note était toujours demandée à la main. Modèle par défaut → `google/gemini-2.5-flash-lite` (autre candidat du banc du 29 novembre), vérifié sur le vrai chemin (`proxy-llm`, schéma JSON, température 0) : réponses positives 5/5 (confiance ≥ 0,9), négative 1, mitigée 3, « Oui. » seul sans proposition (confiance 0,4).
- Test ajouté : le défaut n'est plus le modèle retiré et reste un candidat du banc. Aucune migration, aucune Edge Function. Rien en production. À signaler : `google/gemini-2.5-flash` sert encore ailleurs (Game Master, `rewrite-query`, `summarize-session`, description vidéo).

## [Questionnaire : confidentialité claire à l'introduction] — 2026-12-02

- Introduction du questionnaire v2 en cinq puces courtes + lien « Détail de la confidentialité » (`/confidentialite`, nouvel onglet). Vérifié dans le code : l'audio part en streaming vers le service de transcription (Deepgram par défaut, réglable en admin) et Ava n'en garde aucun fichier ; les textes sont enregistrés (Supabase, ligne Notion « Questionnaire AVA » avec Session ID, appareil, âge ; email facultatif dans la colonne Email) et traités par OpenRouter pour relance et note proposée.
- Retirés car non étayés : « environ 4 minutes » (durée jamais mesurée), « l'audio n'est jamais enregistré » (remplacé par « nous ne gardons aucun enregistrement audio »). Pas de « anonyme » ni « aucun tiers » : session liée aux réponses, prestataires de traitement. Consentement et page Confidentialité inchangés. Rien en production.

## [Interruption douce, lot 1 : finir la phrase au lieu d'un arrêt net (voix seule)] — 2026-12-02

- Nouveau réglage `softInterruptMs` (Admin › Game Master › mains libres, « Interruption douce », **0 = arrêt net actuel, par défaut**). Au-delà, quand le joueur coupe la parole en voix seule (ElevenLabs et autres moteurs hors Gradium incrémental), la phrase en cours va jusqu'à sa fin, au plus ce délai (2000 conseillé pour l'essai), puis la voix s'éteint en fondu de 200 ms ; les phrases suivantes sont abandonnées et la réponse suivante attend le silence de la queue.
- `TTSQueue.softStop`, `LocalTTSOutput.softInterrupt`, `fadeOutAndCancel` sur les lecteurs ElevenLabs PCM (gain Web Audio) et MP3 progressif (volume) ; autres transports : coupure nette au plafond. Raccrochage, fin de session et `interrupt()` restent immédiats.
- Reçu de livraison : seules les phrases entendues jusqu'au bout comptent (`heardPrefix`) ; la phrase coupée par le plafond est « incertaine », le statut est `interrupted` ; mémoire et prompt suivant lisent ce préfixe.
- Tests ajoutés (file, lecteur PCM, sortie locale, réglage, reçu) ; `test:quality` et `test:delivery` verts en local. Pas de détection de creux d'énergie dans le mot (reste à décider). Aucune migration, aucune Edge Function, rien en production. À écouter par Ulrich (ordinateur et iPhone). [Reprise lot 2](docs/prompt_reprise_interruption_douce_lot_2.md).

## [Télémétrie vocale écrite au bon tour (« Détail du tour », lot 5)] — 2026-12-01

- Quand le joueur reprend la parole pendant que le personnage réfléchit, `voice_turn_finished` et `voice_turn_gm` portent désormais le `turn_index` / `turn_id` de la réponse (93 réponses sur 499 étaient au tour suivant en 14 jours). `voice_turn_started` garde le numéro pris à l'ouverture de l'écoute (joindre par `attempt_id`).
- `alignFinishedTurns` conservé pour les anciennes sessions. Aucun champ supprimé ou renommé, aucune migration, aucune Edge Function.
- Vérifié en local (session sandbox `963cfd55…`, micro simulé). Rien en production. [Plan](docs/plan_detail_du_tour.md#lot-5-1er-décembre-2026--télémétrie-écrite-au-bon-tour).

## [Admin › Sessions : liste sans doublon, épinglage RAG expliqué] — 2026-12-01

- Liste des sessions : la ligne des personnages sous la date disparaît quand le titre la contient déjà (titre automatique) ; elle reste sous un nom saisi à la main.
- « Détail du tour » : une phrase sous « Épingler pour le laboratoire RAG » dit à quoi sert la case et mène à Qualité › Laboratoire RAG. Constat non traité : l'épinglage ne garantit pas que la question apparaisse (filtre des questions courtes ou vagues, synthèse limitée à 20 types).
- Test fragile de l'Atelier de parole stabilisé en CI (attente portée de 1 à 5 s).
- Tests ajoutés ; vérifié en local à 1440 × 900. Aucune migration, aucune Edge Function, rien en production.

## [Admin › Sessions : « Détail du tour », lot 4] — 2026-12-01

- Télémétrie au bon tour : un `voice_turn_finished` est lu au tour de la `voice_turn_completed` du même personnage écrite dans la même seconde (`alignFinishedTurns`) ; sinon il garde son `turn_index`. Corrige le statut, le premier son, les services et le visage de 18 % des réponses (ex. `ab76a0c9…` tour 11 : Max « terminé » au lieu d'« interrompu »). Lecture seule.
- Souvenirs envoyés enregistrés pour toutes les sessions (accord d'Ulrich) : `simulateMaxResponse` renvoie toujours le résumé du budget (`promptSections`, sans texte de prompt ni texte joueur), écrit dans `pipeline.prompt`. Le personnage reçoit le même prompt.
- Tests ajoutés ; vérifié en local (avant/après sur `ab76a0c9…`, session sandbox `d3f0a292…` avec titres de souvenirs). Rien en production. [Plan](docs/plan_detail_du_tour.md) · [reprise lot 5](docs/prompt_reprise_detail_du_tour_lot_5.md).

## [Admin › Données › Sessions : mise en page plus compacte] — 2026-11-30

- Filtres de la liste sur deux colonnes en format réduit ; filtre « Campagne » retiré de la liste (le champ reste visible dans le détail). Compteur et sélection sur une ligne, « Exporter » et « Supprimer la sélection » côte à côte : la liste montre nettement plus de sessions.
- Colonne de détail droite élargie (18 → 22 rem) au détriment de la conversation ; boutons du détail avec retour à la ligne, « Supprimer » n'est plus collé au bord.
- Mise en page seule, aucune donnée ni logique modifiée. Vérifié en local à 1440 × 900. Rien en production.

## [Admin › Sessions : « Détail du tour », lot 3] — 2026-11-30

- Tours où Max et Emma répondent tous deux : un détail par personnage (« Détail du tour · Max », « · Emma »), chacun avec ses propres GM, journal, visage, traces et télémétrie ; rien plutôt que les données de l'autre ; émotion et voix masquées faute de personnage dans `audio_latencies`.
- « Étapes » : transcription, RAG, GM, modèle, voix (1er son), vidéo, total, depuis le journal de la réponse puis la télémétrie du même personnage (`t_stt_total_ms`, `t_tts_first_byte_ms`, `t_video_wait_ms`).
- Souvenirs envoyés nommés par leur titre lu dans `embeddings` (lecture publique). Constat : leurs ids ne sont jamais enregistrés hors sessions tracées (`maxAgent` ne renvoie la trace qu'en diagnostic) ; ajout proposé au lot 4. Autre constat : 92 réponses sur 499 en 14 jours ont leur `voice_turn_finished` au tour suivant.
- Lecture seule, aucun champ de trace, pipeline inchangé. Tests ajoutés ; captures avant/après en local sur `ab76a0c9…` tour 11. Rien en production. [Plan](docs/plan_detail_du_tour.md) · [reprise lot 4](docs/prompt_reprise_detail_du_tour_lot_4.md).

## [Multilingue : accueil localisé ajouté au lot M3] — 2026-11-30

- Prompt M3 et plan : sur l'accueil, choix de langue en premier et bascule immédiate des textes
  au clic (demande d'Ulrich). Documentation seulement, aucun code modifié.

## [Admin › Sessions : « Détail du tour » lisible, lot 2] — 2026-11-30

- Le détail de chaque tour est rangé en cinq groupes : Écoute (statut du tour, entrée et déclencheur, transcription), Game Master, Ce que le personnage a reçu (taille du prompt, souvenirs, sections retirées, état joué), Réponse (modèle effectif, émotion, voix, visage, mode de sortie), Temps (premier son, étapes, étape la plus longue en clair). Sections, souvenirs et chunks dans un sous-détail replié.
- Pastilles en couleur à côté de « Tour N » : échec et sa cause, erreur micro, GM de secours, voix en échec (rouge) ; GM invalide, repli, sections retirées faute de place, modération (ambre) ; interrompu ou annulé avant la réponse (gris). Un tour interrompu n'est plus présenté comme une réponse manquante.
- Données déjà enregistrées seulement (`voice_turn_events` : `voice_turn_finished` et `voice_turn_completed`), lues par chemins JSON étroits ; aucun champ de trace ajouté, pipeline inchangé. Nouveaux `src/services/turnDetailReading.ts` et `src/components/admin/TurnDetailPanel.tsx` ; `replyContextLine` remplacé par `emotionLabel`.
- Tests : lecture des événements vocaux et alertes, groupes du détail, pastilles. Captures avant/après en local sur la session Benoît 24.11.26. Rien en production. [Plan](docs/plan_detail_du_tour.md) · [reprise lot 3](docs/prompt_reprise_detail_du_tour_lot_3.md).

## [Bible des réponses : tri des cas par famille] — 2026-11-30

- Aide au lot 2a (Ulrich et Romed) : `docs/bible_reponses_tri_familles.md` range les 12 tics et 20 cas de la matière en quatre familles (dire au lieu de montrer, tout ramène au drame, le bon élève, on entend la machine) plus les phrases fixes du code, avec deux cas pour commencer et les questions à trancher par famille. Aucun principe écrit. Copie en tête de la page Notion « Matière ». Documentation seulement.

## [Bible des réponses : correctifs des tics mesurés sur appels réels] — 2026-11-30

- Lot 2 des correctifs structurels, mesure seulement : `npm run eval:tics -- --mode appels` depuis la fusion du lot 1 (#332), 5 appels sur `sandbox-ulrich`, aucun appel au modèle, production non lue. Variante de prompt lue en base : `optimized_v3`.
- Ouvertures de Max terminées par une question : 0 sur 12 (référence 28 sur 50). Répétition et aveu en fin de Max dans le bruit ; la hausse vue au contrôle n'est pas retrouvée. Recommandation : garder les trois correctifs.
- Rapport `docs/eval/tics_20261130_appels.md` ; plan, état courant et STORY mis à jour. Documentation seulement, aucun code.

## [Multilingue : chantier en pause] — 2026-11-30

- Décision d'Ulrich : chantier multilingue arrêté après M2, reprise plus tard par M3 ([prompt](docs/prompt_reprise_multilingue_lot_m3.md)).
- État courant et plan : pause consignée ; migration M1 notée appliquée par Lovable (`0028_session_locale`, commit `c4e38b2f`). Documentation seulement, aucun code.

## [Multilingue, lot M2 : écoute et voix par langue] — 2026-11-30

- Réglage par environnement `ava_locale_services` (sans migration) : par langue, fournisseur, modèle, code et noms propres du STT ; code envoyé au moteur de voix et prononciations ; moteur et voix par personnage ; moteur par appareil. Résolution appareil × langue → langue → appareil → global ; sans réglage, rien ne change.
- STT : la façade `src/services/stt` passe la langue de session aux fournisseurs (Deepgram `language=en` hors français, AssemblyAI détection, Whisper et Gradium code de langue) ; Gamilab hors français → Deepgram. Français : requêtes identiques (Deepgram `multi`, indices `fr, en, de`).
- TTS : code de langue pour ElevenLabs, Cartesia, Inworld, Gradium (`rewrite_rules`) ; « Ahva » et `IA` → « I A » réservés au français ; prononciations par langue ; cache d'accueil par langue ; émotion Cartesia seulement en anglais (documenté).
- Edge Functions `proxy-tts`, `proxy-tts-cartesia`, `proxy-stt-whisper`, `proxy-stt-gradium` : liste blanche des codes (`_shared/locales.ts`), défaut français inchangé. Redéploiement par Lovable.
- Admin › Expérience › Langues, volet 2 « Services par langue » avec la ligne « Joué » ; Atelier de parole : Max ou Emma, langue d'écoute.
- Garde `noHardcodedLocale.test.ts` : les 12 exceptions M2 retirées. Tableau des capacités par langue (documentation) dans le plan ; essais réels à la recette.
- Tests : résolution, requêtes STT et TTS par langue, panneau Langues, atelier, deux E2E (`en` → anglais au STT et au TTS ; `fr` → requêtes d'avant). Aucune attente existante modifiée hormis la forme de `getLocaleRuntime()`.
- Production non publiée ; migration M1 toujours à appliquer.
- Prompt `docs/prompt_reprise_multilingue_lot_m3.md`.

## [Question du film : deux boutons côte à côte] — 2026-11-30

- Retour d'Ulrich : empilés sur smartphone, les boutons couvraient Ava. « J'ai vu le film » et « Je n'ai pas vu le film » sont maintenant côte à côte, de même largeur, sur tous les écrans ; couleurs inchangées, dégradé du bas réduit sur smartphone. À 320 px, le second libellé passe sur deux lignes.
- Contrôles : `test:quality`, tests de livraison, parcours téléphone (Chromium et iPhone émulé), captures. Production non publiée.

## [Multilingue, lot M1 : langue de session] — 2026-11-30

- Migration `20261130120000_session_locale.sql` : `sessions.locale` (`fr` par défaut, `fr | en | de | es`), à appliquer par le chat Lovable. En attendant, la session démarre sans sa langue (repli testé).
- Module unique `src/services/locale/` : langues, résolution (lien `?lang=` → invitation → station → choix mémorisé → navigateur → `fr`, langue fermée → `fr`), `LocaleRuntime` (code), `<html lang>` de la session.
- Statut par langue et par environnement (`ava_locale_settings` : Fermée / Sandbox / Publique, français toujours public) et onglet **Admin › Expérience › Langues** (volet 1). Sélecteur de langue à l'accueil seulement si deux langues sont ouvertes ; textes inchangés.
- Langue enregistrée sur la session, dans les métadonnées de chaque tour (`voice_turn_events`), dans PostHog ; filtre et fiche « Langue » dans Admin › Sessions ; ligne « Langue » dans l'export Markdown.
- Test de garde `noHardcodedLocale.test.ts` : aucun code de langue `"fr"` hors du module, 15 exceptions listées pour M2 (STT, TTS), M3 (newsletter) et M7 (avatars).
- Tests : module `locale`, repli de création de session, trois E2E (`?lang=en` ouvert → `en` ; sans réglage → `fr` sans sélecteur ; `?lang=en` fermé → `fr`). Aucune attente existante modifiée hormis la liste des onglets Expérience.
- Comportement français inchangé par défaut ; aucune langue ouverte en base ; production non publiée.
- Prompt `docs/prompt_reprise_multilingue_lot_m2.md`.

## [Fin d'expérience : un vrai bouton, image dédiée sur smartphone] — 2026-11-30

- Grille « A qui veux-tu parler ? » : le lien « Terminer l'expérience », posé en bas à droite et mal placé, devient le bouton « Terminer et répondre au questionnaire » (rouge plein, sous les personnages, au-dessus de « Revoir la vidéo d'introduction »), même libellé sur tous les appareils, pleine largeur sur smartphone. Il apparaît aux mêmes conditions qu'avant (une session existe) et fait la même chose.
- Grille sur smartphone resserrée : le bouton tient à l'écran sans défiler à 390 × 664 (iPhone avec la barre de Safari).
- Écran « J'ai vu le film / Je n'ai pas vu le film », sous 640 px seulement : nouvelle photo (`src/assets/film-question-phone.jpg`) en plein écran, cadrée sur les visages, boutons sur le bas de l'image. Tablette et bureau gardent l'image précédente.
- Contrôles : `test:quality`, tests de livraison, 21 parcours Playwright (Chromium, iPhone, iPad émulés), captures de 320 × 568 à 1440 × 900. Pas de vérification sur appareil réel. Aucune migration ni Edge Function, production non publiée.

## [Questionnaire v2, lot 9 : recette des questions complémentaires] — 2026-11-30

- Ulrich a enregistré ses questions complémentaires depuis l'onglet sur sandbox-ulrich (ligne `admin_settings` relue : cinq étapes avec liste, prise en main vide, seuil 8, questions principales par défaut), puis fait la passe à la voix sur iPhone : `8411e712-b846-4310-8a38-89e68501bb82`, « Complété ». Aucun défaut signalé.
- Constat : la question sur les vidéos intercalaires a été posée alors que la session n'en avait joué aucune ; le choix dans la liste ne tient pas compte des vidéos vues. Rien de modifié.
- Aucun code modifié.

## [Questionnaire v2, lot 8 : questions dans le back-office] — 2026-11-30

- Nouvel onglet **Questions** (Admin › Données › Questionnaires) : question principale par étape (défauts = textes actuels, sans obligation de finir par « ? »), liste de questions complémentaires par étape (une par ligne, 20 au plus, vide par défaut), seuil de réponse courte (8 mots, 0 = jamais). Réglage `admin_settings` `ava_questionnaire_questions`, par environnement, lu à l'ouverture du questionnaire (cache ou défauts si la base tarde plus de 2 s).
- Question complémentaire : même appel que la relance. Réponse courte et liste non vide : le modèle choisit un numéro (ou rien), le texte part mot pour mot sous « Une autre question » ; une information essentielle manquante garde la relance écrite par le modèle. Au plus une question en plus par étape ; enregistrée comme la relance (`follow_up`, « Relance — … » dans Notion). Sans liste, messages identiques à avant.
- Banc `eval:questionnaire-followup` étendu (8 réponses courtes avec listes inventées, contrôle de la source) : 55/58 au second passage, aucune question en trop ([rapport](docs/eval/questionnaire_followup_bench_20261130.md)), 0,013 $ les deux passages.
- Essai réel sandbox `18f33580…` « Complété » (phrases de synthèse, micro simulé). Aucune migration, aucune Edge Function à redéployer, aucun réglage enregistré, production non publiée.
- Recette voix d'Ulrich sur iPhone du lot 7 ter : conforme (`4c24561d-f702-4962-802b-92a711464d48`, « Complété »).
- Prompt `docs/prompt_reprise_questionnaire_v2_lot_9.md`.

## [Questionnaire v2, lot 7 ter : micro ouvert et bilan élargi] — 2026-11-30

- Parcours validé par Ulrich : micro autorisé une fois (« D'accord »), à l'écoute sur chaque question ; « Question suivante » garde les derniers mots et valide. « Répondre à la voix », « J'ai fini de parler » et « Valider ma réponse » disparaissent. Pause pendant l'attente, la note et les choix rapides ; état du micro affiché, « Couper le micro » / « Reprendre le micro » ; toucher le texte met l'écoute en pause ; micro libéré à la synthèse, à la croix et en arrière-plan ; micro refusé : réponse écrite.
- Une session de transcription par réponse sur le même flux (façade `src/services/stt` seule, inchangée) ; rien n'est envoyé entre deux réponses, aucun audio enregistré. « Je vous écoute » seulement une fois la connexion prête.
- Bilan : « Pour finir : qu'avez-vous aimé ou moins aimé ? Idées, propositions ou tout autre retour sont les bienvenus. » Relances inchangées (ce qui a plu ou déplu). Textes d'accueil, d'introduction et page Confidentialité ajustés au micro ouvert.
- Essai réel sandbox `fcb1aae0…` « Complété » (phrases de synthèse, micro simulé). `sync-questionnaire` inchangée, aucune Edge Function à redéployer, production non publiée.

## [Questionnaire v2 : retours voix, lot 7 ter préparé] — 2026-11-30

- Demandes d'Ulrich consignées (micro ouvert du début à la fin ; bilan élargi aux idées et à tout retour). Prompt `docs/prompt_reprise_questionnaire_v2_lot_7_ter.md`, à faire avant le lot 8. Aucun code modifié.

## [Questionnaire v2, lot 7 bis : fin de l'étape « Usage et suite »] — 2026-11-30

- Décision d'Ulrich après sa recette voix du lot 7 : la page « Usage et suite » disparaît en entier (« Dans quel contexte… » et la question d'avis global, qui doublait le bilan). Après les deux choix rapides du bilan (« Voir ma synthèse »), la synthèse s'affiche. Repère X/6, « Dernière étape » de 0 à 6.
- Les anciennes réponses (contexte, avis global, « dernier mot ») restent lisibles dans l'admin et l'export. `sync-questionnaire` inchangée : elle n'écrit ces colonnes que si une ancienne page les envoie.

## [Questionnaire v2, lot 7 : parcours allégé] — 2026-11-29

- Note : « Ajouter un mot sur la note » retiré (étapes et synthèse). La note proposée reste modifiable au doigt (− / +, pastilles) et « Question suivante » la valide comme avant.
- Étape « Usage et suite » : « Seriez-vous prêt à payer pour la vivre ? » et le montant retirés.
- « Un dernier mot ? » remplacé par la question d'avis global validée par Ulrich, facultative, dictée par la façade `src/services/stt` ou écrite, avec le grand bouton micro ; « Terminer » apparaît quand il y a du texte, « Passer » reste. L'avis donné est relu et corrigeable dans la synthèse et y figure sous « Avis global ».
- Données : `choices.global_opinion` ; `score_comment`, `willing_to_pay`, `amount` et `last_word` ne sont plus saisis, les anciennes réponses restent lisibles (admin, export Markdown). L'admin liste les avis globaux, anciens « derniers mots » compris.
- `sync-questionnaire` : écrit « Avis global » (ancien nom « Dernier mot » reconnu), n'écrit plus « Prêt à payer » ni « Montant » ; le titre de fiche reprend l'avis global à défaut du bilan. À redéployer par Lovable, puis renommer la colonne Notion.
- Redéploiement Lovable, colonne « Dernier mot » renommée « Avis global », « Prêt à payer » et « Montant » masquées (non supprimées) ; essai réel sandbox `56affea9…` conforme, réponses écrites.
- Prompt du lot 8 (`docs/prompt_reprise_questionnaire_v2_lot_8.md`).

## [Questionnaire v2, lot 6 : base Notion « Questionnaire AVA » lisible] — 2026-11-29

- `sync-questionnaire` écrit chaque colonne par son **identifiant de propriété** Notion, lu dans le schéma vivant (`QUESTIONNAIRE_COLUMNS`, `resolveNotionProperties`) : une colonne renommée continue de recevoir ses valeurs. Les anciens noms « PRD4 … » / « Conv … » restent reconnus le temps du renommage. La réponse de la fonction donne `property_ids`.
- Noms validés par Ulrich : « Film vu avant », « Rappel du film affiché / passé », « Durée de session (s) », « Nombre de répliques », « Temps de réponse moyen / max (ms) », « Erreurs micro », « Transcription disponible », « Raison de fin », « Email », « Veut des nouvelles », « Accepte d'être recontacté », « Appareil », « Mode d'appel », « Passages Max ↔ Emma », « Personnages appelés », « Synthèse », « Version du questionnaire » ; les deux durées de parole deviennent « Ancien : … », masquées, non supprimées.
- Notion : colonnes renommées et descriptions réécrites après le redéploiement (Lovable, 0,4 crédit) ; durées de parole masquées de la vue. Essai réel sandbox `0c2c5c05…` : ligne ouverte avant le renommage, complétée après, toutes les colonnes remplies sous les nouveaux noms.
- Prompt du lot 7 (`docs/prompt_reprise_questionnaire_v2_lot_7.md`).
- Plan et prompts : décision d'Ulrich pour le lot 7 (seul « Ajouter un mot sur la note » disparaît, la note reste modifiable au doigt ; « Prêt à payer » et « Montant » retirés ; « Un dernier mot » remplacé par l'avis global à la voix).

## [Questionnaire v2, lot 5 : recette voix après le lot 4] — 2026-11-29

- Recette d'Ulrich sur iPhone (`9485bfe1-0787-4b3f-b222-9a1da72cb47b`, « Complété »). Demandes consignées dans le plan et découpées en trois lots : Notion lisible (lot 6), parcours allégé (lot 7), questions éditables dans le back-office (lot 8). Aucun code modifié.

## [Questionnaire v2, lot 4 : corrections de la recette voix] — 2026-11-29

- Relances presque jamais : prompt de relance réécrit (pas de relance par défaut, jamais pour approfondir, demander un exemple, creuser un point délicat ou reformuler), information essentielle par étape au lieu des points à couvrir, aspects secondaires jamais déclencheurs, 18 mots au plus. Banc `npm run eval:questionnaire-followup` : 42/42 conformes, aucune relance sur les réponses de la recette ([rapport](docs/eval/questionnaire_followup_bench_20261129.md)), 0,0082 $.
- Six questions courtes, une idée chacune.
- Note proposée validée par « Question suivante », sans « C'est correct » ; − / + et « Je préfère ne pas noter » restent ; note IA à part.
- Moins de boutons : « Valider ma réponse » seulement après la dictée et avec du texte, micro secondaire ensuite, commentaire de note replié.
- Accueil « D'accord, je réponds de vive voix » sans « Passer le questionnaire » ; croix discrète « Quitter le questionnaire » en haut à droite ; en-tête « Votre retour » remplacé par la dimension en titre, une barre de progression et « X/7 ».
- Texte de l'email clarifié (nouvelles du projet, être recontacté) ; l'envoi de la synthèse par email n'existe pas et n'est pas promis.
- Essai réel sur sandbox (`4ee8297b…`, `9c0f1d51…`) : aucune relance sur les réponses de `a8dd3b1f`. Limite `sync-questionnaire` (40 par heure et par compte) atteinte pendant l'essai. Aucune Edge Function à redéployer.

## [Questionnaire v2, lot 3 bis : essai réel vers Notion] — 2026-11-29

- Limite `sync-questionnaire` relue à 40 par heure (migration appliquée par Lovable). Déploiement de `proxy-llm` et `sync-questionnaire` constaté par l'usage (relance, note proposée, titre du lot 3 écrits).
- Premier essai réel sur sandbox : un questionnaire complet (Session ID `245e38bf-67ac-4399-9c0d-4f8cb87ecdf7`) et un abandonné à l'étape 2 (`bb4ddab7-3224-4fed-bb91-4e404c6b4624`). Une ligne par session, « En cours » puis « Complété », « Dernière étape », notes et notes IA à part, choix rapides et verbatims avec relance conformes, titre enrichi. Coût 0,0019 $.
- Relances observées toutes conformes aux points à couvrir (consignes, exemple de crédibilité, avis sur l'oubli de l'IA), aucune sur réponse complète. Aucun réglage sans retour humain ; [grille de recette](docs/eval/questionnaire_v2_recette_grille.md) ajoutée. Aucun code modifié.

## [Questionnaire v2, lot 3 : titre de fiche lisible] — 2026-11-29

- « Nom » des lignes `conversational-v2` construit par `conversationalTitle` (mapping pur `questionnaireNotionProps.ts`) : date et heure d'ouverture en Europe/Zurich (« 29.11.2026 14:05 »), « En cours » si non complété, « Global N/5 » ou « moy. 3,5/5 » des notes validées, appareil, tranche d'âge, extrait du Bilan (sinon du « Dernier mot ») coupé sur un mot avec « … », suffixe de 8 caractères du Session ID ; 100 caractères au plus. Recalculé à chaque mise à jour progressive. Sans modèle ; emails, liens, téléphones et guillemets retirés de l'extrait. PRD4 et legacy inchangés, schéma Notion inchangé.
- Vérifié en lecture seule (MCP Lovable) : limite `sync-questionnaire` toujours à 5 par heure ; essai réel vers Notion et recette voix non faits. Le code du lot 2 est dans le dépôt Lovable ; son déploiement effectif n'a pas pu être lu sans passer par Supabase direct.

## [Questionnaire v2, lot 2 : choix rapides, relance ciblée, note inférée] — 2026-11-29

- Étape 0 « Profil » (Âge, Familiarité interactif) et étape 7 « Usage et suite » (Contexte d'usage à choix multiples, Prêt à payer, Montant seulement après « Peut-être » / « Oui », « Un dernier mot ? » facultatif) en choix rapides ; à l'étape 6, Durée ressentie et Recommandation 1–5 après la note globale. Repère « X/7 », « Dernière étape » 0–7. Valeurs = noms exacts des options Notion.
- Relance ciblée : points à couvrir par étape (tâche Notion), prompt `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT` réécrit (relance sur le point manquant le plus important, aucune si tout est couvert), 25 mots au plus vérifiés à la réception.
- Note inférée puis validée : `{score, confidence}` par proxy-llm avec schéma JSON (`response_format` optionnel et filtré dans `proxy-llm`), « Je dirais 4/5 — est-ce correct ? » avec ✓, − / +, « je préfère ne pas noter » ; confiance < 0,6 ou échec → note demandée directement. Note IA écrite à part (« … note IA »).
- Banc d'essai `npm run eval:questionnaire-score` (accord d'Ulrich, ≈ 0,014 $) : `google/gemini-2.5-flash` retenu ([rapport](docs/eval/questionnaire_score_bench_20261129.md)). TypeSafe AI évalué, non retenu.
- Gros bouton micro pour les réponses principales. `sync-questionnaire` et `proxy-llm` à redéployer par Lovable. Limite `sync-questionnaire` toujours à 5 (migration du lot 1 non appliquée) ; aucun envoi réel vers Notion ; production non publiée.

## [Questionnaire v2, lot 1 : enregistrement progressif] — 2026-11-29

- Questionnaire conversationnel `conversational-v2` : accueil avec mention de confidentialité (« D'accord »), six questions ouvertes de la tâche Notion « Mise à jour questionnaire » au vouvoiement (Démarrage et rôle, Interface, Personnages, Immersion et émotion, Technique, Bilan), repère « X/6 », radar à cinq axes (Bilan hors radar). Relance et note inchangées (lot 2).
- Enregistrement progressif dans Notion : ligne créée à l'ouverture (« En cours »), mise à jour après chaque réponse validée (« Dernière étape »), « Complété » à « Valider et envoyer ». File d'envoi sérialisée côté client ; `sync-questionnaire` retrouve la ligne par Session ID et ne rouvre jamais une ligne complétée.
- Mapping `sync-questionnaire` aligné sur la base nettoyée du 27 novembre : plus aucune écriture vers les colonnes supprimées (v1, PRD1–3, questions PRD4 remplacées, « PRD4 Personnage actif », « PRD4 Rôle JSON »).
- Migration `20261129120000_sync_questionnaire_progressive_rate_limit.sql` : `sync-questionnaire` 5 → 40 appels par heure et par joueur (accord d'Ulrich). À appliquer par le chat Lovable.
- Relance par défaut au vouvoiement. Aucune écriture en base ni dans Notion pendant le lot ; production non publiée.

## [Bible des réponses : correctifs structurels des tics, lot 1] — 2026-11-29

- Correctif 1 : la règle d'accroche commune (`src/agents/responseHook.ts`) ne donne plus de phrases modèles à remplir (« … je n'arrive pas à le dire », « C'est faux… », « Pas maintenant ») : « Aucune phrase modèle : dis-la avec tes mots du moment ».
- Correctif 2 : `src/services/alreadySaid.ts` relève les phrases entendues du personnage dans l'appel en cours (8 au plus, 6 mots au moins, 700 caractères) ; section « DÉJÀ DIT PAR TOI DANS CET APPEL » du prompt `optimized_v3`, jamais rognée par la déduplication.
- Correctif 3 (textes approuvés par Ulrich) : phrases fixes de `characterConversationContinuity.ts` : ouverture de Max sans question, ouvertures et passages d'Emma avec moins de « … », deux phrases de refus de passage ajoutées par personnage et registre.
- Mesures de contrôle (60 répliques, « Fiche entière », `sandbox-ulrich`, accord d'Ulrich, 0,149 $ et 0,139 $) : `docs/eval/tics_20261129_controle_apres_gabarit.md` et `…_apres_deja_dit.md`, sorties brutes versionnées. Gabarit et répétition dans le bruit ; suspension et récitation en baisse ; aveu en fin de Max en hausse (10 → 15 → 19), signalé. Effet des phrases fixes compté sans modèle (`docs/proposition_phrases_fixes_tics.md`).
- Règles de repérage inchangées (`2026-11-28.1`). Aucune écriture en base, aucun réglage, aucune fiche Notion ; production non lue.

## [Bible des réponses : contrôle « avant » des tics] — 2026-11-29

- Mesure : 30 questions de contrôle × 2 passages en « Fiche entière » sur `sandbox-ulrich`, sur accord d'Ulrich (annoncé ≈ 0,29 $, plafond 0,40 $, réel 0,149 $). Rapport `docs/eval/tics_20261129_controle.md` ; sortie brute versionnée `docs/eval/tics_20261129_controle_avant.json`, référence `--baseline` des correctifs.
- Corrigé : `eval:tics --from-raw` garde le mode de la mesure relue (il écrivait un rapport « appels ») ; le rapport dit « aucune ouverture » au lieu d'un tableau vide.
- CI : l'installation Playwright des E2E est retentée (3 essais de 5 min au plus, job porté à 30 min) quand le miroir Ubuntu ne répond pas ; `CharacterRuntimeSettingsTab.test.tsx` attend le premier chargement 5 s au lieu de 1 s (dépassé sur un runner chargé).
- Aucune écriture en base, aucun réglage ni prompt modifié ; production non lue.

## [Bible des réponses : outil de mesure des tics, lot 1] — 2026-11-28

- Ajout : `src/services/replyTics.ts`, module pur et versionné (`REPLY_TICS_VERSION` `2026-11-28.1`) des 12 tics de la matière ; agrégats par personnage, moment de l'appel, type de question ; ouvertures à part ; comparaison avec seuil de bruit ; attribution du niveau de fiche d'un appel. Tests sur les 20 cas de la matière et des faux positifs connus.
- Ajout : `npm run eval:tics` (modes appels et contrôle, `--baseline`, `--from-raw`), sandboxes seulement, lecture seule ; contrôle en `--dry-run` par défaut, appels réels seulement avec `--confirm-cost --max-cost-usd`. Questions de contrôle versionnées : `scripts/eval-judge/ticsControlQuestions.json`.
- Première mesure consignée : `docs/eval/tics_20261128_appels.md` (corpus du lot 1 retrouvé, écarts expliqués). Contrôle « avant » non lancé (accord d'Ulrich attendu, ≈ 0,29 $).
- Aucune migration, aucune écriture en base, aucun réglage ni prompt modifié ; production non lue.

## [Bible des réponses : suite ordonnée] — 2026-11-28

- Documentation seulement : prompt de reprise de l'outil de mesure des tics (`docs/prompt_reprise_bible_reponses_outil_mesure_lot_1.md`) ; ancien lot 2 découpé en 2a (Ulrich et Romed dans Notion) et 2b (avec l'agent) ; plan et état mis à jour.

## [Bible des réponses lot 1 : matière] — 2026-11-28

- Documentation seulement : `docs/bible_reponses_matiere.md` relève les tics de Max et Emma sur 433 répliques réelles (trois sandboxes, depuis le 19 novembre), avec méthode de repérage, fréquences, moment de l'appel et type de question, 20 cas en cinq points (« Pourquoi », « Principe », « Bonnes réponses » laissés à Ulrich), 30 questions de contrôle et 4 décisions ouvertes.
- Corpus joué en « Actuel » : aucun appel depuis « Fiche entière » par défaut (#327), un seul avant.
- Aucun code modifié, aucune écriture en base, aucun appel au modèle ; reprise du lot 2 : `docs/prompt_reprise_bible_reponses_lot_2.md`.

## [Compression de la fiche : « Fiche entière » par défaut] — 2026-11-28

- Modifié : un personnage sans réglage enregistré reçoit toute sa fiche (`full`) au lieu du tri « Actuel » (décision d'Ulrich après le juge). Le réglage par personnage reste pour baisser le niveau. Un appel du compilateur sans niveau garde l'ancien assemblage.
- Aperçu et libellés de Réglages personnages alignés (« Par défaut », « Ancien défaut »).
- Production non publiée.

## [Compression de la fiche lot 2 : juge de qualité] — 2026-11-28

- Ajout : `sheetCompression` (`current`, `guidelines`, `full`) accepté dans les instantanés du juge (`--reference-json`, `--candidate-json`, écran Admin), joué en mémoire au tour isolé et au tour de séquence ; valeur inconnue refusée.
- Mesure (accord d'Ulrich, 4,18 $, 21 questions × 2 passages) : « Consignes entières » + 0,26 sur 10 face à « Actuel » (dans le bruit), « Fiche entière » + 0,73 (faits + 0,71, interdits + 0,42 sur 5).
- Aucun réglage enregistré ; production non publiée.

## [Compression de la fiche : première recette] — 2026-11-28

- Documentation seulement : ressenti d'Ulrich sur deux appels avec Max et latence mesurée (premier son médian 2,58 s en « Actuel », 2,91 s en « Consignes entières », 2,82 s en « Fiche entière ») ; le lot 2 doit départager les deux niveaux longs.

## [Compression de la fiche : banc de « Fiche entière »] — 2026-11-28

- Documentation seulement : `proxy-llm` publiée par Lovable avec la limite de 120 000 caractères, vérifiée ; « Fiche entière » mesurée (39 appels, 0,09 $) : première phrase 1 097 ms (735 ms en « Actuel »), 0,0042 $ par réplique.
- Aucun code modifié, aucun réglage enregistré.

## [proxy-llm : limite de taille relevée] — 2026-11-28

- `proxy-llm` accepte 120 000 caractères par requête au lieu de 60 000 (décision d'Ulrich), pour le niveau « Fiche entière ». Constante partagée avec l'application (`supabase/functions/_shared/proxyLlmLimits.ts`).
- Ajout : alerte `proxy_limit_exceeded` dans la trace et l'aperçu quand un tour `optimized_v3` dépasserait la limite.
- Aucun réglage enregistré ; production non publiée côté application.

## [Compression de la fiche : banc avec le modèle] — 2026-11-28

- Ajout : `npm run eval:llm-latency -- --sheet-compression current|guidelines|full` compile les prompts au niveau choisi, en mémoire.
- Mesure (accord d'Ulrich, 115 appels, 0,09 $) : « Consignes entières » coûte 0,0027 $ par réplique contre 0,0013 $, première phrase 782 ms contre 735 ms ; pas de cache d'une question à l'autre.
- Constaté : `proxy-llm` refuse les messages de plus de 60 000 caractères, donc tout prompt « Fiche entière ». Rien n'est corrigé en attendant la décision d'Ulrich.
- Aucun réglage enregistré, aucune écriture en base ; production non publiée.

## [Compression de la fiche lot 1 : trois niveaux] — 2026-11-28

- Ajout : réglage « Fiche envoyée » par personnage (Réglages personnages), enregistré par environnement (`ava_character_sheet_compression`, sans migration), lu à la préparation de l'appel et noté dans la trace du tour.
- `optimized_v3` : « Consignes entières » envoie Identité fondamentale, Qui tu es, Dynamique, Ce que tu ne fais jamais et Qui t'appelle en entier ; « Fiche entière » envoie tous les champs. Les champs entiers vont dans le noyau, en tête du prompt, avec leur propre place ; mémoire, cadre, directive, état, parole et souvenirs gardent la leur.
- Correctif aux niveaux supérieurs : les sections du tour ne sont plus raccourcies comme doublons d'un noyau long.
- « Voir ce que reçoit le personnage » : niveau, taille du prompt, part de la fiche envoyée champ par champ.
- Mesure : `npm run eval:replay:compression` (605 questions, lecture seule). « Actuel » identique à `main` sur toutes les questions.
- Vérifié : Notion et l'application ont le même texte. Aucune écriture en base ni dans Notion, aucun appel au modèle ; production non publiée.

## [Compression de la fiche : plan] — 2026-11-28

- Documentation seulement : constat chiffré (≈ 15 % de la fiche envoyée par réplique, tri par mots communs), trois niveaux de compression retenus par Ulrich, réglables par personnage, et prompt de reprise du lot 1.
- Le bloc « Comment tu réponds » n'est pas à coller ; la Bible des réponses est suspendue jusqu'à la fin de ce chantier.
- Aucun code, aucun réglage ni prompt modifié ; production non publiée.

## [Cadre de l'appel lot 2 : bloc « Comment tu réponds »] — 2026-11-28

- Ajout : un paragraphe qui commence par « Comment tu réponds » dans un champ existant de la fiche est envoyé en entier dans le noyau `optimized_v3`, après la Manière de parler, avec sa propre place. Le noyau et le contexte grandissent de sa taille exacte. Au-delà de 900 caractères, il n'est pas envoyé et l'alerte `reply_block_too_long` le dit.
- « Voir ce que reçoit le personnage » dit si le bloc est absent, envoyé ou trop long.
- Mesure (`npm run eval:replay:reply-block`, 605 questions réelles en lecture seule) : le bloc est toujours envoyé ; les autres sections sont identiques ; sans bloc, le prompt est identique à avant.
- Texte proposé pour Max et Emma dans `docs/proposition_bloc_comment_tu_reponds.md`, à coller dans Notion par Ulrich.
- Aucune migration, aucune écriture en base ni dans Notion, aucun réglage modifié ; production non publiée.

## [Cadre de l'appel : suite et Bible des réponses] — 2026-11-28

- Documentation seulement : lot 2 réduit à un emplacement toujours envoyé, Bible des réponses décrite, consignes du code fondues dans ce chantier, raccrochage repoussé ; premier tic de réplique mesuré en lecture seule.
- Aucun code, aucun réglage ni prompt modifié ; production non publiée.

## [Cadre de l'appel : diagnostic lot 1] — 2026-11-28

- Documentation seulement : réponses trop permissives relevées en lecture seule, causes établies par reconstitution des prompts (limites des fiches coupées faute de place, `[END_CALL]` sans code, consignes poussant à répondre), leviers sans code et plan en lots proposé.
- Aucun code, aucune écriture en base, aucun réglage ni prompt modifié ; production non publiée.

## [Sujets sensibles de la fiche, mémoire et relation lot 3] — 2026-11-28

- Correctif : une fiche à puces donne un sujet par puce (l'introduction et les bouts de phrases n'en sont plus) ; un sujet se reconnaît sur les mots de son titre, sans mots-outils, pluriel et formes proches compris.
- Effet en jeu approuvé par Ulrich (prénom seul déclencheur) : consigne de retenue sur au plus 27 % des questions à Max (85 % avant) et 39 % à Emma (76 % avant). Pas de synonymes.
- Les ouvertures stockées sous les anciens identifiants ne sont plus lues ni montrées au Game Master.
- Aucune migration, aucune écriture en base, aucun réglage ni prompt modifié ; aucun appel réel essayé, production non publiée.

## [Sujets sensibles reconnus, mémoire et relation lot 2] — 2026-11-28

- Correctif : l'identifiant d'un sujet sensible coupé à 72 caractères ne finit plus par un tiret ; la validation le reconnaît, la relation proposée n'est plus refusée pour cette seule cause et le sujet peut s'ouvrir.
- Effet en jeu approuvé par Ulrich : paliers et sujets pourront avancer plus souvent ; les autres règles de validation sont inchangées.
- Aucune migration, aucune écriture en base, aucun réglage ni prompt modifié ; aucun appel réel essayé, production non publiée.

## [Mémoire gardée quand la relation est refusée, lot 1] — 2026-11-28

- Correctif : un refus de la relation proposée par le Game Master garde le reste de la mémoire du tour ; aucun champ de la relation refusée n'est appliqué. Delta entier jeté si elle nomme l'autre personnage.
- Correctif : un delta sans relation laisse la relation stockée identique (la confiance pouvait revenir à « neutre »).
- Aucune migration, aucun réglage modifié, production non publiée ; recette sur appel réel à faire.

## [Attente de passage : mesure après lot 1 ter] — 2026-11-28

- Documentation seulement : sur un appel de recette, aucune des 3 répliques coupées n'est créditée (journal, mémoire, résumé) ; 8 répliques entendues sur 9 sont au journal, la neuvième interrompue par le raccrochage ; la demande Max → Emma aboutit.
- Constat hors lot : une relation refusée fait perdre toute la mémoire du tour. Prompt de reprise préparé.

## [ElevenLabs annuel lot 1 : quota mensuel, vraies factures, crédits par modèle] — 2026-11-27

- Abonnement annuel : le quota se compare au mois, ancré sur le jour de début ; la date de renouvellement reste annuelle. Mensuel inchangé.
- Montant de la première année et montant d'un renouvellement saisis séparément ; équivalent mensuel = montant annuel / 12. « Depuis le début » n'additionne plus que les factures annuelles déjà datées.
- ElevenLabs : 0,22 crédit par caractère (v4 Turbo, Flash, v3 Conversational), 0,44 (v4, v3, Multilingual v2), modèle absent ou inconnu à 0,44 et signalé. Environ 1 000 caractères par minute, capacité montrée par famille. La carte dit que seuls les appels d'Ava sont comptés et que le report n'est pas calculé.
- Correctif : la consommation voix est lue page par page (jusqu'à 5 000 lignes) au lieu d'une seule requête.
- Aucune migration, rien en production. Fiche ElevenLabs à saisir.

## [Attente de passage lot 1 ter : réplique interrompue] — 2026-11-27

- Correctif : en voix au fil de l'eau, une réplique interrompue n'est plus créditée au personnage. Aucun post-tour pour ce tour (journal, mémoire, confidence, passage) et rien au résumé de session.
- Le Game Master et le résumé attendent la confirmation de la sortie, plus la fin de la génération.
- Voix lue en bloc, Gradium progressif et préparation de passage inchangés. Aucune migration, aucun réglage modifié ; recette sur appel réel à faire.

## [Attente de passage : mesure après lot 1 bis] — 2026-11-27

- Documentation seulement : sur un appel de recette, les 11 tours entendus sont au journal du Game Master et la demande Max → Emma aboutit.
- Défaut constaté : en voix au fil de l'eau, une réplique interrompue est évaluée en entier (mémoire comprise). Prompt de reprise du lot 1 ter.

## [Attente de passage lot 1 bis : le Game Master survit au tour suivant] — 2026-11-27

- Correctif : quand le tour suivant démarre ou que le joueur interrompt, le post-tour du Game Master va au bout et s'enregistre. Son signal suit désormais l'appel, plus la demande de passage.
- Le passage dépassé reste abandonné ; `late_after_next_turn` peut se déclencher. La préparation d'un passage est inchangée.
- Journal des post-tours tenu dans l'ordre des tours. Un tour dépassé dont rien n'a été entendu n'est pas évalué.
- Fin d'appel, changement de personnage et redémarrage annulent toujours. Aucune migration, aucun réglage modifié ; mesure sur appel réel à faire.

## [Attente de passage : mesure après lot 1] — 2026-11-27

- Documentation seulement : attente nulle sur deux appels de recette, passage réussi.
- Défaut constaté : un tour suivant qui démarre pendant le Game Master annule tout son post-tour (mémoire, guidage, journal) et le compteur `late_after_next_turn` reste muet. Prompt de reprise du lot 1 bis.

## [Cohérence émotionnelle lot 1 bis : Max ne s'emporte plus, réglable] — 2026-11-27

- Constat : sur `sandbox-ulrich`, Max recevait un éclat à intensité 2 dès le tour 3 (« La digue cède », `[urgent]`).
- Nouvel écran « Atelier de parole → Tempérament vocal en jeu » : par personnage, moments chauds (jamais, contenus, éclats forts), intensité maximale, fréquence et montée progressive, avec un aperçu réplique par réplique.
- Défauts : Max sans moment chaud et intensité 1 au plus ; Emma comme au lot 1. Retour au lot 1 pour Max : « Éclats forts ».
- La ligne de tour du back-office indique « retenu, aucun éclat pour ce personnage ». Auditions et ateliers inchangés. Aucune migration ; écoute à faire.

## [ElevenLabs annuel : diagnostic des mesures] — 2026-11-27

- Documentation seulement : abonnement Creator annuel pris en compte, écarts du calcul des coûts relevés et prompt de reprise du lot 1.

## [Attente de passage lot 1 : le simple nom ne retarde plus la réponse] — 2026-11-27

- Diagnostic (lecture seule, 21–27 novembre) : 14 tours sur 574 attendaient plus de 0,5 s (médiane 1,45 s, maximum 3,10 s) l'écriture du tour précédent. Les 14 venaient du seul nom de l'autre personnage ; le Game Master n'a décidé aucun passage.
- La réponse suivante n'attend plus quand l'autre personnage est seulement nommé. La validation continue : un passage accordé avant le tour suivant est écrit (ce tour n'attend alors que l'écriture) ; accordé après, il est abandonné et noté `late_after_next_turn` dans la session.
- L'attente reste entière pour une demande ouverte, une offre préparée, une offre ou un accord dans la réplique, ou quand le joueur parle de contact en nommant l'autre.
- Réglage réversible « Passage : attendre même sur un simple nom » (`VOICE_HANDOFF_WAIT_ON_NAME`, éteint par défaut). Aucune migration ; gain à mesurer sur une session réelle.

## [Latence : mesure iPhone et attente de passage] — 2026-11-27

- Documentation seulement : lot 1 bis confirmé sur iPhone ; cause des tours lents consignée et prompt de reprise du lot « attente de passage ».

## [Latence lot 4 : mesure voix seule et retour sur l'interruption] — 2026-11-27

- Documentation seulement : mesure consignée (gain médian 0,23 s, critère non atteint, défaut inchangé) et prompt de reprise du lot « interruption douce ».

## [Cohérence émotionnelle lot 1 : Max monte par paliers au lieu de crier] — 2026-11-27

- Voix (`performanceIntent`) :
  - rampe : une réplique dépasse au plus d'un cran l'intensité de la précédente ;
  - budget d'éclats : au plus une réplique chaude (urgent, en colère, accusatoire) par fenêtre de 6. Cela remplace la règle « jamais deux de suite », qui laissait passer un éclat sur deux ;
  - plafond par personnage : Max à 1, sauf éclat mérité.
- Réglage optionnel `pacing` dans `ava_speech_performance`. Sans valeur, les défauts du code s'appliquent.
- ElevenLabs v3/v4 :
  - balise audio sur la première phrase de la réplique seulement (file voix seule et pont avatar) ;
  - style ≤ 0,5 et stabilité ≥ 0,3 pour les émotions chaudes.
- Lexique : « maintenant » et « vite » ne rendent plus Max urgent ; « dur » est borné (« procédure » ne devient plus accusatoire).
- Mesure :
  - `audio_latencies.metadata_json` porte l'intensité, la retenue, la rampe ou le plafond, l'éclat et la continuation sur les chemins blob, streaming et PCM ;
  - le back-office affiche « Émotion de jeu : urgent 1/2 (rampe, au lieu de 2) ».
- Plan en 6 lots : `docs/plan_coherence_emotionnelle_gm.md`. Aucune migration, aucune valeur enregistrée modifiée, fiches Notion intactes.

## [Réglages lot 3 : le global « Voix » coupe tout, réplique de secours toujours active] — 2026-11-27

- Routage d'appel : l'interrupteur global sur « Voix » donne un appel en voix aussi sur un appareil réglé sur « avatar ». Libellés d'Avatar vidéo et d'Appareils mis à jour.
- `VOICE_ONLY_UI` (sans écran) retiré : la réplique de secours est préparée à chaque appel et jouée si la voix échoue. `voicePreset.voiceOnly` n'est plus écrit.
- Aucune migration, aucune valeur enregistrée réécrite.

## [Réglages lot 2 : tri des réglages de test sur RAG et Cinématiques] — 2026-11-27

- RAG : « Variante du prompt Max » et le profil d'embedding à l'essai passent dans « Réglages de test (temporaires) », fermé par défaut ; libellés « canary » et « Live actuel » (devenu faux) retirés.
- Cinématiques : la présentation sur smartphone (mode et départ du cadrage) passe dans « Réglages de test (temporaires) ».
- Appareils et Avatar vidéo : phrase périmée sur Emma corrigée. Latences PostHog : « Canary interne » devient « Contrôle interne ».
- Aucune migration, aucune valeur enregistrée modifiée, aucun comportement de jeu changé.

## [Back-office : rien ne se perd sans enregistrer] — 2026-11-27

- Barre fixe « Modifications non enregistrées » dès qu'un écran de réglages porte un changement, avec « Enregistrer » ou « Tout enregistrer » (`components/admin/unsaved`).
- Changement de page, retour du navigateur, changement d'environnement, déconnexion, autre version ou autre personnage : choix entre rester, continuer sans enregistrer, ou enregistrer et continuer. Fermer ou recharger l'onglet déclenche l'alerte du navigateur. L'app passe au routeur « data » de React Router (`createBrowserRouter`) pour retenir une navigation.
- Un seul bouton « Enregistrer » partout (`SaveButton`), grisé quand il n'y a rien à enregistrer.
- Corrigé : une écriture refusée par la base affichait « sauvegardé » (erreur avalée par les services de réglages) ; elle affiche maintenant « Rien n'a été enregistré » et garde le brouillon. « Sauvegarder le profil » d'un personnage n'efface plus les changements non enregistrés des autres ; replier des réglages API STT garde le brouillon.
- « Output de Max » devient « Vidéo des avatars — tous les personnages » (Voix seule / Avatar vidéo). Blocs repliables (Audio, Vidéo, réglages de test) et leur flèche plus visibles.
- Aucune migration, aucune valeur enregistrée modifiée.

## [Réglages lot 1 : global « Voix » coupe la vidéo, « Pas de vidéo » par personnage, réglages de test repliés] — 2026-11-27

- Routage d'appel (`callOutputMode`, `callVideoRouting`) : l'interrupteur global sur « Voix » donne un appel en voix pour tous, lien de personnage ou pas ; un appareil réglé sur « avatar » garde son choix. Nouvelle option « Pas de vidéo (voix seule) » par personnage, stockée `characterLinks.<clé> = { provider: "none" }` (additif, anciennes valeurs relues à l'identique), raison `character_no_video`. `describeNextCall` dit ce que donnera le prochain appel.
- Réglages personnages : « Audio » (fournisseur TTS, Voice ID, rugosité) et « Vidéo » (service vidéo et ses champs) en blocs repliés avec un résumé d'une ligne.
- Réglages de test (temporaires), bloc replié : Orchestration (voix Gradium pendant la génération, voix seule dès la première phrase, détection d'interruption), Tavus et Anam (parler dès la première phrase). Libellés sans numéro de lot, état affiché. « Transcription du joueur » devient une note de comportement. Routage OpenRouter rapide renommé « Répondre avec l'hébergeur le plus rapide ».
- Télémétrie : une seule observation LLM par appel en flux (avant : une par morceau, qui chassait `tts` et `video` de `services`).
- Aucune migration, aucune valeur enregistrée modifiée.

## [Réglages : diagnostic vidéo par personnage et réglages de test] — 2026-11-27

- Documentation seulement : pourquoi Tavus s'est ouvert malgré la sortie globale sur « Voix » (lien vidéo de Max prioritaire), premier essai du lot 4 latence noté dans le plan, prompt de reprise du lot réglages.

## [Latence lot 4 : LLM streamé sur toutes les sorties] — 2026-11-27

- Voix seule : nouvel interrupteur `VOICE_STREAMED_LLM` (Réglages › Game Master, défaut désactivé). La synthèse reçoit chaque phrase sûre du LLM dès qu'elle est écrite, avec le transport en flux des lots 1 et 1 bis (MP3 ou PCM). Gradium progressif reste prioritaire.
- Anam : interrupteur `streamedLlm` (Réglages › Avatar vidéo › Anam, défaut désactivé). Un seul flux de parole alimenté phrase par phrase, fermé à la fin de la génération.
- Le puits du flux T7 est partagé par toutes les sorties (`streamedOutputSink.ts`) ; gardes inchangées (passage retenu, phrase dite jamais remplacée, salvage T8, interruption).
- Télémétrie : `output_stream` (sortie, mode, transport du LLM) dans `voice_turn_events`. Aucune migration.

## [Latence lot 3 : mesure réelle] — 2026-11-27

- Documentation seulement : 24 tours sur `sandbox-ulrich` avec le routage `sort: latency`. Appel du personnage 1,97 → 1,23 s en médiane ; premier son voix seule 5,25 → 2,88 s. Constat sur les emportements de Max consigné, avec un prompt de reprise pour ce chantier.

## [Latence lot 3 : routage rapide du personnage, latence dans llm_usage, mémoire] — 2026-11-27

- Réglage admin `LLM_CHARACTER_PROVIDER` (interrupteur dans Réglages › LLM) : envoie `provider.sort: "latency"` à `proxy-llm` pour l'appel du personnage. Défaut vide, payload inchangé. Une préférence d'évaluation reste prioritaire.
- `llm_usage` : colonnes `latency_ms` et `cached_tokens` (migration additive `20261127090000`, à appliquer via Lovable) ; `metadata_json` avec `latency_kind`, `effective_provider` et `provider_preference`. Avant la migration, la ligne est écrite sans ces colonnes.
- Mémoire `optimized_v3` : le dernier échange, s'il dépasse seul 1 200 car., est gardé tronqué au lieu de n'envoyer aucun historique.

## [Latence lot 1 bis : voix seule iPhone en flux PCM] — 2026-11-26

- iPhone (ManagedMediaSource seul) : la voix seule ElevenLabs passe d'emblée par le flux PCM en Web Audio. Le flux MP3 y échouait avant tout son et la réponse attendait le MP3 complet (2,27 s mesurées sur 16 tours).
- Ailleurs : un échec du flux MP3 MediaSource avant tout son est mémorisé pour la page, et les lignes suivantes passent en PCM. Le chemin MSE des ordinateurs est inchangé, de même que l'interruption et les autres fournisseurs.
- Télémétrie : `fallback_reason` dans `audio_latencies` (`mse: …`, `request: …`, `pcm: …`, `no_readable_body`). Aucune migration.

## [Latence lot 2 : conclusion du banc] — 2026-11-27

- Documentation seulement : qualité au juge (gpt-oss-120b − 0,52, écarté ; Gemini 2.5 Flash + 0,04), rappel long sur 40 tours, recommandation (garder gpt-5.6-luna avec `provider.sort: "latency"`, 1re phrase 1,25 → 0,82 s) dans le rapport, le plan, l'état courant et le prompt du lot 3.

## [Latence lot 2 : routage et raisonnement en évaluation] — 2026-11-26

- `eval:judge --candidate-json` et `eval:llm-recall` savent jouer un candidat comme le banc l'a mesuré : `provider` (préférence OpenRouter), `reasoningEffort` et `disableReasoning` passent du tour d'évaluation à l'appel du personnage, puis à `proxy-llm`. Sans eux, gpt-oss rendait des réponses vides. `eval:llm-recall --models` accepte les noms du banc (`oss-cerebras`, `gemini-25-flash`, `luna-latency`…).
- En jeu, rien ne change : ces champs ne sont envoyés que si une évaluation les fixe (testé).

## [Latence lot 2 : résultats du banc] — 2026-11-26

- Documentation seulement : résultats du banc complet (434 appels, 0 erreur, 0,71 $) dans `docs/eval/banc_llm_latence_20261126.md`, le plan et l'état courant.

## [Latence lot 2 : banc robuste et Claude Haiku] — 2026-11-26

- Banc : chaque appel est écrit dans un journal ; `--resume @journal` reprend un run interrompu sans refaire ni repayer ; une erreur réseau compte comme un échec au lieu d'arrêter le run ; délai maximal de 45 s par appel.
- Claude Haiku 5.5 mesuré avec `reasoning_effort: "none"` : sans cela, il épuisait ses 360 tokens à réfléchir et rendait une réponse vide.

## [Latence lot 2 : correctifs du banc] — 2026-11-26

- `proxy-llm` : champ `reasoning_effort` facultatif et filtré, envoyé par le banc seulement pour gpt-oss-120b, qui sinon épuise ses tokens à réfléchir et rend une réponse vide. Payload inchangé pour Ava. À redéployer par Lovable, avec `provider`.
- Banc : l'alerte « routage non appliqué » compte aussi les appels en erreur.

## [Latence lot 2 : banc d'essai LLM et test de rappel long] — 2026-11-26

- `npm run eval:llm-latency` : compile les vrais prompts de Max et Emma (corpus `eval:judge`, `optimized_v3`, appel au personnage intercepté avant l'envoi), puis les rejoue en flux via `proxy-llm` pour 14 candidats OpenRouter (et Cerebras, Groq, Google en direct si leurs clés sont fournies) : premier token, première phrase sûre, fin, intent valide, tokens en cache et de raisonnement, coût ; médiane et p90, stabilité du préfixe. Coût annoncé et plafonné avant tout appel.
- `npm run eval:llm-recall` : scénario de 40 tours par personnage (`docs/eval/rappel_long_v1.json`), faits donnés tôt et redemandés tard, rejoué avec la vraie mémoire structurée ; notation lexicale, sans juge.
- `proxy-llm` : champ `provider` facultatif et filtré (préférence de fournisseur OpenRouter), envoyé par le banc seulement ; payload inchangé pour Ava. À redéployer par Lovable.
- Rapport `docs/eval/banc_llm_latence_20261126.md` (échantillon mesuré, runs complets à lancer). Aucun réglage modifié, aucune migration.

## [Latence lot 1 : voix seule en flux PCM là où le MP3 ne peut pas] — 2026-11-26

- Voix seule ElevenLabs : sur un navigateur sans MediaSource MP3, ou sur iPhone une fois `<audio>` refusé hors geste, la réponse ne s'entend plus seulement après réception du MP3 complet (≈ 2 s mesurées). Le flux `pcm_24000` déjà utilisé pour Tavus est joué au fil de l'arrivée sur l'AudioContext partagé.
- Repli sur le chemin actuel (requête REST ou PCM reçu lu en WAV) si rien n'a encore été joué ; interruption immédiate (fetch abandonné, sources arrêtées). Le flux MP3 MediaSource reste inchangé là où il marche.
- Télémétrie : transport `http_stream_pcm`, `first_audio_chunk` et `audio_scheduled` sur ce chemin. Aucune migration, aucun réglage modifié.

## [Importation Gumlet : liste réelle et lot 2 préparé] — 2026-11-26

- Premier appel réel : 103 vidéos Gumlet, 17 déjà dans Notion, 86 à importer. Aucune fiche créée.
- Lot 2 cadré (toutes les vidéos, importées grisées, nombre de lectures), non commencé. Documentation seulement.

## [Plan : latence conversationnelle] — 2026-11-26

- Documentation seulement : plan en 5 lots pour réduire le délai entre la fin de parole et la réponse de l'avatar (voix seule en flux, banc d'essai LLM, adoption du modèle, LLM streamé sur toutes les sorties, fin de parole plus courte), avec mesures de référence et garde-fous (interruption, mémoire longue, qualité).
- Prompt de reprise du lot 1. Aucun code, aucun réglage modifié.

## [Importation vidéo depuis Gumlet] — 2026-11-26

- Admin › Expérience › **Importation vidéo** : liste les vidéos Gumlet absentes de « Vidéos AVA » (vignette, durée, date, dimensions, dossier, tags), sélection multiple, recherche, filtre par dossier, valeurs communes Nature / Dialogue / Personnages.
- Chaque import crée une fiche « A vérifier » (titre, lien `gumlet.tv/watch/…`, vignette en couverture, métadonnées). Aucune fiche existante n'est modifiée, aucun doublon.
- Notion « Vidéos AVA » : nouveaux champs ID Gumlet, Durée (s), Uploadée sur Gumlet, Dimensions, Poids (Mo), Dossier Gumlet, Tags Gumlet, Description Gumlet. La synchronisation ne les lit pas.
- Nouvelle Edge Function `import-gumlet-videos` (admin), secret `GUMLET_API_KEY` requis dans Lovable Cloud. Aucune migration.
- « Comment ça marche » passe d'Expérience à **Mon compte** ; l'ancienne adresse redirige.

## [Recette : Emma sur Anam validée à l'écoute] — 2026-11-26

- `sandbox-ulrich` : Emma en vidéo Anam avec sa voix importée dans Anam, confirmée à l'oreille (connexion 1,6 s, parole à 7,5 s, sans repli).
- Documentation seulement : état courant et prompt de reprise. Tavus pour Emma non essayé.

## [Emma sur Anam ou Tavus : champs vides signalés] — 2026-11-25

- Réglages personnages : pour un personnage autre que Max, la fiche signale un visage (et, pour Anam et HeyGen, une voix vidéo) encore vide, qui reprendrait le réglage global, celui de Max.
- Décision d'Ulrich : Nuance n'est plus utilisé pour le moment (code conservé). La coupure et le repli sur la voix d'Ava sont confirmés à l'écoute.

## [Nuance coupé s'il ne lit pas la réplique] — 2026-11-25

- Recette au micro (aperçu, `sandbox-ulrich`) : en « Texte d'Ava », la persona Nuance n'a pas lu la réplique française ; elle a improvisé en anglais, et la réplique était notée « jouée ».
- La transcription de la persona est maintenant comparée à la réplique d'Ava. Un autre texte, une réplique incomplète, ajoutée, interrompue ou sans transcription : la persona est coupée et l'appel passe sur la voix d'Ava. Si rien de la réplique n'avait été reconnu, la voix d'Ava la dit en entier. Le début de l'improvisation peut s'entendre.
- La réplique n'est comptée comme commencée que lorsque la persona la lit.
- Après les sonneries, l'appel attend au moins les 35 s du délai de connexion Nuance (avant : 12 s, repli voix pendant que la salle se connectait encore). Les autres fournisseurs sont inchangés.
- Mode « Conversation Nuance » inchangé. Aucune migration. Rien en production.

## [Service vidéo par personnage] — 2026-11-25

- Admin › Expérience › Réglages personnages : nouveau « Service vidéo » sous le provider TTS, pour chaque fiche (Max, Emma, Léo, Ava). « Suivre le réglage global », ou un fournisseur et ses champs : Nuance (persona, expressivité, mode), HeyGen et Anam (avatar, voix vidéo), LemonSlice (agent, image), Tavus (Face, émotions, source de voix, dans `tavus.characters`). Un champ vide suit le réglage global.
- Le lien vit dans `ava_streaming_avatar_settings.characterLinks`, par environnement. Aucune migration ; les réglages déjà enregistrés se relisent comme avant.
- Au décrochage : un appareil réglé sur « voix » (smartphone par défaut) reste en voix ; sinon un personnage lié ouvre sa vidéo, même interrupteur global sur Voix et quel que soit le fournisseur de l'appareil ; sans lien, rien ne change. Session et « Joué » disent « lien personnage » (`character_link`).
- La salle vidéo appartient au personnage qui ouvre l'appel : tout passage vers un autre repasse en voix (avant : seulement vers Emma). L'écran vidéo s'ouvre aussi pour un appel démarré par Emma.
- Recette sandbox (`sandbox-ulrich`, micro simulé silencieux) : Emma sur Nuance `sonia` en vidéo (connexion 7,2 s, parole à 8,3 s) ; rappel de Max depuis la grille en voix ; Max sans lien inchangé (Nuance global `sam`) ; phrase anglaise courte dite mot pour mot par la persona (début à 0,86 s, selon la transcription Nuance). Le SDK Nuance exige un micro : un micro refusé fait repasser l'appel en voix. **À faire** : écoute humaine au micro, passage proposé par le GM pendant un appel vidéo. Rien en production.

## [Plan vidéo par personnage : audit Opus] — 2026-11-25

- `docs/plan_avatar_video_par_personnage.md` audité ; section 9 ajoutée, elle prime sur les sections 2 à 7.
- Réponses d'Ulrich : « M1 » = Emma (premier essai : Emma sur une persona Nuance) ; le lien du personnage ouvre la vidéo même si l'interrupteur global est sur Voix ; le lien passe avant le fournisseur de l'appareil ; au changement de personnage, repli voix pour la fin de l'appel.
- Constat corrigé : le passage vers Emma coupe déjà la vidéo ; le risque réel est un passage Emma → Max qui ne coupe rien (`target === 'emma'`).
- Plan seulement, aucun code. Rien en production.

## [Deepgram entend français, anglais et allemand] — 2026-11-25

- L'écoute Deepgram (Nova-3) détecte toute seule le français, l'anglais et l'allemand (`language=multi`, indications `fr`, `en`, `de`). L'ancien réglage `fr` / `fr-FR` est relu comme cette détection. Un autre code dans Admin › STT force une seule langue.
- Le reste est inchangé : fin de parole, dictionnaire, pipeline du personnage. Une phrase anglaise arrive en anglais dans le tour ; Max répond encore avec ses prompts français.
- **À écouter** après que l'aperçu Lovable ait ce commit. Rien en production.

## [Nuance Labs — persona vidéo en essai] — 2026-11-25

- Nuance Live devient sélectionnable à côté de HeyGen, Tavus, Anam et LemonSlice (Admin › Streaming Avatar Config, Appareils, consommation).
- Le texte d'Ava part comme une consigne (`response.create`), pas comme une réplique imposée. La voix d'Ava (ElevenLabs et les autres) ne peut pas être envoyée. Personas : Sam, Sonia, Mira. Anglais seulement.
- Mode « Conversation Nuance » : la persona répond au micro, la réplique d'Ava n'est pas envoyée.
- Secret serveur `NUANCE_API_KEY`, jamais dans le navigateur. Migration à appliquer avant un essai : `20261125140000_streaming_avatar_provider_nuance.sql`.
- Rapport : `docs/plan_nuance_labs.md`. Essai réel non fait. Rien en production.

## [Un bloc de parole = un tour] — 2026-11-24

- Cause (mesurée, session Benoît 24.11.26 00:21, Deepgram, mains libres, `endOfSpeechMs` 800 + 550) : l'application décide la fin de parole à une pause naturelle (≥ 0,8 s, 1,35 s si phrase inachevée) et lance le tour ; la personne continue de parler pendant que le personnage « réfléchit » ; cette parole est prise pour une coupure (`acoustic_confirmed`), le tour est abandonné sans réponse, puis le texte suivant ouvre un nouveau tour. Résultat : 7 tours de 2 s sans réplique, puis un tour complet (RAG « over_budget » ≈ 20 s sur ce tour).
- Correctif (`IndexPRD4`, `continueCancelledPlayerTurn`) : si la personne reprend la parole alors que le personnage n'a encore rien dit (état « réfléchit ») et que le dernier message est le sien, le texte suivant **continue** ce message : un seul tour, un seul message utilisateur, une seule réponse. Une vraie coupure pendant que le personnage parle est inchangée.
- Non traité ici : le délai de fin de parole lui-même (réglage Admin, 800 ms pour Benoît contre 900 par défaut), et le RAG « over_budget » de 20 s qui allonge la fenêtre où la reprise de parole annule le tour.
- **Non vérifié avec un vrai micro** : recette mains libres avec une phrase à pauses (Deepgram). Points à regarder : un seul « Tour N » dans Admin › Sessions, la réplique présente, pas de double avance du transfert Max/Emma.

## [Souvenirs : guide de test Romed, lot 2 complété] — 2026-11-24

- Nouveau `docs/guide_romed_test_souvenirs_lot1.md` : contrôle de la nouvelle version, appel long, les 8 questions du PDF, ce qu'il faut renvoyer, décision sur le fusil.
- Prompt du lot 2 complété : directive relationnelle coupée par son plafond de 1 400 car. (ses 4 dernières consignes n'arrivent pas, débris « (closed, minimum link) »), faux « coupé » de l'historique dans l'aperçu et la trace.
- **Inchangé** : code, fiches, production.

## [Souvenirs lot 1 : place réservée, trace par tour, alertes] — 2026-11-24

- Le prompt de Max et Emma réserve une place à l'état du personnage (900 car.), au résumé de la conversation (1 200), au canon pertinent (650) et aux souvenirs (3 entiers, jusqu'à 6 100). L'ordre ne change pas, le noyau et les faits établis ne perdent rien. Limite du contexte 13 900 → 22 500 car. ; retour arrière par une seule constante (`OPTIMIZED_V3_SECTION_RESERVATIONS.enabled`).
- Chaque tour enregistre dans `conversation_log[].pipeline.prompt` les sections envoyées ou retirées (clé, taille, raison), les souvenirs envoyés et les alertes, sans texte de prompt. Lisible dans Admin › Sessions › « Détail du tour ».
- Nouvelles alertes `souvenirs_evinces`, `memoire_evincee`, `canon_evince` dans l'aperçu et `eval:judge:sheets` (qui simule aussi un tour long).
- « Ce que reçoit le personnage » compte les vraies règles (identité, gravité, transfert : ≈ 5 050 car. au lieu de 3 044) et propose « Simuler un tour long » (historique ≈ 1 000, mémoire, transfert, question saisie, vrais souvenirs).
- Nouvel outil `npm run eval:replay:souvenirs` : rejoue des questions d'une session sandbox sans appel au modèle (option `--compare` avant/après). `AVA_SOUVENIR_RESERVATIONS=off` rejoue l'ancien assemblage dans `eval:judge:sequences`.
- Tests sur une copie lecture seule des fiches réelles et des souvenirs retrouvés (`src/agents/__fixtures__/souvenirsSandboxRomed20261123.json`).
- Mesures : 14 questions de Romed, souvenirs retirés 14 → 0 ; factualité 5,94 → 7,14/10 (Max + 1,9, signal ; Emma dans le bruit) ; latence dans le bruit ; tokens d'entrée estimés + 37 %. Rapport : `docs/eval/souvenirs_lot1_mesures_20261124.md`. Reprise : `docs/prompt_reprise_souvenirs_absents_lot_2.md`.
- **Inchangé** : `query-rag`, consignes d'usage des souvenirs, cadre de l'expérience, GM, vidéos, voix, variantes `legacy` / `rich_v2` / `compact_v1`, fiches, production.

## [Audit souvenirs : mesure, comparaison Cursor, état des lieux] — 2026-11-24

- Rejeu sans appel au modèle des questions de Romed sur `sandbox-romed` : le bon souvenir est trouvé (rang 1 dans 4 cas sur 5) puis évincé faute de place dans 5 cas sur 5, avec le résumé de la conversation et le canon pertinent.
- Comparaison avec l'audit Cursor : constats secondaires repris, cause principale et correctif écartés par la mesure.
- Nouveau `docs/etat_des_lieux_souvenirs_max_emma.md`, en langage simple : ce qui s'est passé, pourquoi, quoi faire, comment éviter les régressions.
- Audit et prompt de reprise du lot 1 révisés (place garantie par section, trace par tour, alertes, tests sur fiches réelles).
- **Inchangé** : code de jeu, fiches, production.

## [Audit : souvenirs absents du prompt de Max et Emma] — 2026-11-24

- Diagnostic des sessions Romed du 23 novembre : les souvenirs RAG passent en dernier dans le prompt et n'ont plus de place une fois contrat, noyau, cadre, état et mémoire ajoutés ; un souvenir n'étant injecté qu'entier, il est évincé. Calcul vérifié dans le code, mesure au lot 1.
- Cadre « bénévole » désactivé dans l'orchestration publiée (`frame.enabled = false`) : jamais envoyé au personnage.
- « Absent (section_vide) » dans « Ce que reçoit le personnage » : l'aperçu ne simule pas de tour, ce n'est pas la cause.
- Plan en trois lots (rendre visible et mesurer ; réserver la place des souvenirs ; cadre et consigne d'incertitude). Documents : `docs/audit_souvenirs_absents_20261124.md`, `docs/prompt_reprise_souvenirs_absents_lot_1.md`.
- **Inchangé** : code de jeu, fiches, production.

## [Sessions : liste plus large, détail par tour] — 2026-11-23

- La liste des sessions passe de 13 rem à 22 rem. La conversation et les détails techniques restent les deux autres colonnes.
- Sous chaque tour : phrase du joueur, thèmes, mots-clés et intentions lorsqu'ils sont dans le journal, puis la réplique. Une réplique absente du journal est écrite telle quelle, au lieu de laisser la phrase sur les chunks à sa place.
- « Détail du tour » regroupe l'état de parole, le conseil du Game Master, les durées du tour, et, si la session est tracée, la recherche RAG, les chunks et le modèle. La phrase « chunks non enregistrés » n'apparaît plus qu'une fois, en tête d'une session non tracée.
- L'épinglage vers le laboratoire RAG quitte la lecture et reste dans ce détail. Le laboratoire l'utilise toujours.
- **Inchangé** : pipeline de jeu, enregistrement des réponses et des traces. Le trou des répliques absentes de la session Romed du 23 novembre 16:33 est diagnostiqué, pas corrigé.

## [Sessions : la conversation au centre] — 2026-11-23

- Admin → Données → Sessions : trois colonnes sur la hauteur utile. Liste étroite à gauche (titre, date, personnages). Conversation au centre, texte plus grand qu'avant. À droite : statistiques, réglages effectifs, triggers, rôle, passages, émotion du visage, journal du Game Master, questionnaire.
- Chaque tour a son numéro, le même que « Analyser ce tour ». Sous la réplique : état de parole joué, « GM → personnage », émotion de jeu et modèle de voix TTS, émotion de visage, lorsqu'ils ont été enregistrés.
- Session lancée en trace : chunks injectés (identifiant source, score, début du texte) et modèle + température demandés. Le lien vers le prompt complet reste. Session normale : « Chunks et paramètres du modèle non enregistrés pour cette session ». Rien n'est reconstruit.
- La case « Envoyer question dans le laboratoire RAG » reste, en second plan.
- **Inchangé** : pipeline de jeu, RAG, Game Master, enregistrement des traces, export Markdown (le numéro de tour y figurait déjà). Rien en production.
- ESLint ignore les copies locales sous `.claude/` : elles ne font pas partie du dépôt livré, et elles faisaient échouer `npm run lint` sur cette machine.

## [Prompts : audio Tavus et lecture des sessions] — 2026-11-23

- Point d'état, aucun code de jeu. Tavus n'a pas de modèle audio à choisir : la voix vient du TTS d'Ava (défaut) ou du PAL Tavus. L'emballement de Max vient des réglages d'émotion ElevenLabs sur la voie Ava.
- « Envoyer question dans le laboratoire RAG » épingle une question pour un essai de recherche. Les chunks et le modèle d'un tour ne sont là que sur une session tracée.
- Deux lots préparés, non commencés : [tenue audio Tavus](docs/prompt_reprise_tavus_audio_tenue_lot_1.md), [lecture des sessions](docs/prompt_reprise_sessions_lecture_lot_1.md).

## [Faits établis sans coupure] — 2026-11-23

- Le paragraphe « Ce qui est vrai aujourd'hui » n'est plus coupé à 1 200 car. : Max et Emma reçoivent « où ton père l'a mise » et la chronologie de qui a su quoi et quand.
- Noyau + 900 car. et plafond de contexte + 900 quand le bloc est présent ; ≈ + 233 tokens d'entrée par tour (+ 5,9 %, mesuré). Si le bloc ne tient pas, avertissement dans « Voir ce que reçoit le personnage » et `eval:judge:sheets` au lieu d'un retrait silencieux.
- `eval:judge:sequences` écrit les tokens par appel dans le JSON du rapport. Rapport `docs/eval/faits_etablis_sans_coupure_lot_2_20261123.md`.
- « Voir ce que reçoit le personnage » (Admin › Personnages) affiche aussi l'avertissement quand le bloc des faits ne tient pas.
- Guide pour Romed (`docs/guide_romed_test_faits_etablis.md`) : fiches Max/Emma synchronisées dans sa sandbox le 23 novembre (vérifié identiques à la production), écarts de réglages avec celle d'Ulrich, 8 questions à poser.
- **Inchangé** : fiches Notion, base Caractères, production.

## [Audit : chaîne Notion → prompt, coupure des faits établis] — 2026-11-23

- Rapport `docs/audit_chaine_notion_prompt_20261123.md` : chemin réel des données, coupures (faits établis à 1 200 car., retrait silencieux du bloc, budgets), simulation avant/après, doublons, propositions à Romed, recette.
- **Inchangé** : code de jeu, fiches Notion, production. Correction au lot 2 ([reprise](docs/prompt_reprise_coupure_faits_lot_2.md)).

## [Consommation : services arrêtés masqués] — 2026-11-22

- Le bandeau du haut et le paragraphe d'explication sont retirés. La rangée de chiffres est le total de tous les services en cours, pour la période choisie.
- Une carte dont l'abonnement est arrêté ou en pause n'est plus affichée. Elle reste dans Forfaits, pour pouvoir la reprendre.

## [Consommation : coût et minutes restantes en tête] — 2026-11-22

- Le coût de la période est le chiffre principal : grand sur chaque carte, et de nouveau en haut de Consommation Voix et Consommation Streaming Avatar.
- À côté, les minutes encore disponibles et la date de renouvellement saisie. Une date vide est dite non saisie.
- **Inchangé** : le calcul (prorata, reste du cycle, dépassement). Rien en production.

## [Consommation : coût réel sur la période choisie] — 2026-11-22

- Consommation Voix et Consommation Streaming Avatar : chaque carte indique les minutes consommées, la part de l'abonnement mensuel sur les jours choisis (1, 7 ou 30 sur 30), le reste du forfait et le coût de la période. Le dépassement ne compte que les unités de cette période qui sortent du forfait.
- « Tout » affiche le mois en cours, sans prorata de tout l'historique. Un forfait non saisi reste vide : le tarif public à la minute ou aux 1 000 caractères ne le remplace plus.
- **Inchangé** : le bloc Forfaits (cycle, facture, crédit prépayé). Rien en production.

## [Correctif : mode vertical noir] — 2026-11-22

- Le mode « Vertical 9:16 plein écran » affichait du noir : la règle de base de Tailwind (`video { max-width: 100% }`) ramenait le film à la largeur de l'écran, puis le décalage du cadrage le sortait entièrement de l'écran. `max-w-none` sur la vidéo du mode vertical ; vérifié dans le navigateur (viewport 375×812) et test de non-régression.

## [Cinématique smartphone : trois présentations testables] — 2026-11-22

- Nouveau réglage admin (onglet Cinématiques, ligne « Smartphone »), **smartphone seulement** : **Actuel** (image 16:9 entière, bandes noires — défaut, comportement inchangé), **Vertical 9:16 plein écran** (le film occupe toute la hauteur ; panoramique au doigt sur sa largeur, cadrage de départ réglable en %), **Horizontal 16:9 plein écran** (icône sans texte invitant à tourner le téléphone). S'applique au teaser, à l'interlude et à la superposition (même lecteur).
- Calcul de cadrage pur et testé (`src/services/videoFraming.ts`) ; garde `getDeviceClass() === "smartphone"` : desktop et tablette restent sur « Actuel » quel que soit le réglage. Rien n'est écrit sur l'image. Test : `?ecran=telephone`.
- **Limites** : le point de départ est global (pas par vidéo) ; le mode horizontal agit sur les cinématiques seulement, pas sur le reste de l'écran d'appel ; recette sur vrai iPhone à faire.

## [Cinématiques sans son sur smartphone] — 2026-11-22

- Nouveau réglage admin (onglet Cinématiques, « Déclenchement des vidéos ») : **« Cinématiques sans son sur smartphone »**, désactivé par défaut. Activé, la cinématique (superposition ou interruption) est jouée sans aucun son sur smartphone ; le teaser d'accueil n'est pas concerné.
- **Inchangé** : desktop et tablette (l'atténuation en dB reste leur réglage), pipeline voix. Rien en production.
- À faire : activer le réglage dans l'admin si le son reste trop fort sur iPhone ; accueil vertical (vidéo 16:9 en pleine hauteur, panoramique au doigt) = lot suivant.

## [Écran allumé sur mobile, cinématiques plus basses] — 2026-11-22

- Nouveau `screenWakeLock.ts` : au geste « Commencer », l'écran du téléphone reste allumé (Screen Wake Lock sur Android et iOS 16.4+, relancé au retour sur la page et à chaque geste ; repli par vidéo invisible sinon). Relâché à la fin de l'expérience. Une veille coupait la page, le micro et le son.
- Atténuation par défaut de la cinématique en superposition : −15 dB → −24 dB, pour que la voix de Max passe. Un réglage déjà enregistré dans l'admin (Déclenchement des vidéos) garde sa valeur : à baisser à la main si besoin.
- **Inchangé** : pipeline voix, desktop, tablette. Rien en production.

## [Consommation : début d'abonnement] — 2026-11-22

- Un abonnement mensuel a une date de début, le prochain renouvellement, et une fin laissée vide tant qu'il continue.
- Le total depuis le début additionne chaque facture, prochaine comprise. Tavus pris en octobre et renouvelé en décembre compte trois mensualités.
- Une fin arrête le compte à la dernière facture de cette période. Une reprise plus tard sera une autre période.
- **Inchangé** : le crédit prépayé. Rien en production.

## [Consommation : crédit prépayé et état de l'abonnement] — 2026-11-22

- Chaque service a un état : actif, en pause (plus de mensualité) ou résilié. Fish Audio n'a pas de portefeuille : une fois résilié, il ne se recharge pas.
- Le mode crédit prépayé enregistre le solde chargé et sa date. La consommation d'après cette date donne le reste. Un solde épuisé demande un rechargement, puis la mise à jour du montant. OpenRouter et Inworld s'en servent. Le prix pour 1 000 caractères convertit la voix en dollars.
- **Inchangé** : le calcul d'un abonnement mensuel encore actif. Rien en production.

## [Consommation : forfaits repliés, période visible] — 2026-11-22

- Le bloc Forfaits du mois se replie. Il s'ouvre fermé : les statistiques sont tout de suite accessibles. Le choix reste mémorisé. Le filtre de service reste sur la ligne, même repliée.
- La période (24 heures, 7 jours, 30 jours, tout) est une rangée de boutons. Les sandboxes sont incluses par défaut ; l'interrupteur les retire seulement si on le coupe.
- **Inchangé** : le calcul du forfait et le pipeline. Rien en production.

## [Consommation : forfait, quota, dépassement] — 2026-11-22

- Technique avancée (LLM, Voix, Streaming Avatar) : pour chaque service, abonnement mensuel, quota inclus, consommation du cycle, unités au-dessus du forfait et date de renouvellement.
- Le fixe et les minutes déjà payées ne sont plus recomptés. Seul le dépassement s'ajoute. Les tarifs publics du 22 novembre 2026 préremplissent un forfait ; le montant enregistré est celui de la facture.
- Stockage : une ligne `admin_settings` (`billing.service_plans`), pas de nouvelle table. Voyage (RAG) reste un abonnement sans consommation mesurée. OpenRouter reste la somme déjà renvoyée.
- **Inchangé** : le pipeline voix, vidéo et LLM. Rien en production.

## [Cinématiques : rien sur l'image, son iPhone fiabilisé] — 2026-11-22

- **Superposition, tous écrans** : plus aucun texte sur l'image (nom, « parle… », sous-titre du joueur) ni voile sombre. Les commandes (Terminer, micro, minuteur) restent. Hors superposition : inchangé.
- **iPhone/iPad** : la lecture de `video.volume` n'est plus crue (iOS la renvoie sans l'appliquer) ; le gain Web Audio est branché dès le geste « Commencer » en mode superposition, tant que le contexte audio tourne. Desktop et Android inchangés.
- **Diagnostic** : l'événement `cinematic_played` (superposition) porte `audio` : mode, moteur, iOS, volume relu, état du contexte.

## [Cinématiques : atténuation du son sur iPhone] — 2026-11-22

- **Superposition sur iOS** : le réglage « Son sous la voix (dB) » passe par un gain Web Audio quand la lecture le permet (hls.js ou fichier même origine) ; sinon la vidéo reste muette plutôt que de couvrir le personnage. Desktop et Android gardent `video.volume`.
- **Diagnostic** : l'élément vidéo expose `data-audio-mode`. Non vérifié sur iPhone réel : recette à faire.
- **Inchangé** : mode interruption, accueil, cadrage, micro. Rien en production.

## [Admin vidéo : sync Notion repliée, règles plus denses] — 2026-11-21

- **Synchronisation Notion** (Cinématiques et Extraits) : le bloc est fermé. Une ligne donne la date et le nombre de vidéos en ligne. L'ouvrir retrouve le bouton, les compteurs et les 3 derniers syncs.
- **Règles** : extraits et déclenchement tiennent sur moins de hauteur. Les précisions longues restent au survol des champs. Les réglages eux-mêmes sont inchangés.
- **Inchangé** : la sélection en jeu. Rien en production.

## [Décisions vidéo : plus de blocs blancs dans l'évolution] — 2026-11-21

- **Évolution des thèmes** : une session qui s'arrête ne dessine plus de bloc blanc à côté de la barre. Seul le flux vers la vidéo suivante reste. La barre du thème garde sa hauteur.
- **Inchangé** : la sélection en jeu. Rien en production.

## [Nouvelles de Gamiways : inscription depuis le questionnaire] — 2026-11-21

- **Questionnaire** : la case « tenu·e au courant » nomme maintenant la newsletter (Nouvelles de Gamiways, dont AVA), l'email de confirmation et le désabonnement. Elle reste décochée et inactive sans email valide.
- **Envoi** : `src/services/newsletterSubscribe.ts` transmet la demande à Memoways (`topic=gamiways`, `source=ava-questionnaire`, sans identifiants), sans bloquer l'enregistrement. Réglage Admin « Nouvelles de Gamiways », **inactif par défaut** (`ava_newsletter_settings`).
- **Remerciements et confidentialité** : rappel de confirmer par email ; paragraphe Memoways, Plunk et désinscription dans `Privacy`.
- **Inchangé** : la case « feedback détaillé » et la synchronisation Notion du questionnaire. Les anciens opt-ins ne sont pas importés. Rien en production.

## [Décisions vidéo : compteur de vidéos à droite, sans alerte vocabulaire] — 2026-11-21

- **Par session** : le nombre de vidéos jouées est en grand, à droite du titre. Les décisions écartées restent à côté, en plus petit.
- **Retiré de l'onglet** : la phrase « Le vocabulaire n'a renvoyé aucune ligne… ». Elle ne changeait rien à la lecture des sessions. Sans liste d'émotion ou d'enjeu, ces vues restent simplement absentes.
- **Inchangé** : la sélection en jeu. Rien en production.

## [Décisions vidéo : flux à l'échelle des chiffres, évolution par vidéo jouée] — 2026-11-21

- **Thèmes → vidéos** : chaque flux est une bande dont l'épaisseur est sa part du thème, et l'ensemble des bandes occupe toute la hauteur de la barre. Un flux de 6 à côté d'un flux de 140 se voit. Les chiffres ne sont plus écrits sur les bandes : ils apparaissent au survol.
- **Évolution** : une colonne par vidéo jouée, dans l'ordre de la session (Vidéo 1, Vidéo 2, …). Le flux relie les thèmes d'une vidéo à ceux de la suivante. Une session qui s'arrête laisse une bande courte, « pas de vidéo suivante ». Même règle d'épaisseur et de survol.
- **Inchangé** : la sélection en jeu. Rien en production.

## [Décisions vidéo : titres de session, comptes et cinématique / extrait] — 2026-11-21

- **Par session** : chaque session est fermée par défaut. Le titre est celui de Données session (nom saisi, sinon personne, date, personnages et longueur). À côté : le nombre de vidéos jouées et, s'il y en a, les décisions écartées. Le détail du tour est inchangé une fois ouvert.
- **Filtre** : Cinématiques (pendant la réplique ou en interruption) et Extraits. « Superposition » et « Game Master » ne sont plus des catégories : un extrait peut aussi se superposer. Le filtre de session reprend le même titre humain.
- **Par thèmes** : chaque thème et chaque vidéo affichent leur nombre et leur part de l'ensemble. Le lien porte son nombre. Le survol dit quelle part du thème va vers quelle vidéo. Les barres sont rangées de la plus grande à la plus petite. Le détail de chaque thème est replié.
- **Synthèse** : motifs, confiance et liens sont triés du plus grand pourcentage au plus petit.
- **Inchangé** : la sélection en jeu. Rien en production.

## [Décisions vidéo, lot 2 : vocabulaire commun thèmes, émotion, enjeu, à l'écran] — 2026-11-21

- **Notion « 🎬 Vidéos AVA »** reste la source. Le code n'y écrit pas. Proposition pour Romed (nettoyage de `patricarcat` et du doublon Contamination / pandémie, listes de départ Émotion, Enjeu, À l'écran) : [docs/proposition_vocabulaire_videos_romed.md](docs/proposition_vocabulaire_videos_romed.md). Les trois propriétés ne sont pas créées ici.
- **Migration additive** `20261121193000_video_triggers_label_vocabulary.sql` : `video_triggers.emotions`, `stakes`, `on_screen` (`text[]`) et l'instantané `video_label_vocabulary`, remplacé à chaque synchro. **À coller dans le chat Lovable.** Tant qu'elle n'est pas appliquée, `sync-notion` réécrit les vidéos sans ces colonnes et sans la table, et le dit dans la réponse (`video_label_columns_synced`, `video_vocabulary_synced`).
- **Synchro** : options Notion de Thèmes, Émotion, Enjeu et À l'écran ; si une propriété n'a pas d'options, union des valeurs des vidéos en ligne. Propriété absente ou liste effacée → tableau vide, jamais une valeur laissée en place. `characters` ne change pas de sens (qui peut parler). À l'écran est un autre champ.
- **Game Master** : bloc ajouté au post-turn avec les listes courantes. `labels.emotions` et `labels.stakes` sont parsés comme les autres listes. Le plafond de 4 reste la somme themes + topics + intentions. Une valeur hors liste est gardée. Le prompt éditorial Notion n'est pas modifié.
- **Onglet Décisions vidéo** : le Sankey peut passer en émotion ou en enjeu dès qu'une de ces listes contient un terme. Sans cela, la vue thèmes du lot 1 reste celle par défaut. Une étiquette hors liste est marquée. Zéro ligne de vocabulaire est signalé, ce n'est pas une liste vide.
- **Inchangé** : sélection, gardes, lien concret. Rien en production. Non vérifié ici : resynchronisation sandbox après la migration, et l'apparition d'un terme ajouté dans Notion. Suite : [lot 3](docs/prompt_reprise_decisions_video_lot_3.md).

## [Décisions vidéo, lot 1 : onglet de lecture et compteur de lectures] — 2026-11-21

- **Journal** (`cinematic_recommended` et `cinematic_blocked`, payload seulement) : `mechanism` (`overlay`, `extract`, `game_master`), candidates `[{ id, title }]` dans l'ordre envoyé au sélecteur (16 au plus, titres à 80 car.) plus `candidateCount`, vidéos écartées par motif, extraits de réplique (300) et de question (200), `linkDetail` quand le lien est trop faible. Aucun changement de sélection, de garde ou de prompt.
- **Onglet Admin › Expérience › Décisions vidéo** : filtres 7 ou 30 jours, mécanisme et session ; vues par session (dépliant), par thèmes (Sankey SVG sans dépendance) et synthèse (part jouée ou écartée, confiance, liens). Les événements anciens, sans ces champs, restent lisibles. Une lecture qui renvoie zéro ligne est signalée comme telle.
- **Cartes vidéo** : badge « N lectures · M sessions » et dernière lecture sur 30 jours, « jamais jouée », tri « les plus jouées ». Les deux sections « Historique des décisions » (Cinématiques et Extraits) sont remplacées par un lien vers l'onglet.
- **Non vérifié ici** : relecture sandbox des 20 choix overlay du 19 au 21 novembre et de la tête de liste « Max, Emma et Leo suspendus ». Rien en production. Suite : [lot 2](docs/prompt_reprise_decisions_video_lot_2.md).

## [Décisions vidéo : diagnostic et plan] — 2026-11-21

- **Plan seul, aucun code** : diagnostic chiffré de la sélection des cinématiques et extraits (confiance figée, liens lâches, rotation déséquilibrée, personnages à l'écran, vocabulaire de thèmes) et découpage en trois lots : outil « Décisions vidéo » avec vue par session, Sankey par thèmes et compteur de lectures ; vocabulaire commun évolutif (Thèmes, Émotion, Enjeu, À l'écran) ; corrections de sélection mesurées. [Plan](docs/plan_decisions_video.md) · [reprise lot 1](docs/prompt_reprise_decisions_video_lot_1.md).

## [Extraits du film, lot 3 : rejeu de la sélection et correctif de troncature] — 2026-11-21

- **Données** : Romed a vérifié et coché « Transcription vérifiée » ; en base, « couteau » et « mauvaise conscience » sont parlés, « mort Peter » est silencieux, tous vérifiés : les 3 extraits sont sélectionnables dès que la bascule est activée (inactive par défaut, rien en production).
- **Outil `npm run eval:extracts`** (`scripts/eval-judge/extractsReplay.ts`, corpus `docs/eval/extraits_selection_corpus.json`, 12 cas) : rejoue le sélecteur sur les vraies lignes de `video_triggers`, bascule forcée **en mémoire**, sandbox seulement (prod refusée), aucune écriture d'`admin_settings`. Sortie : taux de sélection, statuts, latence, accord avec l'extrait attendu.
- **Bug trouvé et corrigé** : avec `max_tokens` = 160, le sélecteur (Gemini 2.5 Flash) recopiait parfois la description entière dans `videoCue` et le JSON était coupé (`no_json`) : **7 réponses sur 24 perdues**, dont des cas clairement pertinents. Plafond relevé à 400 et consigne « reste bref » dans le prompt. Après correctif : rappel sur les cas pertinents 64 % → 100 %, 0 faux positif sur les cas hors sujet, latence de sélection médiane 0,76 s (p90 0,94 s, max 1,1 s) contre 0,92 s.
- **Non fait** : activation sandbox, écoute (parlé sans double parole, silencieux superposé, reprise, changement de personnage, interruption, média en erreur), recette humaine avec des personnes n'ayant pas vu le film, décision sur le blocage de l'entrée du joueur. Le rejeu est hors ligne (corpus écrit à la main, 12 cas) : il ne prouve ni la pertinence réelle ni le rendu à l'écoute.

## [Extraits du film, lot 1b : transcription IA sur demande] — 2026-11-21

- **Edge Function `transcribe-video`** (admin seulement) : Gemini écoute la **bande son** d'un extrait *parlé* et écrit les paroles dans la seule propriété Notion « Transcription » (puis `video_triggers.transcription`), toujours non vérifiée. Refus explicites : `not_an_extract`, `dialogue_silent`, `dialogue_missing` (jamais silencieux ni « non renseigné »), `already_transcribed`, `verified_requires_confirmation`. Aucune parole → rien n'est écrit, `no_speech_detected`.
- **Piège du son levé** : la rendition d'analyse des descriptions est sans son. Les masters Gumlet exposent une rendition audio séparée (`EXT-X-MEDIA TYPE=AUDIO`, AAC ≈ 1,5 Mo pour les 3 extraits réels) : lue par `pickAudioRendition`, jamais de son inventé ; `no_audio_rendition` / `video_too_large` sinon. Un second essai renvoie les mêmes octets en média MP4 si la route refuse la partie audio.
- **Écriture** (`videoTranscription.ts`) : texte découpé en éléments rich_text de 2 000 car. ; garde `assertOnlyTranscription` (jamais Description, Description IA, Dialogue). Seule exception : une transcription **vérifiée** n'est remplacée qu'après réanalyse confirmée, et « Transcription vérifiée » est alors décochée (Notion et miroir).
- **Back-office** (onglet Extraits seulement) : « Transcrire » / « Retranscrire » par extrait parlé (extraits silencieux ou sans Dialogue : raison affichée, pas de bouton), « Transcrire les extraits parlés sans transcription (N) » avec confirmation (nombre de vidéos) et progression, interrupteur « Retranscrire les transcriptions existantes non vérifiées » (jamais les vérifiées en lot), erreur par extrait.
- **Tests** : `videoTranscription.test.ts` (21), `transcribeVideoEndpoint.test.ts` (12), `VideoTriggersEditor.extracts.test.tsx` (+3). **Déploiement et essai réel (même jour)** : `transcribe-video` et `sync-notion` déployées par Lovable (la version déployée de `sync-notion` datait d'avant le lot 1) ; essai sur « couteau » : audio accepté tel quel par Gemini, 0,0022 $, 3,8 s, seule « Transcription » écrite (Notion et miroir). **Non fait** : relecture humaine (Romed) et case « Transcription vérifiée ». Aucune production, aucune migration. Suite : [lot 3](docs/prompt_reprise_extraits_film_lot_3.md).

## [Extraits du film, lot 2 : sélection, lecture et bascule du pool] — 2026-11-21

- **Bascule unique** : `Activer les extraits` (Admin › Expérience › Extraits, inactif par défaut) retire les extraits du pool des cinématiques (GM, garde du directeur, superposition) et leur donne leur propre sélection. Tant qu'elle est inactive, rien ne change en jeu. `MIN_EXTRACTS_BEFORE_CINEMATIC` garde sa signification (inactive) et n'a plus d'effet quand la bascule est active (dit dans l'éditeur).
- **Sélection** (`extractSelection.ts`, parcours « film pas vu ») : un appel borné dès que la réplique existe ; candidats = extraits silencieux ou parlés avec transcription vérifiée, jamais montrés ; la question du joueur, les échanges récents et les extraits déjà montrés sont fournis ; « montre » et « dit » distingués ; lien concret et apport complémentaire exigés (un thème commun ne suffit pas). Fréquence propre aux extraits.
- **Lecture** : parlé = après la réplique, avec son propre son (aucune double parole) ; silencieux = superposé à la voix. Décision tardive, autre tour ou personnage, vidéo déjà en cours, déjà montré → abandonnée sans attente. Reprise : le tour suivant reçoit la question initiale et ce qui a réellement été diffusé (rien de la suite si interrompu) ; erreur de média → ni mémoire ni annonce.
- **Tests** : `extractSelection.test.ts` (20), `selectEligibleVideos(extractsSeparate)`, mémoire des vidéos vues. **Non fait** : recette humaine (personnes n'ayant pas vu le film), données Romed (Dialogue/transcription vides sur les 3 extraits). Aucune production. Plan : [docs/plan_extraits_film_pas_vu.md](docs/plan_extraits_film_pas_vu.md) ; reprise : [lot 3](docs/prompt_reprise_extraits_film_lot_3.md).

## [Extraits du film, lot 1 : transcription, dialogue et section « Extraits »] — 2026-11-21

- **Notion « 🎬 Vidéos AVA »** : trois propriétés créées (aucune donnée saisie) : « Transcription » (texte : ce qui est dit, distinct de « Description »), « Dialogue » (Parlé / Silencieux) et « Transcription vérifiée » (case cochée par un humain). Un extrait parlé sans transcription vérifiée n'est pas une base fiable ; un dialogue non renseigné n'est jamais traité comme silencieux (`extractTranscriptStatus`).
- **Synchronisation Notion → Supabase** (`sync-notion`) : lit les trois propriétés ; une valeur absente ou effacée est écrite `null` / `false` (jamais conservée périmée) ; « Description » et « Description IA » ne sont pas touchées. Migration additive `20261121150000_video_triggers_extract_transcription.sql` (colonnes `transcription`, `dialogue`, `transcription_verified`) **à coller dans le chat Lovable** ; tant qu'elle n'est pas appliquée, la synchro retombe sur les colonnes de sélection existantes sans erreur (`video_extract_columns_synced` faux dans la réponse).
- **Back-office** : nouvel onglet Admin › Expérience › **Extraits** (même présentation que les cinématiques : vignette, lecture, détails, métadonnées, + statut de transcription et transcription). Les extraits (Nature = « Extrait du film ») n'apparaissent plus dans l'onglet Cinématiques. Réglages propres (`ava_extract_settings` : activation, tours avant le premier, entre deux, maximum par session, transcription vérifiée exigée), **inactifs par défaut et sans effet en jeu** : la sélection et la lecture arrivent au lot 2.
- **Inchangé en jeu** : le parcours « film pas vu » continue d'utiliser les extraits comme cinématiques (`selectEligibleVideos`, `MIN_EXTRACTS_BEFORE_CINEMATIC`) jusqu'au lot 2, qui les en retirera au moment où la nouvelle mécanique devient active (bascule en une fois, pour ne pas laisser le parcours sans vidéo). Aucune production, aucune publication.
- Tâche : [Intégrer les extraits du film AVA dans le parcours « film pas vu »](https://app.notion.com/p/10162322e59583bbb825816717ee18ca) ; plan [docs/plan_extraits_film_pas_vu.md](docs/plan_extraits_film_pas_vu.md).

## [Faits établis : champ Notion créé, budget signalé] — 2026-11-21

- Le champ « Ce que tu sais aujourd'hui » est créé dans la base Caractères AVA (propriété texte, **vide** : Romed le remplit ; aucun contenu de fiche modifié). La synchronisation le lisait déjà (`sync-notion`, propriété optionnelle, colonne `ce_que_tu_sais_aujourdhui` existante) : resynchro `fields_only` de sandbox-ulrich vérifiée sans erreur ni avertissement avec le champ vide. Aucun changement d'Edge Function.
- Pourquoi : le paragraphe « Ce qui est vrai aujourd'hui » de l'identité fait 1 399 (Max) et 1 414 (Emma) caractères pour 1 200 protégés ; la coupe retirait « où ton père l'a mise » (mesure du lot F). Un champ court dédié permet à Romed de choisir ce qui est protégé, dans l'ordre.
- `npm run eval:judge:sheets` signale désormais la source des faits, sa taille et ce qui est coupé (Max 309 car., Emma 313 car. de fin coupés tant que le champ est vide).

## [Juge, lot H : une seule hiérarchie des consignes, radar en attitudes vécues] — 2026-11-21

- **Hiérarchie écrite** en tête du prompt personnage (`INSTRUCTION_HIERARCHY`, `optimized_v3`) : faits de la fiche > cadre de l'appel > état de l'app (radar, directive GM, orientation) > parole du tour ; le radar règle l'attitude, jamais la vérité ni le registre (aussi dit dans le bloc radar). Budget de contexte +500 car.
- **Radar** : textes « attitude vécue » (`STATE_LEVEL_TEXT_LIVED`, sans « tu nommes les contradictions », « tu cadres », « sans filtre »), joués seulement si le profil coche « Textes d'attitude vécue » (désactivé par défaut, à valider avec Romed) ; anciens textes inchangés. Bornes proposées pour Max (lucidité ≤ 3, ouverture ≤ 4) : constante, non appliquées.
- **Une décision GM par tour** : la section d'état du GM impose un `next_speech_state` cohérent avec le radar.
- **Back-office** : « Voir ce que reçoit le personnage » (Réglages personnages) avec la provenance et le niveau de chaque couche (`characterPromptLayers.ts`).
- **Interrupteurs d'évaluation en mémoire** (instantané du juge) : `instructionHierarchy`, `intellectualReferences`, `radarTexts`.
- **Mesure** (factualité, 68 tours, même corpus) : avant 6,83/10, après 5,95/10 (−0,88, dans le critère de 1,37 pt mais de même signe pour Max et Emma, probablement réel) ; coût 3,35 $. Rapport : `docs/eval/juge_hierarchie_lot_h_20261121.md`. Propositions à Romed : `docs/proposition_romed_hierarchie_lot_h.md`. Aucune production, aucune migration.

## [Juge, lot F : round 1 factualité, une seule logique pour la fiche] — 2026-11-21

- **Une seule logique, la fiche** : les fiches retouchées par Romed le 19 novembre ne disent plus « tu attends l'appel » ; `neutralizeAwaitedCall` / `sheetAtCallTime` sont supprimés (compilateur, souvenirs RAG, repère canon du juge) avec leurs tests. Un garde-fou signale une fiche fautive (`findAwaitedCallSentences` : test sur la copie `speechSandbox20261121.json` et avertissement de `npm run eval:judge:sheets`, qui accepte maintenant `--resync` pour la resynchro `fields_only` du sandbox) sans jamais la réécrire. Le champ « Ce que tu sais aujourd'hui », quand il est rempli, est la seule source des faits établis.
- `CALL_PRESENT_INVARIANT` devient `ExperienceFrameConfig.callPresentText` (défaut = texte précédent, rien ne change en jeu ; textarea dans Admin › Expérience › Orchestration, publication par Ulrich). Types Supabase : transtypage de `loadCharacterPrompt` retiré.
- **Mode factualité du juge** : `npm run eval:judge:sequences -- --focus factuality` (canon, interdits, invention, prémisse fausse corrigée ; incertitude crédible non pénalisée ; style exclu ; pas de juge de séquence ; une configuration). Rapport par fait et bruit de mesure ; `npm run eval:judge:merge-factuality` fusionne des runs interrompus. Corpus `docs/eval/sequences_factuality_f.json` (J3 v2 + `max-F`, `emma-F`, champ `falsePremise`). Équivalent admin non fait.
- Mesure sandbox (65 tours, bruit 1,37 pt) : Max 5,6/10, Emma 6,2/10 ; Max nie que son père ait envoyé Mona au camp (3/3 : le paragraphe des faits, 1 399 car., dépasse le budget de 1 200 et la coupe retire la phrase) ; Emma accepte les prémisses sur la contamination et le fusil. Rapport : `docs/eval/juge_factualite_lot_f_20261121.md`. Juge de factualité non calibré ; écarts de fiche transmis à Romed par la tâche Notion. Aucune production.

## [STT : phrases coupées et mots reportés au tour suivant] — 2026-11-21

- Symptôme (capture d'Ulrich) : tours qui se terminent en plein milieu, mots manquants dans la transcription retrouvés au début de la phrase suivante, personnage qui ne reçoit pas tout.
- Cause 1 : en mains libres (stratégie « texte », par défaut), la fin de parole n'était décidée que sur le silence du texte reconnu ; un retard du fournisseur en pleine phrase coupait le tour. Le détecteur de voix local tourne désormais toujours en mains libres et retient la fin de tour tant que le joueur parle (plafond 4 s) ; en mode texte il ne sert qu'à cette garde et sa perte n'arrête pas l'appel.
- Cause 2 : si Deepgram n'accusait pas le `Finalize` dans les 1,5 s, les derniers mots du tour déjà envoyé arrivaient ensuite dans le tampon du tour suivant. Ils sont maintenant ignorés jusqu'à l'accusé tardif (fenêtre 1,5 s) : un tour ne reprend plus jamais un reste du précédent. Délai de réponse inchangé (aucune attente ajoutée).
- Non traité : Gradium garde ses propres gardes (`flush_id`, `start_s`). À recetter sur appareils : parler longtemps avec pauses, vérifier l'absence de coupure et de mot reporté.

## [Juge, fiches et direction de jeu : état des lieux et plan en rounds] — 2026-11-21

- Documentation seule, aucun code ni réglage : état des lieux des tâches Notion du juge, des fiches retouchées par Romed le 19 novembre et des réglages personnages (radar 5 axes, états de parole, modes GM).
- Conflits relevés entre la fiche Notion et le back-office, répartition Notion / app / GM, et plan en rounds de test séparés (factualité, hiérarchie des consignes, évolution de l'état, direction de jeu, crédibilité) : `docs/plan_juge_direction_rounds.md`, prompt du lot F : `docs/prompt_reprise_juge_lot_f.md`.

## [Latence Tavus, lot T9 : décomposition de l'attente vidéo (analyse, lot arrêté)] — 2026-11-21

- Analyse seule, aucun code ni réglage : sur 31 tours Tavus, `video_wait_ms` médian ≈ 0,90 s = ≈ 0,34 s jusqu'aux premiers octets ElevenLabs + ≈ 0,56 s jusqu'aux lèvres ; surcoût propre à Tavus ≈ 0,2 s par rapport au TTS seul.
- Seul essai envisagé (premier chunk de 100 ms, gain attendu 0,05 à 0,15 s) non réalisé : décision d'Ulrich (21 novembre) d'arrêter le lot.

## [Latence Tavus, lot T8 : salvage locale en mode flux] — 2026-11-21

- Mesure de T7 (session sandbox-ulrich `7a1f15a4…`, 7 tours, réglage actif) : −0,4 à −0,65 s sur la première phrase, mais 2 tours sur 7 relancent l'appel LLM (`character_retry_intent`, +1,5 s), contre 0 sur 61 tours en lot.
- Cause : le modèle oublie ou abîme l'en-tête d'intent dans 26 % des tours (45 sur 170 en 7 jours). Le lot les rattrape localement (G1, `character_local_salvage`, 0 s) ; le mode flux n'avait pas cette salvage et relançait un second appel complet.
- `maxAgent` garde le flux brut et rattrape en fin de réponse, comme en lot, quand l'en-tête manque ou est invalide (réponse complète seulement, mêmes gardes de reprise) ; `prd4Orchestrator` livre ce texte d'un bloc (`onRecovered`). Aucune phrase n'est dite avant l'échec d'en-tête. Concerne aussi le mode progressif Gradium. Aucun réglage GM, aucune migration.

## [Latence Tavus, lot T7 : première phrase parlée pendant la génération (prototype)] — 2026-11-21

- Nouveau réglage Tavus `streamedLlm` (admin avatar, **désactivé par défaut**) : avec la voix d'Ava, la première phrase sûre part au TTS dès que le LLM l'a écrite, au lieu d'attendre la réponse entière. Estimation non mesurée : −0,5 à −0,9 s sur Max audible ; à mesurer sur sandbox-ulrich (≥ 10 tours) avant tout engagement.
- `streamAvatarSpeechFromFeed` et `createAvatarLineFeed` (pont audio), `renderTextStream` et `canStreamText` (Tavus), branchement dans `IndexPRD4` via `streamPRD4Turn` (même LLM en flux et mêmes gardes que le mode progressif Gradium). Réponse entière toujours validée comme avant pour la suite ; le passage de personnage retenu (`heldOutput`) reste en lot.
- Anam, LemonSlice, Gradium, voix PAL de Tavus et TTS seul : chemin inchangé. Aucun réglage GM, aucune migration.

## [Latence Tavus, lot T6 : evalJudge avec et sans rerank] — 2026-11-21

- Run `evalJudge` (126 tours, 0 erreur, 3,03 $) : note pondérée 4,54 avec rerank contre 4,58 sans, bruit ± 0,63 : le retrait du rerank ne change rien de mesurable ; signal faible `canon_timeline` −0,16.
- Aucun code ni réglage modifié (`RAG_RERANK_ENABLED` reste vrai). Décision d'Ulrich (21 novembre) : le rerank est conservé.

## [Latence Tavus, lot T5 : rejeu du rerank conditionnel] — 2026-11-21

- Nouvel outil `npm run eval:rerank-replay` (`scripts/eval-judge/rerankReplay.ts`) : rejoue des questions du laboratoire RAG avec rerank et enregistre l'ordre cosinus et l'ordre reranké.
- Résultat : le rerank change fortement le top 5 (recouvrement moyen 2,4/5), aucun critère de cosinus ne permet de le sauter sans changer la sélection. `query-rag` et `RAG_RERANK_ENABLED` inchangés ; qualité réelle à trancher par `evalJudge`.

## [Latence Tavus, lot T4 : contrôle de T3 et options contexte] — 2026-11-21

- Contrôle de non-régression RAG après T3 (0 erreur, passages moyens 5,85 → 6,00, `character_rag` médian 740 → 690 ms) documenté dans l'analyse.
- Options chiffrées pour le levier contexte restant (rerank conditionnel ≈ −0,2 s, embedding sur transcript partiel ≈ −0,2 s) ; aucun code ni réglage modifié, décision d'Ulrich attendue.

## [Fin d'expérience : suppression de l'écran « La communication se coupe »] — 2026-11-20

- L'écran intermédiaire (`EndSessionScreen`) est supprimé : la fin de l'expérience mène directement au questionnaire (ou au merci si le questionnaire est désactivé). La phase `end_session` reste interne et transitoire.
- Questionnaire conversationnel : introduction sur la première question (retours utiles à l'amélioration, environ 5 minutes, réponse à la voix possible).
- Deux tests e2e de reprise expirée attendent désormais le questionnaire ; non rejoués en local, CI uniquement.

## [Questionnaire conversationnel : lisibilité (relance, réponse, envoi)] — 2026-11-20

- Relance affichée en premier dans un encadré, question initiale et réponse précédente repliées (« Revoir ma question et ma réponse »).
- Zone de réponse plus grande (200 px, grandit avec le texte dicté, défilement interne au-delà de 60 % de l'écran).
- Revue finale : consentement, email facultatif et « Valider et envoyer » avant le récapitulatif ; indication quand le consentement manque.
- Inchangé : 5 questions, édition, consentement obligatoire, email facultatif, données enregistrées. **Non vérifié sur appareil réel** (tests jsdom seulement) : recette mobile à faire.

## [Latence Tavus : lot T3 mesuré] — 2026-11-20

- La fonction `query-rag` n'avait pas été redéployée par la synchro GitHub (spans encore séquentiels sur sandbox-benoit) ; redéploiement
  par le chat Lovable à 21:29 UTC. Sur sandbox-ulrich (`2b984ce8…`, 12 tours) `rag_profile` démarre à 0 ms et chevauche `control_quota`.
- `character_rag` médian 690 ms (n = 9) contre 735/753 ms avant : cohérent avec ≈ −56 ms attendus, mais non significatif. Détail dans
  l'[analyse de latence](docs/analyse_latence_tavus_20261119.md). À retenir : une fusion ne déploie pas les edge functions, le vérifier par la télémétrie.

## [Latence Tavus : lot T3, contexte RAG, lecture du profil en parallèle du quota] — 2026-11-20

- Mesure (session `d39b9221…`, médianes serveur `query-rag`) : quota 56 ms, profil 63 ms, embedding 214 ms, vector 63 ms,
  rerank 208 ms ; `character_rag` côté client 735 ms. Le rerank ne peut pas tourner « en parallèle » : il classe les
  candidats du vector search, donc dépend de leur résultat.
- `query-rag` : la lecture de `rag_index_state` démarre en même temps que `control_quota` (indépendantes) ; une requête
  refusée écarte le résultat. Gain attendu ≈ 56 ms médian, aucun effet sur la qualité de retrieval. À mesurer après synchro.
- Non fait, en attente de décision : rerank retiré ou conditionnel (≈ 0,2 s, qualité à rejouer), embedding sur le partiel
  (≈ 0,2 s, plus lourd). Voir [reprise T4](docs/prompt_reprise_latence_tavus_lot_t4.md).

## [Latence Tavus : lot T2, attente de passage sortie du chemin critique] — 2026-11-19

- Cause du retard de 1,3–1,6 s de certains tours établie (session `c293829f…`, `llm_usage` recoupé) : le tour suivant
  attendait la finalisation du passage du tour précédent, donc la fin de son GM post-tour (2,2–4,1 s).
- `handoffFinalizationWritesSnapshot` (`handoffCoordinator.ts`) : hors passage plausible (aucune demande ouverte, l'autre
  personnage n'est nommé ni par le joueur ni par la réponse, pas de formule de transfert), la finalisation n'écrit plus et
  n'est plus attendue par le tour suivant ; passage plausible ou offre préparée : comportement inchangé. Événement
  `handoff_blocked` d'un `action: handoff` du GM conservé.
- Télémétrie : le span `pre_turn_handoff_wait` est découpé en `pre_turn_handoff_prior_write`, `pre_turn_handoff_read`,
  `pre_turn_handoff_own_write`.
- Interruptions : coupures avant LLM toutes à ≈ 1,3 s après la décision, avec ou sans Tavus (fin d'énoncé STT) ; aucune
  correction, décision d'Ulrich. LLM streamé : [note d'évaluation](docs/evaluation_llm_streame_vers_tts.md), sans code.
- Mesuré le 20 novembre (`d39b9221…`, 20 tours) : `pre_turn_handoff_wait` ≤ 0,17 s partout, passage Max → Emma validé ; leviers restants dans l'analyse. Reprise : [lot T3](docs/prompt_reprise_latence_tavus_lot_t3.md).

## [Latence Tavus : lot T1, flux PCM ElevenLabs vers Tavus] — 2026-11-19

- Tavus « voix d'Ava » : la première ligne ElevenLabs est lue en flux (`pcm_24000` via `proxy-tts`, inchangé) et envoyée à
  Tavus par morceaux de 250 ms dès réception, au lieu d'attendre le blob complet (`elevenLabsPcmStream.ts`,
  `avatarAudioBridge.ts`, option `streamFirstLine` activée par Tavus seul). Voix, texte, segmentation et réglages inchangés.
- Repli : échec avant le premier octet → chemin blob actuel ; échec après envoi → comportement actuel (interruption Tavus,
  repli TTS local) ; abort au barge-in ; échéance sur le premier morceau. Ouverture scriptée (cache), autres moteurs
  (Gradium…), LemonSlice et Anam inchangés. Lignes suivantes : chemin blob préchargé, lancé dès les premiers octets.
- Télémétrie : jalons `first_audio_chunk` / `audio_blob_ready` et service TTS `http_stream_pcm` sur ce chemin ; nouveau
  span client `pre_turn_handoff_wait` (attente de passage avant le tour) pour trancher le retard de ~0,9 s de 2 tours sur 9.
- Reprise : [lot T2](docs/prompt_reprise_latence_tavus_lot_t2.md). Mesure sandbox-ulrich après synchro Lovable à compléter
  dans l'[analyse](docs/analyse_latence_tavus_20261119.md).

## [Latence Tavus : analyse et plan du lot T1] — 2026-11-19

- `docs/analyse_latence_tavus_20261119.md` (sans code) : mesures avant/après des sessions du 19 novembre ; lots GM sans effet
  mesurable ; retard Tavus dû à l'attente du blob ElevenLabs complet avant l'envoi Echo audio. Prompt de reprise du lot T1
  (flux PCM vers Tavus) dans `docs/`.

## [Courbe d'expérience du GM : lot E1, moteur de directions] — 2026-11-19

- `src/services/experienceDirection.ts` : moteur pur `resolveExperienceDirection` (cinq directions provisoires :
  établir, creuser, faire peser, relâcher, conclure). Préconditions relationnelles, jamais de saut en avant, retour
  libre, « conclure » jamais avant 80 %, suspension sur détresse / hostilité / hors-sujet, directions interdites par
  fiche, biais d'axes du radar en simple indication. Non branché : aucun prompt, orchestrateur, base ni appel IA modifié.
  Tests unitaires. Reprise : [lot E2](docs/prompt_reprise_courbe_experience_gm_lot_e2.md).

## [Réglages GM lisibles : lot E, cadrage de la courbe d'expérience] — 2026-11-19

- Document de cadrage `docs/cadrage_courbe_experience_gm.md` (sans code) : interrupteur courbe ouverte / dirigée,
  directions à atteindre (pas des phases chronométrées), articulation avec le radar d'état, la clôture à 80 % et les
  triggers narratifs, mesure par rejeu J3, lots E1 à E4. Prompt de reprise du lot E1 dans `docs/`.

## [Réglages GM lisibles : lot D, état du personnage (radar à 5 dimensions)] — 2026-11-19

- **Radar d'état** : cinq axes de 0 à 5 (Combativité, Initiative, Lucidité, Ouverture, Agitation ; libellés éditables par
  personnage) transmis au personnage à chaque tour dans « ÉTAT DU PERSONNAGE À CE TOUR », compilé par niveau d'axe
  (`src/services/characterState.ts`), placé après « PAROLE DU TOUR » dans les compilateurs legacy, compact, rich_v2 et
  optimized_v3. L'état règle l'attitude, la rugosité reste la forme de la parole ; `emotionalState` → prosodie inchangé.
- **Évolution par le GM, sans appel IA ajouté** : section « ## ÉTAT DU PERSONNAGE » et champ optionnel
  `character_state_delta` de la sortie post-tour, validé par le code (personnage et tour source corrects, pas ≤
  `maxStepPerTurn`, bornes min/max ; résultat tardif ignoré), appliqué au tour suivant. Mode off : état initial fixe ;
  light et full : évolution conservée. Sans profil (`state_profile` NULL) : aucun bloc, aucune section, comportement
  strictement inchangé.
- **Stockage** : colonne `state_profile` jsonb de `character_runtime_profiles` et RPC `get_character_state_profile`
  (profil figé sur la session). Migration `20261119140000_character_state_profile.sql` **à appliquer par le chat
  Lovable après fusion** ; avant cela, l'app lit un profil absent (aucun effet) et l'enregistrement d'un radar échoue
  avec un message clair.
- **Back-office** : Réglages personnages → radar Recharts éditable (niveau initial, min, max, libellés, « le GM peut
  faire évoluer l'état », pas maximum) et aperçu du texte envoyé.
- **Trace** : `character_state_used`, `character_state_after`, `character_state_applied` par tour dans
  `gm_post_turn_log` (aussi pour un tour en off) ; historique des sessions : mini-radar, courbe par dimension et ligne
  « État joué » ; export Markdown : ligne « État joué ».
- Production non publiée, base Caractères Notion non touchée. Dimensions à valider avec Romed avant activation.
  [Plan](docs/plan_reglages_gm_lisibles_gradues.md) · [cadrage lot E](docs/prompt_reprise_courbe_experience_gm_lot_e.md).

## [Réglages GM lisibles : lot B, priorités d'analyse en curseurs 0–3] — 2026-11-19

- **Curseurs 0–3** : `editor.priorityLevels` (0 ignoré, 1 léger, 2 normal, 3 prioritaire) remplace la liste de cases
  `priorities` (lue à l'ouverture : cochée → 2, décochée → 0, jamais réécrite) ; `schemaVersion` passe à 2. Sécurité
  plancher à 1, affiché dans l'interface. Vérifié en lecture via Lovable : toutes les versions publiées ont les 4 axes
  cochés ou aucun champ, donc cran 2 partout, aucune migration.
- **Texte envoyé au GM** : fragment par axe et par cran (`src/services/gmPriorities.ts`) et règle « En cas de conflit
  entre ces priorités, applique d'abord : X (3), puis Y (2)… » générée seulement quand les niveaux diffèrent. Tous les
  axes à 2 compilent exactement le texte d'avant (snapshots de parité inchangés). Aperçu automatique sous les curseurs.
- **Juge J3** : l'instantané accepte `priorityLevels` (rejeu en mémoire d'un profil de priorités).
- **Mesure : effet non démontré.** Rejeu J3 de deux profils extrêmes (36 tours chacun) : conseils du GM quasi identiques,
  notes dans le bruit. Cran non réduit (le levier est faible, pas trop fin) ; décision après recette sandbox.
  Aucun appel IA ajouté ; production non publiée.
  [Plan et mesure](docs/plan_reglages_gm_lisibles_gradues.md) · [reprise lot D](docs/prompt_reprise_reglages_gm_lot_d.md) ·
  [cadrage lot E](docs/prompt_reprise_courbe_experience_gm_lot_e.md).

## [Réglages GM lisibles : lot C, modes GM off / léger / fort] — 2026-11-19

- **Mode du GM** : `editor.gmMode` (`off` | `light` | `full`) remplace `editor.speechGuidance` (`false` → `light`, sinon
  `full` ; vérifié en lecture via Lovable : seule la v13 « GM désactivé » portait `false`, aucune migration). Fixe pour
  la session. `off` : aucun appel GM post-tour, donc ni mémoire GM, relation, passage proposé, cinématique ni conseil ;
  fin au minuteur ; le personnage garde fiche, RAG, historique et cadre ; la règle de procédure de la demande explicite du
  joueur est conservée (le passage validé par le GM n'existe pas sans GM). `light` : comportement « guidage désactivé »
  de #203, recadrages des garde-fous non tranchés. `full` : inchangé.
- **Trace** : chaque tour persiste `gm_mode` et `injected` (texte, état de parole, sujets exacts transmis au personnage)
  dans `gm_post_turn_log[]` ; un tour en off écrit une entrée `skipped` / `gm_off`.
- **Historique des sessions et export Markdown** : « GM → personnage » sous chaque réplique (texte ou « rien : mode off /
  léger »), mode GM de la session en tête.
- **Juge J3** : `gmMode` (snapshot) remplace la surcharge `gmSpeechGuidance`, qui n'était pas branchée au juge.
- **Réglages GM** : sélecteur 3 crans avec une phrase par mode, aperçu au registre. Aucun appel IA ajouté ; production
  non publiée. [Plan](docs/plan_reglages_gm_lisibles_gradues.md) · [reprise lot B](docs/prompt_reprise_reglages_gm_lot_b.md).

## [Réglages GM lisibles : lot A, transparence et réglages qui agissent] — 2026-11-19

- **Les réglages GM agissent sur toutes les versions** : le bloc « RÉGLAGES ADMINISTRATEUR ACTIFS » est compilé à chaque
  tour depuis la config épinglée, y compris pour `builtin://` (sandbox-romed v4, sandbox-benoit v5, vérifié en lecture
  via Lovable : posture, longueur, priorités, garde-fous, contexte, questions ouvertes et instructions y étaient sans
  effet ; ils y reçoivent désormais les réglages par défaut, passages limités à 1). Un prompt enregistré voit son bloc
  figé remplacé, jamais doublé ; texte identique au caractère près pour un brouillon (instantanés), équivalent pour la
  v7 publiée (seule la ligne Cinématiques prend sa formulation actuelle, la règle hors-monde s'ajoute).
- **Registre unique** `src/services/gmSettingsRegistry.ts` : 24 réglages, destination (GM, personnage, code) et texte
  exact ; compilateur et interface le lisent, textes repris sans réécriture.
- **Réglages GM** : sous chaque réglage, aperçu repliable « ➜ envoyé au GM / au personnage / appliqué par le code » et
  badge d'effet ; bouton « Voir ce que reçoit le GM » (prompt système complet). Nouvel interrupteur « Repères de temps
  du personnage » (défaut activé, tracé par tour). La comparaison fixe garde un témoin sans réglages.
- **Nettoyage** : `handoffTarget` retiré (toléré à la lecture) ; température GM branchée sous une nouvelle clé
  `LLM_GM_TEMPERATURE` (défaut 0.2 : l'ancienne `LLM_TEMPERATURE_GM`, stockée à 0.3 partout, n'avait jamais été
  appliquée, la brancher aurait changé le GM) ; clés Gameplay mortes retirées ; test admin à 80 % de clôture comme le
  runtime ; replis du garde alignés sur `DEFAULT_DIRECTOR_CONFIG`. Aucun appel IA ni migration ; production non publiée.
  [Plan](docs/plan_reglages_gm_lisibles_gradues.md) · [reprise lot C](docs/prompt_reprise_reglages_gm_lot_c.md).

## [Cinématiques en superposition : lot 2, fréquence et pertinence] — 2026-11-19

- **Plus de sélections perdues** : la sélection en superposition demande explicitement au proxy de couper la réflexion
  de Gemini 2.5 Flash (`disable_reasoning`, opt-in : GM et autres appelants inchangés ; redéploiement `proxy-llm` par
  Lovable), envoie des lignes candidates compactes à identifiants courts et attend selon la parole restante (1,2–5 s au
  lieu de 2 s fixes). Recette du 19 novembre : 20 sélections sur 22 perdues au délai.
- **Lien concret exigé** : deux échanges précédents en contexte ; réponse `replyCue ↔ videoCue` vérifiée par le code
  (citée dans la réplique, pas un prénom seul, mot commun avec la vidéo sauf confiance ≥ 0,85) ; confiance minimale
  0,7. Le cas réel « Emma » est refusé, le cas « fusil » trouve « mort Peter », désormais classée en tête à priorité
  égale (elle pouvait être coupée par le plafond de 12, porté à 16).
- **Tours sans vidéo expliqués** : `overlay_no_allowed_video` (motif du garde-fou, réglages appliqués) et
  `overlay_selection_weak_link` ; `selectionMs`, `timeoutMs`, modèle et indices journalisés. Réglages du backoffice
  strictement respectés ; mode « Interrompre » inchangé ; production non publiée.
  [Plan, causes et choix](docs/plan_cinematiques_interruption_superposition.md) · [reprise lot 3](docs/prompt_reprise_cinematiques_superposition_lot_3.md).

## [Réglages GM lisibles et gradués : plan] — 2026-11-19

- **Plan validé** (documentation seule, aucun code) : registre unique des réglages GM avec aperçu de ce que chacun
  envoie et à qui ; compilation des réglages au runtime (aujourd'hui absents des versions `builtin://`) ; modes GM
  off / léger / fort et vue par tour de ce que le GM transmet au personnage ; priorités d'analyse en curseurs 0–3 ;
  état des personnages en radar à 5 dimensions que le GM fait évoluer ; courbe d'expérience renvoyée à un chantier
  séparé. [Plan](docs/plan_reglages_gm_lisibles_gradues.md) · [reprise lot A](docs/prompt_reprise_reglages_gm_lot_a.md).

## [Guidage de parole du GM : interrupteur A/B] — 2026-11-19

- **Réglages GM → « Guidage de parole du GM »** (défaut activé, versions existantes inchangées). Désactivé, le personnage
  ne reçoit plus le conseil du tour suivant, l'état de parole proposé ni les sujets déjà abordés ; le GM tourne toujours
  (mémoire, relation, cinématiques, passages, fin d'appel) et son conseil reste journalisé « non transmis ». Les
  propositions de passage et la règle de demande de changement restent transmises.
- Mode figé par la version d'orchestration épinglée à la session ; tracé par tour (`speech_guidance` du journal GM,
  trace diagnostique, PostHog) et affiché dans l'historique des sessions. Aucun appel ni migration ajoutés.
- Dépendance signalée : les recadrages des garde-fous du GM passent par ce conseil et ne sont plus transmis en mode
  désactivé. [Plan, cartographie et protocole d'écoute](docs/plan_guidage_parole_gm_ab.md).

## [Cinématiques : interruption ou superposition] — 2026-11-19

- **Choix du mode** dans Backoffice → Expérience → Cinématiques : « Interrompre la conversation » (défaut, comportement
  du lot 3b inchangé, configurations existantes préservées) ou « Superposer à la réponse » ; son de la vidéo sous la
  voix réglable (−15 dB d'essai). Mêmes règles de fréquence et de garde-fous dans les deux modes.
- **Superposition** : le GM post-tour ne décide qu'après la réplique entendue ; une sélection dédiée lit le texte de la
  réplique dès qu'il existe (appel court, échéance 2 s, catalogue partagé avec le GM, confiance ≥ 0,6). La vidéo,
  préchargée muette, remplace l'image du personnage seulement si elle joue et que la voix est audible, puis revient au
  personnage à la fin de la réplique, à une interruption ou à la fin du média. Rien n'est retenu ; sans vidéo à temps,
  la réplique reste normale. iPhone : vidéo muette (volume non réglable).
- Tests : machine d'états, sélecteur, lecteur, écran (desktop et appel smartphone), réglages ; trois E2E de
  superposition, lot 3b inchangé. [Plan, limites et protocole de recette](docs/plan_cinematiques_interruption_superposition.md).

## [Socle commun des réglages] — 2026-11-19

- Les réglages se résolvent champ par champ : défauts ← production ← sandbox ; un catalogue de voix sandbox partiel
  hérite des ID de la production. Deux migrations (sandbox Romed/Benoît/Julien ← Ulrich, sans écraser leurs réglages ;
  catalogue de voix en production, go requis). [Plan](docs/plan_socle_commun_reglages.md).

## [Prompt K2 : une seule logique] — 2026-11-15

- [Prompt du lot K2](docs/prompt_reprise_fiches_corrigees_lot_k2.md) : ne démarre qu'après les fiches corrigées ; retire
  la réécriture provisoire de « tu attends l'appel », déplace la phrase du présent de l'appel dans l'orchestration
  publiée, fait du champ « Ce que tu sais aujourd'hui » la seule source des faits ; garde-fou qui signale une fiche
  fautive. Migration K1 appliquée par Lovable et publication production d'Ulrich notées. Aucun code changé.

## [Lot K1 — faits établis dans le prompt et juge calibré] — 2026-11-14

- **Noyau `optimized_v3`** : bloc protégé « FAITS ÉTABLIS » (≤ 1 200 caractères, tiré de la fiche : champ Notion optionnel
  « Ce que tu sais aujourd'hui », sinon paragraphe « Ce qui est vrai aujourd'hui » et liens de parenté de la timeline),
  placé après le PRÉSENT et avant la voix, sans grossir le noyau : la fin de la manière de parler cède la place
  (641 caractères pour Max, 1 037 pour Emma ; ouverture et états de parole entiers). Titres de timeline choisis un par un
  selon la question.
- **Présent de l'appel** : la fiche est lue au moment de l'appel (« tu attends l'appel » devient l'appel en cours) et le
  cadre commun porte la même phrase pour le personnage et le Game Master.
- **Juge** : repère canon élargi (faits établis, identité, interdits), vérification du canon avant toute note, plafond de
  la note quand `canon_timeline` ≤ 1 (≤ 3 à 0, ≤ 4 à 1), attente du corpus douteuse signalée, réponse illisible rejouée
  une fois puis écartée des moyennes (jamais 0).
- **Calibrage** : `npm run eval:judge:calibrate` rejuge les dix réponses notées par Romed. Écart moyen 1,51 → 0,82 à
  0,85 ; écarts > 2 points : 3 → 0. Réglé sur ces dix réponses : à confirmer sur un nouvel échantillon.
- **Mesure J3 v2** (sandbox-ulrich, 2,23 $) : note de séquence +0,96 au-delà du bruit (continuité des faits +1,0,
  timeline +0,75), note par tour +0,06 ; reculs d'Emma à l'accueil et de Max B1 (phrase source sur le camp de Mona).
- **Corpus J3 v2** corrigé d'après Romed (neuf tours), statut « corrigé d'après Romed, à revalider » ; rien n'est saisi
  dans Notion. Liste de contrôle des faits canoniques versionnée et testée (`docs/eval/faits_canon_k1.json`).
- `sync-notion` lit le champ optionnel ; migration additive `ce_que_tu_sais_aujourdhui` à appliquer par le chat Lovable.
  `package-lock.json` resynchronisé : les deux plugins `@lovable.dev/*` ajoutés par Lovable (`ce5c819`) manquaient
  au lock et `npm ci` échouait sur toute PR.
  Base Caractères non modifiée. [Plan et mesures](docs/plan_calibration_juge_lot_k1.md) ·
  [prompt du lot K2](docs/prompt_reprise_fiches_corrigees_lot_k2.md).

## [Calibrage du juge par Romed : analyse et suite] — 2026-11-14

- Analyse des notes et commentaires de Romed sur les dix réponses à l'aveugle
  ([docs/analyse_calibration_juge_romed_20261114.md](docs/analyse_calibration_juge_romed_20261114.md)) : seuil franchi
  (écart moyen 1,51 ; 3 écarts > 2 points), erreurs classées par origine (personnage, source, corpus, juge).
- Mesure locale : le noyau `optimized_v3` écarte environ 95 % du canon des fiches ; les faits corrigés par Romed n'arrivent
  pas au modèle. Notes de Romed versionnées (`docs/eval/calibration_romed_20261114.json`).
- Prompt du lot K1 (faits établis protégés, présent de l'appel, juge recalibré, corpus J3 corrigé) :
  [docs/prompt_reprise_calibration_juge_lot_k1.md](docs/prompt_reprise_calibration_juge_lot_k1.md).
- Tâche Notion pour corriger les fiches à la source (Romed, Ulrich) ; base Caractères non modifiée. Aucun code changé.

## [Accès GitHub des agents] — 2026-11-13

- Instructions Ava alignées sur la voie GitHub dédiée et sur l’accès 1Password sans sollicitation humaine. Aucun changement applicatif.

## [Capacité Soleure — serveur physique et trois jours] — 2026-11-12

- [Étude actualisée](docs/plan_capacite_soleure_migration_coolify.md) avec serveur Supermicro partagé, mesures de marge à recueillir et scénarios de 30 à 500 conversations sur trois jours. Aucune capacité réelle démontrée.

## [Capacité Soleure et migration Coolify] — 2026-11-12

- [Étude et plan](docs/plan_capacite_soleure_migration_coolify.md) : comparaison Lovable / Coolify, analyse statique ciblée, hypothèses de capacité et de coûts, migration et campagne de mesure. Aucune capacité démontrée ni migration engagée. [Reprise](docs/prompt_reprise_capacite_soleure_lot_1.md).

## [Plan de rappel sortant de Max] — 2026-11-12

- [Plan et prompt de reprise](docs/plan_rappel_sortant_max.md) : expérience souhaitée, pistes
  d'architecture, coûts indicatifs et questions à étudier plus tard. L'étude complète et le
  prototype ne sont pas lancés ; aucun code modifié.

## [Plan multilingue FR / EN / DE] — 2026-11-12

- [Plan](docs/plan_multilingue_ava.md) : état des lieux (aucune notion de langue dans le code), décisions d'Ulrich,
  architecture cible (langue fixe par session, table `translations`, faits et RAG en français avec voix adaptée par
  langue, services STT / TTS / avatar par langue, lexiques du moteur, sous-titres par piste), onze lots M1–M11,
  chantiers à venir pris en compte, risques, postes de budget, questions ouvertes.
- [Prompt de reprise M1 « socle »](docs/prompt_reprise_multilingue_lot_m1.md), non lancé. Aucun code modifié.

## [Pause : bilan et devoirs avant le lot R] — 2026-11-10

- [Bilan de la pause](docs/bilan_pause_juge_parole_rumination_20261110.md) : ce que les lots C1, J1–J3, P et GM ont
  changé, ce qui a été produit par des agents sans relecture (corpus v1 et J3, grille et poids du juge, définition de
  la rumination, repère canon), le juge jamais comparé à un jugement humain, un défaut d'instrument (une réponse de
  juge illisible compte 0/10), les devoirs d'Ulrich et de Romed et cinq scénarios à écouter en sandbox.
- Lot R bloqué jusqu'au calibrage du juge, à une définition éditoriale de la rumination et à la relecture des
  corpus ; prompt R, feuille de route, état courant et statut du corpus J3 mis à jour. Aucun code modifié.

## [GM post-tour : JSON lisible à chaque tour] — 2026-11-10

- Diagnostic sur sandbox (juge J3) : les post-tours illisibles (17/72) étaient **tous tronqués** par le plafond de
  950 tokens (`finish_reason: length`). L'objet était indenté dans un bloc \`\`\`json et `memory_delta` recopiait
  la mémoire antérieure en objets `{id, text, sourceTurn}`, que le nettoyage ignore de toute façon.
- Contrat technique GM (`GM_RUNTIME_OUTPUT_INSTRUCTIONS`, code) : objet compact sur une ligne, sans markdown ;
  `memory_delta` = nouveautés du dernier échange seulement, jamais une copie de la mémoire, `lastExchange` toujours
  renseigné. MÉMOIRE AVANT LE TOUR présente ses entrées en chaînes « id — texte » (plus de gabarit d'objet à
  recopier). Sens des champs inchangé.
- Plancher de sortie GM `GM_MIN_MAX_TOKENS` = 1600 (au lieu de 950), appliqué à la lecture des réglages :
  `admin_settings` n'est pas modifié. Écran LLM : curseur 1600–3000.
- Diagnostic borné d'un post-tour illisible (`validation_issues[].output_shape` `empty` | `truncated` | `no_object` |
  `syntax`, `finish_reason`, `completion_tokens`, `output_chars`, jamais le texte) : rapport J3 et Admin › Sessions.
  Extraction déplacée dans `src/agents/gmJsonOutput.ts` ; tests sur une sortie réelle anonymisée.
- Mesures sandbox ([rapport](docs/rapport_gm_post_tour_json_sandbox_20261110.md), [plan](docs/plan_gm_post_tour_json_fiable.md),
  8,72 $) : illisibles **23,6 % → 0 %**, conseils transmis 44/56 → 56/56, mémoire absorbée 54/72 → 63/72, au plus
  757 tokens produits ; notes du juge sans recul au-delà du bruit. Reste : un refus de la relation par le moteur
  annule tout le `memory_delta` du tour (9/72), règle existante à décider à part.

## [LLM juge, lot J3 : juge sur plusieurs tours] — 2026-11-09

- `npm run eval:judge:sequences -- --candidate optimized_v3 [--reference-json …] [--candidate-json @fichier] [--repeats 2]` :
  référence contre candidat sur des **séquences de 3 à 5 tours**, sur sandbox, mêmes garde-fous que J2 (compte admin,
  `prod` refusé, `admin_settings` intouchable, plafond de coût par séquence entière). Questions fixées par le corpus,
  réponses générées par la même chaîne `processPRD4Turn` ; entre deux tours, historique livré, mémoire structurée
  fusionnée depuis `memory_delta` et conseil `next_turn_guidance` du post-tour précédent, comme en partie.
  **Aucune session ni ligne `eval_runs`** : rapport Markdown et JSON dans `output/eval-judge/`.
- `evaluationOverrides.conversationMemory` : mémoire rejouée en mémoire, lue seulement sans session (jamais en jeu).
  `buildEvalTurnOverrides` / `resolveEvalCharacterContext` partagés par le rejeu isolé et le rejeu de séquence.
- Grille : par tour, la grille J1 **inchangée** (les échanges précédents sont donnés au juge comme contexte ; prompt
  d'un tour isolé identique) ; par séquence, cinq critères (`continuity`, `timeline_consistency`, `thread_resumption`,
  `rumination`, `relational_trajectory`), note /10 séparée, jamais fusionnée. Rapport : Δ par séquence, par tour, par
  critère, boucle GM (exécutions, conseils transmis, mémoire), motif des post-tours non exécutés, coût par séquence.
- Corpus J3 proposé, non saisi dans Notion : `docs/eval/sequences_j3_v1.json` (Max A et B recalés sur les fiches du
  25 octobre, Emma vu / pas vu le film) ; [document et arbitrages de Romed](docs/corpus_llm_juge_sequences_j3.md).
- Mesures sandbox (7,87 $, [rapport](docs/rapport_llm_juge_j3_sandbox_20261109.md)) : deux témoins fixent le bruit
  (par tour < 0,3, par séquence < 1,0) ; `lived_v2` contre `v1` sur plusieurs tours : +0,16 par tour, +0,86 par séquence
  (bruit), longueur +1,02, aucun recul. Rumination en formules répétées, prémisses fausses acceptées, GM post-tour
  illisible dans ~17 % des tours. Prochain lot : [R](docs/prompt_reprise_rumination_sous_texte_lot_r.md).

## [Parole, lot P : PRÉSENT et contrat de flux mesurés par le juge] — 2026-11-09

- Générateur PRÉSENT partagé et versionné (`supabase/functions/_shared/situationSummaryPrompt.ts`), utilisé par
  `sync-notion` et par le juge. `v1_coverage` reproduit mot pour mot la consigne précédente et **reste active** :
  la synchro ne change pas de comportement. `v2_second_person` (candidate) : 2e personne, sans obligation de
  couverture, chronologie des derniers jours rangée par jour (`recentTimelineDays`), règles de datation des morts
  et des croyances démenties.
- Juge J2 : PRÉSENT candidat et contrat de flux applicables **en mémoire** à un côté de la comparaison
  (`evaluationOverrides.situationSummary`, `streamContract` ; instantané `situationSummaries` / `streamContract`).
  `npm run eval:judge -- --candidate-present v2_second_person` génère le PRÉSENT candidat (même modèle que la
  synchro, relisible avec `--dry-run`), `--candidate-json @fichier` rejoue un instantané figé ; le rapport imprime
  le PRÉSENT joué. Rien n'est écrit dans `character_prompts` ni `admin_settings`.
- **Contrat de flux `lived_v2` joué par défaut** (`ACTIVE_RESPONSE_STREAM_CONTRACT`) : « réponds depuis ce que tu
  as vécu ; un fait n'entre que par ce qu'il t'a fait ; jamais plusieurs faits à la suite ; si la demande est large,
  une seule chose ». Mesuré avant adoption : +0,33/10, `lived_impact` +0,32, aucun critère en recul (run
  `837feca1`). Le juge garde `v1` en option pour comparer. Écoute AP5 à faire en sandbox ; aucune publication.
- PRÉSENT `v2_second_person` mesuré et **non retenu** (run `b38e4266`, −0,27, canon −0,42) : corrige la date de la
  mort de Peter chez Max mais perd des faits porteurs sans obligation de couverture.
- Test instable corrigé : le mock de `CharacterRuntimeSettingsTab.test.tsx` fournit `getCharacterRuntimeReadiness`
  (rejet non géré selon le timing).
- Rejeu fiabilisé : une réplique de secours due à une limite de débit (429, 60 appels/min par compte sur
  `proxy-llm`) n'est plus jamais notée ; le tour attend 65 s puis est rejoué (3 fois au plus). Un autre repli du
  personnage est marqué « Personnage en repli ». `PRD4TurnResult.characterError` expose l'échec au rejeu.
- Mesures sur sandbox-ulrich : [rapport](docs/rapport_parole_lot_p_sandbox_20261109.md),
  [plan](docs/plan_parole_lot_p.md). Prochain lot : [J3](docs/prompt_reprise_llm_juge_lot_j3.md).

## [LLM juge, lot J2 : lancer le juge sans navigateur] — 2026-11-09

- `npm run eval:judge -- --candidate rich_v2 [--reference optimized_v3] [--character all|max|emma] [--repeats 3]` :
  la comparaison référence/candidat de l'admin, lancée depuis un terminal sur une sandbox. Même sélection du corpus,
  mêmes configurations, même rejeu isolé, même juge, mêmes lignes `eval_runs` / `eval_results` (le run apparaît
  dans Admin › Qualité). Rapport Markdown des Δ (verdict, critères, personnages, questions, coûts) dans
  `output/eval-judge/`. Reprise d'un run en pause : `--resume RUN_ID` ; `--dry-run` pour l'estimation seule.
- Boucle de run commune (`src/services/evalJudgeRunner.ts`) : l'onglet admin et le script exécutent la même séquence
  (pause, reprise, échec) ; rien n'est dupliqué.
- Connexion par la voie admin existante de Lovable Cloud (e-mail et mot de passe Supabase Auth, compte présent dans
  `admin_users`), identifiants dans l'environnement ou `.env.eval.local` (ignoré par git). `prod` refusé ; seul le
  compte autorisé choisit son environnement, comme dans l'admin. Aucune migration ni Edge Function.
- `admin_settings` intouchable : réglages hydratés en lecture seule et toute écriture refusée au niveau des requêtes
  (comptée dans le rapport). Les variantes restent appliquées en mémoire.
- Plafond de coût `--max-cost-usd` (3 $ par défaut) : refus au départ si l'estimation le dépasse, puis arrêt propre
  avant le tour qui le franchirait (coût engagé = max de l'estimation calibrée et du coût réel `llm_usage`) ; le run
  reste en pause, reprenable.
- Workflow GitHub « LLM judge (manual) », `workflow_dispatch` seulement (candidat, référence, personnage, passages,
  plafond, sandbox) : jamais lancé par une PR ou un push, la CI est inchangée. Secrets `AVA_EVAL_EMAIL` et
  `AVA_EVAL_PASSWORD` à créer avant le premier lancement.
- Coûts LLM : la relève du prix OpenRouter (`fetchGenerationCost`) utilisait `window.setTimeout` et échouait hors
  navigateur ; `globalThis.setTimeout` (sans effet dans l'app). Le rapport compte un coût à 0 comme « en attente »
  et attend les prix avant de conclure ; avertissement quand un seul passage rend le verdict indicatif.
- Run réel sur sandbox-ulrich, mêmes corpus et variantes que J1 (`b12b2d34`, 126 tours, 21 min, 2,13 $) :
  `optimized_v3` 5,02, `rich_v2` 4,96 (Δ −0,06, bruit ± 0,57), dans le bruit du run J1 (Δ −0,15).
  [Rapport](docs/rapport_llm_juge_j2_sandbox_20261109.md). Prochain lot : [P](docs/prompt_reprise_parole_lot_p.md).

## [LLM juge, lot J1 : mesurer le jeu de Max et Emma] — 2026-11-09

- Grille : quatre critères notés 0-5 dans le prompt du juge, le parseur et les poids par défaut — `not_meta`,
  `lived_impact`, `canon_timeline`, `distinct_voice` — et `speech_quality` (moyenne des cinq sous-critères) compte
  dans la note pondérée. Le juge reçoit un extrait en lecture seule de la fiche (situation, timeline, manière de
  parler, derniers jours de la timeline en entier) pour juger le canon. Plus de « On entend Max » codé en dur : nom
  du personnage de la question. Juge par défaut : Claude Sonnet 5.5 (`claude-sonnet-4` n'est plus servi).
- Compatibilité : un résultat stocké avant J1 garde sa note sur les critères qu'il contient (les absents sortent du
  calcul, sans zéro) ; des poids enregistrés avant J1 sont complétés par les nouveaux défauts.
- Personnage : les questions portent Max ou Emma, le rejeu cible ce personnage ; une ligne sans personnage connu est
  signalée inutilisable. Filtre « Max et Emma / Max / Emma » au lancement. Option Emma ajoutée au champ Personnage
  de la base corpus (base technique ; base Caractères intacte).
- Mode « Référence contre candidat » (par défaut) : deux valeurs de `MAX_PROMPT_VARIANT` et, au besoin, deux
  instantanés de réglages en JSON, appliqués en mémoire pour le test seulement (`evaluationOverrides.promptVariant`
  jusqu'au compilateur), jamais dans `admin_settings`. Résultats : verdict, Δ global, par personnage, par critère et
  par question. L'ancien mode « un levier à la fois » reste disponible. Le rejeu applique désormais le plancher RAG
  d'`optimized_v3` (6 souvenirs) comme le tour réel, au lieu du `RAG_TOP_K` réglé.
- Estimation de coût recalée sur un run réel (juge compris) ; bruit mesuré entre passages d'une même question.
- Premier run réel sandbox (126 tours, 2,10 $) : `rich_v2` ne bat pas `optimized_v3` (Δ −0,15) ; le juge relève
  l'énumération des morts et « Peter tué il y a deux jours » côté Max. Détail dans le
  [plan](docs/plan_llm_as_judge.md#premier-lancement-réel-sandbox-ulrich-9-novembre-2026).
- [Corpus v1](docs/corpus_llm_juge_v1.md) : 20 lignes Max et Emma (M1–M4, E1–E4, recette, régressions du
  carnage), validé par Ulrich et saisi dans la base corpus.

## [Feuille de route : jeu des personnages et LLM juge] — 2026-11-09

- Lecture de seize tâches Notion (jeu, mémoire, rumination, RAG, Game Master, tests). Résultat dans la
  [feuille de route](docs/feuille_de_route_jeu_personnages.md) : la mesure passe d'abord (LLM juge J1 à J3), puis la
  parole, la rumination, le storyworld spatial, le Game Master et les tests humains. Le document indique aussi les
  regroupements de tâches retenus.
- [Prompt de reprise du lot J1](docs/prompt_reprise_llm_juge_lot_j1.md), qui ajoute au juge les critères méta,
  impact vécu, canon et voix distincte, plus le mode « référence vs candidat » et un corpus Max et Emma.
- Documentation seulement. Aucun code ni réglage modifié.

## [Parole sous le choc, lot C1 : le vécu avant les faits] — 2026-11-09

- État des lieux de la tâche Notion « Ava : parole sous le choc » : [analyse](docs/analyse_parole_sous_le_choc.md).
  Cause principale côté app : en `optimized_v3`, le présent généré (inventaire de faits à la 3e personne) passait en
  tête, tandis que le vécu écrit dans Notion était découpé par mots-clés.
- `optimized_v3` seulement : le paragraphe Notion « Ce que tu cherches dans cet appel » (repli : « Ce que tu vis
  aujourd'hui ») devient la section protégée **CE QUE ÇA TE FAIT**, placée avant les faits ; PRÉSENT devient
  « REPÈRES — CE QUE TU SAIS (jamais une liste à réciter) », contenu inchangé.
- Souvenirs RAG : en-tête d'archive « Personnage | Archétype | Partie » retiré ; une ligne d'usage les présente comme
  du vécu, jamais seule.
- Budgets : noyau 5 500 → 7 000, contexte 11 000 → 12 500 caractères. Au pire cas, sur les fiches sandbox réelles,
  rien d'autre ne perd de place par rapport à main.
- Aucune modification Notion, aucune resynchro, aucun réglage. Écoute en sandbox à faire.

## [Questionnaire conversationnel, lot 4 : écrans par appareil, fin de dictée, recette] — 2026-11-09

- Mise en page selon l'appareil de la session : téléphone avec micro et validation fixés en bas, radar compact et
  synthèse repliée ; tablette avec cibles de 44 px ; desktop avec question et transcript côte à côte.
- Dictée : le texte affiché n'est plus effacé si le fournisseur ne renvoie pas de texte final à l'arrêt ; évènement
  `conversational_dictation_finished` (longueurs, sans contenu).
- E2E `@iphone` / `@ipad` jusqu'à « Valider et envoyer » ; fiche `docs/recette_questionnaire_conversationnel.md`.
- Premier envoi réel vérifié dans Notion (session `a3586dec`). Dernier lot du plan ; reste la recette humaine et la
  décision d'activer le mode par défaut.

## [Réglages par appareil, lot 2 : onglet Expérience › Appareils] — 2026-11-09

- Décisions 2 et 3 du plan validées par Ulrich le 9 novembre. Nouvel onglet **Expérience › Appareils**
  (`src/components/admin/DevicesTab.tsx`, `/admin/experience/appareils`) : pour smartphone, tablette et ordinateur,
  sortie, fournisseur d'avatar et transcription (affichée, réglée dans STT Config), puis le moteur de voix **de Max et
  d'Emma séparément**. La voix vient du catalogue de TTS Config (`ava_tts_character_voices`) ; plus de saisie libre
  d'ID. Ligne « Joué : … » sous chaque personnage (même fonction que l'expérience, catalogue chargé par l'onglet).
  Le moteur de repli (ancien « Provider actif ») est réglé ici.
- Nouveau format de `ava_device_services` (`version: 2`, `characters.max|emma.ttsProvider`). Ancien format lu sans
  perte : le moteur commun de l'appareil s'applique à Max et à Emma, un ID saisi est gardé (`legacyVoiceId`), toujours
  joué et signalé s'il diffère du catalogue (bouton « Utiliser le catalogue ») ; un ID égal au catalogue est retiré à la
  sauvegarde. Sauvegarde relue et comparée. Règle unique `deviceVoiceChoice()` pour `resolveDeviceVoice` (joueur) et
  `describeEffectiveVoice` (admin) : ID gardé, sinon catalogue, sinon voix du personnage si même moteur, sinon voix
  par défaut du moteur.
- « Services par appareil » quitte Streaming Avatar (un lien y reste). TTS Config ne garde que le catalogue et les
  réglages fins des moteurs (lien vers Appareils).
- Tests : `deviceServices.test.ts` (migration sans perte, conflits catalogue), `effectiveVoice.test.ts` (accord avec
  le joueur, catalogues compris), `DevicesTab.test.tsx`, E2E « navigateur vierge » ancien et nouveau format (voix
  envoyée à `proxy-tts`, `effective_settings`). Ligne réelle sandbox-ulrich (ancien format, aucun moteur choisi) :
  lue à l'identique.

## [Réglages par appareil, lot 1 : les bons réglages partout et le résumé effectif] — 2026-11-08

- Le joueur charge désormais depuis la base tout ce qui pilote un appel : `hydrateExperienceSettings()`
  (`src/services/experienceSettings.ts`) lit en une seule requête, lecture seule, les 20 clés `admin_settings`
  (LLM, ElevenLabs, moteur TTS actif, Gradium, Fish, Inworld, Cartesia, catalogue de voix, contrôle du prompt de Max,
  anti-hallucination, questionnaire, gameplay, cinématiques, parole, sortie, Streaming Avatar, services par appareil,
  STT, dictionnaire) pour l'environnement actif, recopie dans le cache local (une clé absente en base efface la copie
  locale périmée) et rafraîchit les caches mémoire. Lancé au montage de l'expérience ; `prepareCall` et la reprise de
  session l'attendent au plus 2,5 s, puis repli explicite (copie locale ou défauts) avec console et événement
  `prd4_settings_fallback`. Passage à Emma, questionnaire conversationnel et `proxy-llm` (modèle envoyé par le client)
  lisent ces mêmes valeurs.
- Résumé effectif partagé : `describeEffectiveVoice()` (pur, `src/services/effectiveVoice.ts`) donne moteur, modèle,
  2–3 curseurs, voix et sa source (appareil, catalogue, profil, défaut du moteur) ou la voix de l'avatar
  (Anam, HeyGen et son moteur, source Tavus ; Tavus « voix Ava » et LemonSlice rejouent la voix d'Ava). Ligne
  « Joué : … » dans Services par appareil, Réglages personnages, Streaming Avatar et TTS Config.
- Chaque session enregistre ses réglages effectifs dans `sessions.device_info.effective_settings` (colonne existante,
  pas de migration ; réglages figés au début de l'appel, écrits dès que les fiches personnage sont connues, sans
  retarder l'appel) : `max_model`, `gm_model`, moteur et modèle TTS, voix et source, sortie,
  avatar, source et date des réglages. Affichés dans le détail de session admin.
- Tests : `experienceSettings.test.ts` (navigateur vierge → LLM et ElevenLabs de la base, repli, délai borné),
  `effectiveVoice.test.ts` (dont accord avec `resolveDeviceVoice` / `resolveCallOutputMode`),
  `sessionEffectiveSettings.test.ts`, E2E « navigateur vierge » (modèles envoyés à `proxy-llm` et `proxy-tts`).

## [Réglages par appareil : diagnostic et plan] — 2026-11-08

- Diagnostic : l'expérience joueur ne recharge pas depuis la base les réglages LLM, ElevenLabs et autres moteurs
  TTS ; un appareil sans admin ouvert joue les défauts du code (preuve sandbox-ulrich dans le plan).
- `docs/plan_reglages_par_appareil.md` (carte des réglages, décisions proposées, deux lots) et prompt du lot 1.

## [Smartphone : film entier et plein écran ; services par appareil] — 2026-11-08

- Constat sur les sessions iPhone du 8 novembre (`3713440c`, `6b83bfaf`, sandbox-ulrich) : Max parlait bien par
  ElevenLabs (`eleven_multilingual_v2`, voix `VK9GO2Vntd9rcY7Tg6wl`, profil Orchestration), en MP3 complet joué par
  Web Audio, micro ouvert (mains libres). Sur ordinateur et tablette, Max parle avec la voix de l'avatar Anam : ce
  sont deux chaînes différentes, d'où l'écart entendu.
- Admin › Streaming Avatar › « Services par appareil » (`ava_device_services`, par environnement) : pour
  smartphone, tablette et desktop, sortie (appel vocal, avatar vidéo ou interrupteur global), fournisseur d'avatar,
  moteur de voix et voix de Max et d'Emma. Défauts = comportement actuel (smartphone en appel vocal, autres sur
  l'interrupteur, voix du personnage). Un smartphone réglé en avatar affiche l'écran vidéo ; Emma démarre toujours en
  voix seule. Le moteur choisi s'applique à la voix seule et aux replis (`resolveDeviceVoice`).
- Film d'introduction et cinématiques : image entière sur écrans tactiles et fenêtres en portrait (plus de
  recadrage au centre) ; bouton « Plein écran ⤢ » sur écrans tactiles (plein écran + paysage sur Android, lecteur
  natif iOS qui suit la rotation), sorti à la fin, à « Passer » et à l'arrêt. Desktop paysage inchangé.
- Tests : `deviceServices.test.ts`, choix par appareil dans `callOutputMode.test.ts`, cadrage et plein écran dans
  `GumletVideoPlayer.test.tsx` ; E2E `@iphone` / `@ipad` verts. Recette humaine iPhone à refaire (voix, film).

## [Questionnaire conversationnel, lot 3 : validation finale, radar et admin agrégé] — 2026-11-08

- Validation finale (`ConversationalReview`, `conversationalQuestionnaireReview.ts`) : synthèse par dimension
  éditable (réponse, relance, commentaire), note modifiée seulement par un toucher explicite, `edited_by_user` vrai
  dès qu'un texte ou une note change ; « Valider et envoyer » seul déclencheur d'enregistrement.
- Radar 5 axes (`ConversationalRadar`) montré au participant : dimensions non évaluées listées à part, jamais à 0.
- Consentement à la conservation de la transcription obligatoire (jamais l'audio) ; email facultatif validé ;
  opt-ins PRD4 repris, actifs seulement avec un email.
- Admin Questionnaires : radar des moyennes (seules notes données), comptes « non évalué », verbatims par dimension,
  filtre appareil, détail dédié ; PRD4/legacy inchangés. Export Markdown : section questionnaire conversationnel.
- Enregistrement provisoire du lot 2 retiré. Aucune Edge Function modifiée. Envoi réel vers Notion et recette voix
  réelle non faits.

## [Questionnaire conversationnel, lot 2 : parcours vocal derrière un réglage admin] — 2026-11-08

- Réglage `QUESTIONNAIRE_MODE` (« Questionnaire conversationnel (à la voix) », onglet Game Master), désactivé par défaut :
  le formulaire PRD4 reste le repli, inchangé.
- Écran `ConversationalQuestionnaire` : une dimension à la fois avec repère « X/5 », question affichée et jamais lue
  (aucun TTS), réponse dictée par la façade `src/services/stt` (`useDictation`) ou tapée, texte affiché au fil de la
  parole et corrigeable, aucune avance automatique.
- Relance unique par dimension générée par `proxy-llm` (`conversationalFollowUp.ts`) avec un contexte de session
  qualitatif ; filtre des mesures citées ; échec ou délai → pas de relance. Prompt éditorial dans la tâche Notion,
  défaut dans `settingsService.ts`, surcharge admin_settings `ava_questionnaire_followup_settings`.
- Note : pastilles 1–5 ou « je préfère ne pas noter » (`null`) ; une note dite (« je dirais 4 ») est proposée puis
  confirmée (`voice_confirmed`) ; jamais de valeur par défaut.
- Enregistrement provisoire `conversational-v1` avec synthèse brute et consentement à la transcription ; validation
  finale et radar au lot 3.
- Tests : `conversationalQuestionnaireFlow.test.ts`, `conversationalFollowUp.test.ts`,
  `ConversationalQuestionnaire.test.tsx`, deux E2E clavier.

## [Recette iPad : cause du micro visible ; console d'invitations : mot de passe retrouvable] — 2026-11-08

- iPad (sessions `9166856f`, `ace79a1c`, `780c635e`, tablette, mains libres) : le micro ne démarrait jamais (aucun
  `capture_started`) et seul « Micro indisponible » s'affichait, sans erreur enregistrée. `describeMicStartError`
  (`src/services/micStartError.ts`) distingue permission refusée, micro absent, micro occupé et navigateur sans accès
  au micro, avec un message qui dit quoi faire ; `capture_error` (type, nom, message, sans contenu) sur le tour
  `voice_turn_finished` et `prd4_mic_start_failed` dans PostHog. Une permission refusée n'est plus retentée en boucle.
- Console d'invitations : « Afficher le mot de passe » (lien et mot de passe) pour les invitations créées à partir de
  maintenant ; « Nouveau mot de passe » (même lien, l'ancien ne permet plus d'activer, les navigateurs connectés
  restent connectés) pour les plus anciennes, dont le mot de passe n'était conservé que sous forme d'empreinte.
  Copie chiffrée AES-GCM (`code_ciphertext`), clé dérivée côté serveur de la clé de service, liée à l'invitation ;
  seule l'Edge Function `manage-test-invitations` la lit, pour l'admin qui a créé l'invitation. Le contrôle d'accès
  reste sur `code_hash`. Migration `20261108110000_external_test_invitation_code_ciphertext.sql` (à appliquer par
  Lovable) ; sans elle, la création fonctionne comme avant.
- Tests : `micStartError.test.ts`, E2E micro refusé (message et `capture_error`), chiffrement des codes,
  `TestInvitationsTab.test.tsx`.

## [Questionnaire conversationnel, lot 1 : modèle, contexte de session et stockage] — 2026-11-08

- Types `QuestionnaireConversationalData`, `DimensionAnswer`, `ConversationalSessionContext` (`src/types/index.ts`) :
  note `1..5 | null`, `null` = non évalué, jamais de valeur par défaut.
- `src/services/conversationalQuestionnaire.ts` (pur) : `buildSessionContext()` reprend film, teaser, personnages
  réellement entendus et passages Max ↔ Emma (depuis le journal de conversation, `role` des répliques non vides),
  cinématiques vues, durée, tours, latences, erreurs micro, mains libres, raison de fin, appareil, mode d'appel et repli
  avatar ; `normalizeScore` (0, 6, 2,5… → `null`), `validateConversationalQuestionnaire`, `radarScores` (non évalués à
  part), `baseDimensionQuestions` (questions du plan ; seuls les noms des personnages appelés y entrent).
- `IndexPRD4` mémorise le mode d'appel résolu au décrochage et un éventuel repli avatar → voix (`callModeRef`), lu par
  le lot 2 ; aucun écran ni parcours modifié.
- `saveConversationalQuestionnaire` écrit `conversational-v1` dans `sessions.questionnaire_responses` seulement si la
  session n'a pas encore de questionnaire (PRD4 et legacy jamais écrasés) ; sans migration SQL (jsonb).
- `sync-questionnaire` : mapping déplacé tel quel dans `supabase/functions/_shared/questionnaireNotionProps.ts`
  (testable) ; nouvelle branche `conversational-v1` : contexte vers les colonnes PRD4 techniques existantes, notes,
  verbatims (réponse + relance + commentaire de note), synthèse, version, appareil, mode d'appel, personnages appelés
  et nombre de passages vers 16 nouvelles colonnes « Conv » ajoutées à la base Notion (ajout seul, schéma relu).
  Une note `null` laisse la cellule vide.
- Tests : non évalué ≠ 0 du modèle à Notion, sauvegarde gardée, contexte sans questions, PRD4 et legacy identiques.

## [Adaptation aux écrans : voix de Max sur iPhone en mains libres et coins de l'écran d'appel] — 2026-11-08

- Recette iPhone d'Ulrich (session `feb8eb9b`, Safari, mains libres) : Max muet, `NotAllowedError` sur chaque tour avec
  un AudioContext `running`. La voix ElevenLabs passait par un `<audio>` neuf à chaque réplique, refusé par iOS hors
  geste. Un refus avant tout son rejoue désormais la réplique par l'AudioContext déverrouillé, puis les répliques
  suivantes y vont directement (`playAudioBlobWebAudio`, `isMediaElementAutoplayBlocked`). Sur iPhone, la réplique
  démarre après réception complète du MP3. Chemin inchangé ailleurs ; hors expérience (banc admin des voix, contexte
  jamais déverrouillé), le refus reste affiché.
- Écran d'appel smartphone : « Terminer » en haut à droite, minutage dessous ; autres personnages en haut à gauche.
  Tablette : minutage sous « Terminer ». Desktop inchangé.
- Tests : `audioAutoplayRescue.test.ts`, refus et contournement dans `elevenLabsStreamPlayer.test.ts`, coins de
  l'écran en unitaire et E2E `@iphone` / `@ipad`.

## [Questionnaire conversationnel de fin d'expérience : plan] — 2026-11-08

- Plan `docs/plan_questionnaire_conversationnel.md` : réponses à la voix (questions affichées, sans voix de sortie),
  5 dimensions de Notion notées 1–5 avec « non évalué » distinct, une relance contextuelle maximum, validation finale
  de la synthèse, radar participant et admin, transcription seule conservée (pas d'audio). Aucune question sur ce que
  la session connaît déjà (film, personnages, durée, latences, appareil). Quatre lots ; prompt du lot 1 prêt.

## [Adaptation aux écrans, lot 3 : tablette tactile et recette multi-appareils] — 2026-11-08

- Tablette (classe du lot 1, forçable par `?ecran=tablette`) : écran vidéo et avatar gardés ; prop `touchFirst`
  calculée une fois (`touchFirstFor` dans `src/services/callOutputMode.ts`) : `100svh`, « Terminer », « Ignorer »,
  « Passer », « Revoir la vidéo d'introduction » et « Terminer l'expérience » à 44 px, « Touche pour parler ».
  Desktop strictement inchangé ; smartphone inchangé.
- Playwright : projets `iphone` (WebKit, iPhone 13) et `ipad` (WebKit, iPad Pro 11) limités aux tests `@iphone` /
  `@ipad`, exclus du projet `chromium` ; répartis dans les 4 shards existants.
- Tests : `ConversationScreen.touchFirst.test.tsx` (même écran, même avatar et mêmes capsules que desktop ; seules
  les différences voulues), `touchFirstFor`, lien de la grille ; E2E `@device` iPad (avatar monté, cibles, capsules)
  et iPhone (appel vocal Max puis Emma), sans tours de parole : WebKit Linux ne lit pas l'audio simulé de façon fiable.
- Recette humaine : `docs/recette_adaptation_ecrans.md` (iPhone Safari, Android Chrome, iPad Safari, desktop Chrome,
  latences par appareil). Dernier lot du plan d'adaptation aux écrans.

## [Adaptation aux écrans, lot 2 bis : voix de Max sur iPhone et écrans pensés pour le pouce] — 2026-11-08

- Recette iPhone d'Ulrich (session `032b7235`, Safari, smartphone) : transcription OK, mais Max muet ; chaque tour
  `error_type: "tts"`, aucune lecture. Avant le lot 2, l'iPhone entendait Max par l'avatar Anam (WebRTC) ; désormais la
  voix passe par Gradium, jouée en Web Audio. iOS met l'AudioContext partagé en état `interrupted` quand le micro
  démarre ; le code ne relançait qu'un état `suspended` et programmait le son dans un contexte arrêté.
- `src/services/audioPlayback.ts` : `interrupted` traité comme `suspended` ; relance automatique dès qu'iOS interrompt
  le contexte ; `installAudioGestureUnlock` relance le contexte à chaque geste (micro, décrocher, Terminer…) tant qu'il
  ne tourne pas, sans effet quand il tourne (desktop) ; le son de déverrouillage démarre dans le geste même.
  `gradiumStreamPlayer` relance tout état autre que `running`/`closed`.
- Diagnostic : `voice_turn_completed.error_detail` (nom et message de l'erreur de sortie, état de l'AudioContext) en
  cas d'échec, sans contenu de conversation.
- Responsive smartphone (largeur < 640 px, variante `max-sm:` ; rien ne change à partir de 640 px) : question du film
  avec l'image entière en pleine largeur et les deux réponses en bas ; accueil et fin avec le bouton principal en bas,
  pleine largeur ; « Passer » du teaser, « Terminer l'expérience », « Revoir la vidéo d'introduction » et
  « Terminer l'appel » à 44 px ; marges `env(safe-area-inset-bottom)` ; textes « touche » au lieu de « clique / barre
  Espace » sur l'écran d'appel et la sonnerie.
- Tests : `audioContextUnlock.test.ts` (relance d'un contexte interrompu dans le geste, réveil au geste seulement s'il
  est arrêté) ; E2E téléphone étendu (bouton « Commencer », réponses film et micro dans le tiers bas, ≥ 44 px, dans la
  largeur ; image du film en pleine largeur au-dessus des réponses).

## [Adaptation aux écrans, lot 2 : smartphone en appel vocal sans avatar] — 2026-11-07

- Smartphone (classe du lot 1, forçable par `?ecran=telephone`) : la conversation devient un appel vocal —
  vignette ronde du personnage, nom, état (en ligne / parle / écoute), minuterie, micro et Terminer ; capsules
  de passage Max ↔ Emma et « Une vidéo arrive / Ignorer » inchangées. Aucun flux avatar, aucun badge
  « Connexion vidéo… ».
- Aiguillage unique `src/services/callOutputMode.ts` appelé par `prepareCall` : smartphone → voix (`tts`), même
  si le réglage demande l'avatar ; raison `output_mode_reason` (`device_smartphone`, `character_voice_only`,
  `settings`) dans l'événement PostHog `prd4_session_started` (pas de colonne, pas de migration).
- `src/components/prd4/ConversationScreen.tsx` : prop `layout` (`video` par défaut, `call` sur smartphone) ;
  capsules et micro partagés entre les deux rendus, rendu vidéo identique sur tablette et desktop.
- `viewport-fit=cover` volontairement non ajouté (encoche sur les autres écrans) ; lecteur de cinématiques
  vérifié (`playsInline`, déverrouillage au geste « Commencer »), inchangé.
- Tests : unitaires de l'aiguillage et de la variante appel ; E2E téléphone 390×844 de bout en bout (Max, passage
  Emma, retour grille) sans aucune requête `streaming-avatar-session`. Tests existants inchangés.

## [Adaptation aux écrans, lot 1 : classe d'appareil et métriques par appareil] — 2026-11-07

- Nouveau `src/services/deviceClass.ts`, seule source de la classe d'appareil : tactile et petit côté de l'écran
  < 600 px → smartphone, autre tactile (dont iPad « Macintosh ») → tablette, sinon desktop ; une fenêtre desktop
  étroite reste desktop. Forçage `?ecran=telephone|tablette|desktop`, gardé dans l'onglet (sessionStorage) pour les
  changements de phase et le rechargement. Classe figée au premier appel : une rotation ne la change pas.
- Session : migration additive `20261107211500_session_device_class.sql` (`sessions.device_class` avec check sur
  les trois valeurs, `sessions.device_info` jsonb technique : viewport, côtés de l'écran, densité, orientation,
  pointeur, tactile ; ni user agent ni adresse). `createPRD4Session` les écrit. Politiques et déclencheurs inchangés.
- `device_class` à côté de `browser_family` dans les tours (V1, V2), les erreurs voix, la synchro avatar, les
  `metadata_json` de `turn_latencies` / `audio_latencies` et chaque événement PostHog.
- Admin : filtre et mention « Appareil » dans Sessions (anciennes sessions « inconnu »), dimension « Appareil » dans
  les latences internes et PostHog (Edge Function `posthog-latency-stats` à redéployer par Lovable), ligne
  « Appareil » dans l'export Markdown.
- Aucun changement visible pour le joueur ; `VOICE_ONLY_UI` inchangé. Deux tests de `latencyTelemetry` comparaient
  `metadata_json` à l'identique : ils incluent désormais `device_class`, l'ajout demandé.

## [Anam : mode « Calage initial » — synchro dès la première réplique] — 2026-11-07

- Recette d'Ulrich (session `67796194`, mode « Navigateur seul », 11 répliques mesurées) : trois premières
  répliques désynchronisées, puis synchro stable. Mesures : réplique 1 image +1,6 s en avance (de +2,2 s à
  +1,0 s), réplique 2 voix −0,6 s en avance (dépassement), réplique 3 −77 ms, puis −23 à −32 ms jusqu'à la fin.
- Lecture des séries : au repos, Anam n'envoie pas de son et l'écart ne bouge pas ; le navigateur ne recale
  que pendant la parole, environ 0,3 s par seconde de voix, et dépasse la cible au passage. L'écart mesuré
  avant la première réplique (+2,2 s) est celui du début de la réplique 1 : il peut être corrigé d'avance.
- Nouveau mode **Calage initial** (défaut pour un réglage non choisi) : pendant la connexion, Ava mesure
  l'écart et le corrige **entièrement en une fois** (jusqu'à 3,2 s), attend que le tampon l'ait atteint (au plus
  15 s au lieu de 10), garde ce calage pour la première réplique puis rend les tampons au navigateur, qui tient
  ensuite la synchro seul comme en mode « Navigateur seul ». Un réglage déjà enregistré (« Navigateur seul »)
  reste tel quel : choisir « Calage initial » dans l'admin.
- À valider en recette par Ulrich : synchro des trois premières répliques ; les mesures par réplique montrent si
  la réplique 2 dépasse encore après le passage au navigateur.

## [Adaptation aux écrans : plan et prompt du lot 1] — 2026-11-07

- Plan [docs/plan_adaptation_ecrans.md](docs/plan_adaptation_ecrans.md) pour la tâche Notion « Adapter AVA aux
  écrans », avec les décisions d'Ulrich : smartphone = écran tactile dont le petit côté fait moins de 600 px, classé au
  démarrage ; sur smartphone seul l'avatar vidéo en streaming disparaît (interface d'appel vocal), teaser,
  cinématiques, grille et questionnaire gardés ; forçage `?ecran=` ; classe d'appareil sur la session (migration),
  chaque tour et PostHog.
- Trois lots : 1 classe d'appareil et métriques (aucun changement visible), 2 smartphone en appel vocal, 3 tablette et
  recette multi-appareils. [Prompt lot 1](docs/prompt_reprise_adaptation_ecrans_lot_1.md). Aucun code modifié.

## [Anam : réglage « Synchro labiale » (auto, navigateur, manuel) ; mesures par réplique enregistrées] — 2026-11-06

- Recette d'Ulrich (session `e3db42a7`) après #166 : plus de coupure au démarrage des cinématiques (micro
  tenu ouvert : corrigé). Synchro toujours flottante, parfois juste, parfois très décalée.
- Aucune ligne `avatar_av_sync` enregistrée : la politique d'insertion de `voice_turn_events` exige
  l'environnement et le type de contexte de la session, absents de l'insert. Ils sont ajoutés (comme les
  autres événements de tour) ; un refus est désormais signalé dans la console.
- Nouveau réglage admin Anam (Avancé) **Synchro labiale**, lu par le navigateur seul (jamais envoyé à
  Anam ni à l'Edge) : *Automatique* (défaut, comportement actuel), *Navigateur seul* (aucun tampon ni
  correction d'Ava, comme avant #146), *Manuel* (décalage fixe : + retarde l'image, − retarde la voix,
  −1 500 à 2 500 ms). Chaque réplique enregistre le mode, le décalage et l'écart mesuré, pour comparer.
- Liste admin « Synchro audio/vidéo » : mode et tampons par réplique.
- À tester par Ulrich : modes de synchro, puis modèle `cara-4` au lieu de `cara-4.1-express` et qualité
  vidéo « Automatique » ; les écarts par réplique départagent les essais.

## [Anam : synchro pilotée par la voix audible ; micro gardé ouvert pendant les cinématiques] — 2026-11-06

- Recette d'Ulrich (session `5e830c45`) après #165 : synchro toujours flottante, coupure d'environ 2 s
  2-3 s après le début de chaque cinématique.
- Mesures de la session : à l'accueil, image ~1,7 s en avance au repos, vidéo retardée à 1 587 ms ; à la
  réplique 3, voix ~170 ms en avance ; ensuite 0 mesure par réplique. Anam signale la fin de parole presque
  aussitôt : la fenêtre « pendant la réplique » ne durait que quelques millisecondes, la synchro n'était donc
  corrigée qu'à l'accueil, sur un visage au repos dont l'écart diffère de celui de la parole.
- Synchro : après l'accueil, seuls les écarts mesurés **pendant que la voix est audible** (niveau de lecture
  WebRTC `audioLevel`) pilotent la correction, appliquée après 600 ms de silence ; fenêtre remise à zéro à
  chaque réplique ; mesure toutes les 250 ms.
- Preuve : une ligne `avatar_av_sync` par réplique dans `voice_turn_events` (écart médian, min, max,
  étendue, corrections, tampons, série compacte temps/écart/voix), visible dans l'admin (Sessions,
  « Synchro audio/vidéo »). Les champs synchro ajoutés à `avatar_cue` par #165 sont retirés.
- Cinématiques : le mode mains libres ferme le micro à chaque cinématique et le rouvre après. Avec un casque
  Bluetooth, chaque ouverture/fermeture du micro fait changer le casque de profil et coupe tout le son 1 à
  2 s (cause probable, non vérifiable à distance). Une capture micro muette est maintenue de la décision de
  la cinématique jusqu'à 6 s après son retour : le micro ne se ferme plus, pas de changement de profil.
- À valider en recette par Ulrich : coupure des cinématiques (préciser le casque utilisé) et synchro ;
  l'admin donne l'écart par réplique.

## [Anam : synchro tenue réplique par réplique ; cinématiques sans décrochage au démarrage] — 2026-11-06

- Recette d'Ulrich (session `73871dcc`, 13 tours, Max → Emma) après #164 : accueil synchrone, puis synchro
  variable selon les répliques (« ça flotte »), et son qui décroche au démarrage des cinématiques. Les
  diagnostics média n'étant pas stockés, aucune mesure de cette session n'existait : elle est ajoutée.
- Cause probable du flottement, introduite par #164 : la correction déplaçait les tampons **en pleine
  réplique** (voix étirée ou accélérée, visage figé un instant) et mesurait aussi pendant les cinématiques,
  avatar détaché de l'écran (mesures fausses, corrections à contretemps au retour).
- Synchro : mesures seulement quand la vidéo est réellement lue à l'écran, avec du son qui arrive ; une
  correction trouvée pendant une réplique est **appliquée après**, une fois le tampon de lecture vidé
  (+ 300 ms) ; tolérance 60 ms. L'accueil reste corrigé avant la première réplique.
- Mesure par réplique, stockée avec la télémétrie du tour (`voice_turn_events`, `avatar_cue`) : écart médian
  et maximal pendant la réplique, nombre de mesures, tampons audio/vidéo. Visible dans l'admin, onglet
  Sessions, « Émotion du visage » (« synchro +X ms »). Elle dira si l'écart vu reste mesurable côté navigateur.
- Cinématiques : la session montre deux cinématiques lancées après ~21 s d'annonce, mais chargées seulement au
  moment de jouer, sur un tampon vide, la bande passante partagée avec le flux Anam. La vidéo décidée se
  précharge désormais (muette, cachée) pendant l'annonce et le fondu ; au lancement, le lecteur attend 4 s
  de vidéo en mémoire (4 s au plus) avant de jouer. La toute première vidéo (geste « Commencer ») n'attend pas.
- À valider en recette par Ulrich : synchro sur une session longue, démarrage des cinématiques.

## [Avatars streaming — Anam : synchro labiale active audio/vidéo] — 2026-11-06

- Retour d'Ulrich : avec Anam, son et image très désynchronisés, dès l'accueil puis en dérive pendant la session
  (« ça flotte »), qualité vidéo bonne.
- Cause : le SDK livre bien audio et vidéo dans un même flux, mais Ava imposait un tampon de lecture fixe de 400 ms
  à chaque piste séparément (#146) sans jamais mesurer l'écart réel. La vidéo ajoute son propre délai de décodage, et
  quand la synchro du navigateur ne s'engage pas, rien ne rattrapait l'écart ni sa dérive.
- Synchro active (`streamingAvatar/avSync.ts`) : toutes les 500 ms, Ava lit dans les statistiques WebRTC l'instant
  joué par chaque piste (`estimatedPlayoutTimestamp`, horloge de l'émetteur) ; la différence est l'écart vu à
  l'écran. Au-delà de 45 ms (médiane de 3 mesures), la piste en avance est retardée de 70 % de l'écart via
  `jitterBufferTarget`, puis 2,5 s d'attente que les tampons suivent. Plancher 400 ms conservé, décalage max 2,5 s.
  Si trois corrections de suite restent sans effet (le navigateur les annule), la boucle s'arrête d'elle-même.
- Accueil : la stabilité exigée avant la première réplique inclut désormais un écart dans la tolérance (borne de
  10 s inchangée).
- Diagnostics : événement `av_sync` (écart mesuré, tampons audio/vidéo, `corrected` ou `ineffective`) ; `warm_up`
  donne aussi l'écart et les tampons. Panneau de test admin : ligne « Synchro audio/vidéo ».
- Limite : si Anam envoie déjà l'audio et l'image décalés dans ses horodatages, l'écart mesuré reste à 0 et
  la correction ne peut rien voir ; les diagnostics le montreront (désynchro visible, `avOffsetMs` proche de 0).
- À valider en recette par Ulrich : synchro de l'accueil et tenue sur une session longue.

## [Passage Max → Emma fluide — fin des boucles « De quoi veux-tu lui parler ? »] — 2026-11-06

- Constat sur les sessions du 31 octobre au 4 novembre (lecture seule Lovable Cloud) : 31 blocages de passage dans
  13 sessions. Max accepte (« Je te la passe »), mais la preuve du Game Master est rejetée (demande coupée en
  fragments STT sans le nom d'Emma, référence de consentement mal formée) ; sa réplique était alors **remplacée par
  une question figée du code** (« De quoi veux-tu lui parler, au juste ? »), posée même après explication, d'où la
  boucle. [Plan et diagnostic](docs/plan_fluidite_passage_max_emma.md).
- La preuve lit toute la demande du joueur (fragments depuis la dernière réplique), du GM à la restauration après
  rechargement ; détection élargie (« me passer Emma », « échanger avec Emma »…).
- Preuve déterministe quand le joueur a demandé la cible et que le personnage annonce explicitement le transfert ;
  veto du GM (refus, report), vetos de la réplique entière, gardes du directeur et clic du joueur conservés.
  Trace `handoff_proof_recovered`. `GM_CODE_VERSION` `gm-2026-11-06-handoff-recovery`.
- La question de motif n'est posée qu'une fois par appel et seulement sans raison donnée ; sinon le personnage garde
  ses mots sans la promesse, ou une courte attente. Consigne de passage : accepter, c'est passer tout de suite, sans
  aller demander l'accord de l'autre ni redemander la raison.
- Aucune fiche Notion, réglage Cloud, migration ou Edge Function modifiés. Tests : `handoffFluidity.test.ts`,
  `gameMasterPRD4.handoffRecovery.test.ts`. Recette humaine d'Ulrich à faire ; aucune publication production.

## [Avatars streaming — Tavus, écoute pilotée par le jeu : prompt du lot 1] — 2026-11-06

- Diagnostic : l'émotion d'écoute Tavus est fixe (`listeningEmotion`), appliquée en fin de réplique, au changement de
  personnage et toutes les 5 s ; l'intention de jeu de la réplique disparaît pendant l'écoute.
- Prompt de reprise [lot 1](docs/prompt_reprise_tavus_ecoute_jeu_lot_1.md) : table d'écoute atténuée tirée de la
  dernière réplique, réglage « Écoute : fixe / suit le jeu », télémétrie, tests et recette. Aucun code modifié.

## [Avatars streaming — Tavus parle avec la voix d'Ava (audio Echo)] — 2026-11-06

- Constat : en Echo texte, le PAL générique `pipecat0` lit les répliques avec la voix par défaut de Tavus (diction
  française très mauvaise). Solution B validée par Ulrich : Ava synthétise chaque réplique avec son propre TTS (voix
  du personnage, moteur et réglages actifs, ElevenLabs aujourd'hui) et l'envoie en `conversation.echo` audio ; Tavus
  n'anime plus que le visage et les lèvres. [Plan](docs/plan_tavus_voix_ava_audio.md).
- Format établi par un essai réel (3 conversations courtes, toutes fermées) : `modality: "audio"`, PCM16 LE mono en
  base64, 24 kHz, morceaux de 250 ms sous un même `inference_id`, `done` sur le dernier ; premier son ≈ 0,6 s après
  l'envoi ; `started/stopped_speaking` émis, mais un stop arrive dès que la file audio est vide (même sans `done`) ;
  `conversation.interrupt` coupe en ≈ 0,45 s ; aucune transcription Tavus pour l'audio.
- Pont audio commun `avatarAudioBridge.ts` extrait de LemonSlice (TTS d'Ava, décodage/rééchantillonnage PCM16,
  morceaux, un segment d'avance) ; LemonSlice l'utilise sans changement de comportement.
- Tavus, voie « Ava » : début au premier `started_speaking`, fin seulement après le dernier morceau et la durée
  audio jouée (pauses entre segments et stop d'une réplique interrompue ignorés, fin de secours si aucun stop),
  repli TTS local si le TTS échoue avant le premier morceau ou si Tavus ne démarre pas, interruption joueur
  (TTS en vol abandonné + `conversation.interrupt`), télémétrie de latence (premier son, durée).
- Émotion du visage cohérente avec la voix : l'intention de jeu de la réplique (`performanceIntent`) choisit
  `set_emotion` par une table canonique (`tavusEmotionCues.ts`, jamais `happiness`), repli sur l'émotion réglée du
  personnage ; tracée par réplique dans Admin → Sessions (« Émotion du visage (Tavus) »). La balise Echo texte ne
  s'applique pas à l'audio.
- Réglage « Source de la voix : Ava (audio) / Tavus (PAL) », global et par personnage (Max, Emma), défaut Ava ; les
  anciens JSON sont relus sans perte (sans le champ → Ava). La voie texte reste disponible.
- Rien à déployer côté Edge Function ni base. Tests : `tavusAudio.test.ts`, `tavusEmotionCues.test.ts`, réglages,
  commandes. Recette humaine (voix de Max, synchro labiale, émotion, interruption, latence vs voie texte) dans le plan
  et le [prompt du lot 4 Tavus](docs/prompt_reprise_tavus_face_emotion_lot_4.md). Aucune publication production.

## [Avatars streaming — Tavus lot 3 bis : upload refusé par le stockage (403), diagnostic et repli] — 2026-11-05

- Constat (recette) : le téléversement TUS échoue à la création avec `AccessDenied` (HTTP 400, `statusCode` 403,
  politique RLS) alors que le bucket et ses 4 politiques admin-only existent dans Lovable Cloud (identiques à
  celles de `character-portraits`) et que les 5 comptes admin ont le rôle `admin`. Cause non établie depuis le dépôt.
- Message d'erreur explicite : réponse du stockage, compte utilisé (e-mail ou « session anonyme ») et hôte du site,
  jamais le jeton. Repli : si l'envoi reprenable est refusé par la politique, essai de l'envoi standard du client
  Supabase (chemin des portraits, non reprenable) ; si celui-ci est aussi refusé, le message le dit, ce qui désigne le
  compte ou l'environnement (Test/Live) plutôt que le TUS. Aucun changement de politique ni d'Edge Function.

## [Avatars streaming — Tavus lot 3 : admin, téléverser, suivre, attribuer un Face] — 2026-11-05

- Onglet admin Avatar streaming → Tavus : bloc repliable « Entraîner un Face (vidéo) » (`TavusFaceTrainer`) :
  exigences vidéo, nom par défaut « Max — date », personnage cible (Max/Emma), contrôle type
  (mp4/webm) et taille (≤ 750 Mo) avant tout envoi, upload derrière un bouton avec barre de
  progression (reprise du même objet après échec), champ « ou URL publique » https. Deux
  étapes distinctes : téléverser (stockage privé seulement), puis « Lancer l'entraînement » **après une
  confirmation explicite** (coût et quota Tavus) ; jamais d'entraînement automatique.
- Upload résumable TUS vers le bucket privé `tavus-training-videos` avec le jeton de l'admin
  (politiques admin-only du lot 2), morceaux de 6 Mo, jeton rafraîchi à chaque requête. Si Lovable
  Cloud refuse la taille (413 / « maximum allowed size »), message clair renvoyant au champ URL.
- Liste des Faces du compte (statut, progression, aperçu filigrané / affinage / échec d'affinage),
  rafraîchissement manuel et suivi automatique toutes les 30 s seulement tant qu'un Face est `started`
  et le bloc ouvert ; lecture par la sonde `tavus-catalog` existante (aucun changement d'Edge Function).
  « Attribuer à Max » (ou Emma) écrit `tavus.characters.<personnage>.faceId` ; « Sauvegarder » reste
  le geste d'enregistrement. Pas de suppression de Face.
- Nouvelle dépendance **`tus-js-client` 4.3.1** (client TUS de référence de Supabase Storage pour les
  fichiers > 6 Mo : reprise après coupure, morceaux, nouvelles tentatives ; un upload standard ne
  convient pas à ~750 Mo). `package-lock.json` mis à jour (CI : `npm ci`) ; `bun.lock` / `bun.lockb`
  ne sont pas régénérés (bun absent du poste), Lovable les réécrit à la prochaine installation.
- Tests : `tavusFaceUpload.test.ts`, `tavusFaceAdmin.test.ts`, `api.test.ts` (liste),
  `TavusFaceTrainer.test.tsx` (confirmation avant entraînement, https, format, repli taille, attribution,
  polling). Aucun appel Tavus réel, aucun entraînement, aucun prompt modifié, base Caractères Notion intacte.

## [Avatars streaming — Tavus lot 2 : backend d'entraînement d'un Face] — 2026-11-05

- Bucket privé `tavus-training-videos` (750 Mo, mp4/webm, politiques admin-only) : migration à
  appliquer par Ulrich dans le chat Lovable (une fusion ne l'applique pas).
- Edge Function `streaming-avatar-session` : actions admin `train-face` (vidéo stockée → lien signé
  48 h, ou URL https publique ; Phoenix‑4.5) et `face-status` (statut, progression, affinage,
  erreur) ; sonde `tavus-catalog` enrichie du statut des Faces. Clé et liens jamais journalisés ni
  renvoyés ; corps limité à `face_name`, `model_name`, `train_video_url`.
- Client `trainTavusFace` / `getTavusFaceStatus`. Aucun appel Tavus réel (tests purs), aucune interface
  (lot 3), aucun prompt modifié. Module partagé modifié : Edge Function à redéployer par Lovable.

## [Avatars streaming — Tavus lot 1 : balise Echo et expressivité par personnage] — 2026-11-05

- Constat : le PAL Tavus est en mode Echo, Ava écrit chaque réplique ; la balise
  `<emotion value="…"/>` était déjà préfixée par le code, mais dérivée du réglage
  `set_emotion` (8 valeurs) et commune à tous les personnages. Aucun prompt modifié.
- Balise Echo réglable directement parmi les 11 valeurs Tavus (`neutral`, `angry`, `excited`,
  `elated`, `content`, `sad`, `dejected`, `scared`, `contempt`, `disgusted`, `surprised`),
  défaut `dejected`, découplée de `set_emotion`. Réglages enregistrés avant : balise dérivée de
  l'émotion en parlant comme avant (`sadness` → `dejected`) ; valeur inconnue → `dejected`.
  Une valeur hors liste n'écrit jamais de balise.
- Surcharges par personnage (`tavus.characters.max`, `.emma`) : Face ID, balise Echo, émotion
  en parlant, émotion en écoutant ; vide = réglage global. Helper pur
  `resolveTavusCharacterSettings`. Le Face est choisi à l'ouverture selon le personnage de
  départ ; à un changement de personnage, même Face → seules les émotions changent, autre Face
  → la conversation Tavus est fermée puis rouverte avec ce Face (l'ancienne salle n'est pas lue
  comme une déconnexion). L'Edge Function reçoit le Face résolu, sans la table.
- Défense : `prepareTextForTTS` et les sous-titres retirent toute balise `<emotion …/>`
  (auparavant seul `>` était retiré, laissant `<emotion value=…/` lisible) ; motif tolérant
  aux guillemets, à la casse et aux espaces.
- Admin Tavus : sélecteur « Balise Echo en parlant » avec aide, bloc « Par personnage »
  (Max, Emma) où « Global » reprend la valeur commune.
- Front seul : aucune migration, aucun secret, Edge Function inchangée, aucun appel d'écriture
  vers Tavus. Recette visuelle réelle au lot 4 ; lot 2 (backend d'entraînement) préparé.

## [Avatars streaming — Anam AN2 : émotion du visage par réplique] — 2026-11-05

- Demande d'Ulrich : Max évolue dans son jeu au fil de la session, piloté par le Game Master.
- Diagnostic SQL (sandbox-ulrich, 12 jours) : le Game Master propose déjà des états de parole
  variés pour Max (5 états, 94 tours sur 283), rugosité 3, jeu vocal actif : l'émotion évolue
  côté voix. Game Master inchangé.
- Anam suit maintenant l'intention de jeu de chaque réplique : balise du visage tirée de
  l'émotion (`anamCueForPerformance`, module partagé), défauts sans sourire (`neutral` → style de
  base, `tense`/`warm` → `concerned`, `fragile`/`sad` → `sad`, `urgent`/`scared` → `distressed`,
  `angry`/`accusatory` → `angry`). Envoi inchangé : canal de données, visage seul, jamais dans le
  texte ; un envoi refusé laisse la réplique sans balise.
- Admin Anam : mode « Émotion du visage » évolutif (défaut) ou fixe, balise de repli, table
  émotion → balise par personnage. Anciens réglages relus sans perte.
- Diagnostic par réplique (`speaking_cue`, `avatar_cue` dans `voice_turn_events`), étiquettes
  seules ; trajectoire visible dans Admin → Sessions.
- Module partagé modifié : Edge Function `streaming-avatar-session` à redéployer par Lovable.
  Aucun lot ne suit AN2.

## [Avatars streaming — Anam AN1 : modèle, métriques, chemin réseau, aides voix] — 2026-11-05

- Modèle d'avatar Anam par défaut : `cara-4.1-express` (recommandé par Anam). Une valeur déjà
  enregistrée est conservée ; dans l'admin, `cara-4-latest` est signalé « instable, déconseillé
  en production ».
- Métriques client Anam réactivées (`disableClientMetrics` retiré) : télémétrie de connexion du
  SDK 4.29.1 (jalons, redémarrages ICE, heartbeat, erreurs), sans texte ni son, pour la page
  Sessions de Lab. Rétention toujours désactivée.
- Diagnostic `warm_up` enrichi du chemin réseau retenu (`networkPath.ts`) : candidat local et
  distant (`host` / `srflx` / `prflx` / `relay`), protocole, protocole du relais, RTT, débit
  entrant estimé, région demandée. Jamais d'adresse, de port ni d'URL de relais. Affiché dans le
  panneau « Tester l'avatar ».
- Aides de l'admin sur les voix expressives (Cartesia Sonic 3.6, ElevenLabs v3 conversational /
  v4) et le passage des voix ElevenLabs intégrées en `eleven_v4_turbo` le 3 novembre. Champs
  envoyés par moteur vérifiés contre la documentation Anam : inchangés.
- Module partagé modifié : Edge Function `streaming-avatar-session` à redéployer par Lovable.
  Prompt AN2 actualisé.

## [Avatars streaming — Anam : plan d'expressivité et d'émotion évolutive] — 2026-11-05

- Recommandations du support Anam (Director Notes, Cara 4.1 Express, `videoQuality`, réseau)
  confrontées au code et à la documentation officielle du jour. Déjà en place : Director Notes
  (style de parole et de repos, expressivité), balise de jeu par le canal de données,
  `videoQuality: "high"`. Écarts : balise fixe toute la session, défaut `cara-4-latest`
  (déconseillé en production), métriques client coupées, chemin réseau inconnu.
- Décision d'Ulrich : Max évolue dans son jeu au fil de la session, piloté par le Game Master.
- Plan mis à jour (section « Suite Anam ») ; prompts de reprise AN1 (fondations) et AN2 (émotion
  par réplique). Documentation seule, aucun code modifié.

## [Voix — « Ava » jamais prononcé « Eva »] — 2026-11-03

- Demande d'Ulrich : Max et parfois Emma disaient « Eva » au lieu de « Ava », en TTS comme
  en avatar vidéo. Les noms Ava, Max, Emma, Léo ne doivent jamais dériver.
- Nouveau `characterNames.ts` : réécrit Eva / Éva / Evah (et Ema, Emah) en Ava / Emma, casse
  préservée, mots voisins (évacuation, Evan, Emmanuel) intacts.
- Appliqué à chaque chemin : flux de réponse (avant tout segment parlé ou affiché), garde
  d'identité (ouvertures, rappels), `prepareTextForTTS` (tous les fournisseurs TTS) et
  enveloppe de `createResponseOutput` (HeyGen, Tavus, Anam, LemonSlice et TTS local).
- Contrat de sortie du prompt : règle explicite « Ava (A-V-A, jamais Eva), Max, Emma, Léo ».
  Hors budget statique du prompt compact (déjà plein) et en fin de prompt.
- Correction au passage : « A.V.A. » était lu lettre par lettre (le point final bloquait la
  règle de réécriture en « Ava »).
- Limite : le texte envoyé est désormais toujours « Ava ». Si un moteur le lit encore « Éva »
  à l'oreille, il faudra un dictionnaire de prononciation (champ Pronunciation ID Gradium) ou
  une graphie phonétique, à régler à l'écoute : non vérifiable sans recette vocale.

## [CI — campagne parallèle et livraison sans friction] — 2026-11-03

- Demande d'Ulrich : chaque lot perdait 30 à 45 min entre la fin du travail et main, avec
  des questions de validation inutiles.
- Mesure (60 runs, 27 oct.–3 nov.) : 22 à 27 min par campagne, dont 21 min d'E2E Playwright
  (113 tests, un seul worker). Les échecs n'apparaissaient qu'après 25 min. Avec des sessions
  parallèles, chaque fusion déplaçait main et la garde refusait les autres PR avec un message
  opaque, d'où un second run complet.
- CI : mêmes contrôles, en jobs parallèles — `quality` et `e2e` en 4 shards (un worker par
  machine) ; `regression-gates` agrège et reste le verdict de la garde. Cible ~8 min.
- Garde `ship-pr.mjs` : message explicite et commande exacte quand la branche est en retard sur main.
- Contrat (AGENTS, CLAUDE) : livraison de bout en bout sans demander, sans bouton de validation
  ni offre d'Auto-fix. ADR CI amendé.

## [Admin — Latences : statistiques et évolutions en tête de page] — 2026-11-02

- Demande d'Ulrich : page Latences AVA interne & PostHog illisible ; voir d'abord les
  statistiques, leur évolution dans le temps, par étape (STT, RAG, LLM, TTS, vidéo) et par
  service, avec des filtres de période.
- Nouveau bloc en tête, juste sous la période et les filtres : une tuile par étape (médiane,
  p95, nombre de mesures, couverture, tendance moitié récente / moitié ancienne, mini-courbe),
  courbes d'évolution par étape (p50 ou p95, étapes activables), barres empilées « où passe le
  temps d'attente », comparaison des services (étape × service STT/TTS/vidéo, modèle LLM,
  personnage ou navigateur, avec tableau) et évolution par service (cinq plus utilisés + « Autres »).
  Points par heure, 6 h, jour ou semaine selon la période.
- Lecture seule : calcul côté navigateur (`latencyAnalytics`) sur les tours `voice_turn_completed`
  déjà stockés dans `voice_turn_events`. Aucune collecte, table, Edge Function ni appel PostHog
  modifié. La lecture des tours se fait par pages de 1 000 (au plus 20 000, signalé au-delà) au
  lieu d'une seule requête plafonnée à 1 000 lignes.
- Les périodes 24 h / 7 j / 30 j se rechargent dès le clic ; la période personnalisée attend
  « Appliquer ». Tendances PostHog, canary, tours lents et chronologie V2 sont conservés, placés
  en dessous.
- Vérifié : tests unitaires des calculs, tests de l'onglet, rendu de la prévisualisation locale
  (desktop et mobile). Non vérifié sur données réelles Lovable.

## [Admin — Cinématiques : capsules rangées par fonction] — 2026-11-02

- Retour d'Ulrich sur #148 : miniatures trop petites, boutons et labels mélangés.
- Miniature agrandie (320 px, 384 px sur grand écran). Liens Gumlet et Notion et date de
  synchronisation regroupés sous la vidéo.
- À droite, par fonction : titre et actions (Analyser, Éditer) ; champs étiquetés Type,
  Priorité, Nature, Personnages, Média ; Thèmes (déclencheurs) ; Contexte, Description et
  Description IA en liste à deux colonnes. « Média disponible » n'est plus un badge rouge
  (point vert) ; seul « Absent » reste en alerte. Mode édition inchangé.
- Vérifié en local sur les vraies cinématiques (lecture seule).

## [Admin — Cinématiques : miniature et lecteur intégré] — 2026-11-02

- Demande d'Ulrich : voir chaque cinématique directement dans l'onglet Cinématiques.
- Chaque capsule (toujours horizontale) affiche à gauche la miniature Gumlet 16:9, dérivée
  de l'URL déjà stockée (`resolveGumletThumbnailUrl` → `thumbnail-1-0.png`, publique, sans clé
  ni Edge Function). Un clic lance un petit lecteur avec contrôles (hls.js, HLS natif en
  repli) ; une seule vidéo joue à la fois, la croix rend la miniature. Sans média : vignette vide.
- Composant admin séparé (`CinematicPreview`), `GumletVideoPlayer` côté joueur inchangé.
- Vérifié en local : miniatures et lecture de deux vraies cinématiques, passage d'une vidéo à
  l'autre. Limite : miniature par défaut de Gumlet ; vidéos d'une autre collection Gumlet sans
  miniature (vignette vide).

## [Avatars streaming — Anam : accueil synchronisé et jeu posé] — 2026-11-02

- Retour d'Ulrich (Max sur Anam) : accueil désynchronisé ; premier mot ou première phrase
  « hurlés » puis voix plus calme, avec `[distressed]` comme avec `[sad]`, expressivité 0,2.
- Accueil : `stream()` du SDK se résout dès l'arrivée des pistes WebRTC, avant `SESSION_READY` et
  avant la première image décodée ; l'accueil partait donc sur un flux pas encore calé. La
  première réplique attend désormais `SESSION_READY` et la première image affichée
  (`requestVideoFrameCallback`, sinon `loadeddata`), au plus 5 s, puis 1 s de stabilisation.
  Une seule fois par session ; diagnostic `warm_up` (durée, borne atteinte ou non).
- Jeu : la balise de jeu n'est plus écrite en tête du texte. Une voix expressive la jouait
  aussi, très fort au début de la réplique. Elle part en Director Note cue par le canal de données
  (`sendDirectorNoteCue(tag, { atSeconds: 0 })`), lue par le visage seul pour toute la réplique ;
  la voix garde son débit. Échec d'envoi : réplique dite sans balise. Aides admin mises à jour.
- Tests Anam : texte nu + cue, cue en échec, attente de l'accueil (une fois), borne atteinte.
  À valider en recette par Ulrich (synchro de l'accueil, absence de cassure dans la réplique).

## [Avatars streaming — Anam : retrait de la répétition, vidéo affichée une seule fois] — 2026-11-02

- Recette d'Ulrich après #147 (répétition muette avant l'accueil) : régression. Allers-retours
  entre portrait et vidéo, Max dit deux phrases différentes (la répétition était audible),
  désynchro inchangée. #147 est annulée (`git revert`) : retour au comportement de #146.
- Cause probable : la fin de parole d'Anam arrive avant que le son ait fini de jouer, et le son
  était rétabli trop tôt. L'enchaînement « prêt → préparation → prêt » faisait alterner photo et
  vidéo.
- Nouveau : état `warming` émis par Anam dès la connexion, à la place de `ready`. L'écran reste
  sur le portrait avec « Connexion vidéo… » jusqu'à la fin de l'attente d'avant l'accueil, puis
  passe à `ready` une seule fois, juste avant la première réplique. Une fois affichée, la vidéo
  n'est plus masquée par un court blocage (`waiting`/`stalled`) ; elle ne l'est que si le flux
  est perdu.
- Désynchro de la première réplique (image 1 à 2 s en avance) : non résolue, comme après #146.

## [Avatars streaming — Anam : flux stable avant l'accueil] — 2026-11-02

- Recette d'Ulrich après #145 : plus de déraillement de jeu, mais la première réplique de Max
  reste désynchronisée, et les deux ou trois suivantes sont saccadées le temps que la vidéo se
  stabilise.
- Tampon de lecture : `jitterBufferTarget` de 400 ms sur chaque récepteur WebRTC (audio et
  vidéo) dès la connexion. Sans lui, les tampons partent au minimum, se vident, puis grossissent
  pendant les premières répliques. Navigateur sans cette propriété : rien ne change.
- Accueil : après `SESSION_READY` et la première image, Ava lit les statistiques WebRTC toutes
  les 250 ms. Elle attend 6 mesures stables de suite (≥ 20 images/s décodées, aucun gel, audio
  reçu), au plus 10 s au total, puis 0,5 s. Le SDK garde sa connexion privée : elle est lue
  défensivement (`streamingClient.getPeerConnection`) ; si elle est absente, l'attente fixe
  s'applique. Le diagnostic `warm_up` donne aussi `steadyStream` et `videoFps`.
- À valider en recette par Ulrich : synchro de la première réplique, fluidité des suivantes.

## [Avatars streaming — cadrage LemonSlice] — 2026-11-02

- Recette AV3 : la vidéo LemonSlice apparaissait très zoomée (front et yeux seulement). L'API ne
  produit que `2x3`, `9x16` ou `1x1` ; l'écran de conversation la recadrait en `object-cover` sur un
  écran large. Le fournisseur LemonSlice déclare désormais `videoFit: "contain"` : vidéo et image
  figée affichées en entier. HeyGen, Tavus et Anam ne déclarent rien et restent en `cover`.
- Déploiement AV3 : Lovable a redéployé `streaming-avatar-session` et corrigé quatre erreurs de type
  Deno sans effet à l'exécution (main `f8e08d4`).

## [Avatars streaming AV3 — LemonSlice en mode audio] — 2026-11-02

- LemonSlice devient sélectionnable (`heygen | tavus | anam | lemonslice`). D1 (Ulrich) : salle
  Daily privée créée par l'Edge Function. Ava garde micro, STT, LLM et la voix de ses
  personnages : chaque réplique est synthétisée par le TTS actuel (`generateSpeech`, voix du
  personnage), décodée, convertie en PCM16 mono 16 ou 24 kHz, envoyée en morceaux de 100 ms sur le
  WebSocket LemonSlice (`audio`, `audio_end`, `interrupt`, `heartbeat`, `terminate`) ; fin de
  réplique sur `playback_finished` reçu après `audio_end`. Vidéo et son reviennent par la salle
  Daily, rejointe en réception seule : rien n'est joué deux fois, aucun micro publié.
- Edge Function : salle `ava-ls-<session>` privée, jetons Daily (LemonSlice publie, navigateur
  `canSend: false`), `POST /api/liveai/sessions` avec `LEMONSLICE_API_KEY`, corps construit par
  `buildLemonSliceSessionRequest` (liste blanche, `websocket-daily` forcé, champs non lus par le
  modèle non envoyés). Fin : `terminate` + suppression de la salle. Action `control` (propriété
  vérifiée, quota `streaming-avatar-status`) : `reset-idle-timeout` pendant que le joueur parle,
  `listen` sur CWM-1. Statut `configured.lemonslice` (deux secrets), sonde admin LemonSlice et
  Daily. Adresse WebSocket, URL de salle et jetons jamais journalisés.
- Réglages (même JSON, anciens réglages relus sans perte) : agent ou image, modèle, attitudes en
  parlant (abattue) et au repos (fermée), délais, fréquence, format, recadrage, hochement CWM-1,
  durée de salle. Admin : carte LemonSlice « Essentiel » + « Avancé ».
- Contrainte `streaming_avatar_provider` : appliquée par Lovable pendant le lot (main `4970ba5`),
  relue en base (`anam` et `lemonslice` acceptés). Aucune nouvelle migration en AV3.
- Tests : corps de session, contrôle et salle Daily (10), réglages (2), pont audio (8), cycle de vie
  avec salle, WebSocket et TTS simulés (10), registre.

## [Avatars streaming AV2 — Anam en mode texte] — 2026-11-02

- Anam devient sélectionnable (`heygen | tavus | anam` ; LemonSlice reste connu, refusé). SDK
  `@anam-ai/js-sdk` 4.29.1 (publié le 19 octobre 2026), version exacte. Fournisseur
  `providers/anam.ts` : jeton de session de l'Edge Function, `createClient` avec
  `disableInputAudio` (aucun micro demandé ni publié), une `createTalkMessageStream` par réplique,
  début et fin de parole lus sur les transcriptions du persona (`endOfSpeech`), interruption par
  `interruptPersona()`, échec de remise (`MESSAGE_DELIVERY_FAILED`) et fermeture de connexion
  rejetées avant la parole pour garder le repli TTS.
- Edge Function : `POST /v1/auth/session-token` avec `ANAM_API_KEY`, corps construit par
  `buildAnamSessionTokenRequest` (liste blanche, UUID, bornes) ; forcés : `llmId:
  "CUSTOMER_CLIENT_V1"`, `skipGreeting: true`, `maxSessions: 1`, jeton 300 s. Anam ne renvoie pas
  d'identifiant de session : Ava lie un identifiant aléatoire pour le contrôle de propriété.
  Statut `configured.anam`, sonde admin, action `check` (jeton émis puis abandonné).
- Réglages (même JSON, normalisation tolérante, anciens réglages relus sans perte) : avatar,
  modèle Cara, voix Anam (D2a), langue, durée ; Director Notes personnalisées par défaut (attitude
  abattue en parlant, fermée au repos, « Never smile »), expressivité 0,4 ; balise `[sad]` en tête
  de chaque réplique, retirée des transcriptions ; `voiceGenerationOptions` par moteur (champs lus
  seulement) ; qualité vidéo, région, rétention Anam désactivée par défaut.
- Admin : carte Anam, « Essentiel » + « Avancé », bouton « Vérifier ».
- **Migration (décision d'Ulrich, 2 novembre) :** `20261102120000_streaming_avatar_provider_anam.sql`
  élargit seulement la contrainte `sessions.streaming_avatar_provider` à `anam` et `lemonslice`.
  Sans elle, une session Anam ne peut pas être créée : ne pas sélectionner Anam avant son
  application par Lovable.
- Tests : corps de session Anam (7), réglages (2), cycle de vie avec SDK simulé (8), registre.

## [Avatar Tavus — émotion d'écoute distincte] — 2026-11-01

- Recette 3 : moins de sourire, mais « Tristesse » tenue en écoute donne un air de chien battu,
  qui appelle la pitié. Deux réglages admin : « Émotion en parlant » (défaut Tristesse, balise
  `dejected`) et « Émotion en écoutant » (défaut Neutre : fermé, impassible).
- Voix : Tavus prononce le français « à l'anglaise » avec sa voix par défaut. Le PAL accepte
  `layers.tts` ElevenLabs (`tts_engine`, `external_voice_id`, `api_key`, `tts_model_name`) :
  réglage côté Tavus, sans code. Envoyer l'audio d'Ava (echo `modality: audio`) reste une option
  plus lourde.

## [Avatars streaming AV1 — socle multi-fournisseurs, réglages HeyGen et Tavus] — 2026-11-02

- Socle : module pur partagé `supabase/functions/_shared/streamingAvatarRequest.ts` (Edge Function
  et client) ; fournisseurs connus `heygen | tavus | anam | lemonslice`, seuls HeyGen et Tavus
  sélectionnables. Liste blanche et bornes par champ : aucune valeur client n'est transmise telle
  quelle. Même JSON `ava_streaming_avatar_settings`, normalisation tolérante (Tavus
  `language: "French"` relu en `languages: ["fr"]`, valeur inconnue ou hors bornes → défaut).
  Aucune migration, aucun secret.
- HeyGen : qualité « très haute », encodage H264/VP8, durée maximale de session, réglages de voix
  par moteur (ElevenLabs, Fish, Cartesia ; seuls les champs lus par le modèle partent ; v3,
  v3 conversationnel et v4 Turbo ne reçoivent que la stabilité). Posture d'écoute
  (`avatar.start_listening`/`stop_listening`) pendant que le joueur parle ; le micro n'est jamais
  publié. `avatar.interrupt` inchangé.
- Tavus : `properties.languages` remplace `language` (déprécié), délais de fermeture réglables,
  sous-titres, fond vert et politique UE optionnels, `conversation.interrupt` isolé dans
  `protocolCommands`. Bouton admin « Vérifier » : conversation `test_mode` (aucune salle, le PAL ne
  rejoint pas), voix du PAL affichée en lecture seule (D3 non tranchée).
- Admin : blocs « Essentiel » et « Avancé » repliable par fournisseur, bornes et aide d'une ligne,
  champs non lus par le modèle désactivés.
- Tests : `streamingAvatarRequest.test.ts` (17), `settings.test.ts` (5), commandes interrupt et
  écoute. Deno absent du poste : Edge Function non vérifiée par `deno check`. Déploiement Lovable
  et recette humaine (HeyGen + Tavus sandbox, réglage avancé, interruption) à faire.
- Plan : `docs/plan_avatar_streaming_multi_fournisseurs.md` (« Exécution AV1 ») ; suite :
  `docs/prompt_reprise_avatar_streaming_lot_av2.md` (Anam en mode texte).

## [Avatar Tavus — émotion tenue pendant l'écoute] — 2026-11-01

- Recette 2 : nos consignes atteignent Tavus (le visage change en parlant), mais pendant l'écoute
  il revient à une attitude d'assistant aimable. `set_emotion` est maintenant renvoyé à la fin de
  chaque réplique (la balise Echo ne vaut que pour la ligne) et toutes les 5 s tant qu'il écoute.
- Limite connue : l'attitude d'écoute vient surtout du Face ; un Face créé depuis une photo
  invente une écoute « assistant ». Levier fort : Face entraîné sur une vidéo dont les 30 s
  d'écoute sont jouées abattues.

## [Avatar Tavus — balise d'émotion sur chaque réplique] — 2026-11-01

- Recette : Max accueillait encore en souriant malgré `set_emotion`. La doc Tavus Echo impose une
  balise dans chaque texte : sans elle, le visage choisit sa propre émotion par réplique.
- Chaque `conversation.echo` commence désormais par `<emotion value="dejected"/>` (mappé depuis le
  réglage admin : sadness → dejected, fear → scared, etc.). Les transcriptions renvoyées par
  Tavus sont nettoyées de la balise avant la comparaison au texte attendu.
- `set_emotion` part aussi juste après l'entrée dans la salle, avant que le flux soit prêt, pour
  que l'accueil ne commence pas sur le sourire par défaut.

## [Avatar Tavus — visage abattu, jamais souriant] — 2026-11-01

- Tavus : le navigateur envoie `conversation.set_emotion` dès que le flux est prêt, puis avant
  chaque réplique (robuste à une reconnexion). Le visage garde l'émotion en écoutant et en
  parlant. Défaut « sadness » pour tous les personnages : Max est au fond du trou, aucun sourire
  commercial. Réglable dans Admin → Avatar streaming → Tavus (« Émotion du visage »).
- Les réglages déjà enregistrés sans émotion reçoivent « sadness » à la normalisation ; aucune
  migration, aucune Edge Function modifiée.
- Limite : effet seulement sur un Face Phoenix-4 ou 4.5 (Pro). HeyGen LiveAvatar n'expose aucun
  paramètre d'émotion faciale documenté ; le sourire y dépend du choix de l'avatar.

## [Sélection vidéos, lot 5 — lecture et mémoire] — 2026-11-01

- Étape 0 mesurée avant le code : 84 tours `optimized_v3` des 30 derniers jours, prompt
  système p95 10 113 (Emma) et 10 496 (Max) caractères pour une limite de 11 000 moins
  l'historique ; noyau statique ≈ 4 400. Le contexte post-vidéo était ajouté **après** les
  souvenirs RAG, qui épuisent parfois le budget (`budget_contexte_epuise`). Catalogue : Contexte
  jusqu'à 600 caractères (« mauvaise conscience »), Description IA 201 à 299, Description vide.
- Contexte post-vidéo : Contexte entier (coupe au mot au-delà de 650, jamais au milieu d'un mot)
  suivi de « Ce que la vidéo montrait : » (Description, sinon Description IA, 300 caractères) ;
  plafond de section 1 000 (500 avant) dans les quatre variantes du prompt personnage.
- Mémoire des vidéos vues : liste ordonnée de la page de jeu (id, titre, ce qu'elle montre, tour,
  vue en partie) ; les trois dernières forment un bloc identique transmis au GM (« VIDÉOS DÉJÀ
  VUES PAR LE JOUEUR ») et au personnage (750 caractères au plus, exempté de dédoublonnage pour
  rester identique). Vidéo « Ignorée » ou jamais montrée : hors mémoire ; « Passée » en cours de
  lecture : gardée, marquée « passée avant la fin ».
- `optimized_v3` : contexte post-vidéo et vidéos vues passent avant les souvenirs
  complémentaires, qui cèdent la place quand le contexte est plein ; limite globale inchangée.
- Persistance : aucune table ni migration ; les événements `cinematic_*` restent dans
  `experience_events` (lecture admin seulement), la reprise de session repart sans mémoire vidéo.
- Module `src/services/watchedVideoMemory.ts` ; tests `watchedVideoMemory.test.ts` (10), quatre
  cas `maxOptimizedPromptCompiler.test.ts`, deux cas `gameMasterPRD4.videos.test.ts`.
- Constat lot 4 : les 17 vidéos ont une Description IA (201 à 299 caractères), Descriptions
  humaines vides et intactes. Prompt GM publié, filtre, choix au sens, transition, lecteur, voix
  et `describe-video` inchangés ; aucune écriture Notion.
  Plan : [sélection contextuelle](docs/plan_selection_videos_contextuelle.md#lot-5--lecture-et-mémoire) ·
  [prompt lot 6](docs/prompt_reprise_selection_videos_lot_6.md).

## [Sélection vidéos, lot 4 — Description IA automatique] — 2026-11-01

- Faisabilité établie avant le code : `google/gemini-2.5-flash` (OpenRouter, fournisseur Google
  AI Studio) accepte la vidéo en entrée, en base64 seulement (pas d'URL hors YouTube). Gumlet
  ne sert aucun MP4 public (403/401) mais chaque rendu HLS est un MP4 fragmenté unique, lisible
  en entier : les 17 vidéos du catalogue pèsent de 0,12 à 3,5 Mo en 360p (8 à 65 s, image seule).
- Edge Function `describe-video` (admin seulement, `requireAdmin`) : lit l'URL Gumlet dans le
  catalogue (jamais celle de l'appelant), télécharge le rendu 360p, demande à Gemini une
  description objective en français (personnages, lieu, actions, ambiance ; 300 caractères au
  plus, sans interprétation narrative), écrit **uniquement** « Description IA » dans Notion puis
  `video_triggers.ai_description`. Description humaine jamais lue ni écrite ; garde
  `assertOnlyAiDescription` avant chaque écriture ; réponse vide ou vidéo trop lourde (> 12 Mo) :
  rien n'est écrit. Retour : texte, octets, latence, jetons et coût.
- Éditeur vidéo admin : bouton « Analyser » par vidéo, « Analyser les vidéos sans description »
  (Description et Description IA vides ; « Réanalyser » lève seulement la seconde condition),
  confirmation avant le lot ; Description IA affichée en lecture seule.
- Module pur `supabase/functions/_shared/videoDescription.ts` ; tests
  `videoDescription.test.ts` (16) et `describeVideoEndpoint.test.ts` (7 : refus non admin,
  champ unique, URL du catalogue, rien d'écrit sur réponse vide ou vidéo trop lourde).
- GM, filtre d'éligibilité, transition cinématique, lecteur, voix et mains libres inchangés ; la
  Description IA atteint le GM par `formatVideoCandidateLine` (lot 3) dès qu'elle existe.
  Aucune analyse réelle lancée : première analyse sur une vidéo de test par Ulrich en admin.
  Plan : [sélection contextuelle](docs/plan_selection_videos_contextuelle.md) ·
  [prompt lot 5](docs/prompt_reprise_selection_videos_lot_5.md).

## [Sélection vidéos, lot 3b — retouches de recette] — 2026-11-01

- Lecteur vidéo : plus d'infobulle « Video player », pointeur masqué pendant la vidéo
  (réapparaît 1,5 s au mouvement de la souris pour « Passer »).
- Annonce « Une vidéo arrive » en capsule sous les personnages, en haut à gauche, jamais
  par-dessus le texte.
- Voix : un personnage ne s'emporte jamais sur deux répliques de suite (`urgent`, `angry`,
  `accusatory`) ; la seconde est rendue retenue. Cause mesurée : Max en rugosité 3, réplique
  `urgent` par le seul mot « maintenant », puis « La digue cède » en « very ». Rendu seulement :
  états de parole, GM, Notion et rugosité inchangés.

## [Sélection vidéos, lot 3b — transition cinématique] — 2026-11-01

- La réplique du personnage n'est jamais coupée par une vidéo, ni le joueur qui parle :
  machine d'état pure `cinematicTransition` (`idle → pending → fading_out → playing → closing
  → fading_in`). Décision quand personne ne parle : fondu au noir, vidéo, fondu au noir,
  retour en fondu sur le personnage. Décision pendant que le joueur parle (cas de la recette :
  le GM juge la réplique livrée, donc après le son) : son tour est pris normalement, la vidéo
  est annoncée pendant la réplique suivante et jouée à sa fin.
- Écoute tenue de l'annonce au retour (aucun nouveau tour, aucune interruption), signe discret
  « Une séquence arrive… » avec « Ignorer » ; micro mains libres réarmé après la vidéo.
- Fondus en constantes nommées (700 / 400 / 700 / 800 ms). « Passer » garde le même retour.
  Annulation propre : Ignorer, fin de partie, raccrocher, passage de personnage, tour
  abandonné, erreur de lecture native (`onError` du lecteur ; hls.js fatal seulement journalisé).
- Mesures sans nouvelle table : `cinematic_recommended`, `cinematic_played`
  (`decisionToStartMs`, `deferrals`), annulations ; PostHog `prd4_video_announced`,
  `prd4_video_deferred`, `prd4_video_cancelled`.
- GM, règle de choix, filtre d'éligibilité et contrat JSON inchangés.
  Plan : [sélection contextuelle](docs/plan_selection_videos_contextuelle.md) ·
  [prompt lot 4](docs/prompt_reprise_selection_videos_lot_4.md).

## [Sélection vidéos, lot 3b préparé — transition cinématique] — 2026-11-01

- Documentation seule. Recette d'Ulrich en sandbox-ulrich (v11) : choix des vidéos validé ;
  la cinématique arrivait pendant sa réponse. Lot 3b ajouté au plan (réplique jamais coupée,
  écoute suspendue, fondus au noir) et prompt de reprise
  [lot 3b](docs/prompt_reprise_selection_videos_lot_3b.md).

## [Sélection vidéos, lot 3 — choix au sens, pas au mot-clé] — 2026-11-01

- Bloc VIDÉOS DISPONIBLES du GM : chaque candidate porte désormais `contexte` et `description`
  (Description humaine, sinon Description IA), chacun plafonné à 300 caractères sur une ligne.
  Fonction pure `formatVideoCandidateLine` (`src/services/videoCandidateLine.ts`).
- Règle GM du code « choix au sens » : contexte d'abord, puis description, puis thèmes ; un
  thème commun ne suffit plus, un contexte clair suffit ; null si rien ne correspond. Consigne
  finale du message GM alignée. Contrat JSON inchangé ; filtre d'éligibilité du lot 2 intact.
- Prompt GM publié (sandbox-ulrich v7, prod v8, sandbox-julien v9, même texte) lu via Lovable :
  **non publié** ; un « Nouveau brouillon » en admin le régénère depuis le prompt du code —
  [procédure](docs/prompt_gm_publie_regle_videos_lot_3.md).
- Correctif : la ligne « Cinématiques » du constructeur de prompt admin ne dit plus
  « lorsqu'un thème correspond » mais suit le choix au sens.
- `videoTriggerMatcher.ts` supprimé (code mort, logique par mots-clés contraire au lot).
- Bloc vidéos mesuré sur le catalogue réel : pire cas 1 633 → 3 076 caractères (film vu, Max).
  Plan : [sélection contextuelle](docs/plan_selection_videos_contextuelle.md) ·
  [prompt lot 4](docs/prompt_reprise_selection_videos_lot_4.md).

## [Sélection vidéos, lot 2 — filtre d'éligibilité déterministe] — 2026-11-01

- Nouvelle fonction pure `selectEligibleVideos` (`src/services/videoEligibility.ts`) : film vu →
  vidéos transformées seulement ; film pas vu → extraits d'abord, vidéos transformées après
  `MIN_EXTRACTS_BEFORE_CINEMATIC` extraits montrés (ou s'il ne reste aucun extrait éligible) ;
  parcours inconnu → aucun filtre de nature. Personnage en ligne listé, ou `all`/vide/absent.
  Type `intro` et vidéos déjà jouées exclus ; ordre du catalogue conservé.
- Le GM ne reçoit que les candidates éligibles (bloc vidéos et ids acceptés). Le directeur
  refait le contrôle : nouveau motif de blocage `ineligible` via `eligibleVideoIds`.
- Nouveau réglage vidéo `MIN_EXTRACTS_BEFORE_CINEMATIC` (défaut 2), éditable dans l'éditeur
  vidéo admin. Extraits montrés comptés depuis les vidéos réellement jouées de la session.
- Aucun prompt GM, contrat JSON ni Description modifié (lot 3). Migration du lot 1 vérifiée
  appliquée via Lovable ; Nature et Personnages déjà renseignés sur les 15 vidéos.
  Plan : [sélection contextuelle](docs/plan_selection_videos_contextuelle.md) ·
  [prompt lot 3](docs/prompt_reprise_selection_videos_lot_3.md).

## [Sélection vidéos, lot 1 — Nature, Personnages et Description IA synchronisés] — 2026-11-01

- Migration additive `video_triggers` : `nature`, `characters` (text[]), `ai_description`,
  nullables, sans réécriture de données.
- `sync-notion` mappe les champs Notion « 🎬 Vidéos AVA » : Nature (Extrait du film → `extract`,
  vide ou inconnu → `transformed`), Personnages (Léo → `leo`, « Tous » ou vide → `['all']`),
  Description IA → `ai_description`. Si la migration n'est pas encore appliquée, la
  synchronisation continue sur les colonnes historiques (`video_metadata_synced: false`).
- `VideoTriggerRow` et types Supabase étendus ; lecture tolérante avant/après migration.
  Éditeur admin : Nature et Personnages en lecture seule.
- Aucun changement de sélection ni de comportement en partie : le GM lit les mêmes champs.
  Plan : [sélection contextuelle des vidéos](docs/plan_selection_videos_contextuelle.md) ·
  [prompt lot 2](docs/prompt_reprise_selection_videos_lot_2.md).

## [G1.3c — fin de parole à 900 ms en sandbox] — 2026-10-31

- Décision d'Ulrich : `VOICE_HANDS_FREE.endOfSpeechMs` de `sandbox-ulrich` passe de 2 000 à
  900 ms (valeur de la production). Jusqu'à 1,1 s de silence en moins avant chaque réponse ;
  phrases hésitantes toujours +700 ms. Réglage seul, aucun code ; production inchangée.

## [G1.3 — passage à Emma : accord du MJ préservé, pause jamais répétée] — 2026-10-31

- Recette d'Ulrich (session `e6918bd8…`, sandbox, Max, 10 tours) : passage à Emma impossible
  et Max qui répète. Cause : le MJ a validé l'accord aux tours 6 et 7 (« Je passe Emma »),
  mais la réplique n'était pas reconnue comme offre à préparer, et une offre non préparée
  était révoquée (aucun bouton). Puis préparation refusée trois fois → même pause en boucle.
- `needsHandoffPreparation` reconnaît « je (te) passe Emma/Max », « je vais passer Emma »,
  « je (lui) transmets / passe l'appel, la ligne, le téléphone ».
- Un accord validé par le MJ sur le reçu entendu, sans préparation préalable, passe par la
  même préparation (disponibilité, garde du directeur) au lieu d'être révoqué ; clic du joueur
  inchangé.
- Jamais deux pauses de transfert de suite : la réplique suivante garde les mots du
  personnage, sans la promesse de passage.
- G1.2 vérifié : construction du prompt 25–58 ms (avant 0,77–0,96 s), un `prd4_chat` par tour,
  premier son hors passage 3,2–4,7 s. Décisions de latence présentées à Ulrich, non prises.

## [G1.2 — recette gravité et latence : prompt ~0,8 s plus rapide, registre tenu] — 2026-10-31

- Recette d'Ulrich (session `4671a23a…`, sandbox, Max → Emma, 10 tours) : aucune trivialité ni
  légèreté, aucune relance LLM (sauvetage local sur 5 tours), premier son 4,1–4,8 s hors
  passage. Attente évitable nommée par les spans : construction du prompt 0,77–0,96 s à chaque
  tour.
- Compilateur `optimized_v3` : la déduplication analyse chaque texte une seule fois (cache
  borné) au lieu de le réanalyser à chaque comparaison. Même prompt ; 175 → 5–11 ms en Node.
- Phrases scriptées en cours d'appel (pause de transfert retenu, reprises, retour, rappel) :
  elles suivent le « tu » quand le personnage tutoie déjà le joueur ; premier contact inchangé.

## [G1 — gravité des personnages, « Ava », relance LLM évitée] — 2026-10-31

- Diagnostic G1.0 (session `d00687ba…`, sandbox) : « Eva » est la prononciation ElevenLabs v4
  Turbo (STT et texte LLM disent « Ava ») ; trivialités dues à l'accroche R1 « détail concret » ;
  décroché léger d'Emma dû à son ton de base `warm` (`[warmly]` en v4) ; écart fin LLM → TTS
  = seconde requête LLM complète (relance de récupération) sur 3 tours sur 6.
- Gravité côté texte : `GRAVITY_INVARIANT` dans le bloc d'identité non tronquable (toutes
  variantes) ; accroche réécrite vers un fil du drame, jamais un détail du décor ; garde locale
  `enforceGravity` (sans LLM) qui retire les phrases triviales ou légères, jamais la première.
- Gravité côté voix : Max et Emma ne partent plus en `warm`, `sarcastic` ni `neutral` par défaut
  (remap vers `fragile`/`tense`) ; base d'Emma `fragile` ; instruction « grave » préfixée
  (Inworld) ; balises v4 sans `[warmly]` ni `[sarcastic]`. Ateliers explicites et Gradium inchangés.
  Décroché d'Emma « Bonjour. » remplacé par « … Je vous écoute. ».
- « Ava » : graphie phonétique `Ahva` envoyée aux seuls modèles ElevenLabs à balises (v3/v4) ;
  texte affiché, transcription et autres fournisseurs inchangés. À valider à l'oreille.
- Relance : une pensée finale non ponctuée après un arrêt normal est dite en suspension ; une
  réponse batch complète dont seul l'en-tête privé est inutilisable est validée localement
  (`local_salvage`) au lieu d'un second appel LLM.
- Télémétrie : spans client `character_*` (RAG, lectures de contexte, construction du prompt,
  tentative, raison de relance, sauvetage local, garde de gravité, préparation de passage).
- Correctif L1 (lecture progressive ElevenLabs) : si la lecture se termine avant que la
  requête échoue (tampon vide), `finished` restait suspendu pour toujours et le tour ne finissait
  jamais. L'échec rejette désormais toujours la génération. Cause de l'E2E « un accord généré mais
  non joué » instable sur main (2/8 sous charge) et systématique en CI sur cette branche.
- Non changés sans accord : `endOfSpeechMs` sandbox (2 000 ms), streaming LLM, modèle de Max.

## [Recette L1.3 — prompt G1 : gravité, Ava, latence réelle] — 2026-10-31

- Recette d'Ulrich : latence ressentie inchangée. Mesure de la session : texte → son
  0,43–0,56 s (L1 tient), mais 5,4–10,2 s de fin de tour à son, dû à l'écart fin LLM → TTS
  (2,6–5,9 s, un tour sur deux), à la préparation du contexte et au LLM de Max.
- Constats de jeu : Max part dans des trivialités, Emma décroche sur un ton léger, Emma dit
  « Eva » (absent des sources RAG/storyworld/règles/réglages).
- `docs/prompt_reprise_gravite_ava_latence_lot_g1.md` ; il remplace le prompt L2.

## [L1 — ElevenLabs réactif : lecture progressive et v4 Turbo] — 2026-10-31

- Mesure L1.0 (télémétrie réelle sandbox) : l'écart ElevenLabs/Gradium (~4 s, premier son
  8,4 s contre 4,4 s depuis la décision de tour) venait entièrement de l'attente du MP3
  complet ; le premier octet arrivait en ~0,9 s. Comparatif v4 / v4 Turbo / v3 Conversational /
  Flash v2.5 dans `docs/plan_latence_elevenlabs_et_relance_2026-10-31.md`.
- Lecture progressive ElevenLabs (`elevenLabsStreamPlayer.ts`) : le flux MP3 relayé par
  `proxy-tts` alimente une MediaSource (ManagedMediaSource sur iOS) au fil des octets, via
  `createStreamingPlayback` et la file TTS. Avant tout son, un échec bascule sur le MP3 reçu
  (ou une requête REST si rien n'est arrivé, sauf erreur client 4xx) ; après, la coupure est
  signalée sans rejouer. `cancel()` coupe requête et audio (barge-in). Atelier, phrase
  d'ouverture en cache et formats non MP3 gardent le chemin blob. Aucun changement Edge.
- Mesure réelle (même réplique, navigateur, `proxy-tts` sandbox) : premier son v4 Turbo
  0,66 s (MP3 complet à 2,5 s), v4 0,98 s (au lieu de 4,5 s).
- Défaut expressif ElevenLabs (préréglage « Expressif » et atelier) : `eleven_v4_turbo`,
  choisi à l'oreille par Ulrich. Le réglage enregistré en sandbox reste à basculer dans
  TTS Config.
- Télémétrie : transport `http_stream` pour le flux ElevenLabs (`audio_latencies`, services).
- Constats hors lot : `VOICE_INCREMENTAL_OUTPUT` est `false` en sandbox (`true` en prod) ;
  ~1 tour sur 5 perd 2–3,6 s entre la fin du LLM et l'envoi au TTS, tous fournisseurs.

## [Gouvernance — base Caractères Notion en lecture seule] — 2026-10-31

- Interdiction formelle d'Ulrich inscrite dans `AGENTS.md` et `CLAUDE.md` : aucune
  modification de la base Caractères AVA (champs, contenu RAG, pages personnages) depuis
  ce dépôt sans demande explicite ; seules les tâches Notion sont mises à jour d'ici.

## [R1 — relance conversationnelle : deux à trois phrases et une accroche] — 2026-10-31

- Répliques de Max/Emma : deux à trois phrases parlées, ~60–70 mots (au lieu de 45 mots
  maximum). Règle partagée `RESPONSE_HOOK_RULE` dans les quatre variantes de prompt :
  livrer d'abord le contenu, puis laisser une accroche (détail concret non expliqué,
  réaction, fil ouvert), appuyée sur la fiche, sans inventer et sans question réflexe.
- Contrat de flux : limite `min(70, (budget − 70) / 3)` mots ; la pensée ne reste ouverte
  qu'après le contenu ; fragments et suspensions (A1) conservés.
- `LLM_MAX_TOKENS` des personnages borné à [360, 480], défaut 360 : les 220 enregistrés
  en sandbox et prod sont relevés à la lecture, sans écriture DB. Curseur admin aligné.
- `optimized_v3` : une section réduite à « … » n'est plus ajoutée avec son titre (dépassement
  du budget de contexte d'environ 30 caractères quand il était presque épuisé).
- Preuve sandbox (Max, 5 tours isolés, un tirage) : 35 → 50 mots en moyenne, aucune fin par
  question. Des exemples concrets étaient recopiés (4/5) : remplacés par des gabarits.
- Constat : `responseStyle` (Max Prompt Control) n'est pas injecté dans le prompt live ;
  défaut réécrit pour rester cohérent. Proposition Notion pour la fiche de Max dans
  `docs/plan_latence_elevenlabs_et_relance_2026-10-31.md`, non appliquée.
- Effet attendu : réplique ~50 % plus longue, donc attente ElevenLabs plus longue tant que
  le lot L1 (lecture progressive) n'est pas fait.

## [AP4-quater 3/3 — textes d'essai parlés, variations poussées] — 2026-10-31

- Passages P1/P2/P3 réécrits comme de la parole : phrases brisées, vraies hésitations
  (« je… je l'ai poussé »), répétitions de mots (« une cellule… une cellule »), moins
  littéraire. Mêmes faits. `performedText` n'ajoute plus de tics sur une phrase qui en a déjà.
- Réglages de l'atelier poussés (intentions « manuel » seulement) : Gradium `temp` +0,07 par niveau
  (plafond 0,9) et pauses longues +0,5 ; ElevenLabs stabilité −0,1 et style +0,08 par niveau ;
  Fish `topP` relevé avec l'intensité comme `temperature`. Le jeu garde ses plafonds.
- Gradium transformait « … » en virgule (`prepareTextForGradium`) : les hésitations du texte
  étaient effacées. Option `keepEllipses`, activée seulement pour les intentions de l'atelier ;
  le jeu garde son nettoyage. Découvert par l'E2E de la PR (texte Gradium ≠ texte Inworld).
- À valider à l'oreille : retour d'Ulrich du 31 octobre (« mieux, pas encore assez cassé »).

## [AP4-quater — fournisseurs qui échouent, voix lentes (en cours)] — 2026-10-30

- Délai réseau par requête (`timeoutMs`) : l'atelier passe 60 s, le jeu garde 12 s.
  Cause du « tts_gradium_blob timed out after 12000ms » : 10–12 s mesurés pour un
  passage de 500 caractères. Inworld (7–9 s) concerné par le même mécanisme,
  non rejoué : à vérifier à l'écoute.
- Erreur ElevenLabs : le message du fournisseur est ajouté au code (200 car. max).
- Intentions de l'atelier : plus de ralentissement 0,88 ; Fish et Inworld ne sont
  jamais ralentis hors mapping du jeu ; température Fish/Inworld relevée avec
  l'intensité (+0,12 par niveau), visible dans le plan de carte Fish.
- `proxy-tts` : action admin `list_models` (ids des modèles TTS du compte, sans clé) et
  `fetchElevenLabsAccountModels()` ; utilisable seulement après déploiement Lovable.
- Atelier : texte joué avec ruptures de rythme (`performedText`) — pour les intentions à pauses
  longues, virgules en « … », premier mot répété (« Je… je »), arrêt en milieu de phrase à
  l'intensité 2 ; pauses courtes : virgules retirées. Atelier seulement, déterministe.
- ElevenLabs « 400 unsupported_model » persistant : cause = Edge Function `proxy-tts`
  déployée obsolète (log `lat=0` d'avant #116, alors que le code omet le paramètre pour v4).
  Redéployée par Lovable depuis `90cf653` ; à confirmer par une génération (`lat=omitted`).
- Non fait : preuve du déploiement `proxy-tts` et liste des modèles ElevenLabs
  (pas de clé, pas de logs via le MCP), diagnostic Inworld, A/B à noter.

## [AP4-ter — ElevenLabs fonctionnel et modèle expressif par défaut] — 2026-10-30

- Bug « ElevenLabs TTS error: 400 (unsupported_model) » : `proxy-tts` envoyait
  toujours `optimize_streaming_latency` (déprécié, refusé par v3/v4) et le
  contexte `previous_text` / `next_text`. Une table de capacités par modèle
  (`supabase/functions/_shared/elevenLabsModels.ts`, partagée avec le client)
  n’envoie ces paramètres que là où ils sont acceptés et coupe le texte à la
  limite du modèle. Cause confirmée par la doc ElevenLabs, **pas** par les logs
  ni par un appel réel (non accessibles à l’agent) : la recette reste humaine.
- TTS Config : modèles actuels (v4, v4 Turbo, v3, v3 Conversational,
  Multilingual v2, Flash v2.5) ; Turbo v2 / v2.5 dépréciés lus comme Flash v2.5
  (réglage stocké, base et serveur) ; presets « Rapide » / « Temps réel » sur
  Flash, « Expressif » sur v4 ; curseur de latence remplacé par une note pour
  v3 / v4.
- Modèle expressif par défaut de l’atelier : `eleven_v4` (choix d’Ulrich). Le
  modèle du jeu ne change que par un enregistrement explicite de TTS Config.
- Balises d’émotion appliquées à tous les modèles qui les supportent (v3, v4,
  v4 Turbo, v3 Conversational), pas seulement `eleven_v3`.

## [AP4-bis — voix des personnages par fournisseur et atelier compact] — 2026-10-30

- Technique → Configuration TTS : nouveau panneau « Voix des personnages par
  fournisseur », seul endroit où saisir les Voice ID des 4 personnages pour
  les 5 fournisseurs (`ava_tts_character_voices`, `admin_settings` par
  environnement, sans migration). Préremplissage avec les voix déjà utilisées
  par le jeu, ID invalides refusés, relecture après écriture.
- À l’enregistrement, la voix du jeu (`tts_voice_id`) ne change que pour les
  personnages dont le fournisseur choisi a un ID différent.
- Réglages des personnages : plus de saisie du Voice ID ; l’ID du fournisseur
  choisi est repris en lecture seule, avec lien vers TTS Config s’il manque et
  avertissement s’il diffère de la voix du jeu.
- Atelier de parole : voix de Max reprise du catalogue pour chaque
  fournisseur ; « Même texte, autre émotion » / « Autre texte » après
  l’enregistrement et « Recommencer un test » à chaque étape ; intentions,
  fournisseurs et cartes sur 2–3 colonnes en desktop, 390 px conservé.
- Carte Gradium honnête : aucun réglage d’émotion chez Gradium, `cfg_coef`
  déclaré déprécié et ignoré. Options Gradium présentées, aucune codée.
- Tests unitaires (catalogue, panneau, réglages des personnages, atelier) et
  E2E étendu (voix du catalogue, colonnes desktop, nouveau test sans changer
  d’onglet, 390 px).
  [Plan](docs/plan_lot_b_rendu_vocal.md#exécution-ap4-bis--30-octobre-2026),
  [prompt AP5](docs/prompt_reprise_atelier_parole_lot_ap5.md) remplacé par la
  comparaison avec les voix custom de Max, non lancé.

## [AP4 — atelier de parole par intention de jeu] — 2026-10-30

- Étape 0 validée par Ulrich sans correction : trois passages de Max
  (présent, souvenir J−2 de l’hôtel, Emma), dix intentions avec explication
  et recette neutre, tableau de ce que chaque fournisseur applique ou ignore.
- Expérience → Atelier de parole : texte à jouer → émotion → fournisseurs →
  cartes côte à côte. Chaque carte montre la recette, les paramètres appliqués
  par l’adaptateur et les leviers ignorés ; une génération par clic, rejeu sans
  appel, échec réel affiché, fournisseur sans voix signalé indisponible.
- Note de 1 à 5 par carte écoutée, « ce qui est off » obligatoire sous 5.
  Tableau intention × fournisseur (moyenne, nombre d’essais), export CSV/JSON.
  Aucun juge LLM ; une note n’applique rien au jeu.
- Voix d’atelier par fournisseur pour Max, enregistrée avec l’essai, sans
  toucher à la voix ni au fournisseur du jeu.
- `speech_workshop_documents` : essais `intentTrials` ajoutés au schéma 1,
  sans migration, même CAS et relecture exacte ; comparaisons AP2 conservées.
- Banc AP2 (réglages bruts, A/B, Emma, transports, mapping, preuves) replié
  sous les options avancées et monté seulement à l’ouverture.
- Tests : table intention → recette par adaptateur, persistance, parcours,
  E2E clavier/390 px. Aucun son réel généré : recette humaine en AP5.
  [Plan](docs/plan_lot_b_rendu_vocal.md#exécution-ap4--30-octobre-2026),
  [prompt AP5](docs/prompt_reprise_atelier_parole_lot_ap5.md), non lancé.

## [AP3 — bilan humain et réorientation par intention de jeu] — 2026-10-30

- Documentation seule, aucun code modifié. Bilan de la séance AP3 : parcours
  compris ; réglages bruts Gradium et répliques sans contexte refusés par Ulrich.
- Plan de l’atelier réorienté : passages de 2–3 phrases longues, liste
  d’intentions de jeu, recette neutre traduite par fournisseur avec paramètres
  visibles, comparaison côte à côte entre fournisseurs notée de 1 à 5.
  Analyse de l’indépendance vis-à-vis du fournisseur (socle `PerformanceIntent`
  existant, limites Gradium/Cartesia en français, avatars vidéo à auditer).
- Prompt autonome AP4 ajouté ; anciens AP4–AP6 décalés en AP6–AP8.

## [AP2 — atelier unique et comparaisons retrouvables] — 2026-10-28

- Toutes les auditions sont réunies dans Expérience → Atelier de parole. TTS
  Config conserve les réglages techniques et un lien ; suppression du banc A3,
  des tests audio indépendants et du sélecteur de buffer déplacé dans l’atelier.
- Parcours en quatre étapes avec une action principale : choisir réplique/état,
  écouter la version actuelle, modifier un réglage/écouter l’essai, noter et
  enregistrer. Références, JSON, Emma, fournisseurs et contrôles experts repliés.
- Comparaisons nommées, hypothèse, snapshots, différence, preuves filtrées,
  appréciations et décision humaine conservées dans `admin_settings`, clé
  `speech_workshop_documents` hors préfixe runtime `ava_`, sans migration.
  Lecture admin/sandbox stricte, CAS complet et relecture exacte avant confirmation ;
  absence, indisponibilité, format inconnu, conflit et relecture distingués.
- Rechargement en brouillon sans audio/activation, références changées signalées,
  export texte/JSON et coût inconnu. Aucun son durable, transcript ou prompt
  intégral ; cache/arrêt/repli REST et gardes WS existants conservés.
- Tests simulés de parcours, persistance, refus d’accès/conflit/readback,
  confidentialité et clavier/mobile. Aucun fournisseur réel, avis humain,
  réglage live, prompt Notion/GM ou publication production modifié.
- [Plan et preuves](docs/plan_lot_b_rendu_vocal.md#exécution-ap2--28-octobre-2026),
  [prompt AP3 autonome](docs/prompt_reprise_atelier_parole_lot_ap3.md), non lancé.
- Accès GitHub dédié hors Trousseau : App privée installée sur le seul dépôt Ava,
  clé dans 1Password Fischers, lanceur local isolant Git/gh et broker App en mémoire.
  Réutilisation documentée, aucun repli personnel ni modification des scripts
  partagés ; 35 tests de livraison, dont compatibilité du format stateless GitHub.
  [Plan d’accès](docs/plan_authentification_github_sans_trousseau.md).
- Session de livraison bornée : un accès initial 1Password pour plusieurs commandes,
  clé/jetons en mémoire, reprise après erreur sans nouvelle autorisation au coffre,
  renouvellement interne du jeton et refus explicite sans repli personnel. 35 tests
  de livraison ; suivi CI espacé à une minute.
- Fixture audio AP2 indépendante du périphérique/politique du runner ; refus de
  lecture explicitement testé sans progression automatique. Chromium, Firefox et
  WebKit conservés ; aucune modification du lecteur audio de production.
- Livraison via la seule CI PR/HEAD puis garde de fusion et vérification arbre/parent ;
  reçu réel dans la PR et Notion après fusion. [Reprise](docs/prompt_reprise_atelier_parole_lot_ap2_livraison.md).

## [AP2 — clarification demandée après AP1] — 2026-10-28

- Retour d’Ulrich : AP1 est techniquement livré mais le parcours est jugé
  incompréhensible et en double avec le banc A3 de TTS Config.
- [Reprise AP2](docs/prompt_reprise_atelier_parole_lot_ap2.md) et plan actualisés :
  retirer le banc d’audition de TTS Config, réunir les auditions dans un seul
  atelier, guider les actions et replier les détails experts avant la persistance.
- Documentation uniquement ; application inchangée, AP2 non lancé. Dernière CI
  code verte : run 40728203944, HEAD af813cc3339e803c9a808cfe8bce96a6427a6c65,
  110 E2E sans retry. Pas de nouvelle campagne complète pour cette clarification.

## [AP1 — Atelier de parole Max] — 2026-10-28

- Expérience → Atelier de parole : cinq familles expliquées, références chargées
  et replis signalés, parcours préparer A/B → écouter → apprécier. Même banc et
  lecteur, accès TTS Config conservé, aucun audio automatique.
- A figée sur les réglages courants, B temporaire avec une variation vocale à
  la fois, diff et paramètres préparés/effectivement envoyés distincts. M1/M2
  d’abord ; état de la fiche choisi explicitement pour chaque cas.
- REST direct selon la sandbox ; WS/pauses A2 séparés, repli visible, cache par
  transport demandé et provenance effective conservée. Mapping absent/inactif
  et rugosité zéro préservés ; tags Gradium fermés.
- Bootstrap de l’atelier en lecture seule, y compris normalisation LLM ; tests
  simulés de zéro écriture/audio, A/B, transports, cache, annulation et mobile.
  Avis/export temporaires clairement annoncés ; aucune adoption live.
- [Plan et preuves](docs/plan_lot_b_rendu_vocal.md#exécution-ap1--28-octobre-2026),
  [reprise AP2 autonome](docs/prompt_reprise_atelier_parole_lot_ap2.md), non lancée.
  Ni fiche Notion, voix, réglage Cloud, STT/mains libres ni production modifiés.

## [Atelier de parole — découpage et prompt AP1] — 2026-10-28

- [Plan courant AP1–AP6](docs/plan_lot_b_rendu_vocal.md) enregistré : Max d'abord,
  écoutes puis conversations guidées, variantes/avis persistants, séances de
  10–15 minutes et passes app/Notion séparées. Contrat de suivi, preuves et
  prompt du prochain lot dès chaque clôture, sans nouvelle demande.
- [Prompt autonome AP1](docs/prompt_reprise_atelier_parole_lot_ap1.md) : atelier
  lisible et A/B fidèle au transport effectif ; réemploi du banc, aucun audio
  automatique, réglage live ou publication. AP1 préparé, non implémenté.
- Lot exclusivement documentaire ; code, workflows, voix et Cloud inchangés.
  Dernière CI code/qualité verte : PR CT1 #107, run 40683839668 sur HEAD
  `29e247d23ead2e5fc244c1c67671bc34d690ac7c`. Pas de nouvelle campagne complète.

## [CT1 — contexte et CI proportionnés] — 2026-10-28

- Trois décisions approuvées : campagne complète sur PR/HEAD exact contenant main,
  garde de fusion avec SHA attendu et comparaison arbre/parent après squash ;
  **retrait explicite du second passage complet sur main**. Contrats AGENTS/CLAUDE
  et template PR alignés. Aucun contrôle E2E ni navigateur supprimé.
- État courant court, historiques à la demande, diagnostic borné et repli git/gh
  authentifié. Sur le poste : doublon visual-plan archivé, trois skills lourds
  sur demande explicite, confidence-check sans score arbitraire, vexp global
  désactivé et override Ava, git-ship délégué à la garde pour Ava seulement.
- 23 tests de garde verts, défaut git-ship reproduit sur transports simulés avant
  correction ; qualité locale : 71 régressions, 1 115 unitaires, 42 intégrations,
  lint/typage/build. Code applicatif, voix, Cloud et production inchangés.
- [ADR](docs/adr_ci_complete_sur_pr.md), [plan](docs/plan_audit_contexte_travail.md),
  [validations et changements du poste](docs/livraison_contexte_travail_ct1.md).
  Le SHA final, la CI PR et le reçu d'arbre fusionné sont livrés dans le compte
  rendu/Notion après fusion ; aucune PR supplémentaire pour réinscrire ce SHA.
  [Suite CT2 préparée](docs/prompt_reprise_contexte_travail_lot_ct2.md), non lancée.

## [Audit du contexte de travail] — 2026-10-28

- [Audit sourcé](docs/audit_contexte_travail_2026-10-28.md) : 160 runs qualité
  du 14 au 28 octobre ; 46 min 42 s pour les deux jobs du dernier correctif,
  dont 40 min 28 s d'E2E. Sépare les répétitions, les erreurs évitables, les
  limites des simulations et les problèmes d'exposition/authentification/routage.
- Instructions, skills et scripts audités ; propositions seulement, aucun
  changement de configuration, workflow ou application. GitHub CLI existant
  et les deux cibles Notion vérifiés. Pas de reconnexion ni de publication.
- Base main `0445a4f4954c0ae7472e1e7b40ce2661b93dc78b` ; code identique au
  dernier code vert `9adabdce5b5a4f9be6f6fdc6545868659cb4120a`,
  CI main 40661278202 verte. Lot exclusivement Markdown, sans nouvelle CI.
  [Plan](docs/plan_audit_contexte_travail.md),
  [suite CT1 proposée, non lancée](docs/prompt_reprise_contexte_travail_lot_ct1.md).

## [Présent canonique Max/Emma] — 2026-10-28

- optimized_v3 conservait la parole éditoriale mais pouvait omettre la situation
  actuelle pour budget : un souvenir de J−2 restait alors sans son présent.
  Situation entière désormais protégée, réserve statique explicite de 5 500
  caractères avec titres exacts, plafond global inchangé à 11 000 ; refus avant
  modèle si le noyau obligatoire ne tient plus. Aucun fait codé en dur, voix,
  fiche Notion, workflow ou paramètre Cloud modifié.
- 24 reproductions synthétiques rouges avant, vertes après ; 99 ciblés verts.
  Qualité locale verte : 71 régressions, 1 115 unitaires, 42 intégrations,
  lint/typage/build. Un test asynchrone inchangé d'outbox a nécessité une
  nouvelle passe, réussie sans modification de son code.
- Connecteur GitHub natif toujours `Unknown tool` ; Ulrich autorise les autres
  accès. `git`/`gh` validés dans le contexte système avec l'identité existante,
  sans reconnexion. [Erreurs exactes et commandes](docs/diagnostic_github_connecteur_2026-10-28.md).
- [PR #104](https://github.com/memoways/ava-proto1/pull/104) fusionnée dans main
  `9adabdce5b5a4f9be6f6fdc6545868659cb4120a` après [CI PR verte](https://github.com/memoways/ava-proto1/actions/runs/40658393339)
  sur HEAD exact `8f4ddff17d9e5b8e500b85ebc2fbfe9839fd3b2d`, 109 E2E verts.
  [CI main verte](https://github.com/memoways/ava-proto1/actions/runs/40661278202), 109 E2E.
  Lovable Ava/Memoways ready sur ce même SHA, source du compilateur relue
  identique au code fusionné. Aucune publication production.
  [Plan](docs/plan_optimisation_payload_max.md),
  [prompt de recette courte F4](docs/prompt_reprise_present_canonique_lot_f4_recette.md).

## [F3 — capsule de passage et essai Max → Emma] — 2026-10-27

- Ulrich confirme un passage Max → Emma réussi ; session 043712a6 relue via
  Lovable : préparation, accord final, clic puis exécution, mains libres sur les
  réglages acceptés. Le retour/rappel et le gel explicite de la démo restent à valider.
- Capsule portrait rétablie sous le personnage courant, même largeur/hauteur :
  indisponible désactivée, préparation visible, puis Appeler/Disponible avec
  clignotement doux du contour. Mouvement réduit, clavier, Rester et gardes de
  capture/validation préservés. Aucun changement de voix, GM ou Cloud.
- [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md),
  [prompt de finalisation humaine](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3_finalisation.md).
  Qualité locale verte : 71 régressions, 1 083 unitaires, 42 intégrations,
  lint/typage/build ; six E2E ciblés sans retry, captures 390/1280 px relues.
  [PR #102](https://github.com/memoways/ava-proto1/pull/102) fusionnée dans main
  `bf24b3765733d555fabdac88aed02d02827800e7` après CI PR 40574690336 verte sur
  HEAD exact `dfb1edc` : 109 E2E sans retry (20,9 min). Branche propre supprimée,
  Lovable synchronisé/prêt, composant et CSS relus identiques. CI main 40578598650 :
  première tentative arrêtée avant E2E par l’assertion asynchrone préexistante de
  LatencyBlockingTab (1082/1083 unitaires) ; unique relance **verte**, qualité
  complète et 109 E2E sans retry (20,2 min). Huit tests ciblés du tableau verts
  localement, aucun code modifié pour la relance. Ulrich confirme que le rappel
  depuis la grille n’a pas encore été essayé : ce complément et l’acceptation
  de la capsule/démo restent à recueillir ; aucune publication.

## [Export Markdown des sessions — preview, non publié] — 2026-10-27

- Données → Sessions : préparation puis téléchargement de la sélection, une ou
  plusieurs conversations dans un fichier `.md`. Contexte, horodatages, compte,
  testeur, moyennes/médiane/P95/max avec effectifs et origines distinctes,
  incidents connus puis échanges chronologiques et métadonnées historiques.
- Lectures admin seules, pagination des diagnostics, avertissement si une source
  est indisponible. Aucun changement des voix, du gameplay ou de Lovable Cloud.
- Vérification en preview connecté : deux sessions réelles, fichier de 813 487
  octets, deux rapports, statistiques présentes, aucune erreur navigateur.
- Sélection unique également téléchargée ; 24 tests ciblés verts, compilation verte.
- Fusion/CI GitHub non réalisées par cet environnement : état de livraison non
  clôturé. La PR étrangère #24 est préservée. Production non publiée.
- [Plan](docs/plan_export_sessions_markdown_2026-10-27.md).

## [Bilan F3 et reprise orientée résultat] — 2026-10-27

- Choix reçu et enregistré : **démo fiable Max/Emma d’abord**. Le prompt conserve
  cette priorité, ne la redemande plus et sépare la CI ultérieure. Enregistrement
  documentaire seulement ; aucune recette, modification fonctionnelle ou publication lancée.

- Compare PRD1/PRD4, contrat F1–F3, corrections demandées par Ulrich et état
  réellement validé. Mesure 75 min 49 s de CI pour les trois passages du correctif
  urgent #98 ; distingue erreurs évitables, contrôles utiles et répétition sur main.
- Remplace le prompt de reprise par un accord préalable sur l’objectif et une
  condition d’arrêt ; conserve l’entrée vocale acceptée, gèle les réglages stables
  et distingue démo courte proposée / recette F3 complète / optimisation CI.
- Protocole aligné sur barge-in désactivé ; historique préservé. Aucun code,
  réglage Cloud, workflow, règle AGENTS ou publication modifié. Source de départ
  main ccd3414, dernier code 0170ac5, CI main 40491618695 verte (109 E2E sans retry).
- [Bilan et objectifs proposés](docs/plan_changement_interlocuteur_manuel.md),
  [prompt révisé](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3_finalisation.md).

## [F3 — restauration urgente de la continuité vocale] — 2026-10-27

- Continuité d’entrée mains libres acceptée par Ulrich après relecture réelle :
  garde acoustique rétablie (`acoustic_confirmed`) avec interruptions toujours
  désactivées ; fin de parole 2 000 ms, hésitation 700 ms. Le repli text/900 ms
  avait retiré cette garde et pouvait fermer le tour pendant la parole.
  Session 373833d0 du 27 octobre 12:03 Paris, flags relus ; réglage durablement
  enregistré dans Sandbox Ulrich uniquement. Aucun nouveau code, production inchangée.


- Livré par [PR #98](https://github.com/memoways/ava-proto1/pull/98) dans main
  `0170ac5e5d324b08c8a154a2aa393c2e4ead7c42`, après CI PR verte sur HEAD exact
  `941bd50` : qualité complète et 109 E2E sans retry. Lovable synchronisé/prêt,
  cinq fichiers de code relus identiques ; branche de code supprimée.
  CI main 40491618695 verte, 109 E2E sans retry, nouvelle écoute humaine demandée ; pas de publication.

- Preview Sandbox Ulrich seulement : Max reprend sa référence Gradium de prod ;
  Emma inchangée. Sortie incrémentale, transport Gradium streaming et interruptions
  automatiques désactivés ; mains libres conservé. Relecture exacte des différences,
  production et autres réglages/profils inchangés. Pas de publication.
- Une demande de passage ne remplace plus la réponse narrative normale du
  personnage. Détection des annonces de transfert resserrée ; mentions de tiers,
  appels passés et formulations ordinaires ne suffisent plus. Passages GM, preuves,
  clic et navigation par grille conservés. Aucun nouvel algorithme vocal.
- Messages techniques de passage masqués et pastilles animées remplacées par
  les actions texte existantes. Acceptation sonore réelle encore attendue.
- [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md),
  [recette](docs/recette_humaine_ava_f3.md),
  [prompt autonome de finalisation](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3_finalisation.md).
  Livraison suivie par la PR du correctif urgent ; ne pas assimiler local et preview.

## [Invitations de test « Plusieurs testeurs »] — 2026-10-27

- Le mot de passe d'une invitation partagée (`multi_use`) était refusé : la contrainte
  historique `external_test_invitations_check1` exigeait un navigateur lié dès l'activation,
  l'unicité des accès par invitation et le contrôle runtime bloquaient les testeurs suivants.
  Migration `0011_external_test_invitations_shared_access` (rejouable) ; invitations
  mono-navigateur inchangées. Test d'intégration rouge avant, vert après.
- [PR #95](https://github.com/memoways/ava-proto1/pull/95) fusionnée en `c09b0b9` après
  [CI PR verte](https://github.com/memoways/ava-proto1/actions/runs/40474143476) sur HEAD exact
  `051901e`. CI main de `c09b0b9` annulée par le push suivant ;
  [CI main verte](https://github.com/memoways/ava-proto1/actions/runs/40477874691) sur `aafafa7`
  qui la contient. Lovable a appliqué la migration (types : accès non plus 1-pour-1) et ajouté
  `0012` (commentaire). Recette humaine du lien et publication : en cours côté Lovable
  ([prompt](docs/prompt_lovable_invitations_multi_testeurs.md)).
- Règle « fusionner dans main avant de rendre la main » ajoutée à AGENTS.md/CLAUDE.md (#96).

## [F3 — garder la mécanique hors de la voix] — 2026-10-27

- Nouvelle recette PTT `fb0e8b40-432d-4aab-8564-ec88f96e4e66`, début 08:34:41
  Europe/Paris, mains libres épinglées false après le choix d'Ulrich. Il a posé
  une demande directe d'Emma ; accueil/réponses audibles, mais une phrase technique
  injectée par l'app est entendue et rejetée. Aucun transfert ni acceptation F3.
- Complément en cours : recherche de solution distinguée de recherche du personnage,
  repli vocal dans la scène et état explicite pour retenir la promesse originale
  en progressif. Aucun seuil de confiance supplémentaire ni fiche Notion modifiée.
- Qualité complète locale verte (1 056 unitaires, 41 intégrations, 69 régressions,
  lint/typage/build) et 109 E2E sans retry sur code figé. Quatre reproductions
  unitaires et huit E2E rouges sur le code précédent ; 55 ciblés, huit E2E et
  quatre contrôles du reçu/journal GM verts après correction. Livraison CI/Lovable
  du complément et nouvelle écoute humaine à vérifier ; aucune publication.

## [F3 — question sur un échange passé] — 2026-10-27

- [PR #93](https://github.com/memoways/ava-proto1/pull/93) fusionnée sur main code
  `e38b189d080457ba2090882ea3cb43e453183a31` après
  [CI PR verte](https://github.com/memoways/ava-proto1/actions/runs/40464406310)
  sur HEAD exact `52fd04352417c10cbe0541ec6cfd6047fe497c5d`, 101 E2E sans retry.
  [CI main verte](https://github.com/memoways/ava-proto1/actions/runs/40466999897), 101 E2E sans retry.
  Lovable synchronisé/prêt sur ce SHA, fichier corrigé relu identique.
- Première session réelle retrouvée : `d770e7af-9404-45b5-bbfe-c8cade3259df`,
  Chrome, sandbox v7, Max → Emma exécuté à 07:30:18 Europe/Paris après accord,
  GM et clic. Ulrich ne rapporte ni blocage ni coupure/répétition audible.
  Libellé initial PTT et événements micro_ouvert distingués dans le protocole.
- Corrige le faux message de passage indisponible après une question sur une
  conversation passée : « parlé » normalisé en « parle » ouvrait une demande.
  Les demandes explicites, preuves GM et clic gardent les mêmes contrôles.
  Reproductions unitaires et deux E2E rouges avant correction, puis vertes.
- L'avertissement Emma T9 correspond à une récupération avant parole ; réponse
  finale entièrement délivrée, pas de gêne remarquée. Trace de la première
  tentative indisponible ; aucun parseur, réglage Cloud ou fournisseur changé.
  [Preuves et limites](docs/recette_humaine_ava_f3.md),
  [plan](docs/plan_changement_interlocuteur_manuel.md) et
  [finalisation F3](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3_finalisation.md).
  Qualité locale verte : 1 048 unitaires, 41 intégrations, 67 régressions, lint,
  typage et build ; 101 E2E sans retry. Premier timeout d'un test de tableau de
  latence inchangé, puis vert isolément et dans la qualité complète sans correction.
  Recette PTT dédiée puis matrice mains libres et acceptation restent à faire ;
  aucune publication. Le mode PTT a été choisi par Ulrich dans sa sandbox et
  relu natif enabled=false ; aucun autre réglage modifié par Codex.

## [F3 — préparation de la recette humaine] — 2026-10-26

- F3 engagé depuis main `b642e406c660418a30a90b064073761078c9c4e2` (#91).
  [Protocole PTT/mains libres](docs/recette_humaine_ava_f3.md) enregistré :
  transferts consentis, rappels depuis la grille, souvenirs isolés, seuil/fragments,
  pronoms, refus, offre persistante, timer/recharge, sonneries et annulations.
- Notion natif Gamilab et Lovable Ava/Memoways vérifiés ; preview ready au SHA
  de démarrage. Sandbox v7, seuil 4, pause 2, quota 8 relus via Lovable Cloud.
  Aucune nouvelle session F3 attestée, aucune écoute humaine validée.
- Documentation seule ; code et workflows inchangés, dernière
  [CI complète verte](https://github.com/memoways/ava-proto1/actions/runs/40385670472)
  sur `d59d51055222d46508e598cedcfb00886412e524`. Aucun test simulé relancé,
  aucun changement Cloud/Edge/migration, aucune publication production.
  [Plan](docs/plan_changement_interlocuteur_manuel.md),
  [prompt Lovable de recette](docs/prompt_lovable_recette_humaine_f3.md) et
  [finalisation F3](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3_finalisation.md).
  F3 reste en cours ; #24 et les branches historiques sont préservées.

## [F2 — cycle des appels] — 2026-10-26

- [PR #90 fusionnée](https://github.com/memoways/ava-proto1/pull/90), main code
  `d59d51055222d46508e598cedcfb00886412e524` ; [CI PR verte](https://github.com/memoways/ava-proto1/actions/runs/40382029766)
  sur HEAD exact `146f2f6`, 99/99 E2E sans retry. [CI main verte](https://github.com/memoways/ava-proto1/actions/runs/40385670472) : 98 E2E sans retry + T11 vert au retry (journal asynchrone, bouton déjà visible).

- Raccrocher ferme l’appel et revient immédiatement à la grille Max/Emma,
  Ava/Léo indisponibles ; fin d’expérience explicite distincte, aucun questionnaire
  imposé au raccrochage. Les rappels conservent session, film, version, contexte
  commun et souvenirs cloisonnés, avec leur accueil de retour.
- Marqueurs d’appel explicites et renouvellement CAS ; échanges complets remis à
  zéro pour chaque nouvel appel, quotas et historique conservés. Micro, sorties,
  vidéos et callbacks de l’ancien appel neutralisés. Les gardes et replays F1
  restent applicables au transfert accord + GM + clic.
- Timer suspendu sur grille, repris au même restant, y compris après recharge ;
  budget actif et expiration technique de quatre heures séparés. Fermeture réseau
  réessayable avec intention locale limitée aux IDs/révision/temps, sans transcript.
  Sessions historiques compatibles ; aucune migration ni Edge requise.
- [Plan et preuves F2](docs/plan_changement_interlocuteur_manuel.md#f2--cycle-des-appels--26-octobre-2026).
  Qualité locale verte (1 037 unitaires, 41 intégrations, 67 régressions, lint,
  typage/build), 99/99 E2E locaux sans retry. Lovable au SHA de fusion, prêt,
  source du cycle relue identique. Clôture documentaire seule après code validé ; production inchangée.
  [Prompt F3 préparé, non lancé](docs/prompt_reprise_fiabilite_passage_personnages_lot_f3.md).

## [F1 — préparer le passage avant la confirmation] — 2026-10-26

- [PR #88 fusionnée](https://github.com/memoways/ava-proto1/pull/88), main code `5bf1bd51617adc5ae06c656767ea02b29aca3371` ; [CI PR verte](https://github.com/memoways/ava-proto1/actions/runs/40370058542) sur HEAD exact `7afdb7e`. [CI main](https://github.com/memoways/ava-proto1/actions/runs/40374094704) verte sur ce commit de fusion, 91/91 E2E sans retry.
- Départ main `25142b338e0f1082e0675aab26cbe102cf4d5f33` (#87).
  Coordinateur de demande/appel, cible pronominale conservée, offre maintenue
  après continuation et révocation explicite. Révision CAS renouvelée pour
  protéger le transcript, revalidations clic/décroché et verrou double clic conservés.
- Recommandations GM sans accord : guidance du tour suivant préservée sous les gardes, sans offre anticipée ; non-régression refus/accord verrouillée.
- Même GM : analyse du candidat non encore parlé, préparation persistée avant
  confirmation, offre disponible après reçu complet. Catalogue vidéo retiré de
  ce chemin, relation invalide séparée du transfert, erreurs/réessais visibles.
  Délais bornés et reconnaissance d'un CAS exact dont l'accusé HTTP est perdu,
  sans seconde mutation ni adoption d'un état étranger.
- Seuil du back-office : échanges complets de l'appel courant, accueil,
  fragments et réponses interrompues exclus ; aide admin corrigée.
- CI : plafond du job porté de 20 à 30 min après expiration attestée pendant les E2E ; tous les contrôles et navigateurs conservés, CI PR/main du dépôt public maintenues.
- Quatre replays UI T15/T17/T21 rouges avant correctif puis verts ; risques
  d'audio partiel, retards GM/profils, stockage, reprise, deux onglets et mémoire
  isolée couverts. Qualité verte : 1 031 unitaires, 41 intégrations, 67 régressions, lint/typage/build ; 91 E2E locaux sans retry. CI PR : un retry d’assertion de journal asynchrone, bouton déjà visible ; CI main sans retry. Lovable au SHA de fusion, prêt, source du coordinateur relue identique. Aucune publication.
- [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md#réalisation-et-preuves-f1),
  [reprise F2 préparée, non lancée](docs/prompt_reprise_fiabilite_passage_personnages_lot_f2.md).
  Aucune migration ni Edge Function requise, aucun réglage Cloud modifié.

## [Passages — démarrage F1 et continuité entre lots] — 2026-10-26

- Base main `885e38987ad299be120fcb8746e47fb652a69ae2` (#86). Plan canonique
  et reprise F1 renforcés à la demande d'Ulrich : connexion Notion vérifiée à
  chaque lot, commit/push/PR/squash/main et CI, synchronisation Lovable, action
  Cloud explicite si nécessaire, puis prochain prompt livré dans le chat et
  dans le dépôt. Aucun nouveau lot lancé automatiquement.
- Notion natif Gamilab et sources relus ; Lovable au même SHA, prêt. Dernière
  [CI complète du code verte](https://github.com/memoways/ava-proto1/actions/runs/40351585507)
  vérifiée sur `d38e7f5fd6d6487f5c767ea4fdbf2565397aea91`.
- Lot documentaire seul, liens/contenu/diff vérifiés ; exception CI appliquée.
  Aucun correctif de passage, réglage Cloud ou publication production effectué.
  [Premier prompt F1](docs/prompt_reprise_fiabilite_passage_personnages_lot_f1.md).

## [Passages — bouton persistant et timer suspendu confirmés] — 2026-10-26

- Depuis main `d38e7f5fd6d6487f5c767ea4fdbf2565397aea91`, décisions explicites
  d'Ulrich : le bouton reste après acquiescement/continuation jusqu'au clic,
  à « Rester » ou à un changement explicite de demande ; timer suspendu sur
  la grille, repris au prochain appel avec le temps restant.
- [Plan](docs/plan_changement_interlocuteur_manuel.md) et
  [reprise F1](docs/prompt_reprise_fiabilite_passage_personnages_lot_f1.md)
  actualisés ; ces choix ne sont plus à redemander. Réalisation F1/F2 restante.
- Documentation seule, aucun code/workflow/Cloud ni publication modifié.
  Dernière [CI complète verte vérifiée](https://github.com/memoways/ava-proto1/actions/runs/40298606848)
  sur `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec` ; la CI du code étranger
  d38e7f5 était en cours à la préparation. Aucun test produit relancé pour ce
  complément de décisions.

## [Audit passages — contrat à fiabiliser] — 2026-10-26

- Base main `7e36e94476dc541c9f3f371b9a92d6b09ad8abd4` (#84).
  Session prod de 15:04 identifiée : accord/GM valides T15 sans offre attestée,
  preuve pronominale perdue T17, neutralisation relationnelle T21.
  La course T15 est étayée, pas intégralement reproduite à la frontière UI.
- Décisions Ulrich : même règle pour Max/Emma/futurs personnages, quatre échanges
  complets par appel ; accord puis bouton/clic ; refus contournable par retour
  grille, même expérience et souvenirs privés conservés. Ava/Léo restent fermés.
- [Plan canonique](docs/plan_changement_interlocuteur_manuel.md) actualisé avec
  diagnostic, limites, architecture et validation F1–F3 ;
  [prompt F1](docs/prompt_reprise_fiabilite_passage_personnages_lot_f1.md) prêt.
  176 tests existants et deux E2E verts ; harness réel 1 vert/2 rouges attendus,
  supprimé après analyse. Aucune correction produit revendiquée.
- Documentation seule : sources applicatives et workflows inchangés, dernière
  [CI complète du code verte](https://github.com/memoways/ava-proto1/actions/runs/40298606848)
  sur `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec`. Aucun réglage Cloud,
  aucune session réelle créée et aucune publication ; F1 non lancé.

## [A4R — copies E0 vérifiées, écoute restante] — 2026-10-26

- Base de reprise #83, main `5b9a5c107c2f2c103ad310afcdcde78220ccf73d`.
  Gamilab natif confirmé ; rapport E0 existant retrouvé, aucune tâche créée.
  Les IDs auparavant indiqués actifs sont des Backup ; AGENTS et reprise
  désignent désormais les nouvelles fiches Max/Emma « En cours ».
- Neuf propriétés par personnage comparées : 18/18 concordantes en sandbox-ulrich,
  cinq états propres conservés ; les mêmes contenus sont déjà en base prod.
  Accueils A4 sandbox relus exactement, accueils prod conservés.
  Aucune écriture Cloud, sync, reconstruction RAG ou publication effectuée.
- Preview authentifiée sandbox vérifiée : fiches et états présents ; les aperçus
  rich_v2 gardent intégralement Manière de parler et le moteur intime.
  Aucun appel LLM/TTS, aucune nouvelle session live ni acceptation acoustique.
- [Bilan et preuves A4R](docs/plan_lot_b_rendu_vocal.md#vérification-a4r--26-octobre-2026),
  deux plans, STORY et [reprise pour l'écoute](docs/prompt_reprise_integration_recette_lot_a4r.md)
  actualisés. Code et workflow inchangés : dernière
  [CI qualité/E2E verte](https://github.com/memoways/ava-proto1/actions/runs/40298606848)
  du code `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec` conservée,
  exception documentaire appliquée. Recette humaine restante.

## [Gamilab — connexion native rétablie] — 2026-10-26

- Renouvellement officiel réussi avec le CLI stable Codex 0.164.0. Le connecteur
  natif chargé dans ce chat confirme Gamilab, ID
  `7e1a9a09-09cb-4deb-a306-83a29b831bc2` ; fiches Max et Emma lues avec succès.
  Deux démarrages indépendants, client intégré puis CLI stable : 66 outils,
  authentification OAuth disponible. Ce résultat remplace le blocage Notion de
  la clôture documentaire #82 ; aucune reconnexion Gamilab supplémentaire requise.
- Routage AGENTS, STORY, plans et reprise A4R actualisés. La tâche existante
  [Rendre les dialogues de tous les personnages moins écrits et moins lisses](https://app.notion.com/p/f3944bc8e9ce48138f2b309db223035d)
  est retrouvée ; la proposition E0 locale doit être comparée à cette source
  avant tout ajout. Aucune nouvelle tâche ni édition de fiche créée.
- Intégration E0 et recette humaine toujours non exécutées. La connexion native
  Ulrich reste non authentifiée ; le plugin Ulrich séparé répond correctement.
  La restauration Gamilab ne vaut pas restauration de tous les workspaces.
- Lot documentaire uniquement : code, workflow et réglages Cloud inchangés ;
  dernière [CI du code verte](https://github.com/memoways/ava-proto1/actions/runs/40298606848)
  sur `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec`, E2E compris.
  Aucune publication production ni écoute fournisseur.

## [Clôture documentaire A4 et reprise A4R] — 2026-10-26

- Livraison A4 vérifiée par lecture GitHub : [#81 fusionnée](https://github.com/memoways/ava-proto1/pull/81),
  main `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec` ;
  [CI PR verte sur le HEAD exact](https://github.com/memoways/ava-proto1/actions/runs/40296314456)
  et [CI main verte sur la fusion](https://github.com/memoways/ava-proto1/actions/runs/40298606848),
  qualité et E2E compris. Lovable relu au même SHA, prêt, agent terminé.
- CHANGELOG, STORY, les deux plans et le [prompt A4R](docs/prompt_reprise_integration_recette_lot_a4r.md)
  actualisés : la technique A4 est livrée, E0 et la recette humaine restent ouverts.
  Aucun audio réel, gain acoustique ou publication production revendiqué.
- Après redémarrage, le connecteur Notion exposé confirme le workspace Ulrich ;
  le contrôle natif retourne `notLoggedIn` et zéro outil pour les deux connexions
  configurées. Gamilab, l'intégration E0 et la capitalisation projet restent
  indisponibles. La reprise conserve ce prérequis sans relancer OAuth.
- Correction exclusivement documentaire, code applicatif et workflow inchangés ;
  exception CI documentaire appliquée et dernière CI du code citée ci-dessus.
  Branche A4 supprimée ; PR #24 et 16 branches locales étrangères préservées.

## [A4 — accueils choisis et lecture protégée] — 2026-10-26

- Répertoire app initial lié à la référence du profil et à sandbox-ulrich, sélection stable par appel,
  pas de répétition immédiate si plusieurs choix ; transferts et retours conservés.
  Quatre formulations Max/Emma approuvées explicitement pour sandbox-ulrich ;
  phrases de référence Cloud sauvegardées/relues le 26 octobre à 08:41:44 UTC,
  une seule ligne par profil pour les clients publiés ; tous les autres champs
  et les profils prod conservés.
- Ouverture initiale verrouillée avant ses attentes, annulable et protégée des
  callbacks tardifs ; reçus prudents des accueils et premier son horodaté sur lecture.
- Ancien cache singleton inutilisé remplacé par des blobs REST complets bornés
  (16 / 8 Mio), indexés sur contexte de génération et environnement. Le streaming
  WS A2 reste inchangé ; aucune capture live ni pré-génération automatique ajoutée.
- Base main A3 `1b0fcd4340f79b4c8184c7100b0e96840bf4c938`, #80,
  [CI main verte](https://github.com/memoways/ava-proto1/actions/runs/40279854111).
  [Plan A4, preuves et limites](docs/plan_lot_b_rendu_vocal.md#exécution-a4--26-octobre-2026).
  Qualité locale verte : 66 régressions, 1 019 unitaires, 41 intégrations,
  lint/types/build ; **81 E2E finaux sans retry (12,9 min)** après correction du
  format compatible. Fusion A4 `26cfc2caf5812e1907d3a2d4db1730ed8f8948ec` ;
  CI exactes et [bilan de livraison](https://github.com/memoways/ava-proto1/pull/81#issuecomment-6412874906)
  relus dans la clôture documentaire ci-dessus.
- CI de livraison : miroir APT officiel Ubuntu pour éviter les téléchargements
  Azure ralentis, mêmes contrôles et trois navigateurs ; concurrence, cache Node 22
  et exception documentaire. Délai 20 min et artefacts échec/7 jours conservés.
- Intégration E0 et recette humaine non validées ; Notion exposé cible Ulrich,
  Gamilab indisponible dans la session. Production non publiée et textes prod
  conservés. [Reprise A4R](docs/prompt_reprise_integration_recette_lot_a4r.md)
  enregistrée sans lancer ce reste. PR #24 et branches étrangères préservées.

## [A3 — réglages fidèles et auditions des pauses] — 2026-10-25

- Banc existant relié au WS Gradium A2 par un snapshot temporaire explicite ;
  mapping enregistré/version, noms/descriptions synchronisés, brouillon, mots,
  contrôles et paramètres réellement envoyés distingués. REST signalé comme
  incapable de valider les pauses ; acting/émotion Gradium non appliqués.
- Huit cas proposés, première comparaison sur M1/M2/E1/E2, puis finalistes
  explicites ; Max 3 / Emma 2, voix isolées, un appel à la demande. Rejeu WAV WS
  exact depuis cache borné (30 s/capture, 16 écoutes/16 Mio), callbacks périmés
  protégés, notes séparées et export avec transport, métriques, appels et cached.
- Sauvegarde explicite du mapping : sandbox épinglée, version contrôlée/CAS,
  champs non édités conservés et relecture DB avant cache local ; échec visible.
  Aucun réglage Cloud sauvegardé, aucune activation live ni publication production.
- Base main reprise : `46d29a573eef5e44b808c37dcef78202499edc47` (#79).
  Qualité locale verte : lint/types/build, 66 régressions, 1 010 unitaires,
  41 intégrations et 78 E2E sans retry après intégration de main (14,3 minutes). Livraison et runs exacts
  à vérifier dans le bilan de la PR A3.
  [Preuves, réserves et livraison](docs/plan_lot_b_rendu_vocal.md#exécution-a3--25-octobre-2026).
  SHA final/main et runs exacts dans le bilan GitHub ; pas de commit circulaire.
- Main Lovable `e1c92785f5f3f8f744d171e616039606df28393e` intégré après
  décision explicite d’Ulrich : rendu par état conservé en production,
  pauses expérimentales et auditions réservées sandbox. Le chargement et la
  dérivation production restent ouverts ; les breaks sont refusés en prod même
  avec leur booléen true. Aucun mapping Cloud modifié.
- Écoute humaine et édition Gamilab non validées ; accueils, intégration et
  recette A4 restants. [Prompt autonome A4](docs/prompt_reprise_accueils_integration_lot_a4.md)
  enregistré dans ce lot ; A4 non lancé. PR #24 et branches étrangères préservées.

## [Passation A2 → A3] — 2026-10-25

- [Prompt autonome A3](docs/prompt_reprise_reglages_auditions_lot_a3.md) livré :
  réglages fidèles, audition WS A2 isolée du live, cache/rejeu et validations.
- Base app A2 vérifiée : `a63ee8a379dcee47346903b43efab2e627f9ed7c` (#78),
  CI PR/main vertes, Lovable synchronisé et preview vérifiée. Rendu expérimental
  toujours désactivé ; écoute humaine et publication production distinctes.
- Clôture du dépôt : prompt du prochain lot obligatoire dans le même tour,
  enregistré, lié et transmis à l'agent suivant. A3 doit livrer celui d'A4.
- Correction exclusivement documentaire ; aucun code, réglage ou contenu
  éditorial modifié. Exception CI documentaire appliquée, validations app A2
  conservées et liens/reprise relus.

## [A2 — pauses Gradium expérimentales] — 2026-10-25

- Ruptures explicites de parole validée converties en breaks WS officiels,
  séparés des mots ; commandes d'entrée filtrées et nettoyage anti-hoquet conservé.
- Activation JSON d'environnement `gradiumPausesEnabled` absente/false par
  défaut, prod fermée. Mapping du personnage/version exigé ; essais bornés
  0,25/0,6/1 s, huit pauses maximum par tour. Aucun réglage sauvegardé ou activé.
- Samples silencieux et timestamps conservent les reçus, l'annulation et la
  reprise sans rejeu ; REST nettoyé sans pause contrôlée, différence diagnostiquée.
- Base main A1 vérifiée : `e006db65419c70b345abbe735d783f47257e7559` (#77).
  Qualité locale verte : lint/types/build, 66 régressions, 987 unitaires,
  41 intégrations ; 78 E2E verts sans retry, 12,9 minutes. Livraison GitHub et
  Lovable à vérifier dans le bilan de PR.
  [Plan, preuves et état de livraison A2](docs/plan_lot_b_rendu_vocal.md#exécution-a2--25-octobre-2026).
  SHA final/CI dans le bilan GitHub, sans commit circulaire pour son propre SHA.
- Recette humaine et raccord WS du banc A3 restent distincts ; aucune audition
  ni qualité acoustique revendiquée. Aucune publication production, fiche Notion,
  sync, voix, modèle, température, mapping ou budget modifié.

## [A1 — pensée ouverte] — 2026-10-25

- Fin technique normale distinguée de la pensée achevée ; phrases ou fragments
  permis dans les quatre variantes, avec les mêmes budgets et champs protégés.
- Rugosité 1–3 soumise aux déclencheurs de la fiche ; priorité à Bloqué et rotation
  forcée retirées du personnage, du GM et du filtre de proposition. États livrés
  toujours validés, sans requalification ni nouvelle psychologie dans le code.
- Parseur, transfert, voix, mapping, réglages enregistrés et prompts Cloud conservés.
  Replays simulés de parole ouverte/nette, SSE et reçus exacts.
- Qualité locale verte : lint/types/build, 66 régressions, 967 unitaires,
  41 intégrations ; 78 E2E verts sans retry (14,2 min). Timeout initial d'un test
  LatencyBlockingTab résolu par rejeu isolé puis passage complet, sans modification.
  SHA main final, CI PR/main et synchronisation Lovable relevés dans le bilan de
  la PR A1 ; pas de commit circulaire pour inscrire son propre SHA. Détails dans le [plan opérationnel](docs/plan_lot_b_rendu_vocal.md#exécution-a1--25-octobre-2026).
- Base main `147cdfff893555ede4f903158c5506dcf586e116` (#76). Préparation `ca8e787`
  conservée. Écoute humaine et A2–A4 restantes ; aucune publication production.
  Notion exposé cible Ulrich : capitalisation Gamilab indisponible, sans blocage A1.

## [Lot 3 — réponse sûre et passage fiable] — 2026-10-25

- T2 : contrat sans fermeture ; seuls les résidus terminaux connus sont tolérés
  sur stop + DONE, après validation de la parole. Longueur, abandon, structure,
  citation ouverte, identité étrangère et mot coupé restent refusés. Fin normale
  propagée au vrai appel ; aucun rejeu après son, récupération préalable existante.
- T12 : « Non… pas encore » rétrospectif ne bloque plus une preuve courante
  réellement entendue. Refus, rétractations et conditions restent prioritaires.
- T9 : speech_N clarifié dans tous les prompts effectifs, v7 compris ; référence
  currentUserMessage toujours rejetée, motif consent_reference_invalid observable.
- GM : résultats annulés après génération/persistance neutralisés, annulation
  diagnostiquée parent_aborted. Cause historique exacte de T8 et cause amont de
  la fermeture T2 non prouvées ; aucune attribution au réseau ou au lot 2.
- Replays minimaux rouges puis verts, tests au vrai point d'appel, évaluation GM
  historique simulée, reçus exacts et passages bidirectionnels jusqu'au clic.
  Qualité locale verte : 66 régression, 941 unitaires, 41 intégration, lint/types/build ;
  78 E2E complets verts (12,7 minutes). Attentes E2E prématurées révélées
  par la CI corrigées : état différé et journal persistés, offre disponible
  avant reload, événements courants ; 6/6 puis 8/8 replays ciblés. Aucun changement runtime pour ce complément.
  [Plan et preuves de validation/livraison](docs/plan_parole_incarnee_personnages.md#exécution-du-lot-3--25-octobre-2026).
- Base main vérifiée `5b56c0e987b04caf98f09726dae8ed62bd2d61cc` (#75).
  SHA final et CI PR/main seront inscrits dans le bilan de livraison GitHub,
  sans boucle de commit documentaire pour inscrire son propre SHA.
  Recette humaine sandbox restante ; aucune publication de production,
  aucun changement de fiches, voix, mapping, accueil ou décisions mains libres.
  PR étrangère #24 et branches étrangères conservées.

## [Lot 2 — parole incarnée et Gradium sandbox] — 2026-10-25

- Tests rouges sur les fiches Cloud exactes : sélection présente mais pertes
  après budgets/déduplication dans les prompts effectifs. Manière de parler
  intégrale et moteur intime sont désormais réservés, propres à Max/Emma,
  dans legacy, compact_v1, rich_v2 et optimized_v3. Cinq états et descriptions
  exacts conservés ; fiches et versions publiées inchangées.
- Plafonds existants conservés ; l'identité et la procédure de passage comptent
  maintenant dans le plafond statique rich de 12 000 caractères.
- Suspensions internes groupées avec leur reprise avant Gradium ; tiret final
  volontaire accepté. Phrases tronquées, citations ouvertes, structure privée
  et identification étrangère même interrompue restent refusées. Aucun nouveau
  LLM, modèle, budget GM, règle de preuve ou changement mains libres.
- Mapping absent au diagnostic puis sauvegardé/relu intégralement par MCP Lovable
  seulement sandbox-ulrich : dix états, enabled=true, version
  `2026-10-25T11:39:32.000Z`, tags Gradium fermés. Températures et voix conservées.
  L'état et la version appliquée sont observables dans les deux chemins TTS.
- Vérifications : conservation littérale sous budgets réels, isolation Max/Emma,
  déclaration/livraison distinctes, état inconnu, variété, repli neutre retenté,
  batch/setup incrémental/fallback Gradium et reçus sans rejeu.
  `test:quality` vert (64 régression, 882 unitaires, 41 intégration, lint/types/build),
  72 E2E verts ; les tests simulés ne constituent pas une recette au casque.
- Base main vérifiée `53baa8618eb388714c23612bb7154f5b5cb17491` (#74,
  CI PR/main vertes). Résultats complets et livraison du lot dans
  [le plan](docs/plan_parole_incarnee_personnages.md) et la PR ; SHA final et runs
  exacts inscrits dans le bilan GitHub, sans boucle de commit documentaire.
  Recette humaine Max/Emma au casque et mesure de latence restantes. Aucune
  publication de production ; PR étrangère #24 et ses branches préservées.

## [Lot 1 — compatibilité GM] — 2026-10-25

- Reproduction avant correction par le véritable évaluateur : le JSON historique
  sans `next_speech_state`, avec le prompt publié sandbox v7 lu via MCP Lovable,
  était rejeté `invalid/invalid_json`. La fixture historique n'est pas modernisée.
- `next_speech_state` devient facultatif (null si absent/inconnu). Les champs
  requis et exemples sont définis par le code ; le contrat technique courant
  s'ajoute après chaque prompt effectif et prime sur les anciens schémas fermés.
  Aucun changement aux versions publiées, snapshots, modèles, budgets ou timeout.
- Diagnostic borné dans le journal GM, l'inspecteur Sessions et l'export du banc :
  JSON illisible, schéma incomplet/champs manquants, état inconnu, preuve absente,
  invalide ou rejetée (reçu, référence, fraîcheur, version, refus…). Le log console
  d'erreur JSON ne copie plus de réponse brute hors diagnostic explicite.
- Les preuves historiques ne sont pas réparées. Disponibilité, quota, pause,
  fraîcheur, persistance atomique, reçus, clic et mémoires isolées restent requis.
  Tests des accords Max ↔ Emma et du différé puis confirmation pronominale.
- Session diagnostique revérifiée : six évaluations invalid_json, aucune preuve,
  zéro transfert. Les réponses brutes historiques manquent : aucune attribution
  certaine des six rejets à cette seule incompatibilité.
- Vérifications locales : test:quality vert (62 régression, 859 unitaires,
  41 intégration, lint/typecheck/build) ; **72 E2E verts**, dont les deux nouveaux
  parcours v7. Faux fournisseur batch adapté au protocole privé déjà demandé.
  Les SHA et runs de livraison sont vérifiés dans le bilan de la PR et le compte
  rendu final ; pas de boucle documentaire pour inscrire son propre SHA.
  Recette vocale humaine encore requise ; aucune publication de production.
  PR étrangère #24 préservée. Base main/Lovable : `f77ad835db6b3ea2c765d0f9a781b1c775f5ca41`.
- [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md) ;
  [prompt autonome du lot 2](docs/prompt_reprise_parole_incarnee_lot_2.md).

## [Correctif vérifié en preview — non republié] — 2026-10-25 — Lecture de rugosité non bloquante

- Finding QA confirmé : l'attente de 600 ms rejetait le tour Max/Emma avant
  génération en cas de lecture lente, d'erreur RPC ou de profil absent.
- Repli au niveau de l'orchestrateur partagé batch/streaming : rugosité neutre
  pour ce tour, historique vide et aucune proposition d'état GM reprise sans
  réglage disponible. La réponse continue ; aucune nouvelle tentative en série.
- La lecture autorisée reste stricte, sans modification Cloud, migration,
  valeur admin ou snapshot. Le repli n'est pas mis en cache ; lecture retentée
  au tour suivant. Une réponse RPC tardive ne change pas le tour déjà lancé.
- Avertissement explicite et statut `available`/`timeout`/`unavailable` dans
  la trace diagnostic ; aucune version de réglage inventée ou attribuée au GM.
- 46 tests ciblés verts : Max/Emma, erreur, limite de 600 ms, streaming livré,
  réponse tardive ignorée et retour au réglage sauvegardé au tour suivant.
  Compilation Lovable verte. Aucun appel fournisseur audio réel réalisé.
- Publication et clôture GitHub non réalisées par ce correctif ; PR #24
  étrangère vérifiée en lecture et non touchée.

## [Audit de publication — clôture non complète] — 2026-10-24

- **Lecture des statuts** : les mentions « Non publié » décrivent l'état à la date
  de chaque entrée, pas nécessairement l'état actuel. Le switching des lots 1 à 4
  a ensuite été accepté et publié le **23 octobre** ; voir
  [la clôture et ses preuves](docs/prompt_cloture_switch_personnages.md).
  L'entrée partielle du 22 octobre reste une preuve historique, pas un lot
  actuellement en attente de publication.
- **Site réellement servi**, contrôlé le 24 octobre vers 13:05 UTC : Lovable
  indique publié/public ; `https://proto1.parle-a-ava.com/` répond HTTP 200.
  Le navigateur affiche « Où est Ava ? » et le contrôle d'accès par mot de passe,
  sans erreur JavaScript observée. Aucun mot de passe soumis ni appel lancé.
- Bundle actuel `index-Co7u4kbR.js`, SHA-256
  `17aa07aeba7af071566347a7c6c19ff686ab0ec0f1fd716235b70b9a6bd675b9` :
  présence de `gm-2026-10-24-speech-states`, `get_character_speech_runtime`,
  `next_speech_state`, `speech_state_played`, `ava_speech_performance` et
  `eleven_v3`. **Du code des lots A/B est donc déjà servi en production**,
  contrairement à une lecture actuelle de leurs mentions « aucune publication ».
  Ces mentions indiquent qu'aucune publication n'avait été lancée par l'agent
  lors de leur implémentation. Ce constat ne prouve ni l'intégralité exacte du
  déploiement par SHA source, ni l'activation du mapping sandbox, ni la recette.
- **GitHub vérifié en lecture** : main
  `c300a1ac8436a778996772b889fbbf65b9dc4ca7` ;
  [CI 40095526200](https://github.com/memoways/ava-proto1/actions/runs/40095526200)
  encore `in_progress` lors du contrôle, qualité réussie et E2E en cours.
  #71 et #72 fusionnées. Branches distantes : `main` et
  `agent/test-gap-invitation-validity-multi-use` ; PR #24 toujours ouverte,
  préservée car étrangère. Ne pas annoncer « CI verte » ou « seulement main ».
- **Ce qui reste non validé** : auditions des cinq fournisseurs, diction/latence
  et recette humaine A/B, sauvegarde/lecture des réglages sandbox, concordance
  complète du code source publié et état Cloud des migrations/fonctions/configs.
  Le connecteur MCP Lovable Ava n'a pas été trouvé dans le catalogue accessible ;
  aucun contrôle SQL ni changement Cloud effectué. La gate documentaire
  [d'ouverture publique](docs/public_release_gate.md) reste FERMÉE : un site
  hébergé publiquement, protégé par mot de passe, n'est pas une validation
  d'ouverture aux testeurs externes.
- Aucun redéploiement, changement de visibilité, activation de réglage,
  fusion ou suppression de branche effectué pendant cet audit.

## [En validation] — 2026-10-24 — Lot B rendu vocal

- Mapping déterministe par personnage/état, prioritaire sur lexique/ponctuation,
  modulé par rugosité ; production et rugosité 0 gardent le rendu existant.
- État et version transmis au TTS batch ; setup Gradium incrémental différé
  jusqu'à l'état privé, sur le même socket anticipé. Reçus audio inchangés.
- Température Gradium conservée pour les états ; padding borné, débit relatif
  pour ElevenLabs/Inworld, instruction Hume prioritaire sur description générale.
- Banc manuel TTS Config : 10 répliques × 3 niveaux × 5 providers par personnage,
  voix isolées, v3 limité à l'audition, arrêt/cache/export et annotations.
- Aucun tag Gradium actif, Fish documentaire uniquement. Aucun audio réel
  généré par l'agent, aucune configuration sauvegardée/activée ni publication.
- Tâche Notion de reprise créée : « AVA — Finaliser la parole incarnée (lots A & B) :
  rapport, recette et prompt de reprise » (privée, à déplacer dans la base de tâches).
  Diction, latence réelle, sauvegarde des réglages et appels fournisseurs restent à
  valider ; GitHub main/CI/nettoyage non vérifiés.
- [Plan et rapport détaillé](docs/plan_lot_b_rendu_vocal.md).

## [En validation] — 2026-10-24 — Finalisation du lot A

- Diagnostic vérifié : sandbox Ulrich, Max = 3, Emma = 2. Les compilateurs
  rich_v2/optimized_v3 omettaient « Manière de parler » ; rich_v2 omettait
  aussi la consigne de rugosité. Les champs sont désormais sélectionnés.
- Lecture runtime restreinte, snapshot versionné en session/personnage,
  plus de cache partagé entre sessions ni de retour silencieux à 0.
- Déclaration privée en batch et streaming, validation sur la fiche et parole
  confirmée ; retrait des états après reprise/fallback, anti-troisième proposition.
- Palier et étape contact/link/trust de l'arc tracés ; cinq critères textuels
  ajoutés au même appel juge, anciens résultats compatibles.
- Aucun changement de voix, TTS, fiche Notion, niveau sauvegardé ou publication.
- Validation GitHub main/CI/branches non disponible dans cet environnement Lovable ;
  aucune fusion prétendue. Recette humaine et latence à mesurer restent à faire.
- Plan : [docs/plan_parole_incarnee_personnages.md](docs/plan_parole_incarnee_personnages.md).

## [En cours] — 2026-10-24 — Parole incarnée par personnage, étapes 4 à 7

- En-tête privé : le personnage déclare l'état joué dans `"parole"` (≤40 caractères,
  optionnel, jamais diffusé dans `<speech>` ; une valeur malformée est ignorée sans
  faire échouer le tour).
- GM post-tour : nouveau champ `next_speech_state`, choisi dans la liste synchronisée
  du personnage et validé côté moteur (état inconnu → null). Le prompt du GM reçoit
  la liste des états, l'arc d'espoir par palier, les interdits (pas de raccrochage
  spontané, silences autorisés, jamais « suicide » pour Emma) et la rugosité réglée.
  `GM_CODE_VERSION` = `gm-2026-10-24-speech-states`.
- Rugosité 0 à 3 par personnage : colonne `character_runtime_profiles.rugosite`
  (migration `character_rugosite`), réglage dans Réglages personnages, épinglée à la
  session au premier tour, injectée chez le personnage et le GM. 0 = aucune consigne
  injectée (comportement actuel).
- Boucle complète : la proposition du GM part en consigne one-shot au tour suivant
  (consommée comme `gmGuidance`, restaurée après rafraîchissement) ; l'état joué
  remonte dans le log GM (`speech_state_played`) et la trace du tour.
- 854/854 tests, tsgo et build verts. Reste : recette humaine sandbox et critères
  d'évaluation automatique à configurer dans le banc. Aucune publication.

## [En cours] — 2026-10-24 — Parole incarnée par personnage, étapes 1 à 3

- Nouveau champ Notion « Manière de parler » : colonne `character_prompts.maniere_de_parler`,
  alias dans sync-notion, section dédiée du prompt personnage, édition dans l'admin.
- États de parole lus à la synchronisation depuis « Tes états de parole »
  (`- Nom : description`), stockés dans `character_prompts.speech_states` et affichés
  dans l'admin. Aucune liste codée en dur ; `speechModes.ts` (code mort) supprimé.
- sync-notion accepte `environment_id` (environnement actif de l'admin ; `prod` par
  défaut pour les anciens appels). Déployé dans Lovable Cloud (source_sha256 `d4d16bc6…cf95d`).
  Limite : RAG non séparé par environnement, utiliser « champs seulement » en sandbox.
- Rugosité par défaut décidée : 0 (à tester). Étapes 4 à 7 restantes. Aucune publication.
  Plan : [docs/plan_parole_incarnee_personnages.md](docs/plan_parole_incarnee_personnages.md).

## [En validation] — 2026-10-23 — Tours transcrits et continuité téléphonique

- Livraison du premier correctif par [#72](https://github.com/memoways/ava-proto1/pull/72)
  sur main `408da5fdb9b4ffd386bf53ba78256ef8a2edc197`, CI verte et 70/70 E2E
  sans retry ; même SHA prêt dans Lovable. Recette humaine Emma → Max → Emma
  dans Brave acceptée par Ulrich : micro repris, accueils et réponses satisfaisants.
- Contrôle complémentaire des traces : un séparateur `---` normalisé en chaîne
  vide était considéré comme doublon de tout texte, supprimant le cadre courant
  et d'autres faits du prompt optimisé. Le seuil de comparaison est maintenant
  symétrique ; le cadre partagé conserve son bloc sans déduplication lexicale,
  avec les plafonds existants. Qualité et CI du complément à relever dans sa PR.
  Publication de production encore distincte de la recette.

- Diagnostic par le connecteur **Lovable** sur les traces réelles : les neuf
  secours fixes examinés sur trois jours contiennent tous la transcription exacte
  dans la requête personnage ; huit rejets d'en-tête privé et une phrase incomplète.
  Dans la dernière session : quatre secours sur vingt messages utilisateur.
- Marqueur de parole reconnu indépendamment des retours à la ligne équivalents,
  JSON privé et gardes de parole conservés. Avant toute phrase soumise à la voix,
  une tentative de récupération répond au même texte avec le même contexte, sans
  protocole privé ; sa parole complète reste validée avant diffusion. Aucune
  répétition d'une réponse déjà commencée. Délais de tentative réellement bornés
  et échéance partagée avec l'interface, sans changer les budgets configurés.
- Secours courts distincts pour Max et Emma, variation sans répétition immédiate,
  y compris pour l'audio préchargé. Accueil d'un premier transfert distinct de
  l'appel initial et du retour ; provenance persistée, cadre partagé personnage/GM,
  sans transmettre le contenu de la conversation de l'autre personnage.
- Choix du micro mains libres conservé pendant les sonneries, reprise automatique
  après accueil réussi et après échec avant connexion. Micro volontairement coupé,
  raccrochage et panne audio après connexion restent respectés.
- Règle d'accès Cloud rappelée par Ulrich et sauvegardée dans Notion, AGENTS et
  CLAUDE : la base Supabase d'Ava se lit et se pilote **via Lovable**, sans connexion
  Supabase directe. Aucune modification de base, fonction, secret, modèle ou voix.
- Base main vérifiée avant le lot : `142310384aae2e33f3769f4f340122ab2bec6c4b`.
  [Plan et preuves](docs/plan_fiabilisation_tours_transcrits_et_transferts.md).
  Validation locale finale : **801/41/57**, lint/types/build ; **70 E2E sans retry
  en 11,6 min** et trois nouveaux parcours sur source finale en 49,9 s. Timeouts
  PGlite de la relance concurrente conservés dans le plan ; relances isolée puis
  qualité standard vertes sans changement des assertions/délais.
  CI du HEAD exact, fusion, CI main, recette vocale et production à relever séparément
  dans le bilan de la PR. Le SHA final ne peut figurer dans son propre contenu.

## [Lot 4 — recette acceptée et frontend publié] — 2026-10-23

- Reprise sur le main réel `e2bb6f61d08ccf5140d1e01699c86952930e9505`,
  synchronisé dans Lovable ready/agentFinished. #67 déjà fusionnée, CI verte
  sur son HEAD exact `6925869` ; CI main `39851886975` verte, avec un E2E
  réussi au retry (reprise offre/profil suspendu), réserve conservée dans le plan.
- Recette humaine au casque `fcfa4f01` : **Emma → Max → Emma**, deux accords
  délivrés et preuves exactes, offres/clics/connexions persistés, compteur **2**,
  même session/timer/film/rôle/posture et mémoires privées par personnage.
  Retour Emma vérifié au T19. Appel clôturé user_hangup à 08:29:33 Europe/Paris.
- Ulrich confirme annonces sobres, pastilles, sonneries et voix correctes,
  accepte la recette et autorise la publication Lovable. Qualité locale complète
  verte : **784/41/48**, lint/types/build ; **67/67 E2E sans retry**, un worker,
  **10,8 min**, dont la reprise avec offre au premier essai. La cause exclusive
  de l'ancien échec CI n'est pas établie ; assertions et délais inchangés.
- Publication Lovable unique `d7486ec2-1847-4681-a41e-7f945a520278`, source
  frontend **e2bb6f6**, vérifiée le 23 octobre à 08:44:29 Europe/Paris : HTTP 200
  et `x-deployment-id` portant ce même ID sur [le site public](https://proto1.parle-a-ava.com/).
  Accueil réellement servi, bundle `index-Xhq-EqQS.js`, contrat référencé et
  version GM world-boundary présents. Réponse initiale pending conservée ; la
  lecture du déploiement servi confirme la livraison sans deuxième publication.
  Aucun code produit, réglage narratif, migration, fonction ou secret changé.
- Documentation livrée par [#71](https://github.com/memoways/ava-proto1/pull/71) :
  [plan et preuves](docs/plan_changement_interlocuteur_manuel.md),
  [clôture autonome](docs/prompt_cloture_switch_personnages.md). SHA de fusion,
  CI exacte et CI main à lire dans le compte rendu final de cette PR ; aucune
  fusion tant que les contrôles du HEAD courant ne sont pas verts. PR #24 préservée.
  Limite documentaire explicite : le fichier versionné indique le main vérifié
  avant sa propre fusion (`e2bb6f6`) ; le SHA de cette fusion ne peut être inscrit
  dans son propre contenu. Sa valeur exacte après fusion est conservée dans le
  compte rendu GitHub de #71 et le bilan final, sans nouvelle boucle de PR.
- Mémoire AVA Notion actualisée et relue : faits durables de recette acceptée
  et publication, Source/Last updated by=Codex conservés ; About et Conare inchangés.

## [Process — sans impact produit] — 2026-10-22 — Fin de lot et branches

- Règle « fin de lot » écrite en dur (`AGENTS.md`, `CLAUDE.md`, règle Cursor, gabarit de PR) :
  un lot est terminé seulement s'il est dans `main` après CI verte sur le HEAD exact, avec la
  CI de `main` verte et la branche supprimée. Plan : `docs/plan_hygiene_branches_fin_de_lot.md`.
- Nouveau workflow `prune-branches.yml` : suppression automatique des branches terminées
  (fermeture de PR, chaque lundi, à la demande). Aucun code produit, aucune migration.
- Cause du déclenchement : la PR #68 a été fusionnée avec `regression-gates` encore `queued`.
- Règle ajoutée : un seul agent actif à la fois ; chaque agent ne fusionne et ne supprime que ses
  propres PR et branches ; après chaque fusion, entrée CHANGELOG avec le SHA de `main`.
- **État de `main` à reprendre (2026-10-22, `68bfa2a`)** : après le lot 4 (#54 à #67, Codex), la PR #68
  (Claude Code) a porté 5 correctifs restés sur des branches : reprise automatique du micro mains libres
  (#51), refus en rôle des sujets hors-histoire côté personnages et GM (#53, `GM_CODE_VERSION`
  `gm-2026-10-22-world-boundary`), flux vidéo de Max non affiché sur Emma (#52), plafond Gradium 0,85 et
  hydratation des triggers vidéo. CI `regression-gates` verte sur `f0139fd` et `68bfa2a` (E2E compris) ;
  aucune migration, aucune Edge Function, aucune configuration modifiée.
- **Reste à valider** : recette humaine à la voix des trois changements de comportement (micro,
  hors-sujet, Emma sans flux de Max) ; synchronisation Lovable de `main` sur `68bfa2a` et preview
  `ready` ; décision sur la PR #24 (migration des invitations multi-usage, non appliquée).
  Aucune publication de production faite.

## [Lot 4 partiel — non publié à cette date, publié le 23 octobre] — 2026-10-22 — Switching Emma ↔ Max

> État intermédiaire historique. La recette bidirectionnelle acceptée et la
> publication ultérieure sont documentées dans l'entrée du 23 octobre et la
> [clôture du switching](docs/prompt_cloture_switch_personnages.md).

- Contrat référencé et annonce sobre livrés par [#66](https://github.com/memoways/ava-proto1/pull/66)
  dans `d396b63b0a8e141b81126bc2cddb52698d3b44bd`, après CI `39830948642`
  verte sur le HEAD exact `8b6717688ddf3bcc712ec212f8d978f8c7410923` :
  770/41/48 et **67 E2E en 10,9 min**. Local : **67/67 sans retry en 11,2 min**.
  Deux revues Standards/Spec finales sans constat sur ce même HEAD.
- Main local/distant propres, arbre identique au HEAD testé ; Lovable même SHA,
  ready/agentFinished, preview `index-BcBPO6Iy.js` réellement servie. CI post-fusion
  `39833225182` verte sur d396b63 exact, **67 E2E en 11,3 min**.
- Recette `7bed5c1b` clôturée user_hangup après Emma → Max : T11 « Je vous passe
  Max. », GM référencé v2, preuve v1, offre/clic/connexion et compteur 1 persistés.
  Portrait Max observé ; session/timer/film/rôle/posture conservés et mémoires
  privées filtrées. Confirmation humaine son/sonneries/sobriété encore attendue ;
  retour Emma non effectué, aucune publication. Mémoire AVA Notion actualisée et relue.

- Seconde recette après #65 (`e12c75bd`) encore sans pastille : accord délivré,
  origine courante correcte mais preuve de cible recopiée d'un ancien tour.
  Appel clôturé, compteur 0 ; clarification de prompt insuffisante.
- Le GM choisit désormais des références de source et de phrase ; l'application
  matérialise les identifiants/citations exacts dans la preuve persistée existante.
  Les anciens contrats invalides ne sont pas réparés. Référence inconnue, cible
  non nommée, demande expirée et accord non entendu restent refusés.
- À la demande d'Ulrich, annonce du passage brève et unique ; séparation et
  confidentialité restent internes, sans répéter absence/écoute/raccrochage.
- Trois tests rouges puis 152 ciblés verts ; deux nouveaux E2E confirmation/reprise/
  connexion des deux côtés verts. Qualité complète et 67 E2E finaux à valider.
  Première qualité : 770 unitaires verts mais timeouts d'initialisation PGlite
  sur trois fichiers d'intégration ; échec conservé, aucune assertion affaiblie.
- Relance dédiée : 41 intégrations vertes, puis qualité standard complète verte
  (770/41/48 et lint/typecheck/build). Aucun délai modifié ; cause exclusive des
  timeouts non établie. Source du contrat référencé `11ce68b`, annonce précisée
  en nommant une fois la personne ; 141 tests après cette précision verts.
  Les 67 E2E complets et la nouvelle CI exacte restent à relever avant fusion.

- Reprise #64 fusionnée dans `56f6b62` après CI `39781012004` verte sur
  `90d443af10c6d6381a9528f4936afe8f4f08e1c2` exact : 753/41/48 et 65 E2E.
  Main propre, Lovable synchronisé ; contrôle post-fusion `39821136410` séparé.
- Nouvelle recette `2b30d900`, clôturée sans transfert : Ulrich confirme accords
  entendus et son stable/parfait au casque, aucune pastille. Le GM fournit un
  accord complet mais invente une origine ancienne alors que openRequest=null ;
  refus request_unresolved conforme. Aucune cause acoustique globale déduite.
- Complément du même lot : message courant explicitement associé à son ID/index
  dans le contexte GM ; sources de demande limitées à ce message ou à la demande
  encore ouverte. Une confirmation courante reste interprétée sémantiquement.
  Aucune réparation de sortie invalide, aucun changement du validateur, durée
  d'offre, modèle, budget, capture ou voix. Deux tests de contexte rouges puis
  115 ciblés verts ; recette humaine après livraison toujours nécessaire.
- Complément source `0cba219` : qualité complète verte (756/41/48), **65/65 E2E
  locaux sans retry en 10,2 min**, deux revues Standards/Spec sans constat après
  clarification de la portée player_request. CI exacte de la nouvelle PR requise
  avant fusion. Post-fusion #64 : tentative 1 interrompue à vingt minutes pendant
  les téléchargements Ubuntu Azure, avant E2E ; relancée au même SHA, sans masquer
  l'interruption ni modifier le workflow.

- Lot 3 et clôture #60 vérifiés : main `f01532b`, CI pré/post vertes,
  même révision dans Lovable ; baseline locale et 65 E2E sans retry verts.
- V7 sandbox-ulrich activée depuis v6 : quota 8, seuil 4/pause 2 conservés,
  seule mention textuelle du quota alignée ; production narrative inchangée.
- Recette humaine : voix d'Emma et accord entendus, aucune offre ; GM accept/max,
  action none et contrat nettoyé null. Appel clôturé, compteur 0. Échange
  pronominal : aucune cause exclusive affirmée.
- Contrat du prompt GM corrigé : extension prioritaire sur le schéma historique
  fermé, clé à la racine et accord courant distingué d'une suggestion future.
  Parseur historique et gardes inchangés. Deux tests rouges puis 114 ciblés verts.
- [#61](https://github.com/memoways/ava-proto1/pull/61) livre `180e018` après
  CI verte sur le HEAD exact `0562abe` : 736 unitaires, 41 intégrations,
  48 régressions et 65 E2E ; local 65/65 sans retry, deux revues sans constat.
  Main synchronisé dans Lovable ; premier contrôle diagnostiqué sans échange,
  fermé proprement. Aucun produit publié.
- Nouvelle recette réelle : demande nommant Max, réplique conditionnelle d'Emma,
  aucune pastille. JSON GM brut incomplet à 938 tokens sur budget 950, rejeté.
  Appel fermé, compteur 0. Ulrich précise : proposer de passer l'appel au téléphone.
- Correction en validation dans #62 : contrat de transfert partagé personnage/GM,
  exemple JSON complet compact avec preuve avant mémoire, delta mémoire sans
  proposition relationnelle respecté ; proposition explicitement invalide toujours
  rejetée. Même appel, modèle, budget, timeout et gardes de transfert.
- [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md) et
  [reprise de finalisation du seul lot 4](docs/prompt_reprise_switch_personnages_finalisation_lot_4.md).
- CI de clôture #62 rouge (64/65 E2E) : la fixture de révocation ancienne
  désactivait Max avant création de l'offre. Attente explicite de l'offre visible
  et persistée ajoutée avant la panne simulée ; assertions finales conservées.
  Revalidation complète et CI du nouveau HEAD requises avant fusion.
- Reprise demandée avant validation finale : 140 tests ciblés verts, deux revues
  source sans constat ; qualité complète encore non verte (échec future-video
  dans un fichier inchangé ; motif prioritaire T6 corrigé et ciblé vert).
  E2E intermédiaires interrompus, nouvelle suite complète nécessaire. Aucune
  fusion de #62 ni publication à ce stade.

- Reprise technique vérifiée : 744 unitaires, 41 intégrations, 48 régressions,
  lint/typecheck/build et **65 E2E locaux sans retry (10,1 min)** verts ; deux
  revues indépendantes Standards/Spec sans constat. LatencyBlockingTab 8/8
  isolés et suite complète verte ; ancien échec future-video conservé, sélection
  encore à zéro dans son DOM, cause exclusive non établie. Aucun code ajouté.
- #62 fusionnée en `019c6b5` le 22 octobre à 13:23:51 Europe/Paris, après
  [CI 39742163075](https://github.com/memoways/ava-proto1/actions/runs/39742163075)
  verte sur le HEAD exact `e44e924` (744/41/48 et 65 E2E). Main local/distant
  propres, même SHA Lovable ready/agentFinished. CI post-fusion
  [39770267137](https://github.com/memoways/ava-proto1/actions/runs/39770267137)
  à contrôler séparément de la CI pré-fusion puis à relire au prochain départ.
- Preview relue à l'accueil avec bundle `index-B8-jekyY.js`, aucun appel ouvert.
  Mémoire AVA Notion actualisée et écriture relue. Clôture documentaire dans #63.
- Correctif testé/livré/synchronisé ; nouvel aller-retour humain et publication
  après acceptation toujours requis. V7 sandbox 8/4/2 relue sans modification,
  production narrative à quota 1. Reprise autonome actualisée pour ce seul lot.

- Nouvelle recette humaine `98c8a4c4` clôturée sans transfert : T7 complet mais
  preuve de cible « lui » refusée request_unresolved ; T8 échoue sur un marqueur
  terminal `</speech>`, 61 tokens, aucun sample joué. Variations de volume
  signalées par Ulrich ; candidats acoustiques rejetés/repris observés, cause
  acoustique exclusive non établie. Écoute sur haut-parleurs confirmée ; comparaison
  au casque restante. Aucune recette sonore acceptée.
- Complément #63, `6d9af38` : procédure « chacun reste de son côté » partagée
  GM/personnages et toujours injectée, sans présence à côté ni écoute après
  transfert. Le parseur consomme seulement la fermeture terminale optionnelle,
  en conservant ses gardes. Pas de changement de capture/voix/provider/budget.
- Trois puis huit reproductions rouges, **118 ciblés verts**, qualité **753
  unitaires / 41 intégrations / 48 régressions**, lint/typecheck/build verts.
  65/65 E2E locaux sans retry en 10,3 min. Nouvelle CI verte du HEAD exact requise avant fusion ;
  la CI verte de 0829e77 décrit seulement la documentation précédente.
- #63 fusionnée dans `1d967ed` à 14:29:48 Europe/Paris après
  [CI 39776598519](https://github.com/memoways/ava-proto1/actions/runs/39776598519)
  verte sur `03f517e` exact, 65 E2E en 10,9 min. Main local/distant propres ;
  Lovable même SHA ready/agentFinished, preview `index-9btHN-X9.js` à l'accueil.
  CI post-fusion [39778810723](https://github.com/memoways/ava-proto1/actions/runs/39778810723) **verte sur le SHA exact 1d967ed465d9bc93b5d48088d917c78937e36d37**, avec 65 E2E réussis en 10,3 min.
- Reprise après fusion sauvegardée sur `codex/character-handoff-lot-4-handoff`.
  Mémoire durable Notion actualisée et relue. Lot 4 incomplet : recette sonore
  et transfert humain à refaire, volume non résolu ; aucun produit republié.

## [Non publié] — 2026-10-21 — Switching Emma ↔ Max, lot 3

- Une pastille d'appel unique sous le personnage actif remplace la carte basse,
  avec portrait runtime cible et choix Rester. Fonctionne dans les deux sens.
- Clavier natif sans ouverture micro parasite, focus visible, cibles >=44 px,
  annonce discrète ; pulsation douce désactivée avec mouvement réduit.
- Portrait runtime conservé pendant les sonneries ; reprise active indépendante
  du chargement du portrait cible. Gardes, voix et mémoires privées préservées.
- Aides admin exactes : seuil appliqué aussi aux demandes explicites, quota des
  transferts exécutés. Aucun réglage Cloud ni publication produit.
- Livré par [#59](https://github.com/memoways/ava-proto1/pull/59), `6860d14`,
  après CI verte sur le HEAD exact `c0b15cb` : 48 régressions, 734 unitaires,
  41 intégrations et 65 E2E. Suite locale : 65/65 sans retry ; deux revues finales
  sans constat. Code synchronisé dans Lovable, produit non publié.
  [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md),
  [reprise limitée au lot 4](docs/prompt_reprise_switch_personnages_lot_4.md).

## [Non publié] — 2026-10-21 — Switching Emma ↔ Max, lot 2

- Le même appel GM reçoit tour, version, demande ouverte et reçu délivré. Le
  validateur du lot 1 autorise l'offre sans les anciens filtres bloquants.
- Offres versionnées, bornées à la prochaine soumission ; demande différée
  limitée à deux nouveaux messages. Révocation, reprise avec preuves et PATCH
  conditionnels empêchent les résultats tardifs et doubles consommations.
- Clic et décroché revalidés ; sonneries existantes, persistance avant changement
  visible, mémoires séparées, salut de retour et panne audio après commit distincte.
  Audit GM / moteur / offre / clic / connexion dans les événements et l'admin.
- Carte basse conservée ; poursuite de la discussion possible avant le clic.
  Aucune nouvelle pastille, configuration Cloud, migration ou publication produit.
  Quota sandbox de recette et validation humaine reportés au lot 4.
- Défaut restant du lot 1 corrigé séparément par #56 avant reprise du lot 2.
- Lot 2 livré par [#57](https://github.com/memoways/ava-proto1/pull/57),
  `8ff0bad`, après CI verte sur `d7c2643` : 48 régressions,
  728 unitaires, 41 intégrations et 61 E2E ; 61 E2E locaux sans retry,
  deux revues sans constat. Code synchronisé dans Lovable, produit non publié.
  [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md),
  [reprise limitée au lot 3](docs/prompt_reprise_switch_personnages_lot_3.md).

## [Non publié] — 2026-10-21 — Dernier veto du lot 1

- L'intégration du lot 2 révèle que « je préfère que tu restes avec moi »
  pouvait contredire le GM sans être rejeté. Trois reproductions rouges puis
  vertes couvrent les formes restes/restiez ; le lot 2 est mis de côté pendant
  cette finalisation. Aucun branchement runtime ni changement Cloud.

## [Préparatoire — non activé] — 2026-10-21 — Switching Emma ↔ Max, lot 1

- Contrat optionnel `handoff_assessment` : origine, personnages, tour/version,
  accord et citations exactes. Ancien JSON GM toujours accepté ; champ absent
  ou invalide sans autorisation par le nouveau moteur.
- Validateur pur sur le reçu de livraison : refus et contradictions prioritaires,
  preuves inventées/non entendues et résultats périmés rejetés, raisons d'audit.
  Aucune offre, persistance ou bascule exécutée par ce module.
- Fixtures T6/T9/T10/T11, deux faux négatifs historiques caractérisés et tests du
  nouveau contrat. Instructions GM testables préparées séparément : prompt
  effectif, budget, timeout et nombre d'appels inchangés.
- Qualité locale finale : 48 régressions, 710 unitaires, 34 intégrations,
  typecheck et build ; 45 E2E locaux et CI verts sans retry. Revue du diff et
  des consommateurs effectuée. [PR #54](https://github.com/memoways/ava-proto1/pull/54)
  fusionnée dans `3d53298` après CI verte du HEAD exact ; même SHA vérifié dans
  Lovable, preview déclarée prête. [Plan et preuves](docs/plan_changement_interlocuteur_manuel.md)
  et [prompt autonome du lot 2](docs/prompt_reprise_switch_personnages_lot_2.md).
- Dernière revue : trois cas émotionnels reconnus à tort comme refus reproduits
  puis corrigés ; les vetos exigent un objet de transfert. Finalisation et
  clôture dans la [PR #55](https://github.com/memoways/ava-proto1/pull/55),
  sans branchement runtime.
- Runtime, interface, voix, mémoires et Cloud inchangés. Le switching réel reste
  à brancher au lot 2 ; nouvelle pastille au lot 3. Aucune publication produit.

## [Non publié] — 2026-10-19 — Reprise automatique du micro mains libres

- Bug : en conversation mains libres (observé avec Emma, après une session
  réussie avec Max), toute coupure du flux de reconnaissance vocale coupait
  définitivement le micro, abandonnait la réplique en cours et affichait un
  toast rouge « Micro à réactiver ».
- Le micro se rouvre maintenant seul (3 tentatives à 0,3 s / 1 s / 2,5 s) ;
  la conversation, la mémoire et la réplique en cours ne sont pas touchées.
  Le toast rouge n'apparaît qu'après l'échec des 3 tentatives.
- Un contrôle toutes les 2 s relance aussi un micro censé écouter mais sans
  flux STT connecté, et une capture remplacée pendant son ouverture n'est
  plus abandonnée en silence.
- Nouveaux événements `prd4_mic_recovery` / `prd4_mic_recovery_failed`
  (raison de la coupure incluse) pour retrouver la cause réelle.
- Non vérifié avec un vrai micro (aucun appel vocal possible dans le bac à
  sable) ; livraison via Lovable / Lovable Cloud uniquement.

## [À publier via Lovable] — 2026-10-19 — Personnages cadrés dans leur monde

- Bug « sorties de contexte » : Max donnait une recette, Emma répondait sur
  Notion. Règle de hors-champ unique (`src/agents/worldBoundary.ts`) ajoutée au
  contrat de conversation des quatre variantes de prompt (legacy, compact,
  rich_v2, optimized_v3) : refus en rôle, sans début de réponse, retour à la
  situation et à la pandémie, « une autre fois, pas maintenant ».
- Prompt statique uniquement : aucun appel LLM ni filtre ajouté, donc aucune
  latence en plus sur le chemin vocal.
- Game Master (`gm-2026-10-19-p1`) : détecte un sujet hors-monde ou une réponse
  qui sort de la fiche/RAG, ajoute l'intention `hors-sujet` et écrit un
  recadrage dans `next_turn_guidance` pour le tour suivant. Un premier
  hors-sujet n'est ni un dérapage ni une fin d'appel. La règle est aussi dans
  le bloc garde-fous, donc active même si le prompt de base est surchargé.
- Aucune migration ni réglage Cloud. À valider en appel réel après publication.

## [Documentation] — 2026-10-19 — Reprise du switching par petits lots

- Diagnostic de l’appel Emma du 19 octobre et plan de passage Emma ↔ Max :
  validation du consentement, pastille d’appel et continuité de session.
- [Prompt du lot 1](docs/prompt_reprise_switch_personnages_lot_1.md) : contrat
  et tests préparatoires, compatibles avec le GM existant, sans branchement runtime.
- Chaque lot doit actualiser CHANGELOG, STORY et le plan, vérifier la CI avant
  fusion et fournir le prompt autonome du prochain chat. Aucun correctif
  produit, réglage Cloud ou déploiement réalisé par cette préparation.

## [Publié via Lovable] — 2026-10-19 — Latence des services vidéo

- Qualité → Latence & blocage et Latence PostHog : segment vidéo, P50/P95,
  fournisseur/identifiant d'avatar effectifs, évolution et filtre vidéo.
- Mesure passive du rendu jusqu'au premier événement de parole fournisseur,
  incluant sa voix intégrée. Échec vidéo et TTS de secours restent séparés,
  sans double comptage du total ni attente réseau ajoutée par la mesure.
- Événements existants et chronologie V2 enrichis ; historique compatible,
  sans migration. Publication par Lovable Cloud uniquement.
- [Plan et vérifications](docs/plan_mesures_latence_video.md).

## [Non publié] — 2026-10-17 — Retrait de Politique relationnelle

- Le champ vide n'est plus lu. Il disparaît de la synchro Notion, de l'éditeur
  de fiche et de `character_prompts`. La relation d'un appel se construit
  depuis Dynamique de la conversation et Sujets sensibles.

## [Non publié] — 2026-10-17 — Chunks des souvenirs éditoriaux

- Un titre `### SOUVENIR` est un chunk entier : période parente, identifiant,
  titre, Point de vue, Quand, Lieu et récit. Deux souvenirs ne sont plus
  fusionnés ni recouverts. Une page sans ce marqueur garde l'ancien découpage.
- Injection : 3 souvenirs maximum, 2 000 caractères par souvenir, 6 100 au
  total. Un souvenir qui ne tient pas entier n'est pas coupé.
- Aucun souvenir actuel de Max (124, max 1 694) ni d'Emma (122, max 1 491)
  ne dépasse 32 000 tokens. Le profil `voyage-4-realtime` reste inchangé.
- [Plan](docs/plan_chunking_souvenirs_editoriaux.md).

## [Publié via Lovable] — 2026-10-14 — Tavus et transcription utilisateur

- Transcript utilisateur en direct et après envoi, y compris en voix seule ;
  aucune réplique personnage sous-titrée dans PRD4.
- Rattachement vidéo stable ; suppression du faux stall sur `suspend`, image
  de secours bornée à 640 px / 2 captures par seconde. Tavus attend audio +
  vidéo, conserve le flux lors du renouvellement d'une piste et vérifie
  `play()` avant parole. Événements de parole filtrés par conversation et
  dédoublonnés ; micro/caméra non publiés comme auparavant.
- Deepgram conserve la fenêtre de finalisation de 1,5 s en l'absence
  d'acquittement, au lieu de conclure sur un ancien/interim incomplet. Avec
  `from_finalize`, la finalisation reste immédiate. Acquittement tracé en V2.
- Diagnostics techniques Tavus réseau, pistes, refus de lecture et CPU Daily,
  sans dialogue ou secret. [Plan](docs/plan_tavus_audio_transcription.md).
- PR #43 fusionnée dans `95d061d`, CI de branche et de main vertes :
  582 tests unitaires, 34 intégration, 48 régression et 45 E2E.
  Publication effectuée par Ulrich dans Lovable. Recette sur le domaine publié,
  environnement sandbox-ulrich, dans l'expérience réelle avec Max sur Brave :
  transcription observée en direct et conservée pendant la réponse ; Ulrich
  confirme le fonctionnement après deux échanges, puis clôture l'appel.

## [Publié via Lovable] — 2026-10-14

### Lot 3 / P2 — écoute libre, interruptions confirmées et voix seule

- Interruption acoustique candidate puis confirmée, pause/reprise des samples
  non lus dans le même contexte Gradium, sans reçu ni GM au rejet. Capture
  AudioWorklet pour Gradium/AssemblyAI, phonème suivant retenu pendant flush,
  barrières de génération et arrêt sur perte de micro ; Deepgram manuel et
  keepalive conservés. Voix seule accessible sous flag false par défaut,
  secours vocal fixe et presets épinglés dans V4 sans migration.
- Les quatre outils du MCP Ava ont été testés avec succès ; README et
  [plan P2](docs/plan_lot_3_ecoute_libre_interruptions.md) précisent le routage
  natif du Cloud Lovable. Deux GM P1 failed retrouvés, aucune cause démontrée
  ni tuning. Contrat P1, voix, canon, cadre, transferts et batch conservés.
- PR #38 squash dans `48f4d52`, deux revues finales sans constat et CI verte :
  568 unitaires, 34 intégrations, 46 régressions, 45 E2E sans retry. Preview
  synchronisée et canary sandbox-ulrich préparée. Première recette humaine
  échouée : transfert AudioWorklet détache le tableau avant réallocation,
  qui devient de taille zéro. Test avec transfert réel reproduit la perte ;
  allocation du suivant avant transfert corrigée et qualité locale verte.
  Canary P2 désactivée pendant correction ; PR #39 fusionnée dans `aef4dfb`,
  CI 568/34/46 +45 E2E sans retry. Recette corrigée Max/Emma complète et voix
  habituelles ; interruption Max puis nouvelle réponse sans replay, micro-off
  réactivable, V4 et preset isolés vérifiés dans Lovable Cloud.
- Publication native lancée ; contrôle MCP détecte une régression de schéma :
  transform des milestones non sérialisable en JSON Schema, bloquant les quatre
  outils au chargement. Cause confirmée par logs Cloud et sérialiseur SDK réel.
  default(null) conserve les anciennes mesures absentes, test rouge/vert ajouté,
  PR #40 squash dans `0daa7e3`, deux revues finales sans constat et CI
  569/34/46 +45 E2E sans retry ; CI main après fusion verte. Republication
  Lovable effectuée, quatre outils MCP Ava rétablis et retestés, V2 sans
  lignes invalides. Aucun changement de voix ni reconnexion OAuth.
- Sur le domaine publié, recette Max dans Brave, admin → Tester moi-même,
  sandbox-ulrich : réponse complète, voix habituelle, micro actif. UI voix
  seule observée ; reçu V4 completed avec 211 caractères livrés, 0 incertain,
  preset épinglé et mémoire isolée. Appel et capture clôturés.
- Canary P2 seulement sandbox-ulrich ; batch et défauts production conservés.
  Bruit bref preview déclaré fluide, rejet acoustique réel non observé dans
  cet essai. Pilote 300 tours/10 sessions, arrêt physique et activation
  générale non réalisés ; réserves GM P1/P0 conservées. P3 non commencé.

### Lot 2 / P1 — mémoire de livraison et streaming cohérent

- Une génération personnage produit une intention privée puis des phrases sûres.
  Montage PRD4 Max/Emma partagé, batch et laboratoires conservés ; en-tête jamais
  envoyé à la voix, erreurs SSE et annulation du reader explicites.
- Gradium incrémental par tour, voix/réglages figés, buffer borné, suivi des
  samples et timestamps ; secours transport avant son seulement, aucun replay
  après sortie. Reçus V4 isolés, contexte entendu distinct du texte généré,
  GM et résumés sur livraison confirmée. Colonnes JSONB existantes et RPC CAS
  additive avec RLS conservées ; aucune transformation de données.
- Flag Sortie vocale progressive désactivé par défaut ; canary activée uniquement
  dans sandbox-ulrich. PR #33 à #37 fusionnées : typage compatible Lovable,
  diagnostic des fins SSE et format privé compact, puis restauration des quatre
  fichiers hors lot modifiés automatiquement par Lovable. Revues finales sans
  constat et CI verte : 46 régressions, 546 unitaires, 34 intégrations,
  36 E2E sans retry. RPC appliquée, deux proxies livrés dans Lovable Cloud ;
  types/build et contrôle Deno P1 Lovable vérifiés.
- Les deux coupures réelles `finish_reason=length` provenaient d'un format privé
  trop volumineux pour le budget existant. Intention compacte et parole bornée
  partagent ce budget ; max_tokens, modèle, voix, délais, prompts éditoriaux,
  canon, cadre commun, transferts, migrations P0 et batch conservés.
- Preview Brave, admin → Tester moi-même, sandbox-ulrich : réponse Max complète,
  arrêt puis nouvelle réponse cohérente sans replay, réponse Emma complète avec
  sa voix habituelle, aucun JSON/consigne privée entendu. Reçus V4 vérifiés :
  préfixe interrompu distinct du reste incertain, reçus isolés par personnage.
  Un timeout GM après la reprise Max est documenté ; aucun taux d'échec ou gain
  de latence statistique revendiqué. Appels clôturés. P2/P3 non commencés.
  Publication native Lovable depuis `19cfa5f` (code `fe9c954`) ; domaine publié
  vérifié dans Brave, réponse Max complète et reçu V4 intégralement livré.
  Deux timeouts GM post-tour de 12 secondes sont conservés comme réserve,
  sans cause démontrée ni réglage modifié. Production conserve le batch.
  CI finale sur `19cfa5f` verte avant publication ; appels et micros clôturés.
  [Plan P1](docs/plan_lot_2_memoire_streaming_coherent.md).


## [Publié via Lovable] — 2026-10-13

### Complément de recette P0 — bilan, sans nouvelle publication

- Suite clarifiée : **oui au lot 2/P1**, prompt de reprise
  [sauvegardé](docs/plan_lot_2_memoire_streaming_coherent.md). Les réserves P0
  restent documentées ; aucun défaut de code bloquant démontré. P1 prêt à
  lancer dans le prochain chat, aucune implémentation ni publication nouvelle.

- Recette humaine exécutée dans Brave, via l'admin publié → Tester moi-même /
  Sandbox Ulrich : fin naturelle de cinématique confirmée par
  cinematic_completed/skipped=false, retour chez Emma et nouvel échange
  vocal attestés dans la même session. Prompt post-vidéo exact non conservé.
- Demande unique vers Max : GM exécuté, recommandation handoff et classement
  accept, mais contrôle de consentement rejetant les réponses d'Emma.
  Aucun bouton, offre persistée ou transfert ; « transfert accepté non observé ».
  Replay local du contrôle réel confirme ce résultat. Les conditions complètes
  d'une offre affichable ne sont pas établies ; aucun correctif spéculatif.
- Écart Emma du 12 octobre retrouvé : réponse technique hors récit après
  des fragments utilisateur techniques ; GM demandant d'abord le retour au
  récit puis encourageant cette aide. Fiche/version Emma confirmées, cadre
  éditorial désactivé, aucun prompt complet conservé pour la session.
  Cause de code non prouvée, aucune correction de prompt ou de réglage.
- 26 tests ciblés du cadre commun et de l'orchestrateur passent. Dernier
  code publié `f251eb3` inchangé ; P1 prêt à lancer, non commencé.
  [Protocole et preuves](docs/plan_lot_1_observabilite_latence.md).
- Appel clôturé proprement, micro fermé, compteur0 et contrainte non négative
  conservée. Aucun prompt, réglage ou code modifié ; aucune republication.
  Passage P1 retenu pour la reprise suivante, réserves conservées.
  Aucun gain de latence revendiqué.

Cette section donne l'état livré après les derniers contrôles. Les entrées
plus anciennes conservent leur état au moment de leur rédaction.

### Appels proposés par le Game Master

- Pendant la conversation, les boutons Appeler Max/Emma apparaissent seulement
  après une recommandation du GM exécutée, validée par les gardes narratives,
  et un accord explicite du personnage. Le joueur choisit Appeler ou Rester ;
  une demande vocale ne provoque plus de transfert automatique. Le choix du
  premier personnage reste disponible à l'écran initial.
- Les refus et hésitations du personnage restent prioritaires, y compris
  quand le GM classe sa réponse comme un accord. Un GM retardé, échoué,
  périmé ou une décision bloquée par les règles n'active aucun bouton.
- L'appel autorisé coupe capture et audio, annule le tour abandonné et joue
  les trois sonneries. Session, timer et historiques isolés sont conservés ;
  doubles clics, transcriptions et callbacks tardifs sont écartés. Les appels
  autorisés sont tracés avec la source `gm` et des clés de tentative distinctes.
- La reprise ne restaure que les offres portant une approbation GM sous la
  version d'orchestration de la session. Les anciennes offres non approuvées
  n'ouvrent aucun bouton. Aucun prompt, réglage vocal ni nouvelle migration
  modifié pour cette correction.
- [PR #32](https://github.com/memoways/ava-proto1/pull/32), fusion `f251eb3`,
  publiée via Lovable. CI avant et après fusion vertes : 44 régressions,
  494 unitaires, 30 intégrations, 33 E2E, typecheck, lint et build ; deux revues
  indépendantes sans constat restant. Max et Emma contrôlés en preview puis
  sur le domaine publié : zéro bouton de transfert par défaut et clôture propre.
- La branche positive GM + consentement + clic est couverte automatiquement ;
  un transfert accepté pendant une conversation humaine reste non observé.
  Plan et preuves : [appels proposés par le GM](docs/plan_changement_interlocuteur_manuel.md).

### Appels répétés et persistance cohérente

- La migration explicitement autorisée de la
  [PR #31](https://github.com/memoways/ava-proto1/pull/31) remplace le plafond
  historique `handoff_count <= 1` par un compteur non négatif. Appliquée dans
  Lovable Cloud ; données, droits et RLS conservés. Les règles narratives du GM
  continuent de limiter les transferts autorisés.
- Si l'enregistrement de session échoue, le personnage et le compteur restent
  inchangés ; l'offre approuvée reste disponible pour réessayer. Le changement
  d'interlocuteur n'est appliqué qu'après confirmation de persistance.
- L'appel libre ajouté dans la [PR #30](https://github.com/memoways/ava-proto1/pull/30)
  était une étape intermédiaire publiée, remplacée par la règle GM de #32.
  Ses anciens contrôles réels dans les deux sens ne prouvent pas un accord GM.
  Ne pas réintroduire le plafond 1 sur les compteurs historiques supérieurs à 1.

### Lot 1 / P0 — Observabilité vocale V2

- Chronologie PRD4 distincte des historiques V1 : tentatives commencées,
  terminées, interrompues, échouées ou sans audio ; observations GM séparées.
  Attribution des fournisseurs/modèles/transports effectivement exécutés,
  spans RAG/LLM/GM et couverture explicite des jalons disponibles.
- Vues admin et outils MCP Ava lisent des projections techniques filtrées et
  paginées, sans dialogue ni secret. Une donnée absente reste absente ; elle
  ne devient ni zéro ni succès. Collecte bornée et asynchrone hors chemin vocal.
- Dépendances alignées pour une installation propre ; SDK MCP 3.0.5 et Zod 4
  isolé du Zod 3 des formulaires, fonction MCP régénérée par le SDK. Migration
  de stockage V2 additive autorisée et appliquée via Lovable Cloud.
- Corrections du diagnostic quota et de l'ordre des jalons de capture : les
  requêtes autorisées ne sont plus classées comme refusées ; la capture est
  mesurée depuis son démarrage et sa disponibilité, sans inventer une fin
  acoustique de parole ou un premier token du LLM batch.
- Frontend P0 publié via Lovable le 13 octobre. Max et Emma en mains libres et
  interruption observés sur le domaine publié ; PTT et capture sans parole
  vérifiés en preview. Les quatre outils MCP Ava et la vue admin V2 répondent.
- Baseline P0 publiée, avant le correctif des boutons GM : 4 tentatives
  (2 terminées, 2 interrompues),
  12 événements V2 et 4 observations GM. Pour les deux tours terminés,
  décision applicative → sortie audio estimée : p50 4 218,5 ms / p95 4 261,25 ms.
  Couverture partielle, fin physique de parole non mesurée, aucun gain revendiqué.
  Zéro événement PostHog sur cette même cohorte signifie absence de données,
  pas latence nulle ; le contrôle croisé positif en preview est distinct.
- Publication autorisée avec limites : transfert GM accepté non testé en réel,
  cinématique déclenchée puis passée (fin de lecture non attestée), écart de
  rôle Emma du 12 octobre inexpliqué. Versions exactes des artefacts Edge déployés
  et refus d'un compte non-admin réel non attestés. Lot 2 non commencé.
  Preuves et baseline : [plan P0](docs/plan_lot_1_observabilite_latence.md).

### Session renouvelée pour les appels vocaux

- Les requêtes protégées utilisent la session courante après renouvellement
  du jeton Supabase. La déduplication reste limitée aux connexions simultanées ;
  elle ne conserve plus le premier jeton indéfiniment.
- Deux tests reproduisent le jeton périmé après renouvellement et après
  expiration du cache court, puis passent avec la correction. Aucun quota,
  fournisseur ou réglage vocal modifié. [PR #29](https://github.com/memoways/ava-proto1/pull/29)
  fusionnée et incluse dans le P0 publié ; micro réel fonctionnel en preview
  après correction, puis échanges réels Max/Emma sur le site publié.

### Décrochage après redémarrage de l'expérience

- Un appel lancé après Recommencer l'expérience conserve sa séquence même
  si le parent se rend chaque seconde. Décrochage à cinq secondes, dernière
  callback appelée une seule fois, délais annulés lorsque l'écran se ferme.
- Test de reproduction rouge puis vert ; [PR #28](https://github.com/memoways/ava-proto1/pull/28)
  fusionnée et incluse dans le P0 publié. Les nouveaux appels Max/Emma ont été
  contrôlés en preview puis sur le domaine publié.

## [Non publié]

### Lot 4 / P3 — GM, RAG, prompts et buffers comparés — 2026-10-14

- Diagnostic GM borné : raisons d'exécution explicites, plancher effectif de
  950 tokens, JSON incomplet invalidé, sorties et mémoire neutralisées lorsque
  le GM n'est pas exécuté ou que la persistance échoue. Le reçu vocal reste
  indépendant ; les réserves P0/P1/P2 et les deux timeouts historiques restent
  ouvertes.
- Mémoire, prompts et runtime partagés : déduplication des lectures en vol,
  invalidation versionnée, résumé monotone et snapshot runtime partagé borné.
  Le banc GM compare trois cas, deux modèles au plus et les variantes de prompt
  baseline/draft, avec p50/p95 interpolés et export.
- Le laboratoire RAG compare courant/léger/sans rerank et exporte variante,
  latences, erreurs et révisions source/built du corpus. Gradium conserve le
  défaut 300/200 ms ; les presets 160/240 sont comparables dans le banc et les
  compteurs de rebuffer/underrun et trous logiciels remontent au MCP Ava. Les
  seuils de prébuffer/rebuffer ne sont pas présentés comme des durées acoustiques
  mesurées.
- Vérifications locales passées : 46 régressions, 575 unitaires, 34
  intégrations, typecheck, lint, build et 45 E2E multi-navigateurs sans retry.
- PR [#41](https://github.com/memoways/ava-proto1/pull/41) revue et squash-merge
  dans `main` à `75ef4d9`. La CI post-merge
  [38559843781](https://github.com/memoways/ava-proto1/actions/runs/38559843781)
  est verte, avec `test:quality` et 45 E2E multi-navigateurs sans retry.
- Lovable Cloud a synchronisé ce SHA et publié le déploiement
  `e4dfc5dc-1685-4a24-881d-bbf74294495e`. Preview et domaine publié ont été
  contrôlés dans Brave ; les onglets `sandbox-ulrich` et admin → « Tester
  moi-même » sont préparés. La recette vocale humaine reste à exécuter par
  Ulrich ; aucune parole synthétique n'a été injectée.

### Préparation du lot 4 / P3

- [Prompt complet de reprise](docs/plan_lot_4_gm_rag_reglages_mesures.md)
  sauvegardé : diagnostic GM borné, mémoire en arrière-plan versionnée,
  contexte dédupliqué, RAG/prompts/prébuffer comparés un levier à la fois.
  Bilan P2 et tableau du plan général actualisés ; réserves GM/P0/P2 et
  pilote non réalisé conservés. Référence main `77db463`, nouveau manifest
  Lovable préservé. Aucun code, réglage ou déploiement P3 modifié ici.

### Préparation du lot 3 / P2

- [Prompt complet de reprise](docs/plan_lot_3_ecoute_libre_interruptions.md)
  sauvegardé : préflight ciblé des deux timeouts GM P1, interruption acoustique
  candidate/confirmée/rejetée, capture continue et UI voix seule. Contrat P1,
  stratégie texte et batch conservés ; pilote et activation générale restent
  distincts. Aucun code, réglage ou déploiement modifié par cette préparation.
  P3 reste hors périmètre.


Les mentions de non-publication et les listes de recette des entrées du
12 octobre ci-dessous décrivent leur état initial. Le bilan P0 publié ci-dessus
actualise les parcours effectivement contrôlés, sans valider les travaux
éditoriaux, synchronisations ou autres recettes qui ne l'ont pas été.

### 2026-10-12 — Choix du film après l'intro, retrait du champ « Profondeur par niveau », conversation mains libres

- Après la vidéo d'introduction, un écran pleine image (grange, famille
  réunie) propose deux boutons : « J'ai vu le film » / « Je n'ai pas vu le
  film ». La réponse est enregistrée en session et transmise au Game Master
  et au personnage via le cadre d'expérience, même quand le cadre éditorial
  est désactivé. Regarder l'intro ne signifie plus avoir vu le film.
- L'écran de choix du personnage affiche « Ils ont besoin de ton soutien.
  Approche-les avec douceur. A qui veux-tu parler ? » et un bouton
  « Revoir la vidéo d'introduction » qui préserve la réponse au film.
  L'ancien onboarding bénévole est masqué du parcours mais conservé dans le
  code (pas encore supprimé).
- Le champ Notion « Profondeur par niveau », inexistant dans la base
  Caractères, est retiré de l'app et de la base (colonne supprimée,
  synchronisation et éditeur de fiches nettoyés). L'erreur de resync
  correspondante ne peut plus se produire.
- Conversation vocale mains libres (désactivée par défaut, réglable dans
  Expérience → Orchestration) : micro toujours à l'écoute sans bouton,
  fin de parole détectée dans l'app après un silence réglable, possibilité
  d'interrompre le personnage en parlant (barge-in) avec seuil de mots
  réglable. Une réplique interrompue est conservée en entier en mémoire.
- Validation : tests unitaires du cadre, du routage et des règles mains
  libres ajoutés et verts ; échec Inworld connu sans lien. Pas d'appel vocal
  réel vérifié ; tests E2E navigateur bloqués (Chromium absent du bac à sable).
  Aucune publication du site en Production.
- Plans : [onboarding bénévole](docs/plan_onboarding_benevole.md) et
  [conversation mains libres](docs/plan_conversation_mains_libres.md).

#### Restant pour compléter

- Vérifier à l'oreille un appel mains libres avec Max et Emma : coupure en
  fin de parole, interruption sans coupure intempestive, réglages de silence.
- Relancer un resync Notion et contrôler l'absence d'erreur de champs.
- Terminer les tests E2E du parcours film dès qu'un navigateur de test est
  disponible.

### 2026-10-12 — Game Master réglé dans l'application, retrait du legacy

- Les réglages du Game Master ne proviennent plus de Notion : contexte de
  l'expérience, questions ouvertes et garde-fous sont éditables dans
  Expérience → Réglages Game Master et versionnés avec l'orchestration
  (brouillon → version publiée dans l'environnement choisi).
- Ajout des réglages de prudence face à un statut revendiqué (policier,
  psychologue…), de tolérance aux dérapages et de vitesse d'ouverture.
- Retrait de l'ancien moteur de conversation, du GM pré-tour, de leurs
  réglages obsolètes, des écrans âge/genre/lien familial et de `summarize-role`.
  Le directeur post-tour reste le moteur actuel.
- La fiche Game Master et ses extraits ont été retirés de la base de l'app ;
  la synchronisation Notion ignore cette fiche, même si elle réapparaît.
  Notion reste la source éditoriale des personnages et du monde narratif.
- Corrections ciblées dans les propriétés « Qui t'appelle » et « Dynamique de
  la conversation » de Max et Emma dans Notion : aucun lien, rencontre ni
  confiance préalable inventés. Resynchronisation à effectuer par Ulrich.
- Vidéo introductive remplacée par l'asset Gumlet `6acc8341689a80cf2e4a427d` ;
  autoplay avec son conservé. Tests réussis ; lecture réelle encore à vérifier.
- Validation déjà réalisée lors de l'implémentation : tests de garde-fous
  ajoutés. Aucune publication du site en Production.
- Plans : [GM dans l'app](docs/plan_game_master_reglages_app.md) et
  [GM multipersonnage](docs/plan_game_master_multipersonnage.md).

#### Restant pour compléter

- Configurer et publier une version GM dans une sandbox, puis vérifier de
  vraies conversations Max/Emma : film vu/non vu, présentation facultative,
  statut revendiqué, dérapages, passages autorisés et reprise après refresh.
- Resynchroniser les fiches Max/Emma corrigées et contrôler le cadre obtenu.
- Élargir `RuntimeCharacter` (encore `max | emma`), les alias de changement et
  le mapping de `summarize-session` avant toute activation d'Ava ou de Léo ;
  vérifier ensuite l'isolation et la readiness de chaque personnage.
- Arbitrer les questions éditoriales ouvertes (référence au film, joueur qui
  demande qui il incarne), puis calibrer ouverture et retenue par personnage.

#### Questionnaire — tâche distincte, à réaliser plus tard

- Aucune modification du questionnaire ni de sa synchronisation dans ce lot.
- Revoir les questions 3 (rôle « à inventer »), 4 (résumé de personnage qui
  n'existe plus) et 6 (Max nommé alors que l'expérience est multipersonnage).
- Définir et valider les nouvelles questions sur la compréhension du cadre
  bénévole et la prise en compte de ce cadre par le personnage appelé.
- Aligner le formulaire, les types, la lecture admin et le mapping Notion ;
  versionner les nouvelles réponses sans altérer les réponses historiques,
  puis tester la sauvegarde et la synchronisation de bout en bout.

### Game Master multipersonnage — cadre commun
- Cadre commun (rôle bénévole, parcours vu / non vu, posture pudique / ouverte) partagé par le personnage et le Game Master, réglable et versionné dans l'onglet Game Master. Désactivé par défaut.
- Passages du GM limités aux personnages actifs de la version ; prompt du GM sans noms en dur.
- Sessions : version des fiches personnages et du GM enregistrées. Plan : `docs/plan_game_master_multipersonnage.md`.

### Connexion HeyGen (LiveAvatar)

- Analyse de la dépréciation HeyGen v1/v2 (fin de support le 31/10/2026) : elle
  concerne l'API REST vidéo, que le projet n'utilise pas. Le streaming
  LiveAvatar (`api.liveavatar.com/v1`) n'est pas déprécié.
- SDK navigateur `@heygen/liveavatar-web-sdk` 0.0.18 → 0.0.19. Rupture
  d'interface : le micro s'activait par défaut ; `voiceChat` est désormais
  explicitement réglé sur `{ defaultMuted: true }` pour garantir que le micro
  reste exclusivement au pipeline STT d'Ava.
- Sonde de diagnostic de l'admin migrée de `api.heygen.com/v2/avatars` vers
  `v3/avatars`.
- Validation : typecheck propre, tests de l'avatar en direct verts, Edge
  Function `streaming-avatar-session` redéployée. Production inchangée.
- Plan : `docs/plan_heygen_liveavatar_mise_a_jour.md`.

### RAG Voyage

- Ajout des rerankers Voyage `rerank-3` et `rerank-3-lite` (configuration RAG,
  laboratoire RAG, `query-rag` avec liste autorisée). `rerank-2.5*` conservés
  pour rollback. Plan : `docs/plan_rag_voyage_mise_a_jour.md`.


### Thème du back-office

- Ajout d’une bascule clair/sombre dans l’en-tête de l’administration, avec
  mémorisation locale du choix pour chaque navigateur.
- Nouvelle palette claire à fond blanc pour les cartes, formulaires, onglets,
  menus et notifications ; les badges de statut restent lisibles dans les deux
  modes.
- Le thème reste strictement sombre dans l’expérience joueur, quelle que soit
  la préférence choisie dans le back-office.
- Détail : `docs/plan_theme_clair_sombre_backoffice.md`.

### Onboarding du bénévole

- Nouvelle étape courte (trois cartes) entre l'introduction et le choix du
  personnage : rôle de bénévole d'un dispositif de soutien, posture d'écoute
  sans qualification médicale, connaissance des faits via le compte rendu
  transmis aux autorités, aucune relation préalable. Aucun formulaire, aucune
  donnée personnelle, aucun nom d'association.
- Le cadre est transmis au personnage, à la mémoire et au Game Master dès le
  premier tour par le canal joueur existant ; il interdit explicitement toute
  rencontre, relation ou confiance inventée. Générique pour tout personnage.
- Progression mémorisée localement : reprise à la carte en cours après un
  rafraîchissement, pas de rejeu automatique après complétion, relecture depuis
  le choix du personnage via « Revoir le contexte ».
- Analytics : affichage, carte vue, complétion (durée) et relecture.
- Validation : tests unitaires et de composant verts, typecheck propre, parcours
  bout en bout mis à jour pour franchir l'onboarding avant le choix du personnage.
- Détail : `docs/plan_onboarding_benevole.md`.


### Relations crédibles, GM renforcé et multipersonnage natif

- Ajout d'une politique relationnelle versionnée par personnage, de trois
  paliers cachés (`contact`, `link`, `trust`) et d'une ouverture par
  sujet. La directive du tour est calculée localement et injectée dans toutes
  les variantes de prompt, sans appel IA bloquant supplémentaire.
- Le GM post-tour reçoit désormais la politique, l'état courant, la directive
  appliquée et la réplique diffusée. Ses propositions sont validées avant
  persistance ; erreurs, doublons, résultats périmés et changements appliqués au
  mauvais personnage conservent le dernier état valide.
- La mémoire V3 sépare les faits déjà confiés de la disposition actuelle à
  parler et conserve un état relationnel par personnage lors d'un changement ou
  d'une reprise de session.
- Registre multipersonnage commun pour le runtime et les tests : Max et Emma
  sont actifs à égalité, Ava et Léo restent indisponibles, et une identité
  absente ou inconnue ne revient plus silencieusement vers Max.
- Le choix et l'appel affichent le cadre de rencontre provenant de la fiche
  runtime. Le champ Notion de politique relationnelle est séparé des références
  intellectuelles et visible sous forme compilée dans l'administration.
- Le banc LLM as judge rejoue le graphe public et accepte qu'une retenue
  appropriée constitue une bonne réponse.

### Mesures AVA internes et réactivité

- Les mesures internes AVA deviennent la source principale du diagnostic ;
  PostHog reste la source de tendance. Les deux vues se rapprochent par
  `session_id` / `turn_id` et affichent couverture, écarts et filtres communs.
  La vue AVA reste disponible lorsque PostHog est absent ou en échec.
- Correction de la perte du TTS dans les agrégations synthétiques : la
  reproduction à 3,2 s affiche désormais 3,7 s lorsque le premier son TTS vaut
  1 s. Toutes les moyennes utilisent des segments de même sémantique.
- Mesure explicite entre validation PTT et premier son effectivement joué,
  avec origine et statut. Le premier token LLM n'est plus utilisé comme repli
  audio.
- Le GM post-tour reste mesuré pour diagnostic mais est exclu du temps
  d'attente, de la barre du joueur et du choix du blocage.

### Activé dans Lovable Cloud

- Migration relationnelle appliquée sur le projet Lovable Cloud
  `iralfqlslqndgvexixis`. Les champs `politique_relationnelle` et
  `references_intellectuelles` sont disponibles dans `character_prompts`, et
  le contrôle de préparation runtime expose désormais `situation_summary` aux
  comptes authentifiés.
- Fonctions `sync-notion` et `posthog-latency-stats` publiées depuis Lovable
  Cloud, sans modification de leurs garde-fous ni ajout d'appel IA dans le
  chemin critique.
- Le lot relationnel a été vérifié dans Lovable sur 6 fichiers et 26 tests
  ciblés : moteur relationnel, migration, mémoire GM, orchestrateur PRD4 et
  agrégations de latence internes.
- Les 44 avertissements de sécurité remontés par Lovable sont antérieurs à ce
  lot. Aucune règle d'accès existante n'a été modifiée dans ce chantier.

### Organisation éditoriale et séquence de livraison

- La propriété Notion **Politique relationnelle** existe désormais dans la
  base Caractères AVA. Les fiches actives Max Lorenzo et Emma Munz doivent
  encore recevoir leurs règles propres : moteur de l'appel, signes
  d'ouverture et de fermeture, sujets sensibles et conditions, résistance et
  initiative.
- Le chantier Notion est organisé sous une tâche maîtresse avec un chemin
  critique explicite : rédaction et validation par Romed, synchronisation et
  publication sandbox déléguables à Lovable/Codex, puis recette humaine et
  calibration Max/Emma avec les mesures AVA internes comme référence.
- Une tâche éditoriale prioritaire est assignée à Romed et documente le format
  exact attendu, les différences Max/Emma, les conflits à vérifier et les
  critères de validation. Une tâche technique séparée reste bloquée jusqu'à
  cette validation.

### En attente avant la recette

- Ne pas lancer la synchronisation tant que les politiques de Max et Emma ne
  sont pas rédigées et relues. Le texte actuel « confiance dès le début, sans
  réserve » de Max doit être arbitré pour distinguer acceptation de l'appel et
  accès à son intimité.
- Contrôler lors de la prochaine synchronisation le renommage éditorial déjà
  effectué dans Notion : le contenu de l'ancien champ « Profondeur par niveau »
  se trouve dans « Références intellectuelles ». Il doit alimenter
  `references_intellectuelles` sans conversion automatique et laisser
  `profondeur_par_niveau` vide.
- Publier ensuite une version GM identifiable en sandbox, effectuer les tests
  conversationnels Max/Emma, puis lancer la campagne d'au moins 100 tours par
  personnage. Aucune publication Production n'est encore effectuée pour ce
  lot.

Plan : [`docs/plan_orchestration_experience_et_reglages_gm.md`](docs/plan_orchestration_experience_et_reglages_gm.md).

### Corrigé

- Verrouillage de l'identité Emma/Max dans les quatre variantes de prompt à
  partir d'un contexte d'exécution exact et versionné. Une fiche absente ou
  incohérente bloque désormais la génération.
- Isolation stricte du RAG par personnage, page source et profil actif, avec
  contrôle de provenance avant reclassement puis avant injection.
- Résumés séparés par `(session_id, character_key)`, reprise filtrée et
  annulation des résultats obsolètes lors d'un changement de personnage.
- Contrôle déterministe avant affichage, voix, avatar et mémorisation des
  revendications explicites d'une autre identité, sans appel LLM supplémentaire.
- Synchronisation Notion récursive et paginée, lecture des tableaux, signalement
  des blocs non lus et remplacement transactionnel du corpus par personnage.
- Les blocs textuels Notion dont le contenu `rich_text` est volontairement vide
  sont désormais traités comme des lignes vides, sans bloquer la synchronisation.

### Déployé et vérifié dans Lovable Cloud

- Migration d'isolation appliquée au projet Lovable Cloud
  `iralfqlslqndgvexixis` ; fonctions `query-rag`, `summarize-session` et
  `sync-notion` publiées avec leurs contrôles d'accès existants.
- Profil RAG actif `voyage-4-realtime` vérifié avec 8 extraits Emma et 99 extraits
  Max. Chaque extrait actif est rattaché à son personnage et à sa page source.
- Recherche testée avec et sans reclassement : aucune fuite croisée, et toute
  requête sans identifiant de personnage valide est refusée avant la recherche.
- Les deux auto-identifications erronées visibles dans les captures sont bloquées
  avant sous-titre, voix, avatar et mémoire, sans second appel LLM. Les mentions
  et citations légitimes de Max par Emma restent autorisées.
- Le remplacement atomique du corpus conserve l'ancien contenu en cas d'erreur.
  Les 36 anciens résumés sans personnage restent disponibles pour diagnostic,
  mais ne sont plus injectés dans une conversation active.

### À finaliser dans Lovable

- La référence copiée à Max dans le préambule Notion d'Emma est corrigée et la
  fiche active commence bien par « Tu es Emma Munz ». La reconstruction
  complète du RAG reste différée jusqu'à la synchronisation contrôlée des
  politiques relationnelles Max/Emma ; le corpus actif est conservé dans
  l'intervalle.
- Valider les tests qualitatifs Max et Emma ainsi que l'isolation des
  connaissances d'Emma dans les réglages de production ; l'indicateur de
  disponibilité reste donc à `false` pour les deux personnages.

Plan : [`docs/plan_refonte_rag_caracteres.md`](docs/plan_refonte_rag_caracteres.md#10-audit-et-verrouillage-didentité-emmamax--11-septembre-2026).

### Ajouté

#### Invitations uniques de test sandbox

- Gestion des invitations externes depuis **Mon compte → Invitations de test** :
  libellé testeur, lien sans secret, mot de passe affiché une seule fois,
  révocation et suivi de l'état.
- Parcours public `/test/:invitationId` lié à une identité anonyme unique pour
  quatre heures, avec attribution serveur des sessions au compte créateur.
- Isolation Lovable Cloud par migration, RLS et deux Edge Functions, sans
  modifier la barrière Production existante.

Plan : [`docs/plan_environnements_sandbox_auth.md`](docs/plan_environnements_sandbox_auth.md).

## [0.31.0] — 2026-09-03 — LLM as judge : banc d'essai lisible et pilotable

### Ajouté

- Onglet **Qualité → LLM as judge** reconstruit en quatre étapes explicites :
  1. **Corpus Notion** (`EvalCorpusPanel`) — lien direct vers la base, bouton
     Synchroniser, date du dernier import, compteurs importées / actives /
     complètes, répartition par catégorie, tableau ligne par ligne avec ce qui
     manque. Lancement verrouillé sous 5 questions complètes
     (`EVAL_MIN_ITEMS`).
  2. **Leviers** (`EvalLeversPanel`) — rappel des réglages réellement utilisés
     et de la page où les changer, choix des modèles Max (catalogue LLM
     Config), variantes température et RAG en cases à cocher, modèle juge,
     estimation tours / appels / coût / durée, lancement, pause, reprise.
  3. **Grille de notation** (`EvalScoringPanel`) — six critères pondérables
     (0-5, pas de 0.5) : must_not 3, character_voice 2.5, must_include 2,
     tone 1.5, gold_fidelity 1, length 1. Persistés par environnement
     (`ava_eval_score_weights`).
  4. **Résultats** (`EvalResultsPanel`) — classement des configurations (note
     pondérée, écart entre les 3 passages, Δ vs config actuelle, latence
     médiane, coût, marquage « instable » > 1.5 d'écart-type), points faibles
     par critère et par catégorie, recommandations calculées **sans appel
     LLM** (bruit 0.15, écart significatif 0.3) avec la page où appliquer le
     changement, drill-down par question, export JSON.
- Moteur d'audit et d'analyse `src/services/evalJudgeScoring.ts` :
  `auditEvalCorpus`, `weightedScore`, `analyseEvalResults`, poids par défaut
  et seuils de bruit.

### Inchangé (hors périmètre)

- Prompts Max / Game Master / validateur, STT/TTS, sessions scriptées et
  rédaction du corpus (équipe, dans Notion).

Plan : [`docs/plan_llm_as_judge.md`](docs/plan_llm_as_judge.md).

## [0.30.0] — 2026-08-25 — LLM as judge (tours isolés)

### Ajouté

- Onglet Qualité **LLM as judge** : sync d'un corpus Notion (question +
  réponse visée + grille), runs OFAT texte-only (RAG → GM → Max →
  validateur, sans STT/TTS), juge LLM à température 0, classement avec
  delta vs la config live.
- Leviers V1 : modèle Max, échantillonnage, RAG. Trois passages par couple
  question × config. Pause / reprise. `feature_key` `llm_as_judge`.
- Catalogue de modèles partagé avec LLM Config : cases à cocher pour tous les
  Max du panel, référence live toujours incluse.
- Tables Lovable Cloud `eval_items` / `eval_runs` / `eval_results` (RLS
  admin, aucune lecture anon). Edge Function `sync-eval-items`.
- Base Notion corpus : `746db7ce482d410ca45bb35f316c89a9` (Storygami Home).

Plan : [`docs/plan_llm_as_judge.md`](docs/plan_llm_as_judge.md).

### Docs

- Catch-up `README` / `STORY` : bannière et livrables de la vague août 2026
  (Emma → TTS émotionnel → lisibilité → LLM as judge), session « Dernière
  session » alignée sur le lot 1 Qualité, stack TTS à jour (Gradium,
  Cartesia, `PerformanceIntent`).

## [0.29.3] — 2026-08-25 — Textes en blanc pur

### Changé

- Tous les textes (back-office et expérience joueur) passent en blanc pur
  `#FFFFFF` : tokens de thème + variantes d’opacité qui regrisissaient les
  descriptions. Les couleurs sémantiques (alertes, primary) restent.

Plan : [`docs/plan_textes_blanc_lisibilite.md`](docs/plan_textes_blanc_lisibilite.md).

### Docs

- Catch-up `CHANGELOG` / `STORY` : rollup session 2026-08-25 (Emma → TTS
  émotionnel → lisibilité) et entrées manquantes 0.26.1–0.26.3 (URLs admin,
  switch d’environnement, sync Cinématiques).

## [0.29.2] — 2026-08-25 — Inworld : collision `performance.now`

### Corrigé

- Tester / Écouter Inworld plantait (`performance.now is not a function`) :
  la variable d'intention masquait l'API Timing. Hume n'était pas affecté.
- TTS Config prévient quand le provider **actif en jeu** (ex. Gradium) ne
  peut pas rendre l'intention audible — l'audition Hume/Inworld ne change
  pas la voix de l'appel.

Plan : [`docs/plan_tts_pilotage_emotionnel.md`](docs/plan_tts_pilotage_emotionnel.md).

## [0.29.1] — 2026-08-25 — Audition TTS : où l'intention s'entend

### Corrigé

- TTS Config indique pour chaque provider si l'intention de jeu est audible
  (Hume / Inworld), faible (ElevenLabs sauf v3, Gradium) ou limitée au
  volume/vitesse en français (Cartesia).
- Les puces d'émotion ne jouent plus « rien » en silence : texte d'aide +
  boutons **Écouter Hume** / **Écouter Inworld**. Intensité d'audition portée
  à 2 pour que l'acting NL se distingue.
- Cartesia : CORS aligné, voix `{ mode: "id" }`, erreur claire si
  `proxy-tts-cartesia` est injoignable (`Failed to fetch`).

Plan : [`docs/plan_tts_pilotage_emotionnel.md`](docs/plan_tts_pilotage_emotionnel.md).

## [0.29.0] — 2026-08-25 — Pilotage émotionnel TTS

### Ajouté

- Intent de jeu `PerformanceIntent` dérivé de la réplique (lexique FR), du
  personnage et de la mémoire GM du tour précédent — sans LLM supplémentaire.
- Mapping par tour vers Hume (`description` + `speed`), Inworld (`instruction`),
  ElevenLabs (style/vitesse, tags v3 si le modèle est `eleven_v3`) et Gradium
  (`temp` / `padding_bonus`).
- Provider Cartesia Sonic 3.5 (`proxy-tts-cartesia`, secret `CARTESIA_API_KEY`) :
  volume et vitesse par tour ; tags d'émotion omis en français.
- Audition d'émotion dans Admin → TTS Config (même phrase, colère / tristesse /
  peur / calme, etc.).

### Conservé

- Deepgram reste STT uniquement. Eleven v3 n'est pas le modèle par défaut.
- Pas de migration BDD.

Plan : [`docs/plan_tts_pilotage_emotionnel.md`](docs/plan_tts_pilotage_emotionnel.md).

## [0.28.0] — 2026-08-25 — Réglages Gradium TTS par personnage

### Ajouté

- Sélecteur Max / Emma dans Admin → Technique avancée → TTS Config → Gradium.
- Réglages fins Gradium distincts par personnage (temp, similarité, vitesse,
  rewrite, pronunciation), testables en REST et en streaming avec la Voice ID
  Orchestration du personnage choisi.
- Le runtime transmet `characterKey` à Gradium pour appliquer ces réglages
  pendant l’appel.

### Conservé

- Voice ID et provider TTS restent dans Expérience → Réglages personnages.
- Format audio et streaming WebSocket restent globaux. Aucune migration BDD.

Plan : [`docs/plan_gradium_tts_par_personnage.md`](docs/plan_gradium_tts_par_personnage.md).

## [0.27.2] — 2026-08-25 — Emma joignable dès qu’elle est activée

### Corrigé

- Le sélecteur offre Emma dès qu’Orchestration l’active, sans attendre le
  badge « configuré » (voix, ouverture, validations qualitatives).
- Un passage vers Emma n’exige plus cette checklist : repli d’ouverture
  « Allô ? » et TTS par défaut si la voix n’est pas encore renseignée.

## [0.27.1] — 2026-08-25 — Max reste joignable si la checklist runtime est incomplète

### Corrigé

- Le sélecteur ne verrouille plus Max (ni tout le plateau) lorsque le profil
  runtime sandbox/prod n’a pas encore le badge « configuré ». Emma reste
  conditionnée à ce badge ; Ava et Léo restent verrouillés.

## [0.27.0] — 2026-08-25 — Emma au départ et passage Max ↔ Emma

### Ajouté

- Max et Emma peuvent ouvrir l’appel depuis le sélecteur dès que leur profil
  runtime est `enabled` et prêt. Ava et Léo restent indisponibles.
- Demande explicite du joueur pour parler à l’autre personnage : le locuteur
  en ligne accepte, objecte ou hésite in character. Un accept lance l’appel ;
  un retour vers un personnage déjà contacté reprend sa conversation, sans
  phrase d’ouverture.
- Suggestions de passage bidirectionnelles du Game Master, avec confirmation
  joueur, cooldown, plafond de session et règles thèmes/topics éditables dans
  Orchestration.
- Isolation stricte : chaque message est tagué `spokenWith`, la mémoire V2 est
  privée par personnage, le résumé de session est caché par personnage et
  n’est plus calculé sur le log global.

### Modifié

- L’écran d’appel affiche le portrait et le nom du personnage appelé.
- Le quota unique Max → Emma (`0 | 1`) est remplacé par un plafond plus élevé
  (défaut 8) et une pause minimale entre deux suggestions GM.
- Admin Orchestration : Emma n’est plus seulement une destination de handoff ;
  Max n’est plus l’entrée obligatoire.

### Compatibilité et validation

- Aucune migration destructive, aucun hébergeur ni projet Supabase hors
  Lovable. Le log JSON de session et la mémoire V2 suffisent.
- Les versions d’orchestration déjà publiées conservent l’ancien plafond
  d’un handoff jusqu’à republication.
- 259 tests unitaires, typecheck et lint ciblé validés. Plan :
  [`docs/plan_emma_conversation_switch.md`](docs/plan_emma_conversation_switch.md).

## [0.26.3] — 2026-08-21 — Sync Cinématiques Notion + historique

### Ajouté

- Expérience → Cinématiques : synchronisation Notion → app avec filtre
  `État = En ligne`, compteurs (sync / ignorées / sans média), et historique
  des 3 derniers runs (ajouts / retraits de titres) côté réglages d’environnement.
- `sync-notion` remonte `video_sync_errors` pour les échecs par titre.

## [0.26.2] — 2026-08-21 — Switch d’environnement réservé

### Sécurité

- Le sélecteur sandbox / production n’est plus exposé à tout compte admin :
  seul le compte allowlisté (`ENVIRONMENT_SWITCH_EMAIL`) peut changer de
  contexte de réglages.

## [0.26.1] — 2026-08-14 — URL lisibles au back-office

### Ajouté

- Chemins canoniques `/admin/<rubrique>/<page>` et
  `/admin/donnees/sessions/<id>` ; les anciens `?tab=` sont redirigés.
- Navigation centralisée dans `adminNavigation` ; détail de session ouvrable
  par URL directe.

Plan : [`docs/plan_urls_admin.md`](docs/plan_urls_admin.md).

## [0.26.0] — 2026-08-21 — Environnements isolés et accès nominatifs

### Ajouté

- Quatre contextes de réglages (`prod` et trois sandboxes) avec résolution
  sandbox → production → défaut codé et stockage navigateur cloisonné.
- Authentification admin nominative via Supabase Auth et `admin_users`, sélecteur
  d'environnement persistant, signalétique production/sandbox et lancement de
  l'expérience dans le contexte actif.
- Portail public cinématique protégé par un mot de passe vérifié côté Lovable
  Cloud, sans exposition de sa valeur au navigateur.
- Attribution des sessions par environnement, contexte, campagne, testeur et
  compte membre, avec filtres back-office et dimensions PostHog correspondantes.
- Onglet Alertes interne et exclusion par défaut des sessions sandbox dans les
  vues de consommation et de latence.

### Sécurité et compatibilité

- Migration additive/idempotente, politiques RLS conservant les écritures du
  parcours public et migration inverse documentée.
- Aucun nouvel appel réseau n'est ajouté au hot path voix : les réglages sont
  toujours hydratés au bootstrap puis lus depuis le cache runtime.
- Livraison exclusivement via Lovable/Lovable Cloud. Le plan, l'audit de
  non-régression et la checklist de preview sont documentés dans
  [`docs/plan_environnements_sandbox_auth.md`](docs/plan_environnements_sandbox_auth.md).

## [0.55.4] — 2026-08-09 — Configuration RAG explicite et métriques historiques

### Ajouté

- Filtres temporels `24 h`, `7 jours`, `30 jours` et `Tout` sur les résultats
  RAG réellement observés dans `voice_turn_events`.
- Explication intégrée de l’échantillon, des latences p50/p95, du taux de tours
  sans résultat et de l’état « non mesuré », qui n’est plus présenté comme un
  zéro ambigu.
- Cartes comparatives pour `legacy`, `optimized_v3`, `rich_v2` et `compact_v1`,
  avec maturité, usage, statut actif et budget RAG.
- Route de prévisualisation disponible uniquement en développement sur
  `/__preview/rag-config`, plan d’implémentation et comparaison visuelle dans
  [`docs/plan_amelioration_page_configuration_rag.md`](docs/plan_amelioration_page_configuration_rag.md)
  et [`design-qa.md`](design-qa.md).

### Modifié

- Les réglages de récupération restent désormais en brouillon dans le composant
  tant que l’administrateur n’utilise pas **Enregistrer et activer les réglages**.
  Les sliders, switches et variantes ne modifient donc plus immédiatement le
  runtime via `localStorage`.
- Une action d’annulation restaure la configuration active, tandis que les
  boutons d’enregistrement en haut et en bas de la page rendent l’activation
  explicite et accessible.
- Le reranking explique maintenant qu’une désactivation conserve l’ordre cosine
  initial. La troncature Voyage explique qu’une désactivation transforme un
  dépassement de contexte en erreur et devient indisponible quand le reranking
  est coupé.
- La deadline RAG affichée est lue depuis la constante runtime effective, soit
  **3 500 ms**, au lieu de conserver le texte obsolète de 2 000 ms.
- La collecte des métriques n’est plus limitée implicitement aux 200 derniers
  événements : elle applique la période choisie et peut analyser jusqu’à 5 000
  tours par requête.

### Compatibilité et validation

- Aucun schéma, secret, projet Supabase, Edge Function, hébergeur ou pipeline
  externe n’est ajouté. Les chiffres proviennent de Lovable Cloud et la chaîne
  de build/publication reste exclusivement Lovable.
- Build Vite réussi, lint ciblé sans erreur, `git diff --check` valide, suite
  unitaire complète de **240 tests** réussie sur **61 fichiers** et QA navigateur
  validée sans erreur console.

## [0.55.3] — 2026-08-09 — Dashboard PostHog interactif et diagnostic des tours lents

### Ajouté

- Série temporelle PostHog permettant de comparer les p50 et p95 du texte prêt,
  du premier son et de la latence end-to-end selon une granularité adaptée à la
  période interrogée.
- Top 25 des tours les plus lents avec heure, session, modèle, providers,
  navigateur, blocker, statut et décomposition STT → RAG → Max LLM → TTS.
- Visualisations interactives pour la décomposition des latences, les blockers,
  les providers et les actions d’expérience, avec infobulles et sélecteurs de
  métrique ou de dimension.
- Route de démonstration disponible uniquement en développement sur
  `/__preview/latency-telemetry`, alimentée par des données factices réalistes
  et exclue du bundle de production.
- Plan d’implémentation et rapport de QA dans
  [`docs/plan_dashboard_posthog_interactif.md`](docs/plan_dashboard_posthog_interactif.md)
  et [`docs/design-qa-dashboard-posthog.md`](docs/design-qa-dashboard-posthog.md).

### Modifié

- Les cinq filtres libres Personnage, Modèle Max, STT, TTS et Navigateur sont
  remplacés par des menus déroulants alimentés par les valeurs réellement
  observées dans PostHog. Les filtres actifs sont comptés, applicables
  explicitement et réinitialisables.
- Les indicateurs Sessions, Erreurs, Fallbacks et Blocker dominant utilisent une
  hiérarchie visuelle et des états sémantiques au lieu d’une grille uniforme de
  chiffres difficile à interpréter.
- L’Edge Function `posthog-latency-stats` agrège désormais la chronologie et les
  tours lents côté Lovable Cloud, sans exposer la Personal API Key au navigateur.
- Le lien externe ouvre explicitement le dashboard du projet PostHog `137897` :
  `https://eu.posthog.com/project/137897/dashboard`.

### Compatibilité et validation

- La séparation entre PostHog et les mesures internes Supabase, la comparaison
  par `turn_id`, les états d’erreur/absence de données et la décision canary sont
  conservés.
- Aucun hébergeur, projet Supabase ou pipeline externe n’est introduit :
  l’Edge Function reste destinée exclusivement à Lovable Cloud.
- Build Vite réussi, lint ciblé sans erreur, `git diff --check` valide, suite
  unitaire complète de **239 tests** réussie sur **61 fichiers** et QA visuelle
  validée sans erreur console.
- Le binaire Deno n’étant pas disponible localement, la compilation finale de
  l’Edge Function reste à confirmer par la chaîne Lovable Cloud avant
  publication.

## [0.55.2] — 2026-08-07 — Orchestration globale et éditeur GM réellement câblés

### Ajouté

- L’orchestration de l’expérience regroupe désormais la durée, l’affichage
  on/off du questionnaire final et les personnages actifs. Max reste le point
  d’entrée obligatoire du prototype ; Emma peut être activée pour autoriser les
  handoffs lorsque sa checklist est complète.
- Nouvel éditeur structuré des réglages GM avec posture et longueur de guidance
  en sélection simple, priorités en sélection multiple, switches handoff et
  cinématiques, champs numériques pour le tour minimum et le timeout, consignes
  libres et aperçu du prompt final généré.
- Validations manuelles « tests qualitatifs » et « isolation des connaissances »
  rendues visibles dans les réglages de chaque personnage, avec explication de
  leur incidence sur sa disponibilité.
- Plan et prompt avancé de finalisation Lovable mis à jour dans
  [`docs/plan_orchestration_experience_et_reglages_gm.md`](docs/plan_orchestration_experience_et_reglages_gm.md)
  et
  [`docs/interfaces/lovable-experience-orchestration-finalization.md`](docs/interfaces/lovable-experience-orchestration-finalization.md).

### Modifié

- Le groupe **Expérience** utilise l’icône 🧭, distincte de celle du groupe
  **Personnages**.
- L’activation d’un personnage n’est plus modifiable depuis ses réglages
  techniques : elle appartient exclusivement au panneau Orchestration et une
  sauvegarde de profil ne peut plus l’écraser.
- Le prompt GM publié transporte sa configuration versionnée jusqu’au résultat
  post-tour. Le runtime applique déterministement l’autorisation des handoffs et
  cinématiques, le premier tour de handoff, le maximum par session et le timeout
  du directeur.
- Le provider TTS et le Voice ID propres au personnage sont transmis à chaque
  réplique, y compris lors d’un repli de l’avatar vidéo vers le TTS local.

### Corrigé

- La phrase d’ouverture de Max n’est plus imposée par la constante historique
  « Hallo… à qui ai-je affaire ? ». Le runtime lit maintenant
  `character_runtime_profiles.opening_line`, avec la constante intégrée comme
  seul fallback si le profil est indisponible ou vide.
- Désactiver le questionnaire conduit réellement de l’écran de fin aux
  remerciements, sans afficher ni enregistrer un questionnaire vide.
- Le provider de voix configuré par personnage n’est plus seulement un indicateur
  de readiness : il est effectivement consommé par la file TTS.

### Compatibilité et validation

- Aucun nouveau schéma, secret, hébergeur, projet Supabase ou déploiement externe
  n’est introduit. Les réglages supplémentaires utilisent les JSON existants
  dans Lovable Cloud et restent compatibles avec les sessions déjà épinglées.
- Vérification TypeScript réussie, build Vite réussi, `git diff --check` valide
  et suite unitaire complète de **237 tests** réussie sur **60 fichiers**.
- Le lint global conserve ses erreurs historiques `no-explicit-any` ; le lint
  ciblé des nouveaux composants, du générateur de prompt et du runtime modifié
  ne présente aucune nouvelle erreur.

## [0.55.1] — 2026-08-07 — Architecture de l’expérience expliquée dans l’admin

### Ajouté

- Nouveau panneau **Expérience → Comment ça marche**, accessible directement
  par `/admin?tab=architecture`, pour comprendre la construction réelle du
  prototype sans quitter le back-office.
- Schéma interactif de l’architecture en quatre couches — interfaces, runtime
  navigateur, Lovable Cloud et services spécialisés — avec trois flux
  sélectionnables : tour vocal, contenu/RAG et pilotage/qualité.
- Fiche détaillée pour chaque composant : responsabilités, échanges, services
  utilisés et fichiers de référence dans le dépôt.
- Schéma interactif d’un tour PRD4 en sept étapes, séparant clairement le chemin
  critique voix (`STT → RAG/contexte → Max → sortie`) des traitements
  asynchrones qui mémorisent, évaluent et préparent le tour suivant.
- Explications pas à pas avec entrées, traitement, sorties, exemple fil rouge,
  comportement dégradé et navigation clavier/précédent-suivant.
- Plan d’implémentation et critères de validation dans
  [`docs/plan_visualisation_architecture_experience.md`](docs/plan_visualisation_architecture_experience.md).

### Compatibilité et validation

- Aucun provider, secret, schéma de données, Edge Function ou réglage runtime
  n’est modifié : la vue documente le pipeline PRD4 existant et reste compatible
  avec la chaîne Lovable / Lovable Cloud.
- Build de production réussi, lint ciblé sans erreur, `git diff --check` valide
  et suite unitaire complète de **235 tests** réussie sur **59 fichiers**.

## [0.55.0] — 2026-08-07 — Orchestration GM, handoff Emma et observabilité PostHog réelle

### Ajouté

- Nouvelle organisation du back-office : **Expérience** regroupe Orchestration et
  Cinématiques ; **Qualité** regroupe Latence & blocage, Latences PostHog,
  Laboratoire RAG et Traces Max ; **Technique avancée** conserve les huit pages
  STT, RAG, LLM, TTS, Streaming Avatar et consommations.
- Gouvernance du directeur d'expérience : versions brouillon, publiée et
  archivée, test sans effet réel, publication explicite, restauration par
  brouillon et version épinglée au démarrage de chaque session.
- Contrat `ExperienceDirectorDecisionV1` consolidant labels, guidance, mémoire et
  une seule action structurée (`none`, `cinematic`, `handoff`, `end`) dans
  l'appel GM post-tour existant, hors du chemin personnage → voix.
- Moteur déterministe de validation des actions : version publiée, résultat
  courant, ressources disponibles, cooldowns, doublons, limite par session et
  priorité du handoff.
- Handoff Max→Emma V1 : proposition naturelle après quatre tours minimum,
  boutons **Appeler Emma** / **Rester avec Max**, une seule offre par session,
  écran d'appel, session et timer conservés, reprise persistée et voix Emma via
  le chemin TTS.
- Mémoire conversationnelle V2 rétrocompatible avec provenance, personnage
  source, visibilité privée/partagée et liste explicite des personnages
  autorisés. Les confidences Max restent privées ; Emma ne reçoit ni transcript
  brut ni résumé historique non cloisonné de Max.
- Profil runtime administrable pour Max et Emma : fiche synchronisée, ouverture,
  portrait, provider/voix TTS et validations prompt, RAG, qualité et isolation.
- Edge Function admin `posthog-latency-stats` : requêtes HogQL prédéfinies,
  secret PostHog exclusivement serveur, filtres 24 h/7 j/30 j/personnalisé,
  cache 60 secondes et erreurs d'authentification, quota ou disponibilité
  explicites.
- Comparaison PostHog/Supabase sans fusion des sources et canary multi-source
  combinant performance, erreurs, persistance et coût par session.
- Migration Lovable Cloud additive pour `experience_orchestration_versions`,
  `character_runtime_profiles`, `experience_events`, journal des accès legacy,
  état du handoff et version GM dans `sessions`.
- Tutoriel et prompt de finalisation Lovable/PostHog dans
  [`docs/interfaces/lovable-experience-orchestration-finalization.md`](docs/interfaces/lovable-experience-orchestration-finalization.md).

### Modifié

- La page Game Master devient **Expérience → Orchestration**. Seuls
  `TIMEOUT_SECONDS`, les versions GM et les profils runtime y sont présentés
  comme actifs ; `MAX_PROMPT_VARIANT` rejoint Technique avancée → RAG.
- La page Triggers vidéo devient **Expérience → Cinématiques** et réunit le
  catalogue Notion/Gumlet, les règles, la disponibilité média et l'historique
  des recommandations/blocages.
- **Latence & blocage** conserve sa disposition et ses interactions, accepte les
  tours Emma et distingue fournisseur TTS, premier son, playback, données
  historiques ambiguës et segments réellement non exécutés.
- **Latences PostHog** ne présente plus les données Supabase comme si elles
  venaient de PostHog. La source, la fraîcheur, la période et l'absence de données
  sont toujours explicites.
- Le label pass PRD4 est désormais une projection du GM post-tour : aucun second
  appel LLM n'est exécuté.

### Corrigé

- Les deux tests de timeout RAG PRD4 utilisent la constante runtime réelle de
  3 500 ms au lieu d'une valeur historique.
- L'index global du tour reste stable après le passage à Emma, même si son
  historique est volontairement isolé ; ses mises à jour mémoire ne sont plus
  rejetées comme des deltas anciens.
- Les tours Emma apparaissent dans les diagnostics de session et de latence au
  lieu d'être ignorés ou étiquetés comme des messages utilisateur.
- Une mesure interne absente ou une requête Supabase en échec n'est plus
  transformée silencieusement en zéro dans la comparaison PostHog.

### Compatibilité et sécurité

- Validateur et Métriques hallu. restent disponibles pendant 14 jours via un
  accès administrateur legacy explicite et journalisé ; aucune table, colonne,
  migration ou donnée historique n'est supprimée.
- Les non-administrateurs sont refusés par l'Edge Function PostHog. La clé
  personnelle, le project ID et les requêtes ne sont jamais exposés au bundle.
- Streaming Avatar Config, Consommation Streaming Avatar et le sélecteur
  Voix TTS / Avatar vidéo restent disponibles et ne participent pas au handoff
  Emma V1.

### Tests et activation

- Build de production réussi, lint ciblé sans erreur, `git diff --check` valide
  et suite complète de **233 tests** réussie sur 58 fichiers.
- L'activation reste à effectuer exclusivement dans Lovable Cloud : migration,
  secrets PostHog, déploiement de l'Edge Function, configuration d'Emma et
  recette interne. Aucune publication Production n'est autorisée sans validation
  explicite.

## [0.54.0] — 2026-08-06 — Erreurs RAG lisibles et budget de payload maîtrisé

### Ajouté
- Infobulles explicatives sur chaque étape de la chronologie dans **Traces Max** :
  la raison exacte d'une erreur est affichée (coupure de délai RAG, échec HTTP
  `query-rag`, échec de rerank, erreur Max LLM, erreur de mise en file), avec un
  rappel en clair sous l'étape car le survol n'est pas fiable sur tablette.
- Champs de trace `errorKind` (`rag_timeout`, `rag_http_error`,
  `rag_client_error`, `rerank_failed`) et `rerankError` pour distinguer une
  coupure côté client d'un vrai échec serveur dans les analyses.
- Indicateur « Économie potentielle » et infobulle de budget (prompt système /
  plafond / statique / variante) dans l'onglet Traces Max.
- Plan sauvegardé dans
  [`docs/plan_traces_max_rag_budget.md`](docs/plan_traces_max_rag_budget.md) :
  diagnostic mesuré, changements appliqués et suites possibles.

### Modifié
- `RAG_DEGRADED_MODE_DEADLINE_MS` porté de 2 000 à **3 500 ms** : le délai
  précédent coupait environ un tour sur trois (p90 mesuré 2 441 ms sur 94 tours)
  alors que la requête Voyage était encore en vol.
- `RAG_DEFAULT_RETRIEVE_K` abaissé à **10** (au lieu de 15/16) pour compenser
  l'allongement du délai en réduisant le volume à reranker.
- Variante `legacy` : la fiche personnage est désormais tronquée à la frontière
  de phrase selon des plafonds propres à la variante
  (`LEGACY_STATIC_PROMPT_CHARS = 20 000`, `LEGACY_SYSTEM_PROMPT_CHARS = 24 000`)
  au lieu d'être injectée brute (32 407 caractères, ~9 600 tokens d'entrée par
  tour). Le rapport de budget compare enfin aux bons plafonds et non à ceux de
  `compact_v1`.

## [Non publié] — RAG Voyage 4 et payload Max `optimized_v3`


### Ajouté
- Profils d’embeddings partagés entre frontend et Edge Functions : Voyage 4 temps réel (`voyage-4-large` pour les documents, `voyage-4-lite` pour les questions), `voyage-context-4` canary, Voyage 3 et OpenAI legacy.
- Migration Lovable Cloud avec métadonnées d’index et singleton `rag_index_state`; construction d’un profil parallèle et activation atomique uniquement après rebuild complet.
- Dashboard **Configuration RAG** fondé sur l’état effectif : modèles, dimension, dtype, chunker, volumes, date de rebuild, p50/p95 et taux de tours sans résultat.
- Document de conception [`docs/design/DESIGN-001-rag-voyage4-memoire-payload.md`](docs/design/DESIGN-001-rag-voyage4-memoire-payload.md), incluant la trajectoire vers une mémoire conversationnelle structurée et un payload LLM budgété.
- Plan approuvé et sauvegardé dans
  [`docs/plan_optimized_v3_payload_max.md`](docs/plan_optimized_v3_payload_max.md) :
  objectifs mesurés, ordre d'assemblage, budgets, règles de déduplication,
  mémoire, reprise, traçabilité, tests et séquence d'activation éditoriale.
- Registre éditorial destiné à Romed dans la section 7 de
  [`docs/plan_optimisation_payload_max.md`](docs/plan_optimisation_payload_max.md) :
  matrice détaillée « problème actuel → changement prévu → raison → contenu à
  préserver » pour chaque propriété Notion, plus journal d'application avec
  auteur, date, historique Notion, identifiants de synchronisation et traces de
  validation. Le registre indique explicitement que ces éditions restent à
  appliquer dans Notion et ne sont pas réalisées par le commit de code.
- Variante additive `optimized_v3`, sans modification de `legacy`, `compact_v1`
  ni `rich_v2`. Son compilateur global :
  - assemble un contrat conversationnel unique, le noyau de Max, la timeline, le
    rôle, la mémoire, les éléments canoniques, le RAG complémentaire et
    l'historique dans un ordre explicite ;
  - borne le contexte généré à 11 000 caractères hors message utilisateur
    courant, lequel reste toujours intact ;
  - découpe les sources en unités sémantiques, les score selon la question, la
    mémoire et les sujets GM, puis déduplique par inclusion normalisée et
    similarité de shingles ;
  - conserve la source factuelle prioritaire et uniquement les phrases nouvelles
    des sources secondaires, sans réinjecter `characters.system_prompt`.
- Politique RAG propre à `optimized_v3` : vivier de six candidats, trois souvenirs
  injectés au maximum et 1 800 caractères au total. Les scores, identifiants et
  marqueurs `Partie n/N` sont retirés du texte envoyé à Max ; chaque candidat est
  néanmoins tracé avec son motif (`selected`, `duplicate_static`,
  `duplicate_memory`, `lower_rank` ou `budget`).
- Mémoire persistante `ConversationMemoryV1` produite par le GM post-tour existant,
  sans appel LLM supplémentaire. Elle retient identité et rôle de
  l'interlocuteur, faits confiés, révélations de Max, engagements, fils ouverts,
  sujets, profondeur, confiance, état émotionnel et dernier échange.
- Reducer mémoire déterministe avec identifiants stables, normalisation,
  déduplication, limites par catégorie, résolution de fils et profondeur
  relationnelle non régressive. La persistance utilise `memory_last_turn` comme
  contrôle optimiste : un delta dupliqué, retardé ou désordonné ne peut pas
  écraser un état plus récent.
- Migration additive des sessions avec `conversation_memory`, `memory_last_turn`
  et `resume_expires_at`, plus index partiel par propriétaire pour retrouver une
  session non terminée et non expirée.
- Reprise explicite depuis l'accueil : restauration du transcript, de la mémoire,
  du rôle, de la posture, des triggers, de la guidance GM et du temps réellement
  restant. La recherche et la reprise ne démarrent ni microphone, ni avatar, ni
  audio, ni TTS, et ne rejouent pas l'ouverture.
- Vue analytique légère des traces V2 : caractères système, historique, mémoire,
  RAG et message courant ; budgets par section ; unités retenues, fusionnées ou
  omises ; caractères répétitifs retirés ; cycle mémoire avant/delta/après ;
  décisions RAG ; modèle demandé/retourné et tokens fournisseur. Le JSON exact
  reste accessible à la demande et au téléchargement.
- Runbook Lovable Cloud
  [`docs/optimized_v3_lovable_runbook.md`](docs/optimized_v3_lovable_runbook.md),
  relié au plan et ordonnant migration, publication, modifications Notion,
  synchronisations `fields_only`/`rag_only`, canary et retour arrière.

### Modifié
- `query-rag` utilise le profil actif serveur, aligne la requête du reranker sur la requête contextualisée du retrieval et applique une instruction de pertinence narrative.
- Le reranker n’est plus couplé au fournisseur d’embedding ; `rerank-2.5-lite` devient le défaut live.
- `sync-notion` batche les embeddings par personnage, utilise `overlap=0` avec Context 4 et conserve les anciens profils pour rollback.
- Le client n’envoie plus de choix de fournisseur obsolète dans le payload RAG ; les traces conservent le fournisseur et les modèles réellement utilisés.
- Le parcours PRD4 récupère un vivier RAG de six candidats pour `optimized_v3`, en injecte trois au maximum après déduplication, et conserve les variantes historiques inchangées.
- L'accueil recherche une session reprenable avant de préparer la voix ; une reprise restaure l'état textuel et le temps restant sans activer microphone, avatar, audio ou TTS.
- Le GM post-tour renvoie désormais un `memory_delta` structuré avec son analyse
  habituelle. Le log GM et la nouvelle mémoire sont persistés ensemble ; les
  variantes historiques continuent d'utiliser le résumé périodique existant.
- Pour `optimized_v3`, deux échanges complets restent disponibles en brut ; si la
  mémoire GM est en retard, l'historique s'étend temporairement jusqu'au dernier
  tour non résumé.
- L'admin **Game Master Config** expose `optimized_v3` comme option activable sans
  changer automatiquement la variante globale.

### Corrigé
- La régénération des questions fréquentes du Laboratoire RAG impose désormais un JSON Schema strict, active la réparation de réponse OpenRouter et retente une fois un résultat encore invalide. Une ponctuation JSON défectueuse de Gemini ne bloque plus durablement le cache du laboratoire.

### Tests et validation locale

- Tests du compilateur : déterminisme, plafond global, message courant intact,
  exclusion de `characters.system_prompt`, présence des invariants de Max,
  déduplication inter-sections, remplacement d'un candidat RAG dupliqué et
  absence de métadonnées techniques injectées.
- Tests mémoire et GM : création d'un delta à chaque tour, normalisation,
  déduplication, protection contre les deltas désordonnés, maintien de la
  profondeur et conservation du prénom/rôle.
- Tests reprise et sécurité : calcul du temps restant sans consommer la marge
  technique, bouton de reprise sans activation média, lecture limitée à une
  session propriétaire, active et non expirée, et couverture RLS correspondante.
- Compatibilité vérifiée avec les traces antérieures et les variantes de prompt
  historiques. Suite complète de **232 tests**, vérification TypeScript, lint
  ciblé et build de production validés localement.

### Activation restante dans Lovable Cloud

- Ce commit ne bascule pas la variante globale. La migration
  `20260805143000_add_prd4_conversation_memory_resume.sql`, le build, la
  publication et les synchronisations doivent être exécutés exclusivement dans
  Lovable/Lovable Cloud.
- Les propriétés Notion de Max doivent être corrigées avant `fields_only`, puis le
  corps RAG avant `rag_only`, conformément au plan. Aucun détail canonique n'est
  supprimé et aucun ré-embedding n'est requis pour le seul changement de
  compilateur.
- Le passage global à `optimized_v3` reste conditionné par les recettes
  quantitative, qualitative et éditoriale, avec `rich_v2`, `compact_v1` et
  `legacy` disponibles comme retours arrière.

## [0.52.1] - 2026-08-04 — Traces Max durables sans blocage de la voix

### Corrigé
- Le mode `?diagnostic=full` ne bloque plus la première voix sur un upsert Supabase : la trace est mise en file IndexedDB en 100 ms maximum, puis synchronisée après l’audio ou au retour en ligne.
- Génération Max, première voix et upload des traces utilisent désormais des contrôleurs et délais indépendants. Un timeout TTS ne supprime plus la réponse ni sa trace, et un nouveau PTT suspend l’upload.
- Le proxy LLM ne renvoie plus les messages déjà connus du client dans ses diagnostics.

### Ajouté
- Contrat `ConversationTurnTraceV2` compatible V1 : gros textes dédupliqués, payload OpenRouter reconstruisible exactement et migration Lovable Cloud autorisant les versions 1 et 2 dans la table existante.
- Outbox administrateur avec reprise après rechargement, fusion Labels/GM, backoff, retry/suppression manuels et upsert idempotent par session/tour.
- Verdicts réseau passifs séparés pour la voix et la synchronisation, fondés sur les capacités navigateur et les vrais uploads, sans speed test ni appel payant.
- Panneau Traces Max avec états locaux, chargement différé des blocs lourds et export JSON matérialisé.

## [0.52.0] - 2026-08-03 — RAG Config, GPT-5.6 Luna, tablette et résilience proxy STT

### Ajouté
- Nouvel onglet **Admin → Technique → RAG Config** (positionné avant **LLM Config**) : pipeline RAG étape par étape, réglages Voyage (provider d’embedding, modèle de reranking, troncature, seuil cosine, `retrieve_k`, `top_k`) et, pour chaque paramètre, explication des enjeux et compromis latence / recall / coût.
- Modèle **GPT-5.6 Luna** (`openai/gpt-5.6-luna`) ajouté via OpenRouter dans `settingsService.ts`, `llmModelCapabilities.ts` et `supabase/functions/proxy-llm/payload.ts` : température et `top_p` automatiquement omis, reasoning forcé à `none` pour respecter les contraintes du modèle.
- Paramètres RAG Voyage persistants dans `GameplaySettings` (`RAG_MATCH_THRESHOLD`, `RAG_RERANK_MODEL`, `RAG_RERANK_TRUNCATION`) et intégrés dans `prd4Orchestrator.ts`, `conversationOrchestrator.ts` et `src/config/settings.json`.

### Modifié
- Responsive tablette pour toute l’application : breakpoints `820px` et `1100px` dans `tailwind.config.ts`, utilisation de `100svh`, classes `.scroll-tabs`, grids adaptatives, onglets défilants et cibles tactiles plus grandes dans l’admin et l’expérience publique.
- Les réglages RAG quittent **Game Master Config** pour vivre dans leur onglet dédié ; l’ancien onglet renvoie vers le nouveau.

### Corrigé
- Erreur `429 Rate limit exceeded` sur l’Edge Function `proxy-stt-config` : `src/services/stt/runtimeConfig.ts` met désormais la configuration en cache avec une seule promesse partagée entre tous les appelants et applique un back-off de 30 s en cas d’échec. Plus d’écran blanc, plus d’appels parallèles en cascade.

## [0.51.0] - 2026-07-30 — Streaming Avatar : test privé, stabilité d’image et consommation

### Ajouté
- Bouton **Tester l’avatar** dans **Admin → Technique → Streaming Avatar Config** : session privée avec journal en direct (connexion, première image, première parole, mode final vidéo/TTS, erreurs).
- Nouvel onglet **Technique → Consommation Streaming Avatar** : sessions, replis TTS, minutes et coût estimé, cartes par fournisseur (HeyGen, Tavus, extensible) avec p50/p95 connexion / première image / première parole, motifs de repli et sessions récentes.

### Modifié
- Nomenclature Tavus alignée sur l’API : `replica_id` → **Face ID**, `persona_id` → **PAL ID**, dans l’Edge Function `streaming-avatar-session` et l’admin, avec repli sur les anciens champs. Le PAL doit rester en `pipeline_mode: "echo"`.

### Corrigé
- Le fournisseur testé est toujours celui **sauvegardé en base** : le panneau de test relit la configuration persistée, l’affiche dans le journal et se bloque tant que des modifications ne sont pas enregistrées. Plus aucun forçage de fournisseur.
- Anti-flash : la dernière image du flux est figée sur `waiting`/`stalled`/`suspend` ou coupure, au lieu d’un écran noir ou d’un retour sur la photo de Max. La photo ne revient que si aucune image vidéo n’a jamais été rendue.
- Les traces de tour ne sont plus désactivées lors d’un repli TTS.

## [0.50.0] - 2026-07-30 — Streaming Avatar piloté par le texte Ava

### Ajouté
- Nouveau mode global **Avatar vidéo** dans **Admin → Technique**, avec l’onglet **Streaming Avatar Config** après **TTS Config** et les configurations non secrètes HeyGen/Tavus.
- Abstraction `ResponseOutput` et registre extensible : le parcours public choisit entre le TTS local, HeyGen LiveAvatar et Tavus sans modifier le pipeline STT/RAG/LLM.
- Chargement différé des SDK HeyGen et Daily/Tavus : le mode TTS par défaut n’embarque pas leur coût dans le chemin initial.
- HeyGen reçoit exclusivement le texte final via `avatar.speak_text` (wrapper SDK `repeat`) ; Tavus exige une persona `pipeline_mode=echo` et reçoit exclusivement `conversation.echo` en modalité texte. Les commandes conversationnelles fournisseur sont absentes.
- Flux vidéo distant plein écran, photo de Max pendant la connexion, HUD/PTT/sous-titres conservés au-dessus et session avatar maintenue silencieuse pendant les interludes.
- Edge Function Lovable Cloud `streaming-avatar-session` : identité anonyme et propriété de session obligatoires, quotas, jetons média éphémères, association vérifiée entre session Ava et session fournisseur, réponses `no-store`, fermeture idempotente et secrets uniquement côté serveur.
- Persistance du mode, du fournisseur, de l’identifiant externe, des latences connexion/première image/première parole et de la raison de repli.

### Fiabilité
- Préparation du fournisseur en parallèle de la sonnerie ; TTS conservé par défaut.
- Repli TTS sur indisponibilité ou échec avant la première parole. Une réponse partiellement prononcée n’est jamais répétée et les tours suivants passent en TTS.
- Découpage éventuel uniquement aux frontières de phrases, avec conservation caractère pour caractère du texte Ava.
- Nettoyage sur raccrochage, timeout, fin GM, redémarrage, démontage, fermeture de page et erreur fournisseur.

### Tests et exploitation
- Tests unitaires des commandes textuelles directes, de la sélection d’output, du découpage exact et du rendu vidéo ; 188 tests unitaires et build de production validés.
- **Activation Lovable Cloud requise** : migration `20260730160000_streaming_avatar_output.sql`, Edge Function `streaming-avatar-session`, puis secrets `LIVEAVATAR_API_KEY` et/ou `TAVUS_API_KEY`. Voir `docs/streaming-avatar-lovable-setup.md`.

## [0.49.0] - 2026-07-30 — Variante de prompt `rich_v2` pour Max

### Ajouté
- Nouvelle variante `MAX_PROMPT_VARIANT = "rich_v2"` (canary), à côté de `legacy` (défaut global inchangé) et `compact_v1`, sélectionnable dans **Admin → Game Master**.
- Compilation déterministe depuis `character_prompts` uniquement : `rich_v2` ne lit jamais `characters.system_prompt`.
- Découpe par sous-parties (`NOYAU`, `NUANCES`, `REPÈRES DE VOIX`, sinon paragraphes) : les nuances, contradictions psychologiques et repères de voix sont préservés au lieu d'être tronqués en milieu de phrase.
- Timeline priorisée : aujourd'hui/hier d'abord, puis le séjour de cinq jours, puis les pivots anciens.
- Profondeur : les quatre niveaux restent représentés, l'ancrage est choisi à partir du résumé de session (et non de l'avancement de l'appel).
- Contrat conversationnel dédié : une à trois phrases (quatre courtes au maximum), pas de narration, pas de rejeu de l'ouverture, pas de question deux tours de suite.
- Budgets `rich_v2` : plafond absolu 18 000 caractères, noyau statique 12 000, RAG 3 souvenirs × 900 caractères (2 700 max, sans métadonnées techniques).

### Observabilité
- La trace de tour expose désormais les sous-parties détectées/injectées, les motifs d'omission, les événements de timeline retenus et le niveau de profondeur ancré avec sa justification.
- **Admin → Personnages** : prévisualisation du noyau statique `rich_v2` (caractères par section, sous-parties incluses/omises, timeline, profondeur), en plus des prévisualisations existantes.
- Les anciennes traces sans bloc `budget` restent lisibles.

### Tests
- 17 nouveaux tests dédiés (compilateur `rich_v2`, agent, politique RAG par variante) ; 168 tests au vert et build de production validé.

## [0.48.2] - 2026-07-21 — Synthèse sémantique fiable et Laboratoire RAG fluide

### Corrigé
- La liste ne prend plus un échantillon des dernières sessions : tous les tours utilisateurs de toutes les sessions sont parcourus par pagination.
- Le regroupement lexical approximatif est remplacé par une analyse sémantique hiérarchique via OpenRouter/Gemini : chaque formulation reçoit une intention, les intentions équivalentes sont fusionnées, puis les vingt types les plus fréquents et les plus utiles sont reformulés en vraies questions autonomes.
- Le small talk, les tests micro, les remerciements, les questions sans contexte et les phrases manifestement tronquées sont exclus avant la synthèse puis contrôlés une seconde fois par le modèle.

### Performance
- Le navigateur ne télécharge plus les `conversation_log` et n’exécute plus de clustering quadratique sur le thread principal.
- Le corpus synthétique est calculé par l’Edge Function admin `rag-question-corpus`, conservé dans un cache Lovable Cloud et renvoyé immédiatement à l’interface.
- Toute modification d’une conversation ou d’une question épinglée invalide le cache par trigger. Une régénération se lance en arrière-plan au plus toutes les cinq minutes, avec bouton de régénération immédiate et suivi léger de l’état.
- Une erreur de synthèse conserve le dernier corpus valide au lieu de bloquer l’onglet.

### Observabilité et sécurité
- L’interface indique le nombre total de tours parcourus, les questions retenues, les bruits/fragments écartés, les sessions couvertes et l’état de l’analyse.
- Le corpus et sa fonction restent réservés aux administrateurs ; les secrets OpenRouter et l’historique complet ne sont jamais exposés au navigateur.
- **Déploiement Lovable Cloud requis** : migration `20260721233000_rag_lab_semantic_question_cache.sql` et Edge Function `rag-question-corpus`.

## [0.48.1] - 2026-07-21 — Corpus vivant de questions pour le Laboratoire RAG

### Ajouté
- Le Laboratoire RAG charge les questions réellement posées dans les 500 dernières sessions et présente jusqu’à 20 questions types avant la saisie manuelle.
- Les formulations proches sont regroupées localement et sans appel LLM ; la formulation réelle la plus centrale du groupe sert de question représentative. La fréquence, les variantes, les personnages concernés et la récence restent visibles.
- Détection des questions vocales sans point d’interrogation, actualisation automatique toutes les 60 secondes et bouton d’actualisation manuelle.
- Dans **Données → Sessions**, chaque question utilisateur possède une case **« Envoyer question dans le laboratoire RAG »**. Les questions ainsi épinglées remontent en priorité et peuvent être retirées avec la même case.
- Nouvelle table `rag_lab_pinned_questions`, réservée aux administrateurs par RLS et supprimée en cascade avec la session source.

### Confidentialité et performance
- Le regroupement est déterministe dans le navigateur : aucun historique supplémentaire n’est envoyé à OpenRouter ou Voyage.
- Le corpus est borné à 3 000 occurrences et 600 formulations uniques pour maintenir une actualisation fluide.

### Tests
- Couverture de la détection, de la similarité, du choix de la question représentative, du chargement UI et de l’épinglage depuis Sessions.
- Test PostgreSQL de refus participant, accès administrateur et suppression en cascade ; 140 tests unitaires et 9 tests RLS validés.
- **Migration requise dans Lovable Cloud** : `20260721210000_rag_lab_pinned_questions.sql`.

## [0.48.0] - 2026-07-21 — Laboratoire RAG par personnage

### Ajouté
- L’ancien onglet **Test Max** devient un laboratoire exclusivement consacré au RAG : choix du personnage, question, contexte récent, presets et paramètres expérimentaux isolés des réglages live.
- Visualisation du funnel complet : entrée réellement vectorisée → candidats pgvector → reranking Voyage → sélection des cinq chunks maximum injectés dans le prompt.
- Comparaison, pour chaque chunk, du rang et du score cosine avant reranking avec le rang et le score Voyage après reranking ; provenance personnage/partagé et identifiants sources conservés.
- Sélection manuelle de chunks pour prévisualiser le bloc RAG formaté et le contexte de connaissance exactement dérivé pour Max, avec copie et export JSON.
- Paramètres Voyage expérimentaux : activation du reranking, vivier `retrieve_k`, sortie `top_k`, seuil cosine, troncature et choix entre `rerank-2.5` et `rerank-2.5-lite`. Le modèle d’embedding reste verrouillé sur les vecteurs déjà indexés en 1024 dimensions.

### Simplifié
- Suppression de l’ancien pipeline UI artificiel GM → Max → validateur et de son service `maxTestPipeline`, désormais redondants avec les traces causales PRD4.
- Suppression du second écran **RAG Test** basique dans Contenu Notion : le laboratoire devient l’unique outil de test RAG.
- Conservation de l’identifiant d’URL historique `?tab=max-test` pour ne pas casser les liens existants.

### Backend et tests
- `query-rag` renvoie également le vivier vectoriel avant reranking, le rang initial, le modèle de reranking et son éventuelle erreur ; en cas d’échec Voyage, la sortie retombe proprement sur le top vectoriel demandé.
- Tests ciblés du contrat diagnostic et du parcours UI retrieval → reranking → injection ; build de production validé.
- **Déploiement requis** : redéployer l’Edge Function `query-rag` pour activer le vivier pré-reranking et le choix du modèle Voyage dans l’environnement distant.

## [0.47.1] - 2026-07-21 — Activation du diagnostic causal dans Lovable Cloud

### Déploiement
- Application effective de la migration `conversation_turn_traces` dans la base PostgreSQL Cloud de Lovable, avec `sessions.diagnostic_trace_enabled`, RLS, triggers et fonction de patch atomique.
- Redéploiement des Edge Functions `proxy-llm` et `query-rag` afin que les traces live reçoivent le payload OpenRouter exact et le `search_input` RAG effectif.
- Les sessions normales restent inchangées : aucune trace détaillée n’est écrite sans activation explicite par un administrateur.

### Validation
- L’API publiée reconnaît désormais la colonne, la table et la fonction de trace ; l’erreur `42703/PGRST204` n’est plus reproduite.
- Build de production et 26 tests ciblés (orchestrateur, prompt, RAG, mémoire et traces) validés.

## [0.47.0] - 2026-07-21 — Traçabilité causale des réponses de Max

### Ajouté
- Mode diagnostic PRD4 réservé aux administrateurs et verrouillé sur la session.
- Table RLS `conversation_turn_traces` et contrat versionné `ConversationTurnTraceV1` : mémoire injectée, RAG complet avec scores, prompt sourcé, payload OpenRouter exact, modèle/paramètres/tokens, réponse brute/diffusée, GM et latences.
- Inspecteur Admin persistant par session et tour, copie par section, export JSON et liens « Analyser ce tour » depuis Sessions.

### Fiabilité et sécurité
- Écriture causale attendue avant affichage/TTS ; un échec retire le message optimiste et permet de rejouer le même tour.
- Activation, lecture et écriture protégées côté base et proxy par le rôle admin ; suppression en cascade avec la session ; aucun secret ni en-tête d’authentification enregistré.
- Les compléments GM sont patchés atomiquement et distingués des causes de la réponse actuelle.

### Corrigé
- Sans query rewrite, le client RAG n’envoie plus un champ `query` artificiel : l’Edge Function combine réellement le message et le contexte récent et renvoie le `search_input` effectif.
- Les écrans Admin indiquent désormais que le GM pré-tour et le validateur appartiennent au simulateur et ne sont pas exécutés dans le PRD4 live.

### Tests
- Couverture orchestrateur, prompt, RAG, payload proxy, inspecteur UI et RLS PostgreSQL (non-admin, admin, cascade).

## [0.46.0] - 2026-07-20 — LLM Config : 12 modèles récents, coûts et fiches avantages/inconvénients

### Liste de modèles actualisée (`src/services/settingsService.ts`)
- Remplacement des modèles vieillissants par une sélection de 12 modèles récents et pertinents pour le voice-to-voice temps réel (Max) et l'analyse structurée (Game Master) :
  - **Fast** : Gemini 2.5 Flash, GPT-5 Mini, DeepSeek V3.1, Llama 4 Maverick.
  - **Balanced** : GPT-4o, Claude Sonnet 4, Grok 4, Grok 3, Mistral Large 2411.
  - **Premium** : Gemini 2.5 Pro, GPT-5, Claude Opus 4.1.
- Conservation des modèles effectivement utilisés jusqu'ici (Gemini 2.5 Flash, Gemini 2.5 Pro, GPT-4o, Claude Sonnet 4, Grok 3) ; les anciens modèles obsolètes (Qwen, Llama 3.1, GPT-4o Mini, Grok Mini, Grok 2, Mistral Large legacy) sont mappés vers les nouveaux équivalents via `DEPRECATED_OPENROUTER_MODELS`.
- Chaque modèle expose désormais : tier (`fast`/`balanced`/`premium`), coûts input/output au million de tokens, description et liste d'avantages/inconvénients.

### Interface Admin — cartes de modèles détaillées (`src/components/LLMConfigTab.tsx`)
- Remplacement des simples boutons de sélection par des `ModelCard` enrichies.
- Badge de tier visuel (Rapide / Équilibré / Premium) avec icône et couleur.
- Coûts input/output affichés en permanence sous chaque modèle.
- Toggle "Détails" par modèle qui déploie deux colonnes : avantages (✓) et inconvénients (✗), pour choisir le modèle en connaissance de cause.
- Sélection indépendante pour Max et pour le Game Master, avec un état d'expansion séparé pour chaque section.

### Compatibilité et corrections
- Mapping des anciens identifiants de modèles sauvegardés dans `admin_settings` et `localStorage` vers les nouveaux modèles, sans casser les réglages existants.
- Correction d'une erreur de build dans `src/services/tts/gradiumStreamPlayer.ts` : remplacement de `buffer.copyToChannel(samples, 0)` par `buffer.getChannelData(0).set(samples)` pour garantir la compatibilité TypeScript du lecteur streaming Gradium.

### Fichiers
- `src/services/settingsService.ts`, `src/components/LLMConfigTab.tsx`, `src/services/tts/gradiumStreamPlayer.ts`.

## [0.45.1] - 2026-07-17 — Latence Gradium : diagnostic streaming + découpage phrase-à-phrase

> Suite au test réel de la 0.45.0 : le streaming WebSocket ne s'activait jamais (encore ~7s). Cause : l'edge function `proxy-tts-gradium` n'avait pas été **redéployée**, donc le GET de mint de token tombait sur l'ancien chemin POST (`await req.json()` sur un body vide → `500 {"error":"Unexpected end of JSON input"}`) → fallback REST à chaque tour. **Action requise : redéployer `proxy-tts-gradium`.**

### Observabilité du WebSocket (`gradiumStreamPlayer.ts`)
- En cas d'échec WS *après* redeploy, la console indique désormais précisément la cause : `code`/`reason` du `onclose`, type du premier frame reçu (`ready`/`error`/`audio`), frame non-JSON — au lieu d'un « connection error » générique. Réduit le debug à un seul aller-retour.

### Découpage phrase-à-phrase spécifique Gradium
- `chunkTextForTTS(text, opts?)` accepte des seuils optionnels (`maxSingleChars`/`targetChars`) ; défauts inchangés (900/600) → **ElevenLabs et les autres providers strictement préservés**.
- `IndexPRD4` passe des seuils fins (~160) **uniquement quand Gradium est actif** : une réponse de plusieurs phrases démarre sur un 1er morceau court (REST ~2-3s, ou WS immédiat) pendant que la suite se génère (concurrence 2 déjà en place). Filet de latence même si le WS échoue.

### Tests
- Nouveau `textChunking.test.ts` (4 cas) : découpage fin Gradium, comportement par défaut préservé, réponses courtes non découpées. Suite complète 129 verts.

## [0.45.0] - 2026-07-17 — Latence TTS Gradium : streaming WebSocket + lecture progressive

> Audit : Gradium était ~2x plus lent qu'ElevenLabs parce que son proxy attendait la **totalité** de l'audio (`arrayBuffer()`) en **WAV non compressé** (~768 kbps), là où ElevenLabs streame du mp3 en chunked. Aucun fichier ElevenLabs n'est touché.

### Streaming WebSocket Gradium (lecture progressive)
- Le navigateur minte un token éphémère (GET `proxy-tts-gradium`, même pattern que le STT Gradium) et ouvre `wss://api.gradium.ai/api/speech/tts` en direct : les chunks PCM base64 sont décodés et planifiés sur l'AudioContext partagé — **la voix démarre au premier chunk** au lieu d'attendre la génération complète (`src/services/tts/gradiumStreamPlayer.ts`).
- Intégration `TTSQueue` via une capacité optionnelle `createStreamingPlayback` (gate de lecture : la phrase N+1 se génère/bufferise pendant que N joue, ordre strict préservé) ; providers sans streaming inchangés octet pour octet.
- **Fallback REST automatique** si le WS échoue avant le premier son (token, connexion, timeout) — jamais de re-lecture partielle après coup. Barge-in : l'AbortSignal ferme le WS et stoppe toutes les sources audio.
- Toggle admin « Streaming WebSocket » (actif par défaut) + format `pcm_24000`/`pcm_48000` + bouton « Tester streaming » dans TTS Config.
- Télémétrie inchangée côté dashboards (`audio_latency`), enrichie de `metadata.transport` (`websocket`/`rest_fallback`) pour comparer avant/après.

### Chemin REST accéléré (fallback + ligne d'ouverture)
- Le proxy `proxy-tts-gradium` pipe désormais `response.body` en chunked au lieu de bufferiser tout l'audio.
- Format par défaut `wav` → `opus` (~6x moins d'octets), migration `settingsVersion` des réglages stockés, bascule auto sur WAV si le navigateur ne lit pas l'Ogg/Opus (Safari < 18.4).

### Tests
- Nouveau test `TTSQueue` : lecture séquentielle des handles streaming (ouverture des gates dans l'ordre). Suite complète 125 verts.

## [0.44.1] - 2026-07-17 — Proposition éditoriale fiche Max + ajustement du bloc temporel

### Proposition — champs du master prompt de Max
- Nouveau document `docs/proposition-fiche-max.md`, basé sur l'export complet de la fiche Notion « Max Lorenzo » : diagnostic de 6 problèmes (chronologies contradictoires Timeline vs blocs RAG, incitation aux questions dans le champ des règles absolues, longueur « 2 à 6 phrases » vs plafond tokens, absence de drive, absence de règles de persistance, bloc RAG manquant pour la soirée du jour 3) et textes de remplacement prêts à coller, champ par champ, avec tableau de correction des ancres temporelles.

### Bloc temporel — formulation neutre
- Le libellé de début d'appel du bloc « OÙ EN EST L'APPEL » ne présume plus de la méfiance (« la méfiance est naturelle ») : la fiche de Max établit au contraire une confiance d'emblée. Nouveau libellé : « installe la relation conformément à ta fiche personnage » (`maxAgent.ts::buildTemporalContextBlock`).

### Fichiers
- `docs/proposition-fiche-max.md`, `src/agents/maxAgent.ts`, `docs/implementation-coherence-max.md`.

## [0.44.0] - 2026-07-17 — Cohérence de Max : mémoire réparée, présent temporel, Game Master actif léger

> Diagnostic complet : `docs/analyse-coherence-max.md`. Détail d'implémentation : `docs/implementation-coherence-max.md`.

### Mémoire de session réparée (bug RLS silencieux)
- La migration `20260712150404` réservait le SELECT sur `session_summaries` aux admins ; le joueur anonyme recevait 0 ligne **sans erreur**. Le bloc « SOUVENIRS DE LA SESSION » n'était donc jamais injecté dans le prompt de Max (amnésie au-delà des 10 derniers messages ≈ 5 échanges) et la re-summarisation LLM se déclenchait à chaque tour dès le tour 4.
- Correctif sans toucher à la sécurité : `summarize-session` renvoie déjà `{summary, last_turn}` — mise en cache mémoire côté client (`sessionMemoryService`), lue avant la BDD (fallback conservé pour l'admin/banc d'essai).

### Présent temporel de Max
- Nouveau bloc « OÙ EN EST L'APPEL » dans le system prompt : durée écoulée, numéro de tour, phase d'appel (début/milieu/fin) avec consigne d'usage implicite. Max n'avait jusqu'ici **aucun** repère temporel (seul le GM les recevait).

### Game Master actif léger (boucle GM→Max)
- Le `next_turn_guidance` produit par le GM post-tour (auparavant calculé puis jeté) est désormais rebouclé : mémorisé au tour N, injecté au tour N+1 via le bloc « CONSEIL DE MISE EN SCÈNE », avec le cumul dédupliqué des sujets déjà couverts. Consommation one-shot (une guidance périmée ne survit pas à son tour), fiche personnage explicitement prioritaire, zéro appel LLM supplémentaire.

### Règles de style unifiées
- Retrait des incitations aux questions (« poser une question de contrôle », « questions qui testent l'autre ») qui contredisaient la règle « ne pose pas systématiquement de questions » ; longueur harmonisée à 1-2 phrases / 45 mots partout (y compris le prompt de fallback). ⚠️ Nécessite un reset des clés `ava_max_prompt_control_settings` / `ava_gm_prompt_settings` dans l'admin si elles ont déjà été sauvegardées.

### Canon documentaire
- `CLAUDE.md` et `STORY.md` corrigés : Max est le **père** d'Ava (~55 ans, Lausanne, avec Emma) — le pitch initial « frère développeur 28 ans » est marqué comme archive. Nouvelles règles projet : piège des SELECT RLS silencieux pour le joueur anonyme, canon personnage dans Notion, défauts de prompts surchargés par `admin_settings`.

### Tests
- 16 nouveaux tests unitaires (cache de résumés, blocs temporel et guidance, transmission orchestrateur, non-re-summarisation) ; suite complète 119 verts.

### Fichiers
- `src/services/sessionMemoryService.ts`, `src/agents/maxAgent.ts`, `src/services/prd4Orchestrator.ts`, `src/pages/IndexPRD4.tsx`, `src/services/settingsService.ts`, `CLAUDE.md`, `STORY.md`, `docs/analyse-coherence-max.md`, `docs/implementation-coherence-max.md`.

## [0.43.3] - 2026-07-16 — Gradium STT en temps réel par WebSocket et parsing JSON Game Master renforcé

### Gradium STT — temps réel et latence réduite
- Passage du mode batch REST au streaming WebSocket natif (`wss://api.gradium.ai/api/speech/asr`).
- Le proxy Edge Function expose désormais un endpoint `GET` qui mint un token Gradium à usage unique et à durée courte, gardant la clé API côté serveur.
- Le provider navigateur ouvre un WebSocket, envoie la configuration `setup` (modèle `default`, format PCM, langue depuis les réglages STT Gradium), puis stream les chunks audio en PCM 16 bits mono depuis un `AudioContext` à 24 kHz.
- Les messages `text` partiels (`isFinal=false`) sont envoyés au fur et à mesure à l'orchestrateur, ce qui rend la transcription visible pendant que l'utilisateur parle. Le message final marque `isFinal=true`.
- Les segments `final` et `text` sont réassemblés avec gestion d'ordre ; les segments orphelins sont concaténés en fin de flux pour ne rien perdre.
- Les autres providers STT (Deepgram, Gamilab, Whisper, AssemblyAI) sont strictement préservés : les modifications sont isolées à Gradium.

### Game Master — extraction JSON robuste
- Les évaluations post-tour (`gameMasterPRD4.ts`) et l'extraction de labels (`gameMasterLabelPRD4.ts`) ajoutent un parseur `jsonObjectCandidates` qui balaie la réponse LLM pour trouver tous les objets JSON équilibrés, en ignorant le texte autour et les faux débuts de chaîne.
- Corrige les erreurs de parsing JSON intermittentes lorsque le LLM renvoie du JSON valide noyé dans des explications ou des fragments de markdown.

### Fichiers
- `src/services/stt/providers/gradiumSTT.ts`, `supabase/functions/proxy-stt-gradium/index.ts`, `src/agents/gameMasterPRD4.ts`, `src/agents/gameMasterLabelPRD4.ts`.

## [0.43.2] - 2026-07-16 — Valeurs par défaut du dictionnaire, ordre des tabs, tooltips TTS et conversion Gradium STT

### Dictionnaire STT
- Les valeurs par défaut du dictionnaire global sont désormais : Protogyne, Max, Emma, Léo, Ava, Mona, Peter, Anne, Agotha, Philippe, Karine.
- L'ordre des onglets dans Admin > Technique est ajusté : STT Config, LLM Config, TTS Config.

### TTS Config — tooltips et extrêmes explicites
- Ajout d'infobulles sur chaque réglage TTS pour expliquer l'effet produit et différencier les deux extrêmes du slider.
- ElevenLabs : stabilité (expressif ↔ stable), similarité boost (neutre ↔ proche du clone), style (naturel ↔ théâtral), vitesse, latence, speaker boost.
- Inworld : speaking rate, temperature, delivery mode (stable/balanced/creative).
- Hume : précisions sur le format audio et les codes langue.
- Gradium : temperature (déterministe ↔ très créatif), voice similarity (générique ↔ très fidèle), padding bonus (rapide ↔ lent) ; note explicative indiquant que `mp3` n'est pas supporté.

### STT Gradium — conversion WAV 16 kHz mono
- Gradium STT requiert un format audio `audio/wav`, `audio/pcm` ou `audio/ogg`, mais le navigateur enregistre en `webm/opus`. Le provider convertit désormais le blob enregistré en WAV 16 kHz mono 16 bits via `AudioContext` avant l'envoi au proxy.

### Fichiers
- `src/services/stt/dictionary.ts`, `src/pages/Admin.tsx`, `src/components/TTSConfigTab.tsx`, `src/services/stt/audioToWav.ts`, `src/services/stt/providers/gradiumSTT.ts`.

## [0.43.1] - 2026-07-16 — Dictionnaire STT, réglages par provider et correction Gradium TTS

### TTS Gradium
- Gradium retournait un corps vide pour le format `mp3`, ce qui provoquait `Audio playback failed` ; le format par défaut passe à `wav` et le proxy remplace `mp3` par `wav` côté serveur.
- L'ID de voix Max (`b5ioHAR7JuHVLskk`) est intégré au provider Gradium.

### STT — dictionnaire custom et réglages par provider
- Nouveau dictionnaire custom global (`ava_stt_dictionary`) pour privilégier les noms propres et le jargon de l'univers AVA (Max, Ava, Protogyny, MemoWays, etc.) lors de la transcription.
- Le dictionnaire est injecté automatiquement dans les providers compatibles : Deepgram (`keyterm`), AssemblyAI (`keyterms_prompt`), OpenAI Whisper (`prompt`). Gradium et Gamilab ne l'utilisent pas ; l'interface affiche explicitement ✓ ou ✗ par provider.
- Onglet Admin STT Config : le dictionnaire est désormais visible en haut de page avec un compteur de termes, une zone de saisie texte et une réinitialisation aux valeurs par défaut.
- Nouveaux réglages API par provider, persistés dans `admin_settings.ava_stt_provider_settings` et consommés par le runtime STT :
  - Deepgram : modèle, langue, smart formatting, ponctuation, résultats intermédiaires, VAD, endpointing, utterance end, filler words, numéraux.
  - AssemblyAI : format turns, silence de fin de tour et seuil de confiance.
  - OpenAI Whisper : modèle, langue, température.
  - Gradium : langue.
  - Gamilab : section grisée, non configurable.

### Fichiers
- `src/components/STTConfigTab.tsx`, `src/components/stt/ProviderSettingsPanel.tsx`, `src/services/stt/dictionary.ts`, `src/services/stt/providerSettings.ts`, `src/services/stt/registry.ts`, `src/services/stt/types.ts`, `src/services/deepgramSTT.ts`, `src/services/stt/providers/assemblyaiSTT.ts`, `src/services/stt/providers/openaiWhisperSTT.ts`, `src/services/stt/providers/gradiumSTT.ts`, `supabase/functions/proxy-stt-whisper/index.ts`, `supabase/functions/proxy-stt-gradium/index.ts`, `src/services/tts/providerSettings.ts`, `src/services/tts/providers/gradium.ts`, `supabase/functions/proxy-tts-gradium/index.ts`.

## [0.43.0] - 2026-07-16 — Qualité STT, finalisation sans coupure et vidéos toujours sonores

### STT Deepgram — qualité et réactivité (Lovable)
- Le proxy Deepgram utilise désormais `nova-3` par défaut et accepte `DEEPGRAM_MODEL` / `DEEPGRAM_LANGUAGE` pour surcharger le modèle et la langue sans modifier le frontend ; la télémétrie reflète ce nouveau défaut.
- Capture micro mono 48 kHz avec annulation d'écho, réduction de bruit et gain automatique pour améliorer la qualité du signal envoyé au STT.
- Le WebSocket active explicitement ponctuation, nombres, suppression des filler words, smart formatting et résultats intermédiaires.
- `MediaRecorder` envoie des blocs toutes les 150 ms au lieu de 250 ms, avec un débit cible de 128 kb/s, afin de réduire la latence du texte live sans dégrader la fin des mots.

### STT multi-provider — aucune queue de phrase abandonnée
- Le contrat commun `STTSession.flush()` est désormais asynchrone : le pipeline attend que le provider ait préservé la dernière donnée audio et la dernière révision de texte avant de lancer RAG/LLM/TTS.
- Deepgram demande le dernier bloc `MediaRecorder`, envoie le contrôle officiel `Finalize`, attend la réponse révisée puis combine la partie finalisée et la queue encore interim. Le précédent `fullTranscript || latestInterimTranscript` pouvait supprimer la fin de phrase.
- AssemblyAI conserve le transcript courant complet et envoie `ForceEndpoint`; Gamilab conserve à la fois `text_current` et `text_history` et utilise la version la plus complète.
- Gamilab ignore désormais ses placeholders d'activité composés uniquement de points/ellipses, reconstruit `text_history + text_current` et réémet le transcript complet à chaque amélioration dynamique au lieu de remplacer la parole par `« … … … »`.
- OpenAI Whisper et Gradium attendent le dernier événement `dataavailable`, figent l'enregistrement puis transcrivent le blob complet.
- Le mode manuel PTT empêche AssemblyAI et Gamilab d'envoyer prématurément un tour sur une détection de silence. Les écrans conversation, rôle et posture affichent un état de finalisation et bloquent un second clic ou une validation trop précoce.
- Le texte utilisateur reste visible en entier pendant la capture, la finalisation, la réflexion et la réponse de Max ; l'écran utilise le live cumulatif puis le dernier message utilisateur finalisé sans phase vide.
- La factory STT instancie maintenant réellement OpenAI Whisper et AssemblyAI lorsqu'ils sont sélectionnés et configurés ; auparavant ces choix retombaient silencieusement sur Deepgram.
- La métadonnée de l'overlay n'annonce plus l'ancien `nova-2` codé en dur : le proxy et le frontend partagent désormais la même source de vérité `nova-3` / `fr`, tout en respectant une surcharge serveur explicite. Le runtime journalise le modèle et la langue réellement demandés sans exposer le token temporaire.
- Le badge STT mesure la durée complète du geste de parole, du clic « Démarrer » à la finalisation ; il ne doit pas être interprété comme une latence réseau Deepgram. Les métriques persistées continuent de séparer la latence de service.

### Réponse Max — le STT n'est plus accusé à tort
- L'analyse de la capture Deepgram a montré que le WebSocket s'était connecté et fermé normalement ; le message « la ligne accroche » provenait du timeout LLM. Le budget global de 5 s laissait seulement ~2,8 s à Max après un RAG de 2 s.
- Max conserve désormais une fenêtre de génération de 8 s dans un budget de tour de 11 s. Un test simule un RAG bloqué pendant 2 s puis une réponse LLM en 3,5 s et interdit le fallback trompeur.

### Vidéos Gumlet — fin fiable et audio systématique
- Lovable a élargi la détection de fin Gumlet (`ended`, `complete`, `finish`) et ajouté un fallback temporel à moins de 0,4 seconde de la durée lorsque l'embed n'émet pas `ended`, garantissant le retour automatique à la conversation.
- L'investigation finale confirme que Gumlet force l'audio muet pour l'autoplay de son iframe et peut donc réafficher sa propre gate « Activer le son ». Le parcours ne rend désormais plus aucune iframe vidéo et la dépendance Player.js est retirée.
- Les URLs Gumlet `watch/embed` sont toutes converties en manifestes HLS directs. Safari utilise son décodage HLS natif ; Chrome et Firefox passent par `hls.js`.
- Un unique élément `<video>` est monté avant l'accueil puis conservé pendant toute l'expérience. Le clic initial « Commencer » applique synchroniquement `muted=false`, `volume=1` et `play()` avant l'authentification ; les interludes changent seulement la source de cet élément déjà autorisé et démarrent sans nouveau clic.
- Le lecteur garde `autoplay`, `playsInline` et aucun contrôle navigateur. Une remise en sourdine pendant une lecture active est immédiatement corrigée, sans écran ni bouton Play intermédiaire.
- Correctif post-publication : Chromium/Brave peut retourner `"maybe"` pour `canPlayType(application/vnd.apple.mpegurl)` tout en terminant avec `MediaError.code=4`. La sélection donne désormais la priorité à `Hls.isSupported()` ; le HLS natif n'est utilisé qu'en fallback. « Commencer » attend `MANIFEST_PARSED`, supprimant les appels `play()` sans source supportée.
- Le clic « Passer » effectue un hard-stop avant la transition : mute/pause/retour à zéro, destruction de l'instance HLS et suppression de la source. Un compteur de génération empêche une ancienne promesse `play()` de relancer le média après le skip.
- Les identifiants Gumlet doivent maintenant être des IDs hexadécimaux complets de 24 caractères ; une URL invalide ne peut plus être partiellement transformée en faux manifeste HLS.

### Compound engineering — gates anti-régression
- Nouveau contrat exécutable `docs/core_experience_regression_contract.md` pour les invariants STT, transcription visible, budget Max, autoplay audio et arrêt sur « Passer ».
- Nouvelles commandes `test:regression`, `test:unit` et `test:quality` ; la gate critique couvre séparément Deepgram, Gamilab, finalisation, métadonnées, orchestration, audio et vidéo.
- Workflow GitHub Actions sur chaque pull request et push `main` : installation reproductible, tests critiques et unitaires, build de production, puis six parcours Playwright. Les deux contrats média exigent désormais l'absence d'iframe, un unique nœud vidéo conservé du teaser à l'interlude, `playing=true/muted=false/volume=1` après démarrage et un arrêt observé avant la transition « Passer ».

### Dépendances
- `bun.lock` resynchronisé avec les dépendances déclarées : hCaptcha présent, PostHog résolu sur la branche récente compatible et ancienne chaîne OpenTelemetry/protobuf inutilisée retirée du lockfile.

### Validation
- 101 tests unitaires locaux verts, dont les cas de conservation préfixe finalisé + queue interim, absence de duplication d'un transcript cumulatif, isolation Gamilab/Deepgram, modèle Deepgram effectif et budget Max après RAG.
- 28 tests de régression critiques verts, six scénarios Chromium complets et quatre variantes média Firefox/WebKit vertes. Les parcours couvrent le même lecteur du teaser à l'interlude, l'autoplay sonore, l'arrêt sur skip et l'endurance 35 tours.
- Un smoke test supplémentaire sans mock sur le vrai manifeste Gumlet confirme sous Chromium `currentSrc=blob:`, `readyState=4`, durée 77 s, progression réelle, `muted=false`, volume `1` et aucune erreur média.
- Build Vite de production et lint ciblé des fichiers modifiés verts ; `git diff --check` sans erreur.
- Manifeste HLS du teaser vérifié en HTTP 200 avec piste audio AAC dédiée.

## [0.42.0] - 2026-07-15 — Sécurité, RAG Voyage et routage LLM unifié

### Sécurité
- Nouveau garde-fou `requireAdmin` (`supabase/functions/_shared/adminAuth.ts`) : `sync-notion` et `update-notion-video` exigent un JWT avec rôle `admin`. Les clients (services RAG, videoTrigger, Admin) transmettent désormais `Authorization: Bearer` systématiquement.
- `proxy-stt` génère un token Deepgram temporaire (TTL 60s) au lieu d'exposer la clé maîtresse ; `proxy-stt-config` ne renvoie plus le secret Gamilab.
- `proxy-llm` durci contre l'usage en proxy ouvert (allow-list de modèles, plafond 60 messages, 4000 tokens et 60k caractères).
- Migration DB : fonction `has_role` déplacée du schéma `public` vers `private`, retrait de la politique DELETE permissive sur `embeddings`, accès `admin_settings` restreint au rôle `admin` (les joueurs anonymes ne voient que les clés runtime `ava_%`).
- 20 findings de sécurité corrigés au total sur les deux passes de scan.

### RAG Voyage
- Correction de l'onglet Admin > RAG : la requête de test passait via `fetch` brut et échouait sur `Invalid game identity` ; elle utilise désormais `authenticatedFunctionFetch` (JWT admin). Le flux public utilisait déjà l'identité de jeu et n'était pas impacté.
- Refonte de `PipelineSchema` (Admin > Pipeline) pour refléter l'architecture réelle : STT multi-provider, rewrite → RAG (embed voyage-3 → pgvector → rerank rerank-2.5, fallback OpenAI), Max/GM/validateur, TTS multi-provider.

### Routage LLM unifié
- Migration de `rewrite-query` et `summarize-session` depuis Lovable AI Gateway vers OpenRouter (`google/gemini-2.5-flash`). 100% des appels LLM du prototype passent désormais par OpenRouter, ce qui unifie le suivi de coûts via `llm_usage`.
- Voyage reste indépendant pour les embeddings et le rerank.

### Déploiement
- Redéploiement des 17 Edge Functions à partir du commit `9a90300` sur Lovable Cloud (toutes ✅), puis redéploiement de `rewrite-query` et `summarize-session` après migration OpenRouter.

## [0.41.2] - 2026-07-13 — Télémétrie interne continue

### Modifié
- Le panneau d'information voix/analytics est masqué pendant les tests internes. Il reste versionné et se réactive pour l'expérience finale avec `VITE_PRIVACY_NOTICE_ENABLED=true` dans Lovable.
- En mode interne, PostHog et Grain démarrent automatiquement ; un ancien refus local ne peut plus désactiver les mesures de la campagne.
- Les événements déclenchés pendant le chargement asynchrone de PostHog sont mis en attente puis rejoués dans l'ordre, avec une limite mémoire de 200 opérations.
- `$pageview`, `$pageleave`, les événements PRD4, les latences, erreurs techniques et résultats de persistance restent mesurés. Les secrets sont caviardés et les transcriptions/réponses libres restent exclues.
- La session pseudonyme est utilisée comme identifiant PostHog après sa création, sans profil personne persistant, autocapture ni session replay.

### Corrigé
- Mise à jour ciblée de `posthog-js` de `1.372.1` à `1.399.4`, supprimant la chaîne OpenTelemetry vulnérable et évitant une file d'envoi bloquée après opt-in.

### Validation
- Tests dédiés des doubles écritures PostHog + Supabase pour `turn_latencies`, `audio_latencies`, `voice_turn_events` et `voice_error_events`.
- Parcours Playwright confirmant que le panneau est absent, que le bouton reste utilisable et qu'une requête PostHog quitte réellement le navigateur.

## [0.41.1] - 2026-07-13 — Résilience ElevenLabs 429

### Corrigé
- Les réponses ElevenLabs `429 system_busy`, `rate_limit_exceeded` et `concurrent_limit_exceeded` sont reconnues dans le payload imbriqué puis rejouées une seule fois après un délai court avec jitter.
- Les erreurs permanentes de crédits, droits ou paramètres ne sont jamais rejouées.
- La génération TTS est plafonnée à deux segments simultanés, tout en conservant l'ordre de lecture.
- Après l'échec du retry, le texte reste disponible et un message utilisateur explique que seule la voix est temporairement indisponible.

### Observabilité
- Les mesures TTS enregistrent `retry_count` et le code fournisseur structuré, sans recopier le corps d'erreur complet.

### Validation
- Tests unitaires du parsing `system_busy`, du retry unique, de l'absence de retry sur crédits et de la concurrence maximale.
- Parcours Playwright `429 → retry → audio` vert, ainsi que le TTS long et l'endurance de 35 tours.
- Aucun changement de secret, de durée admin, de voix active ou d'Edge Function.

## [0.41.0] - 2026-07-13 — Phase 4 protections pré-public

### Confidentialité
- Information vocale et conservation pseudonyme obligatoires avant le démarrage ; choix analytics distinct, facultatif et modifiable depuis `/confidentialite`.
- PostHog et Grain ne démarrent plus avant opt-in. Autocapture, replay, cookies persistants, profils et propriétés de texte libre sont exclus.
- Le SDK tiers Gamilab est chargé seulement après l'information obligatoire, puis préchauffé pendant le teaser pour ne pas dégrader le premier push-to-talk.

### Sécurité
- Intégration hCaptcha conditionnelle pour les identités Supabase anonymes ; l'absence de site key conserve le parcours interne actuel.
- Création publique de comptes admin retirée de `/auth` ; seuls les comptes sur invitation peuvent se connecter.
- Langue du document corrigée et politique `no-referrer` appliquée.

### Validation
- Tests unitaires du consentement, de l'opt-in/opt-out PostHog, du filtrage du texte libre et de la preuve CAPTCHA.
- Parcours Playwright adaptés à l'information vocale obligatoire.
- Runbook Lovable/Supabase avec ordre d'activation, rollback, rétention et headers.

### Sans changement
- La durée reste entièrement pilotée par `TIMEOUT_SECONDS` dans le slider admin.
- La release gate reste fermée jusqu'à l'activation et aux preuves externes du runbook.

## [0.40.0] - 2026-07-13 — Phase 3 canary interne

### Corrigé
- La durée de l'expérience n'est plus doublée par une constante de 15 minutes : le timer, la clôture Game Master et la persistance utilisent `TIMEOUT_SECONDS`, chargé depuis le slider admin avant la conversation.
- Le prompt Game Master et le résumé de session ne supposent plus une durée fixe.

### Ajouté
- Décision canary déterministe avec trois états : promotion, attente ou rollback.
- Seuils internes : 5 sessions, 30 tours, p95 premier son à 5 secondes, erreurs à 2 % et persistance à 99,5 %.
- Événement `prd4_persistence_result` couvrant les opérations critiques et runbook de canary/rollback.

### Confidentialité
- Autocapture et session replay PostHog désactivés ; les événements de performance explicitement conçus restent actifs.

### Activation restante
- Publier sur Lovable en restant privé, redéployer `summarize-session`, exécuter le canary interne et approuver le budget maximal par session.

## [0.39.1] - 2026-07-13 — Lecture TTS complète

### Corrigé
- Le watchdog de 15 secondes est arrêté dès que la première lecture audio démarre ; il ne coupe plus une réponse longue en cours de lecture.
- La fin normale du TTS est pilotée par l'événement média `ended`, y compris lorsque la réponse dépasse 15 ou 20 secondes.
- Un détecteur de stagnation distinct conserve la récupération automatique si la position de lecture n'avance plus pendant 15 secondes.

### Validation
- Test unitaire d'une lecture progressive simulée de 25 secondes, sans interruption.
- Test unitaire d'un média réellement figé, correctement arrêté après le délai de stagnation.
- Parcours Playwright reproduisant une réponse plus longue que le watchdog, lue entièrement sans appel à `pause()`.

---

## [0.39.0] - 2026-07-13 — Phase 2 fluidité et endurance 15 minutes

### Ajouté
- Contrat runtime centralisé : session de 15 minutes, clôture Game Master après 12 minutes minimum, budget de réponse de 5 secondes et watchdog de première voix de 15 secondes.
- Mémoire conversationnelle bornée à 10 messages récents, complétée par le résumé persistant de la session.
- Compte à rebours visible pendant la conversation et tests d'endurance orchestrateur/navigateur.

### Modifié
- RAG et résumé chargés en parallèle avec soft timeouts ; le LLM utilise uniquement le budget restant du tour.
- Chaque tour, appel LLM et génération TTS est annulable ; une réponse obsolète ne peut plus modifier l'interface.
- Le prompt de résumé de session est aligné sur une expérience de 15 minutes.

### Corrigé
- Course push-to-talk où la fermeture différée de l'ancien STT pouvait interrompre une nouvelle prise de parole.
- Croissance et duplication de l'historique OpenRouter au fil de la session.
- Blocage possible du bouton de parole après une panne RAG, LLM ou TTS.

### Validation
- TypeScript, build de production et suite Vitest complète verts.
- 30 sessions de 35 tours, soit 1 050 tours orchestrateur simulés, sans désordre ni contexte non borné.
- Deux parcours Playwright verts : 3 tours nominalement et 35 tours avec pannes RAG/LLM/TTS injectées.
- Lint des fichiers modifiés vert ; dette lint globale historique conservée hors périmètre.

### Activation restante
- Publier le frontend Lovable, redéployer `summarize-session`, puis effectuer une session réelle de 15 minutes avec relevé p50/p95.

---

## [0.38.0] - 2026-07-12 — Phase 1 sécurité sessions et fournisseurs

### Ajouté
- Identité Supabase anonyme transparente pour le parcours public, sans formulaire ni collecte de PII.
- Ownership RLS des sessions via `user_id = auth.uid()` et protection des champs administratifs.
- Quotas PostgreSQL atomiques par utilisateur pour STT, LLM, TTS, RAG, résumés et synchronisation Notion.
- Garde Edge partagée retournant `401`, `429` avec `Retry-After`, ou `503` en cas d'indisponibilité du contrôle.

### Modifié
- L'activation des JWT/quota Edge est contrôlée par `GAME_SECURITY_ENFORCED`; elle reste désactivée par défaut pour permettre un déploiement Lovable sans coupure.
- L'authentification frontend est contrôlée par `VITE_GAME_SECURITY_ENABLED` et s'active après la migration d'expansion.
- Tous les appels frontend correspondants transmettent le vrai access token Supabase ; la clé publique n'est plus utilisée comme faux Bearer token.
- Les résumés de session et questionnaires vérifient en plus l'appartenance de la session.
- Le passage de la vidéo d'introduction ouvre directement la sélection des quatre personnages ; l'écran de dictée préalable est retiré du parcours.

### Corrigé
- Le contrat Gamilab attendu par le SDK (`portalId` + token) est restauré en mode interne avec réponse `no-store`.
- L'échec Deepgram `403` est expliqué comme un manque de permission **Member** sur la clé utilisée pour générer les jetons temporaires.
- Le WebSocket Deepgram authentifie désormais ces jetons temporaires avec le schéma `Bearer` au lieu du schéma `Token` réservé aux clés API.
- La migration Phase 1 est divisée en étapes expansion/verrouillage afin d'éviter une interruption pendant le déploiement Lovable.

### Validation
- 59 tests Vitest verts, dont cinq preuves PostgreSQL RLS/ownership/quota.
- Build et TypeScript verts.
- Garde partagée incluse dans 17 Edge Functions redéployées sur Lovable Cloud.
- Parcours Playwright de trois tours vert localement et sur le bundle servi par `proto1.parle-a-ava.com` avec les fournisseurs simulés.
- Migration de verrouillage appliquée : clé publique seule `401`, identité anonyme `201`, quota atomique `429` après 60 appels.
- Smoke tests fournisseurs réels verts après enforcement : Deepgram, Gamilab, OpenRouter, RAG Voyage et ElevenLabs.

---

## [0.37.1] - 2026-07-12 — Phase 0 de stabilisation pré-public

### Ajouté
- **Release gate publique** — le projet est explicitement classé « interne uniquement » jusqu'à validation des critères de septembre 2026.
- **Test E2E Playwright** — parcours PRD4 complet avec onboarding vocal simulé et trois tours de conversation, sans appel fournisseur réel.
- **Test PostgreSQL RLS isolé** — reproduction PGlite des policies `sessions`, démontrant que `INSERT ... RETURNING` échoue et qu'un `UPDATE` anonyme touche zéro ligne sans policy `SELECT`.

### Corrigé
- **Baseline npm reproductible** — `package-lock.json` resynchronisé avec `@gumlet/player.js` et `hls.js`.
- **Suite Vitest** — attentes STT/TTS/Gumlet alignées avec le runtime actuel ; mocks de l'orchestrateur complétés pour éliminer les rejets asynchrones cachés.
- **Setup de tests** — compatible avec les environnements Vitest `jsdom` et `node`.

### Validation
- `npm run build` : OK.
- `npx tsc --noEmit` : OK.
- `npm test` : 47 tests unitaires verts avant ajout du test RLS.
- `npm run test:rls` : 2 preuves RLS vertes, confirmant le stop-ship persistance.
- `npm run test:e2e` : parcours de trois tours ajouté et exécuté localement avec Chromium.

### Stop-ship restant
- Le contrat de persistance anonyme `sessions` doit être redessiné en phase 1. Aucune policy `SELECT USING (true)` n'a été ajoutée pour masquer le problème.

---

## [0.37.0] - 2026-07-12 — Auth admin + hardening RLS

### Ajouté
- **Authentification admin (Supabase Auth)** — page `/auth` avec formulaire email/mot de passe. Seuls les utilisateurs possédant le rôle `admin` dans `public.user_roles` peuvent accéder à `/admin` (`AdminAuthGate` redirige les non-admins).
- **Rôles utilisateurs** — migration créant l'enum `app_role`, la table `user_roles`, et la fonction de sécurité `has_role(user_id, role)` (SECURITY DEFINER) utilisée par les policies RLS.
- **Admins initialisés** — `ulrich.fischer@memoways.com` et `romed@paradigmafilms.ch` ont été promus `admin`.

### Modifié
- **RLS hardening** — 10 policies trop permissives corrigées :
  - `sessions` : suppression des doublons anonymes `INSERT`/`UPDATE` ; `UPDATE` limité aux sessions récentes (< 4 h) ; `SELECT`/`DELETE` réservés aux admins.
  - `llm_usage` : `UPDATE` restreint aux 2 dernières heures ; suppression de la publication realtime `supabase_realtime` pour éviter l'exposition côté client.
  - `openrouter_cost_error_logs` : `UPDATE` restreint aux 2 dernières heures.
  - `admin_settings` : `SELECT` anonyme limité aux clés préfixées `ava_%` (runtime keys) ; les admins conservent l'accès complet.
  - `characters`, `audio_latencies`, `turn_latencies`, `session_summaries` : lectures/écritures réservées aux admins (les insertions anonymes de télémétrie/session restent autorisées là où c'était nécessaire).
- **`src/integrations/supabase/types.ts`** — types mis à jour avec `user_roles`, `app_role`, `has_role`.
- **`src/App.tsx`** — route `/auth` ajoutée ; `/admin` protégée par `AdminAuthGate`.

### Sécurité — reste à traiter
Les investigations ont identifié des travaux de hardening suivants, non inclus dans cette livraison :
- **`sync-notion`** : endpoint public (`verify_jwt = false`) capable d'effacer/réécrire personnages, vidéos et embeddings. Il faut y exiger un JWT admin via `has_role`.
- **`proxy-stt`** : retourne la vraie clé Deepgram permanente au client. À remplacer par des clés temporaires/scoped ou par un proxy websocket côté serveur.
- **`proxy-stt-config`** : retourne le token Gamilab brut. À ne plus exposer ; ne renvoyer que l'ID de portail et un flag `configured`.
- **`proxy-llm`** : proxy ouvert vers OpenRouter sans authentification ni liste de modèles autorisés. À restreindre aux modèles du jeu et lier à une session valide.
- **`update-notion-video`** : endpoint public permettant de modifier contenus Notion et vidéos. À protéger par JWT admin.
- **Fonctions `SECURITY DEFINER` exécutables par `anon`/`authenticated`** — à révoquer l'EXECUTE si elles ne sont pas censées être appelées par les clients.

### Validation
- Migration appliquée en base.
- Connexion admin fonctionnelle sur `/auth` ; redirection refusée pour utilisateurs sans rôle admin.
- Les 10 findings RLS spécifiés (`SUPA_rls_policy_always_true`, `admin_settings_public_rw`, `audio_latencies_public_rw`, `characters_public_rw`, `llm_usage_public_rw`, `openrouter_cost_error_logs_public_rw`, `realtime_llm_usage_exposure`, `session_summaries_public_rw`, `sessions_public_rw`, `turn_latencies_public_rw`) marqués résolus.

### Hors-scope
- Aucun changement de logique métier du jeu (pipeline STT/LLM/TTS, GM, vidéos) ; uniquement de la sécurité backend/admin.

---


## [0.36.0] - 2026-07-09 — Providers STT/TTS Gradium intégrés

### Ajouté
- **Edge Function `proxy-stt-gradium`** — proxy REST vers Gradium ASR. Accepte un fichier audio brut ou multipart, agrège le flux NDJSON de réponses `type: text` et retourne `{ text, provider, upstream_ms }`.
- **Edge Function `proxy-tts-gradium`** — proxy vers Gradium TTS (`api.post.speech.tts`, `only_audio=true`). Retourne le blob audio avec le `Content-Type` correspondant au format demandé (`mp3`, `wav`, `opus`, `pcm`).
- **Provider STT Gradium** — `src/services/stt/providers/gradiumSTT.ts` : enregistrement microphone via `MediaRecorder`, envoi batch vers `proxy-stt-gradium`, callback `onTranscript` final. Supporte `getTelemetryContext` pour la télémétrie latence.
- **Provider TTS Gradium** — `src/services/tts/providers/gradium.ts` : appel `proxy-tts-gradium` avec retry/timeout 12s, retour `blob + meta`.
- **Paramètres Gradium dans l'admin** — `providerSettings.ts` avec `GradiumSettings` (`voiceId`, `outputFormat`, `speed`, `temperature`, `language`) ; panneau dédié dans `TTSConfigTab`.
- **Sélection dans les menus Admin** — `gradium` ajouté à `STT_PROVIDER_LIST`, `runtimeConfig.ts`, au menu STT ; et à `TTSProviderId`, `TTS_PROVIDERS`, au menu TTS.
- **Coût TTS** — `VoiceUsageTab` affiche le tarif indicatif Gradium (~0.15/1k caractères).

### Modifié
- **`src/services/stt/registry.ts`** / **`runtimeConfig.ts`** / **`types.ts`** / **`index.ts`** — étendus pour le provider `gradium` (mode `batch`, secret attendu `GRADIUM_API_KEY`).
- **`src/services/tts/types.ts`** / **`registry.ts`** / **`providerSettings.ts`** — support du provider `gradium`.
- **`supabase/config.toml`** — `sb_verify_jwt = false` pour `proxy-stt-gradium` et `proxy-tts-gradium`, afin d'autoriser les appels directs client.
- **`proxy-stt-config`** — ajout de `GRADIUM_API_KEY` dans la liste des secrets détectés pour la config STT.

### Validation
- `npx tsc --noEmit` OK.
- Les menus Admin STT/TTS affichent « Gradium ».
- Test dès configuration de `GRADIUM_API_KEY` dans les secrets projet.

### Hors-scope / Non-régression
- Deepgram reste le provider STT par défaut, ElevenLabs le TTS par défaut.
- La façade STT/TTS reste le seul point d'entrée ; pas d'appel direct Deepgram/Gradium côté client.

---

## [0.35.0] - 2026-07-06 — Champ Timeline Notion : temporalité de la mémoire personnage

### Ajouté
- **Colonne `timeline` sur `character_prompts`** — migration SQL ajoutant `timeline text NOT NULL DEFAULT ''`, persistant le champ Notion dans la base pour chaque personnage.
- **Sync Notion du champ `Timeline`** — `sync-notion` reconnaît la propriété Notion `Timeline` (alias `Chronologie`, `Historique`) et l'écrit dans `p.timeline`.
- **Injection `timeline` dans le system prompt** — `buildCharacterPromptSections` ajoute un bloc `CHRONOLOGIE / MÉMOIRE HISTORIQUE` sous `SITUATION ACTUELLE` (avant `IDENTITÉ FONDAMENTALE`) pour ancrer le personnage dans son passé canonique.

### Modifié
- **`characterPromptService.ts`** — type `CharacterPrompt` étendu (`timeline`), valeur `EMPTY` mise à jour, mapping depuis la DB (`listCharactersWithPrompts` inclut `timeline`).
- **`src/integrations/supabase/types.ts`** — `Database` type mis à jour avec la nouvelle colonne.

### Validation
- Resync Notion lancée sur les personnages pour peupler `timeline`.
- La fiche personnage dans `CharacterPromptEditorPanel` affiche désormais le champ Timeline.

### Hors-scope
- Pas de changement du découpage RAG/chunking ; le RAG reste le mécanisme d'enrichissement complémentaire.

---

## [0.34.0] - 2026-06-22 — Max utilise enfin le RAG : fin des esquives "Lausanne"

### Corrigé (criticité 🔴)
- **Mismatch de nom de personnage `"Max"` vs `"Max Lorenzo"`** — la DB stocke `"Max Lorenzo"` mais l'orchestrateur appelle `simulateMaxResponse({ characterName: "Max" })`. Toutes les lookups (`getCharacterSystemPrompt`, `loadCharacterPromptByName`, `resolveCharacterIdByName`) faisaient un `.eq("name", "Max")` strict et retournaient `null`. Conséquences silencieuses : (a) le `system_prompt` de 4547 chars de Max n'était **jamais** injecté → fallback générique d'1 ligne, (b) **aucun champ Notion** n'était injecté (Identité, Qui tu es, Dynamique…), (c) `characterId = null` faisait retomber le RAG sur **tous les personnages** au lieu de cloisonner Max. Fix : cascade de lookup `exact → "Name %" → "Name%"` dans `characterPromptService.ts` (`findCharacterRowByName`) + même cascade dans `getCharacterSystemPrompt`.
- **`ragContext` brut jamais injecté en prod** — `buildMaxSystemPrompt` n'ajoutait le bloc « CONTEXTE NARRATIF — SOURCE DE VÉRITÉ » que si `!hasStructuredKnowledge`, condition jamais vraie dès qu'il y avait ≥1 match. Le RAG complet est désormais **toujours** injecté avec un préambule explicite *« ce sont des faits canoniques que tu peux énoncer librement »*.
- **Troncature destructrice à 300 caractères** — `MAX_KNOWLEDGE_ITEM_CHARS` 300 → **900**, `MAX_RAG_CONTEXT_CHARS` 420 → **1200**, top-3 → **top-5**. Les chunks Notion font ~1000 chars et le mot « Lausanne » tombait au milieu donc coupé.
- **Label « hypothèse » contre-productif** — tout match `similarity < 0.55` était injecté comme `[H1] Piste partielle seulement: …` + assertions bloquées par défaut (« Ne jamais inventer de lieu… »). Max recevait simultanément l'info correcte ET l'ordre de ne pas l'affirmer → esquive systématique. Branche `hypotheses` supprimée, `forbiddenTopics` vidé, `blockedAssertions` réduit à *« ne pas inventer de personnage/événement absent du contexte »*.

### Ajouté
- **`situation_summary` injecté dans le system prompt** — le résumé factuel 100-150 mots généré par la sync Notion (lieu, âge, famille, événements récents) est désormais en tête de la `FICHE PERSONNAGE` sous l'étiquette *« SITUATION ACTUELLE (canon — faits vrais que tu peux énoncer librement) »*.
- **`resolveCanonicalCharacterName(name)`** — utilitaire exporté pour récupérer le nom canonique DB depuis un prénom court.

### Hors-scope
- Pas de migration SQL, pas de modif de la sync Notion.
- Validateur anti-hallucination : déjà `off` par défaut depuis 0.33.0.

---

## [0.33.0] - 2026-06-22 — Cloisonnement RAG par personnage, sync Notion découpé, Max obéissant aux instructions, validateur optionnel


### Ajouté
- **Cloisonnement RAG par personnage** — `queryRAG` / `getRAGContext` propagent désormais `characterId` (résolu via `resolveCharacterIdByName` dans `characterPromptService.ts`). `match_embeddings_voyage` filtre côté SQL : impossible que des chunks d'Ava/Léo/Emma remontent dans le contexte de Max. L'onglet **RAG Test** (Admin) ajoute un sélecteur de personnage et affiche le `character_name` de chaque chunk retourné.
- **Modes de sync Notion découplés** — l'Edge Function `sync-notion` accepte `mode: "full" | "fields_only" | "rag_only"`. `fields_only` met à jour uniquement les champs `character_prompts` (Identité, Qui tu es, Qui t'appelle, Dynamique de la conversation…) **sans toucher aux embeddings**. `rag_only` re-chunk + ré-embed sans réécrire les champs. `full` (défaut) fait les deux.
- **Validateur anti-hallucination optionnel** — `AntiHallucinationValidatorSettings.mode` (`off | observe | enforce`) ajouté dans `settingsService.ts`, exposé via sélecteur dans l'onglet `🛡️ Validateur`. Défaut : `off` (latence -1 appel LLM/tour).

### Modifié
- **Bouton « ↻ Resync Notion »** (panneau personnage) — appelle désormais `sync-notion` en mode `fields_only`. Conséquence : éditer un champ dans Notion et resync n'efface plus jamais les embeddings.
- **UI Admin Sync** — sépare les actions « Sync RAG » (mode `rag_only`) et « Sync complète » (mode `full`).
- **`maxAgent.ts` — ordre de composition du system prompt** : les champs Notion sont injectés **AVANT** `GAMEPLAY_RULES`, avec un préambule explicite *« les instructions Notion sont prioritaires sur les règles techniques »*. La règle hardcodée « tu poses des questions pour juger la sincérité » est supprimée de `GAMEPLAY_RULES`, et `buildFastPreTurnBrief` n'ajoute plus « pose une question simple ». Max suit désormais ce que dit le champ *Dynamique de la conversation* de Notion.

### Corrigé
- **Pollution de contexte inter-personnages** — `processConversationTurn` / `prd4Orchestrator` ne transmettaient pas `characterId` à la couche RAG, donc Max pouvait recevoir des chunks Ava/Léo/Emma. Corrigé en bout de chaîne.
- **Max trop « assistant »** — Max posait une question à chaque tour malgré les instructions Notion contraires. Cause racine : règles hardcodées dans `GAMEPLAY_RULES` et `buildFastPreTurnBrief` qui surchargeaient Notion. Résolu par la réorganisation du prompt.

### Hors-scope / Non-régression
- Aucune migration SQL : `character_id` existait déjà sur la table `embeddings` et `match_embeddings_voyage` acceptait déjà le filtre.
- Pipeline STT/TTS, sonneries, onboarding, déclenchement vidéo : inchangés.
- Après déploiement, lancer **une** sync complète pour s'assurer que tous les embeddings existants sont taggés `character_id` (les nouveaux le sont automatiquement).

---


## [0.32.0] - 2026-06-18 — Cache audio d'ouverture, avatar Max, mapping Notion « Qui t'appelle », autoplay vidéo HLS

### Ajouté
- **Cache audio d'ouverture (`openingTTSCache.ts`)** — pré-génère et met en cache le TTS ElevenLabs de la phrase fixe de Max *« Hallo... à qui ai-je affaire ? »*. Au démarrage de la conversation, Max parle immédiatement sans attendre la génération TTS (latence ≈ 0 ms côté joueur).
- **Nouvel avatar Max** — image appliquée dans la vignette `CharacterSelect` (sélection de personnage) et en fond plein écran de `ConversationScreen`.
- **Player vidéo HLS natif (`GumletVideoPlayer`)** — détection automatique des URLs `.m3u8` et bascule sur `<video>` + `hls.js` avec `autoplay`, `muted=false`, `volume=1.0` forcés pour garantir l'audio activé par défaut. Les URLs iframe (`gumlet.tv/watch/{id}`, `play.gumlet.io/embed/{id}`) conservent le rendu via iframe Gumlet.

### Modifié
- **Renommage propriété Notion** — `Ce que tu sais de l'utilisateur` → `Qui t'appelle` dans la base *Base Caractères AVA*. Mises à jour alignées : `sync-notion` (extraction de propriété), `characterPromptService.ts` (champ `qui_t_appelle`), composition du system prompt Max, panneau admin `CharacterPromptEditorPanel`.
- **Vidéo d'intro** — revenue à l'embed iframe `https://play.gumlet.io/embed/6a188e39fdee17a44c1ea049` après que le décodage HLS natif a échoué dans l'environnement de preview (vidéo bloquée à 0:00). L'iframe Gumlet gère nativement l'autoplay + audio via le geste utilisateur du clic « Commencer ».

### Hors-scope / Non-régression
- **Aucune migration** des URLs Notion `gumlet.tv/watch/{id}` vers `https://video.gumlet.io/.../main.m3u8`. La base *Vidéos AVA* reste inchangée : le player iframe Gumlet supporte ces URLs nativement et le rendu in-game est stable.
- Pas de migration DB. Le renommage de la propriété Notion ne touche que la couche mapping côté code.

---

## [0.31.0] - 2026-06-17 — GM label pass parallèle, déclenchement vidéo déterministe

### Ajouté
- **GM Label Pass (`gameMasterLabelPRD4.ts`)** — agent LLM léger (mono-tâche, ≤120 tokens, timeout 4 s) qui extrait `labels: { themes, topics, intentions }` (max 4 au total) du dernier message utilisateur. Lancé EN PARALLÈLE de Max LLM par `processPRD4Turn`, donc les labels sont disponibles avant la fin du TTS de Max.
- **Matcher vidéo déterministe (`videoTriggerMatcher.ts`)** — remplace le matching LLM fragile par une logique client-side : normalisation des accents, tolérance aux coquilles (`patricarcat` → `patriarcat`), synonymes (`famille` ⊃ père/mère/sœur/enfance, `patriarcat` ⊃ viril/violence/machisme, `trahison` ⊃ mensonge/secret, `pandémie` ⊃ protogynie/virus). Un seul thème/synonyme commun entre les labels utilisateur et les `themes` d'une vidéo suffit pour déclencher. Priorité par `priority` ascendante.
- **Plan d'architecture** : `docs/plan_game_master_labels_videos.md` documente le flux parallèle (Max LLM + GM Label Pass) et le rôle du matcher déterministe.

### Modifié
- **`prd4Orchestrator.ts`** — `processPRD4Turn` expose désormais `labelPromise: Promise<PRD4LabelResult>` en plus de `postTurnPromise`. Le label pass est lancé en parallèle, sans impacter le chemin critique STT→LLM→TTS.
- **`IndexPRD4.tsx`** — consomme `labelPromise` pour :
  1. Attacher les labels au dernier message utilisateur dans `conversationRef` + persistance DB + `setLastUserLabels` (visible admin).
  2. Appeler `pickVideoForLabels(...)` dès que les labels sont résolus ; si match → `setActiveVideo` immédiatement (pendant ou juste après le TTS de Max).
  3. Traquer `prd4_gm_label` et `prd4_video_triggered` dans PostHog (source du match incluse).
- **Post-turn GM (`gameMasterPRD4.ts`)** — garde-fou conservé : si le label pass n'a déclenché aucune vidéo et que le post-turn retourne un `trigger_video_id`, celui-ci est joué en fallback. Les labels du post-turn servent aussi de fallback si le label pass a échoué (`ok: false`).

### Corrigé
- **Déclenchement vidéo fragile** — le GM post-turn évaluait à la fois labels, engagement, guidance et choix de vidéo dans un seul prompt lourd, ce qui causait des omissions fréquentes de `trigger_video_id` (ex. session « patriarcat/famille » sans vidéo « couteau »). Séparer le label pass (léger + parallèle) et le matcher déterministe (fiable) résout le problème.

### Hors-scope / Non-régression
- Aucune modification de l'UI joueur (`ConversationScreen` inchangé). Les labels restent visibles uniquement dans l'admin (`SessionsTab`).
- Pas de migration DB (les labels existent déjà dans `sessions.conversation_log[].labels`).
- Pipeline STT/TTS et agent Max inchangés.

---

## [0.30.0] - 2026-06-17 — Flux conversationnel stabilisé, STT/TTS fluides, sonneries d'appel

### Ajouté
- **Sonneries d'appel** (`CallingMaxScreen`) — 3 sonneries classiques (dual-tone 440/480 Hz, tremolo) via Web Audio API avant que Max décroche. Compteur `ring/3` affiché à l'écran.
- **Bouton PTT unique explicite** — un seul bouton « Démarrer / Arrêter » avec icônes `Mic`/`Square`, pulse rouge enregistrement, raccourci espace. Remplace le double bouton start/stop confus.

### Modifié
- **UI conversation rétablie** — suppression du HUD transcript scrollable et des sous-titres en overlay. Retour à l'affichage classique : phrase de Max en bas (texte blanc lisible), parole utilisateur en dessous. Remplacement par tour de parole, pas de cumul.
- **STT live — lisibilité et continuité** : texte utilisateur en blanc (`text-white/95`), pas de rouge. Pas d'animation `fade-in` ni de `key` dynamique qui provoquaient des flashs et des coupures. Le transcript live se met à jour en continu, corrige au fur et à mesure, sans jamais vider ou couper la phrase en cours.
- **TTS ElevenLabs — fluidité** : `stability: 0.50` (moins raide), `similarityBoost: 0.82`, `style: 0.18` (plus d'expressivité), `speed: 1.0` (pas de ralentissement artificiel). Moins de hachage, prononciation plus naturelle.
- **Flow onboarding hard-codé complet** : `Welcome → FilmQuestion → (Teaser si non vu) → PostureCapture → CharacterSelect → CallingMax → Conversation`. Retour de `CharacterSelect` avec vignettes (Max actif, 3 autres grisés).
- **Première phrase de Max** fixée à : *« Hallo... à qui ai-je affaire ? »*
- **Textes UX** : suppression du bouton « Me laisser surprendre » sur `PostureCaptureScreen`. Texte `PostureCaptureScreen` changé en *« Tu peux poser une question, exprimer une émotion ou partager une intention pour démarrer l'expérience. »* Suppression de la phrase *« Le film suit une famille... »* sur `CharacterSelect`.

### Corrigé
- **Bug STT — flashs et perte de texte** : le `key` dynamique et la classe `animate-fade-in` sur les messages provoquaient un remontage complet à chaque caractère intermédiaire. Remplacé par `transition-opacity duration-200` sur Max et texte statique sur l'utilisateur.
- **Bug TTS — Max mâchait ses mots** : les paramètres trop agressifs (`stability: 0.62`, `speed: 0.92`) et les chunks courts rendaient la voix saccadée. Corrigé par des paramètres plus neutres et des seuils de chunking plus élevés (portés en v0.29.0 et affinés ici).

---

## [0.29.0] - 2026-06-17 — Labels GM, déclenchement vidéo fiabilisé, diction TTS plus naturelle, suppression module GIFF

### Ajouté
- **Labels conversationnels GM** : nouveau champ `labels: { themes, topics, intentions }` (max 4 au total) sur `PRD4PostTurnEvaluation`, extrait du message utilisateur après chaque tour. Vide si rien d'évident (pas d'invention).
- **Affichage des labels** dans le HUD de conversation (`ConversationScreen`) — chips colorées sous chaque message utilisateur (thème = primary, sujet = ambre, intention = vert).
- **Affichage des labels dans l'admin** (`SessionsTab`) — chips sous chaque message utilisateur du détail de session.
- **Persistance des labels** sur `sessions.conversation_log` (re-save après l'évaluation GM).
- **HUD transcript** : `ConversationScreen` affiche désormais les 6 derniers messages dans un panneau scrollable, en plus du sous-titre live STT.

### Modifié
- **Game Master prompt** : étape 1 → extraire `labels` du message utilisateur ; étape 2 → matcher `labels.themes` aux `themes` des vidéos disponibles pour déclencher `trigger_video_id`. Synonymes tolérés (famille/sœur/père, patriarcat/patricarcat, etc.). Plus de trigger si `themes` est vide.
- **TTS ElevenLabs — diction plus fluide** : chunks plus longs (`MIN_SENTENCE_LEN: 25 → 80`, `CHUNK_TARGET_CHARS: 420 → 600`, `SINGLE_REQUEST_MAX_CHARS: 700 → 900`) pour éviter le hachage. Defaults voix Max ajustés (`stability: 0.62`, `similarityBoost: 0.88`, `style: 0.08`, `speed: 0.92`) pour une prononciation plus posée.
- **Flow d'onboarding hard-codé** : `Welcome → FilmQuestion → (Teaser si non vu) → PostureCapture → CharacterSelect → CallingMax → Conversation`. Plus de branchement conditionnel.

### Supprimé
- **Module « Démarrage GIFF »** : onglet admin, service `giffStartSettings`, composants `StartVariantFrame`, `TeaserRappelScreen`. Les réglages amenaient une complexité inutile au regard de la mécanique stabilisée.
- Props `settings` sur `WelcomeScreen`, `FilmQuestionScreen`, `PostureCaptureScreen`.



## [0.28.0] - 2026-06-16 — Démarrage GIFF (< 45 s, 3 variantes admin)

Implémente le **PRD « Démarrage AVA pour installation GIFF »** : nouveau parcours court entre l'écran d'accueil et le premier échange avec Max, configurable depuis l'admin avec 3 variantes testables. L'ancien flow long (création complète de personnage) reste accessible via flag.

### Ajouté
- **Nouveau flow GIFF** : `Welcome → FilmQuestion → (Rappel court si besoin) → PostureCapture → Transition → Conversation Max`. Cible : moins de 45 s entre « Commencer » et le premier mot de Max.
- **3 variantes de démarrage** (`gm_host`, `gm_invisible`, `voiceover_hybrid`) — chips/voix-off appliqués sur chaque écran via `StartVariantFrame`. Pas de TTS d'onboarding (texte uniquement).
- **Écrans `PostureCaptureScreen`** (PTT 1 phrase + bouton « Me laisser surprendre »), **`TeaserRappelScreen`** (rappel texte court), **`TransitionScreen`** (fondu 800 ms).
- **Admin — onglet « Démarrage GIFF »** (`Mécanique > giff-start`) : édition de la variante active, du flag `use_giff_flow`, de la durée cible et de tous les textes UX (accueil, promesse, rappel, posture, intro/handoff GM, voix off).
- **Service `giffStartSettings.ts`** — persistance via `admin_settings` (clé `ava_giff_start_settings`) + fallback localStorage.
- **Persistance onboarding sur `sessions`** — nouvelles colonnes `ava_start_variant`, `has_seen_film`, `teaser_shown`, `user_posture_raw`, `user_posture_mode`, `onboarding_started_at`, `first_max_response_at`, `onboarding_duration_ms`.
- **Événements PostHog** : `giff_onboarding_started`, `giff_film_answered`, `giff_posture_captured`, `giff_first_max_response` (avec `duration_ms` et `under_target`).
- **Type `UserPosture`** (`{ raw, mode }`) + champ `userPosture` sur `ExperienceState`. Phases supplémentaires : `posture_capture`, `transition_max`.

### Modifié
- **`IndexPRD4.tsx`** — branche le flow selon `giffSettings.use_giff_flow`. Chronomètre l'onboarding du clic « Commencer » au premier TTS de Max. `createPRD4Session` peut être appelée sans `userRoleProfile` lorsque le flow GIFF est actif.
- **`WelcomeScreen`, `FilmQuestionScreen`** — acceptent désormais `settings` et affichent textes/wrappers de variante en mode GIFF (rétro-compat préservée si pas de settings).
- **`prd4Session.ts`** — `createPRD4Session` accepte `userRole = null` + champs additionnels ; nouvelle helper `updatePRD4Onboarding(sessionId, payload)`.
- **Questionnaire technical** — ajoute `ava_start_variant`, `has_seen_film`, `user_posture_raw`, `user_posture_mode`, `onboarding_duration_ms` au payload sauvegardé.

## [0.27.0] - 2026-06-16 — Triggers vidéo Notion + cinématiques pilotées par le Game Master

Objectif : connecter la base Notion **« 🎬 Vidéos AVA »** au back-office, transformer le tab *Triggers vidéo* en éditeur bidirectionnel Notion ↔ Supabase, et faire en sorte que le **Game Master déclenche réellement des vidéos** intercalées dans la conversation avec Max (PRD4 + legacy), en fonction de la thématique de l'échange.

### Ajouté
- **Sync base « Vidéos AVA »** (`databases.videos` dans `sync-notion`) — upsert dans `video_triggers` mappé sur les propriétés Notion : `Titre de la vidéo`, `Contexte`, `Description`, `Priorité`, `Thèmes`, `Type`, `Style de transition`, `URL Gumlet`. Prune des lignes dont la page Notion a disparu, et purge des anciens triggers fakes (sans `notion_id`).
- **Edge function `update-notion-video`** — PATCH la page Notion (rich_text, multi_select, select, number, url, title) et miroir la modification dans Supabase. Messages d'erreur explicites en cas de 403/404 (intégration non partagée).
- **Service `videoTriggerService.ts`** — `listVideoTriggers`, `updateVideoTriggerOnNotion`, cache 30 s `getVideoTriggersCached` utilisé par les Game Masters pour décider d'un déclenchement vidéo.
- **Admin — onglet `Contenu Notion > Vidéos`** — liste épurée (titre + chips thèmes + lien Notion) avec bouton « Sync Notion ».
- **Colonnes `context` et `description`** sur `video_triggers` (migration `ALTER TABLE`).
- **Champ `trigger_video_id`** dans `PRD4PostTurnEvaluation` — le Game Master PRD4 reçoit la liste des vidéos disponibles + `already_triggered` et choisit éventuellement un id à jouer.
- **Lecture vidéo en plein écran pendant la conversation PRD4** — `GumletVideoPlayer` monté en overlay sur `ConversationScreen` quand le GM trigge une vidéo après le TTS de Max. À la fin (ou skip), le `Contexte` Notion est injecté dans Max au tour suivant via `postVideoContext`.

### Modifié
- **`VideoTriggersEditor`** — suppression des boutons *Ajouter* et *Supprimer* (la source de vérité est Notion). Ajout du champ **Description**. Renommage des labels (`Contexte`, `URL Gumlet`, `Style de transition`). « Sauvegarder » pousse vers Notion via `update-notion-video` puis re-synchronise la ligne.
- **`gameMasterAgent.ts`** (legacy) — injecte le bloc `## VIDÉOS DISPONIBLES` (id, titre, type, priorité, thèmes, description, `already_triggered`) dans le user prompt du GM.
- **`conversationOrchestrator.ts`** (legacy) — suppression du dict `DEMO_TRIGGERS`. Le mapping `trigger_video_id → VideoTrigger` se fait désormais à partir de `getVideoTriggersCached()`.
- **`AVA_NOTION_DATABASES`** — ajout de `videos: '478685a5b31e45b5bc534bcf905b9124'`. Le bouton « Sync Notion » envoie maintenant `characters + videos` en un seul appel.
- **Type `VideoTrigger`** — `placeholder_text` et `duration_seconds` deviennent optionnels ; ajout de `context`, `description`, `notion_id`.

### Corrigé
- **Bug STT — input vocal ignoré les premiers essais** (`deepgramSTT.ts`, `settings.json`, `ConversationScreen` legacy + PRD4) : ajustement du seuil de silence et de la logique de détection VAD pour éviter que la parole utilisateur ne nécessite 3–4 tentatives avant d'être prise en compte.
- **Bug 400 `databases.characters is required` sur `sync-notion`** : la version déployée de l'edge function était obsolète (pré-refactor `databases.videos`). Redéploiement forcé de `sync-notion` et `update-notion-video` pour synchroniser le code source avec l'environnement live.

### Vérifié
- Migration appliquée (colonnes `context`, `description` + purge des lignes sans `notion_id`).
- Edge functions `sync-notion` et `update-notion-video` déployées.
- Sync Notion Vidéos (back-office → Notion) fonctionnel après redeploy.


## [0.26.0] - 2026-06-09 — Refonte RAG & prompts : base unique « Caractères AVA »

Objectif de départ : recentrer toute la mémoire narrative et le cadrage éditorial des personnages sur **une seule base Notion** — la *Base Caractères AVA* — et abandonner les bases Storyworld AVA, Gameplay Steps et Video Triggers. La page Notion de chaque personnage devient la source unique du récit (RAG) et du cadrage éditorial (system prompt structuré en 7 champs), avec isolation stricte par personnage dans les embeddings et un résumé de situation généré pour le Game Master.

### Ajouté
- **Table `public.character_prompts`** — nouvelle table 1 ligne / personnage avec 7 champs éditoriaux (`identite_fondamentale`, `qui_tu_es`, `ce_que_tu_ne_fais_jamais`, `ce_que_tu_sais_utilisateur`, `dynamique_conversation`, `sujets_sensibles`, `profondeur_par_niveau`) + `situation_summary` générée automatiquement, FK `characters.id`, RLS + GRANTs.
- **Service `characterPromptService.ts`** — interface `CharacterPrompt`, lecture par `character_id` ou par nom, sauvegarde, liste jointe avec `characters`, cache mémoire simple avec invalidation.
- **Génération `situation_summary`** — dans `sync-notion`, résumé factuel 100–150 mots généré via OpenRouter (`google/gemini-2.0-flash-001`) à partir du corps de page tronqué, injecté dans le system prompt GM.
- **Admin — onglet `Personnages`** — nouveau `CharacterEditorTab` avec sélecteur de personnage, 7 textarea éditoriaux, `situation_summary` read-only + bouton « Régénérer », bouton « Resync depuis Notion », preview du system prompt final compilé.
- **Admin — onglet `Mécanique > Game Master`** — intégration des champs éditoriaux Notion du personnage « Game Master » (via `CharacterPromptEditorPanel`) sous le prompt principal du GM.
- **Admin — onglet `Mécanique > Triggers vidéo`** — extraction de l'éditeur de triggers vidéo dans un tab dédié, séparé du Game Master.
- **Composant réutilisable `CharacterPromptEditorPanel`** — panneau d'édition des 7 champs + situation_summary + preview, partagé entre `CharacterEditorTab` et `GameMasterConfigTab`.
- **Wipe complet par personnage** — `sync-notion` supprime et ré-insère les embeddings uniquement pour le `character_id` concerné, avec préfixe `Personnage: <nom> | Partie i/N`.

### Modifié
- **Edge function `sync-notion`** — payload réduit à `databases.characters` uniquement. Les bases Storyworld, Gameplay Steps et Video Triggers sont ignorées. Pour chaque page Caractère : upsert `characters`, extraction des 7 propriétés rich_text → `character_prompts`, génération `situation_summary`, wipe + rebuild embeddings du personnage. Réponse enrichie avec `chunks_created`, `summary_chars`, `prompt_fields_filled`.
- **`maxAgent.ts`** — `buildMaxSystemPrompt` charge `character_prompts` par nom et compose le prompt avec les 7 sections nommées exactes (`## IDENTITÉ FONDAMENTALE`, `## QUI TU ES`, `## CE QUE TU NE FAIS JAMAIS`, `## CE QUE TU SAIS DE L'UTILISATEUR`, `## DYNAMIQUE DE LA CONVERSATION`, `## SUJETS SENSIBLES`, `## PROFONDEUR PAR NIVEAU`). RAG forcé avec `characterId` non-null. `system_prompt` legacy sur `characters` non lu.
- **`gameMasterAgent.ts` + `gameMasterPRD4.ts`** — system prompt enrichi de `## SITUATION ACTUELLE DU PERSONNAGE (<nom>)`. Avant chaque évaluation : requête RAG scopée `characterId` (2 extraits) injectés dans le user prompt sous `## EXTRAITS NARRATIFS PERTINENTS`.
- **`ragService.ts`** — `AVA_NOTION_DATABASES` ne garde que `characters`. Retrait des IDs Storyworld, Gameplay Steps, Video Triggers.
- **Admin — réorganisation des tabs** — 5 groupes : `📊 Données`, `📚 Contenu Notion`, `🎭 Personnages`, `🎮 Mécanique` (Game Master, Validateur, Métriques hallu., Pipeline, Test Max, Latence, Triggers vidéo), `🔧 Technique`.
- **Filtre anti-section** — `sync-notion` et `CharacterEditorTab` ignorent silencieusement les entrées `Identité & Présentation` et `Game Master` dans la liste des personnages. Max est affiché en premier dans le sélecteur.

### Vérifié
- `npx tsc --noEmit` : OK.
- `npm test` : passants.
- Build Vite : OK.

### Notes
- Côté Notion, les 7 propriétés `rich_text` doivent exister sur la base *Caractères AVA* et être remplies pour Max. Le corps de page Max contient le récit complet (film + post-film) qui alimente le RAG.
- Hors scope (prochaine mise à jour) : donner plus de poids au Game Master pour orchestrer les niveaux à partir de `Profondeur par niveau` et déclencher des vidéos entre niveaux.

## [0.25.0] - 2026-05-24 — Sélecteur STT input multi-providers pour Lovable

Objectif de départ : préparer dans le repo l'ajout d'un sélecteur global de provider STT pour l'input vocal, conformément au PRD *Ajout sélection SST en input*, en gardant Deepgram fonctionnel par défaut, en ajoutant Gamilab comme provider prioritaire via Browser SDK, et en préparant OpenAI Whisper / AssemblyAI sans hardcoder de secrets ni casser le pipeline PRD4.

### Ajouté
- **Onglet admin `STT Config`** (`src/components/STTConfigTab.tsx`) dans la section Technique, à côté de `LLM Config`, `TTS Config`, `Consommation LLM` et `Consommation Voix`.
- **Catalogue STT multi-providers** (`src/services/stt/registry.ts`) avec les 4 providers demandés :
  - `deepgram` — baseline stable, streaming WebSocket basse latence, provider par défaut.
  - `gamilab` — provider stratégique, préparé pour ASR/STT live via Browser SDK.
  - `openai_whisper` — provider commercial préparé en mode minimal.
  - `assemblyai` — provider commercial préparé en mode minimal.
- **Configuration globale STT persistée** (`src/services/stt/settings.ts`) sous la clé `ava_stt_settings`, avec lecture locale rapide, hydratation Supabase `admin_settings`, cache runtime et fallback défensif sur `deepgram` si la valeur est absente ou invalide.
- **Façade STT runtime** (`src/services/stt/index.ts`) qui expose `createConfiguredSTT()` et isole le choix du provider actif sans refondre le pipeline vocal.
- **Provider Gamilab préparé** (`src/services/stt/providers/gamilabSTT.ts`) :
  - résolution du SDK via `window.gami` ou `window.Gamilab`;
  - flow `connect → use_portal → create_thread → start_recording`;
  - mapping `text_current` vers transcript partiel;
  - mapping `text_history` / `silence` / `flush` vers transcript final;
  - télémétrie STT minimale (`provider: "Gamilab"`, mode realtime, longueur transcript, latence approximative);
  - aucune utilisation de `struct_current` ni d'extraction structurée.
- **Edge function de statut de configuration** (`supabase/functions/proxy-stt-config`) qui renvoie uniquement les flags `configured` et le `gamilabPortalId`, jamais les clés API.
- **Tests unitaires STT** :
  - `settings.test.ts` vérifie le défaut Deepgram, la normalisation des providers inconnus et la sauvegarde locale.
  - `registry.test.ts` vérifie la présence des 4 providers PRD et le fallback Deepgram.

### Modifié
- `src/pages/Admin.tsx` intègre le nouvel onglet `STT Config`.
- `src/pages/IndexPRD4.tsx` n'instancie plus `DeepgramSTT` directement : le flux conversation Max passe par `createConfiguredSTT()`, avec pré-hydratation des settings et labels de latence basés sur le provider STT configuré.
- `src/components/prd4/RoleCaptureScreen.tsx` utilise aussi `createConfiguredSTT()` pour la capture du rôle joueur, afin que le même provider global s'applique à tout l'input vocal PRD4.
- `src/services/latencyServiceMetadata.ts` expose `getConfiguredSTTServiceInfo()` pour afficher le provider STT sélectionné dans l'overlay / instrumentation latence.

### Sécurité / Lovable
- Aucun secret n'est hardcodé dans le repo.
- Les secrets attendus côté Lovable / Supabase sont documentés dans l'admin : `DEEPGRAM_API_KEY`, `GAMILAB_PORTAL_ID`, `GAMILAB_API_KEY`, `OPENAI_API_KEY`, `ASSEMBLYAI_API_KEY`.
- Les clés locales éventuelles ne sont pas transportées automatiquement vers Lovable : elles doivent être renseignées côté Lovable/Supabase secrets au déploiement.
- Si Gamilab n'est pas configuré ou si le SDK browser est absent, le runtime retombe sur Deepgram au lieu de bloquer la conversation.
- OpenAI Whisper et AssemblyAI sont visibles/préparés, mais restent en fallback Deepgram tant que leur intégration runtime n'est pas finalisée.

### Vérifié
- `npx tsc --noEmit` : OK.
- `npm test` : 41 tests passants.
- `npm run build` : OK (warnings existants : Browserslist obsolète et chunk Vite > 500 kB).
- Vérification navigateur locale tentée sur `/admin?tab=stt` : l'écran login admin s'affiche sans erreur console ; le backend Playwright s'est bloqué après authentification, donc la validation visuelle complète de l'onglet devra être refaite dans Lovable ou navigateur local humain.

### Notes
- Deepgram reste le chemin stable et le provider par défaut. Le comportement interne de `DeepgramSTT` n'a pas été réécrit.
- La vraie activation Gamilab dépend encore du chargement du Browser SDK et des secrets Lovable/Supabase.
- Cette version prépare le socle MVP demandé ; le benchmark WER/latence/prix reste hors scope.

## [0.24.0] - 2026-05-23 — Observabilité latence par service + évolution temporelle STT/LLM/TTS

Objectif de départ : enrichir l'onglet admin **Latence & blocage** sans casser l'existant, conserver les labels visibles (`RAG`, `GM pre-turn`, `Max LLM`, `Validateur`, `TTS`, `GM post-turn`, etc.), réutiliser les providers/models déjà connus quand ils existent, rester rétro-compatible si les anciennes sessions ne contiennent pas ces métadonnées, et aligner PostHog sur les mêmes segments sans envoyer de contenu sensible.

Demande complémentaire UI : dans `/admin?tab=latency`, ajouter pour **STT**, **LLM** et **TTS** une lecture temporelle des latences par session, en secondes avec 2 décimales, montrant min / médiane / max, filtrable par service, superposable entre services, lisible dans le temps, avec seulement les 8 dernières sessions affichées par défaut et des sessions numérotées sur l'axe horizontal.

### Ajouté
- **Enrichissement rétro-compatible des segments de latence** : nouveau module `src/services/latencySegments.ts` qui centralise la construction et l'enrichissement des segments avec champs optionnels `serviceProvider`, `serviceName`, `model`, `mode`, `endpointType` et `context`. Les anciennes données restent valides ; les valeurs manquantes tombent sur `Unknown` ou restent vides.
- **Métadonnées service/model dans le runtime voix** :
  - STT Deepgram remonte désormais `serviceProvider: "Deepgram"`, `model: "nova-2"`, `mode: "realtime"` et la langue quand disponible.
  - TTS remonte le provider actif (`ElevenLabs`, `Inworld`, `Hume` ou `Unknown`) et les métadonnées déjà disponibles dans le pipeline.
  - Max LLM / Avatar LLM réutilise le modèle OpenRouter déjà connu dans le pipeline quand il est présent.
  - Les segments GM, Validateur et RAG restent défensifs : provider/model si disponible, sinon `Unknown`.
- **PostHog aligné sur les segments admin** via l'initialisation existante et en no-op silencieux si PostHog n'est pas disponible :
  - `ava_turn_latency_summary` : résumé par tour (`session_id`, `turn_index`, `correlation_id`, `total_latency_ms`, `blocked`, `blockage_reason`, `segment_count`, providers/models STT/LLM/TTS).
  - `ava_latency_segment` : détail par segment (`segment_key`, `segment_label`, `duration_ms`, provider, service, model, mode, contexte non sensible).
- **Comparaison par segment et service** dans l'onglet **Latence & blocage** : regroupement par segment existant puis par provider/service/model, nombre de tours, P50, P95, moyenne, max, nombre et taux de blocages.
- **Switch P50 / P95** : P50 reste la métrique principale par défaut, avec bascule P95 pour inspecter les queues de latence.
- **Cas extrêmes** : top 5 des durées les plus longues par groupe et badge visuel pour les valeurs supérieures au P95.
- **Évolution temporelle par service** : trois visualisations dédiées **STT**, **Max LLM** et **TTS** avec axe vertical en secondes (2 décimales), axe horizontal numéroté par session, courbes min / médiane / max, filtre par service, mode superposition tous services, et détail indépendant par service.
- **Sélection de sessions plus lisible** : par défaut seules les 8 dernières sessions disponibles sont affichées ; les graphes n'affichent plus les noms longs des sessions, seulement `#1`, `#2`, etc. La liste sous chaque graphe permet de cliquer une session pour la localiser visuellement sur la courbe.
- **Tooltips enrichis** sur les segments existants : label inchangé, durée, provider/service, model, mode, tour/session et blocage éventuel, sans crash si les champs sont absents.

### Modifié
- `ConversationPipelineTimings` accepte maintenant des champs optionnels additionnels (`stt_ms`, `segmentServices`) sans modifier les contrats existants.
- `voiceTelemetry.ts` publie les nouveaux événements PostHog en plus du stockage interne existant, en filtrant les propriétés aux métadonnées non sensibles : pas de texte utilisateur complet, pas de réponse avatar complète, pas de prompt, pas de secret.
- L'admin explique explicitement pourquoi des services peuvent apparaître en `Unknown` : les sessions historiques ne contenaient pas encore `pipeline.segmentServices`; les nouveaux tours instrumentés renseignent ces champs progressivement.

### Vérifié
- `npx tsc --noEmit` : OK.
- `npm test` : 29 tests passants.
- `npm run build` : OK (warning de taille de chunk Vite existant uniquement).
- ESLint ciblé sur les fichiers modifiés : OK.
- Validation navigateur locale sur `http://127.0.0.1:8080/admin?tab=latency` : onglet rendu, 8 dernières sessions au maximum sélectionnées par défaut, graphes STT/Max LLM/TTS visibles, axe horizontal numéroté, clic sur une session de la liste reflété dans la visualisation.

### Notes
- Les anciennes sessions restent majoritairement en `Unknown` car elles n'ont pas été enregistrées avec les métadonnées `segmentServices`. C'est attendu et non bloquant.
- Le lint global du projet contient encore des erreurs préexistantes hors scope ; le lint ciblé des fichiers modifiés passe.

## [0.23.0] - 2026-05-22 — PRD4 : nouveau parcours post-film + rôle utilisateur + Max contextualisé

Refonte structurante (PRD4 §1–14, plan `docs/plan_prd4_implementation.md`) livrée en 6 phases dans la même journée. Remplacement de l'onboarding A/B par un parcours unique post-film, injection d'un rôle joueur libre dans Max, affichage des 4 protagonistes (Max actif, Emma/Ava/Léo grisés), bascule push-to-talk + sous-titres, suppression du GM pré-tour du chemin critique, GM post-turn async, questionnaire entièrement nouveau avec mapping Notion accentué.

### Ajouté
- **Phase 1 — State machine + écrans** : nouveau type `ExperiencePhase` (`welcome → film_question → teaser → role_capture → role_summary → character_select → calling_max → conversation_max → end_session → questionnaire → thanks`), hook `useExperienceState`, 9 écrans PRD4 (`WelcomeScreen`, `FilmQuestionScreen`, `TeaserScreen`, `RoleCaptureScreen`, `RoleSummaryScreen`, `CharacterSelectScreen`, `CallingMaxScreen`, `ConversationScreen`, `EndSessionScreen`, `QuestionnaireScreenPRD4`), 4 SVG placeholders personnages (`max`, `emma`, `ava`, `leo`).
- **Phase 2 — Création de rôle (PTT + résumé LLM)** : capture push-to-talk sur `role_capture`, edge function `summarize-role` (Gemini 2.5 Flash via OpenRouter) produisant un `UserRoleProfile` JSON (`raw_input`, `summary_for_user`, `summary_for_max`, `relationship_to_family`, `age`, `gender`, `proximity_level`, `intent`), service `roleProfileService.ts`, fallback robuste si LLM échoue, persistance dans `sessions.player_role`.
- **Phase 3 — Max contextualisé + GM post-turn async** : injection de `summary_for_max` + champs structurés en tête du system prompt Max (`maxAgent.ts`), nouvel agent `gameMasterPRD4.ts` produisant une évaluation post-tour structurée (`engagement_delta`, `confusion_detected`, `role_usage_quality`, `topics_covered`, `transition_recommended`, `cinematic_hint`, `next_turn_guidance`, `end_recommended`, `moderation_flag`), orchestrateur `prd4Orchestrator.ts` qui appelle Max sans GM pré-tour et déclenche le post-turn en `void`, persistance append-only dans `sessions.gm_post_turn_log` (jsonb), timer 3–5 min + `end_recommended` → `end_session`.
- **Phase 4 — Personnages grisés + appel Max** : grille 2×2 avec Max coloré et Emma/Ava/Léo grisés + cadenas + dialog « indisponible », écran `CallingMaxScreen` (2-3 sonneries ~3 s puis transition auto vers `conversation_max`).
- **Phase 5 — Nouveau questionnaire PRD4** : `QuestionnaireScreenPRD4.tsx` (10 questions PRD §14.2 + email + opt-ins updates/feedback), types `QuestionnairePRD4Answers` / `QuestionnairePRD4Technical` / `QuestionnairePRD4Data`, service `prd4Questionnaire.ts`, calcul automatique des métriques techniques (`duration_seconds`, `turn_count`, `avg_latency_ms`, `max_latency_ms`, `ptt_errors`, `role_profile`, `teaser_seen`, `teaser_skipped`, `transcript_available`), stockage dans `questionnaire_responses` au format `{ version: "prd4", answers, technical }`.
- **Phase 6 — Back-office PRD4** : `SessionsTab` admin enrichi avec une section « Rôle utilisateur » (résumés + JSON repliable) et une timeline `gm_post_turn_log` compacte (badges engagement, role usage quality, confusion, end, modération, latence, sujets, next_turn_guidance).
- **Sync Notion questionnaire PRD4** : `sync-questionnaire` détecte `version: "prd4"` et écrit dans les propriétés Notion exactes (avec accents) de la base *Questionnaire AVA* — `PRD4 A vu le film`, `PRD4 Teaser vu/skippé/utile score`, `PRD4 Rôle création clarté`, `PRD4 Résumé personnage justesse`, `PRD4 PTT clarté/frustration`, `PRD4 Max reconnaît rôle`, `PRD4 Max crédible personnage`, `PRD4 Envie autres personnages`, `PRD4 Personnage souhaité prochain`, `PRD4 Durée ressentie`, `PRD4 Rupture immersion`, `PRD4 Rôle JSON`, `PRD4 Personnage actif`, `PRD4 Durée réelle secondes`, `PRD4 Nb tours`, `PRD4 Latence moyenne/max ms`, `PRD4 Erreurs PTT`, `PRD4 Email contact`, `PRD4 Être tenu au courant`, `PRD4 Contact feedback détaillé`, etc. Filtrage automatique des propriétés absentes via `fetchDatabaseProperties()` (log `skipped_props` dans la réponse) pour éviter toute erreur Notion 400 si la base évolue.
- **Migration** : `sessions.gm_post_turn_log jsonb not null default '[]'`.
- **Events PostHog PRD4** : `role_created`, `character_locked_clicked`, `ptt_error`, `session_ended`.

### Modifié
- Route racine `/` désormais montée sur le parcours PRD4 (`IndexPRD4`). L'admin `/admin` est inchangé.
- `maxAgent.ts` accepte un `UserRoleProfile` en entrée et le préfixe au system prompt avant la persona.
- `conversationOrchestrator.ts` : suppression du GM pré-tour du chemin critique, GM post-turn déclenché en `void` (non bloquant), JSON conforme PRD §10.3.

### Supprimé
- Écrans legacy A/B et route `/legacy` : `OnboardingAScreen`, `OnboardingBScreen`, `ABChoiceScreen`, `OnboardingScreen`, `GateScreen`, `pages/Index.tsx`.
- Côté Notion PRD4, plus aucune écriture vers les anciens champs A/B (`Variante onboarding`, `Modalite voix`, `Duree secondes`, `Email contact`, `Opt-in updates`, `Opt-in feedback`) — uniquement vers les propriétés `PRD4 *` exactes.

### Notes de déploiement
- Les colonnes `PRD4 *` doivent exister dans la base Notion *Questionnaire AVA* (déjà créées côté éditorial). Toute propriété absente est silencieusement ignorée et listée dans `skipped_props`.
- Pipeline STT/TTS/RAG/cost-tracking inchangé : aucun impact attendu sur la latence hors le bénéfice de la suppression du GM pré-tour.
- Hors scope (volontairement reporté) : vraie vidéo teaser, images finales personnages, activation Emma/Ava/Léo, cinématiques, mémoire inter-personnages, split GM.

## [0.22.0] - 2026-05-22 — Robustesse voix multi-navigateurs + garde-fous anti-blocage

### Ajouté
- **Audit technique complet du pipeline vocal Max** : nouveau document `docs/audit_voice_conversation_max.md` couvrant STT, orchestration conversationnelle, TTS, lecture audio navigateur, causes probables Safari/Firefox/Brave/Chrome, budgets de latence et plan d'amélioration priorisé.
- **Utilitaires de robustesse transverses** :
  - `src/services/asyncUtils.ts` : `TimeoutError`, `withTimeout()` et `createTimeoutSignal()` pour limiter les opérations critiques.
  - `src/services/browserCapabilities.ts` : sélection MIME `MediaRecorder` par feature detection et diagnostic navigateur.
  - `src/services/audioPlayback.ts` : audio unlock via `AudioContext`, lecture blob avec timeout, classification `NotAllowedError` / `NotSupportedError` / `AbortError` / réseau.
- **Tests ciblés** :
  - `asyncUtils.test.ts` — timeouts labelisés.
  - `browserCapabilities.test.ts` — sélection MIME STT.
  - `audioPlayback.test.ts` — classification des erreurs de lecture.
  - `tts/queue.test.ts` — statut de drain joué / échoué.
- **Preset TTS basse latence** `realtime_conversation` dans `settingsService.ts` : `eleven_turbo_v2_5`, MP3 64 kbps, `optimizeStreamingLatency=1`, vitesse 1.02.
- **Observabilité voix unifiée PostHog + Supabase** :
  - nouveau service `src/services/voiceTelemetry.ts`;
  - événements PostHog `voice_turn_completed` et `voice_error`;
  - corrélation `turn_id` sur STT, TTS, queue TTS, GM post et erreurs orchestrateur;
  - nouvelles tables internes `voice_turn_events` et `voice_error_events`;
  - audit dédié `docs/posthog_latency_observability_audit.md`.

### Modifié
- **Optimisation latence du hot path Max** :
  - modèle Max live par défaut basculé de `qwen/qwen-2.5-72b-instruct` vers `google/gemini-2.0-flash-001`;
  - normalisation des anciens réglages locaux lents (`qwen 72B`, `llama 70B`, `gemini pro`) vers Gemini Flash pour le chemin live;
  - `LLM_MAX_TOKENS` plafonné à 220 et `top_p` plafonné à 0.9;
  - règle prompt Max resserrée : réponse orale temps réel en 1-2 phrases / 45 mots maximum;
  - RAG live réduit de `top_k=5 / retrieve_k=15` à `top_k=3 / retrieve_k=8`;
  - contexte RAG et `MaxTurnKnowledgeContext` compactés par extrait pour éviter de doubler des centaines de tokens.
- **GM pré-tour retiré du hot path live** : l'appel LLM `planGameMasterTurn()` timeoutait à 4 s et son brief n'était pas injecté dans la génération Max. Le chemin live utilise désormais un brief local instantané pour la trace pipeline ; le planner LLM détaillé reste disponible dans le banc d'essai admin.
- **STT Deepgram durci** (`src/services/deepgramSTT.ts`) :
  - suppression du forçage systématique `audio/webm;codecs=opus`;
  - sélection dynamique parmi `audio/webm;codecs=opus`, `audio/webm`, `audio/ogg;codecs=opus`, `audio/mp4`, puis fallback navigateur par défaut;
  - timeout token Deepgram (5 s), permission micro (10 s) et ouverture WebSocket (8 s);
  - callback `onError` avec contexte navigateur/MIME pour remonter les erreurs dans l'UI et PostHog;
  - fenêtre de silence réduite de 1500 ms à 900 ms pour améliorer la latence perçue.
- **Lecture TTS plus robuste** :
  - `playAudioBlob()` passe par `playAudioBlobRobust()` et enrichit les erreurs avec `playbackErrorType`.
  - `TTSQueue.drain()` retourne désormais `{ status, playedSegments, failedSegments, error }` au lieu d'un `void`, ce qui permet de distinguer succès, échec, annulation et skip.
  - `TTSQueue.cancel()` rejette explicitement les segments pending.
- **Pipeline conversationnel** (`src/pages/Index.tsx`) :
  - audio unlock déclenché au moment de répondre, d'activer le micro ou de presser le push-to-talk;
  - erreurs STT affichées en sous-titre et trackées via `stt_error`;
  - GM post-turn protégé par timeout 6 s et fallback neutre (`trust_delta: 0`, pas de trigger/game over);
  - résultat de queue TTS tracké via `tts_queue_result` si non joué;
  - émission en fin de tour de `voice_turn_completed` avec temps réponse prête, voix prête, end-to-end, navigateur, modèle Max, provider TTS, segments joués/échoués et bloqueur dominant.
- **Back-office latence** : l'onglet `Latences (PostHog)` lit désormais aussi `voice_turn_events` / `voice_error_events` pour afficher les p50/p95 agrégés et les erreurs voix récentes.
- **Timeouts réseau** :
  - OpenRouter `streamLLM()` et `callLLMWithUsage()` protégés par `AbortController` 18 s.
  - Providers TTS ElevenLabs, Hume et Inworld protégés par timeout fetch 12 s + timeout `response.blob()` 12 s.

### Vérifié
- `npm test` : 20 tests passants.
- `npx tsc --noEmit` : OK.
- `npm run build` : OK.
- ESLint ciblé sur les fichiers modifiés : OK.
- Validation navigateur locale via Browser plugin : `http://127.0.0.1:8080/` charge correctement, écran d'accueil rendu, interaction `Commencer` → vidéo/skip → choix A/B OK, sans overlay Vite ni erreur applicative. Warnings observés : uniquement les warnings React Router v7 existants.
- Après la capture de latence montrant `LLM total (Max streaming): 15911ms`, seconde passe appliquée pour retirer Qwen 72B du live, supprimer le GM pré-tour LLM du hot path et réduire le volume de prompt/RAG.
- Ajout de tests unitaires `voiceTelemetry.test.ts` pour le calcul de bloqueur, le payload agrégé et la double émission PostHog/Supabase.

### Notes
- Le fallback WebAudio PCM complet pour Safari n'est pas encore implémenté ; cette version réduit fortement le risque en évitant le forçage WebM/Opus, en ajoutant un fallback navigateur par défaut et en rendant les erreurs observables/récupérables.
- Le vrai streaming audio bas niveau via MediaSource/WebAudio chunks reste une étape ultérieure. Le proxy ElevenLabs stream toujours, mais la lecture front reste blob-based avec timeouts.

## [0.21.1] - 2026-05-16 — Fix audio Inworld + coûts $ dans « Consommation Voix »

### Corrigé
- **Inworld TTS — pas de son lors du test** : le bouton « Tester » d'Inworld retournait bien un MP3 mais celui-ci n'était pas joué par le `<audio>` (frames MP3 concaténées via NDJSON difficiles à décoder). Passage à `stream: false` côté provider (`src/services/tts/providers/inworld.ts`) pour récupérer un MP3 monolithique fiable côté navigateur. Le proxy edge function conserve le mode streaming activé pour de futurs usages temps réel.

### Ajouté
- **Coûts $ estimés dans « Consommation Voix »** (`src/components/admin/VoiceUsageTab.tsx`) :
  - Constantes tarifaires publiques par provider (`ElevenLabs $0.30/1k chars`, `Hume $0.20/1k chars`, `Inworld $0.005/1k chars`).
  - 2 nouvelles KPI cards en tête de page : **Caractères TTS** (total période) et **Coût estimé (succès)**.
  - Section coût par carte provider : caractères synthétisés + coût succès (en ambre), plus coût total incluant erreurs si différent.
  - 3 nouvelles colonnes dans le tableau comparatif : **Chars**, **Coût (succès)**, **Coût total**.
  - Note de bas de page rappelant les tarifs indicatifs utilisés.

## [0.21.0] - 2026-05-16 — TTS multi-providers (ElevenLabs / Inworld / Hume) + voix Alain (Inworld) + monitoring « Consommation Voix »

### Ajouté
- **Façade TTS multi-providers** (`src/services/tts/`) : nouvelle architecture découplée avec `types.ts` (interface `TTSProvider`), `registry.ts` (mapping `elevenlabs` / `inworld` / `hume`), `index.ts` (entrée unique `generateSpeech` / `speakText` + télémétrie de latence uniforme), `queue.ts` (file séquentielle provider-agnostique), `textPrep.ts` + `textChunking.ts` (logique partagée de nettoyage markdown et segmentation prosodique).
- **3 providers TTS** implémentés sous `src/services/tts/providers/` :
  - `elevenlabs.ts` — branché sur le proxy existant (voix custom Max).
  - `inworld.ts` — voix **« Alain »** via `inworld-tts-2`, streaming HTTP NDJSON, paramètres `deliveryMode` (STABLE / BALANCED / CREATIVE), `language`, `speakingRate`.
  - `hume.ts` — Hume AI Octave via nouveau proxy edge function.
- **Edge functions proxy** : `supabase/functions/proxy-tts-inworld` (endpoint `/voice:stream`, parsing NDJSON, pipe MP3 directement au client) et `supabase/functions/proxy-tts-hume`. `verify_jwt = false` ajouté dans `supabase/config.toml`.
- **Sélecteur de provider actif global** dans Admin → **TTS Config** (`src/components/TTSConfigTab.tsx`) : un seul provider actif à la fois, persisté en DB + LocalStorage via `src/services/tts/providerSettings.ts` (clés `ava_tts_active_provider`, `ava_tts_settings_<provider>`). Panneau de réglages par provider + bouton **🔊 Tester** par provider.
- **Dashboard monitoring unifié** « Consommation Voix » (`src/components/admin/VoiceUsageTab.tsx`) — agrégation depuis `audio_latencies.metadata_json` :
  - Compteurs requêtes + taux de succès par provider
  - Latences **p50 / p95** (first-byte et total) par provider
  - Distribution des **codes HTTP** (200, 401, 429, 5xx…)
  - Liste des **erreurs récentes** (avec `error_type` + `error_message` complets)
  - Vue comparative côte-à-côte des providers actifs
- **Secrets** : ajout de `INWORLD_API_KEY` et `HUME_API_KEY` côté backend.
- **Renommage onglet** : « Consommation » → **« Consommation LLM »** pour distinguer du nouveau « Consommation Voix ».

### Modifié
- `src/services/elevenLabsTTS.ts` : converti en **shim de compatibilité** vers la nouvelle façade — aucun import existant cassé.
- `src/pages/Admin.tsx` : nouvel onglet **TTS Config** (remplace `VoiceConfigTab`), nouvel onglet **Consommation Voix** sous la section Technical.
- Proxy Inworld : correction d'un **401** dû à un double encodage base64 de `INWORLD_API_KEY`.

### Supprimé
- `src/components/VoiceConfigTab.tsx` — remplacé par `TTSConfigTab` multi-providers.

### Notes
- Le pipeline real-time reste sur ElevenLabs par défaut ; bascule vers Inworld (Alain) ou Hume se fait sans redéploiement via Admin → TTS Config.
- Le monitoring se peuple automatiquement (pas de migration DB requise — `metadata_json` était déjà persisté).

## [0.20.1] - 2026-05-14 — Banc d'essai « Lancer le banc » + traçabilité du system prompt Max

### Ajouté
- **Bouton 🧪 « Lancer le banc »** dans `MaxPromptTestTab` : pré-remplit un scénario complet (historique multi-tours ambigu sur la disparition d'Ava + résumé de session compressé) et déclenche `handleRun` avec query rewrite + rerank + mémoire de session injectée. Permet de valider en un clic les trois leviers RAG v2.
- **Champ `sessionSummary`** (textarea) dans les inputs du banc d'essai pour injecter manuellement une mémoire de session arbitraire.
- **Affichage de la requête réécrite** dans la chronologie du banc (étape « 0. Query rewrite » : original → réécrite + flag `rewritten`).
- **Colonne `rerank_score` Voyage et badge `embedding_provider` par chunk** dans l'accordéon RAG du banc d'essai (en plus de `retrieval_similarity` brute et du score final).
- **Badge de traçabilité du system prompt** dans le panneau d'édition Admin (`/admin?tab=characters`) : affiche `🆔 character.id`, `🕒 updated_at` UTC, `# hash FNV-1a 32-bit` du prompt chargé en DB, et `✎ #hash` de l'édition courante (passe en ambre si différent du DB). Permet de vérifier visuellement que le prompt provient bien de la ligne DB attendue.
- **Vérification post-save** : après `update`, re-lecture de `system_prompt` + `updated_at` depuis la DB, comparaison stricte avec la valeur envoyée, propagation du nouveau `updated_at` à l'état local.
- **Mini-protocole de test** ajouté au `README` pour rejouer query rewrite + rerank + mémoire de session avec les toggles à activer.

### Modifié
- `maxAgent.ts` : `MaxAgentInput.sessionSummary` propagé aussi par `simulateMaxResponse` (pas seulement par `callMaxAgent`).
- `Admin.tsx` : query `characters` enrichie de `updated_at` ; helper `promptHash()` (FNV-1a 32-bit) ajouté pour fingerprint visuel.

### Vérifié (audit centralisation system prompt Max)
- **Write** : `Admin.tsx` → `update({ system_prompt }) on characters` + `clearSystemPromptCache()`.
- **Read** : `maxAgent.ts:getCharacterSystemPrompt()` lit `select system_prompt from characters where name = ?` (cache mémoire + preload). Utilisé par `callMaxAgent` (live) **et** `simulateMaxResponse` (banc d'essai) — donc les éditions admin sont propagées partout.
- **Protection sync Notion** : `sync-notion/index.ts:325` préserve `existingCharacter.system_prompt` à chaque upsert. Conforme à la règle « Never overwrite local system prompts via Notion sync ».
- **Limite connue** : le cache `cachedSystemPrompts` est par onglet/process. Une édition dans un onglet n'invalide pas un autre onglet déjà chargé tant qu'il n'est pas rechargé. Cross-tab invalidation (Supabase Realtime sur `characters` ou `BroadcastChannel`) à envisager si besoin.

## [0.20.0] - 2026-05-10 — RAG v2 : Voyage AI + query rewriting + mémoire de session compressée

### Ajouté
- **Embeddings Voyage AI (`voyage-3`, 1024 dim)** en parallèle d'OpenAI :
  - Nouvelle colonne `embedding_v vector(1024)` sur `embeddings` + `embedding_provider` (`openai` / `voyage`)
  - Re-sync complète des 4 bases Notion avec génération double-provider à la demande
  - Edge function `query-rag` enrichie : sélection du provider (`provider`) + override `retrieve_k`
- **Reranker Voyage `rerank-2.5`** appliqué après retrieval vectoriel :
  - Champs `retrieval_similarity` (cosinus brut) et `rerank_score` (score Voyage) exposés sur chaque `RAGMatch`
  - Toggle `RAG_RERANK_ENABLED` dans `settings.json`
- **Filtrage strict par personnage** : `character_id` propagé sur les chunks RAG ; les chunks scopés sont filtrés par personnage actif, les chunks partagés (`storyworld`, `rules`) restent visibles à tous.
- **Index HNSW** (`m=16, ef_construction=64`) sur `embedding` et `embedding_v` en remplacement des `ivfflat` — corrige le scoring quasi-nul observé sur petits datasets.
- **Query rewriting LLM** — nouvelle edge function `rewrite-query` (gemini-3-flash-preview) qui transforme « et toi ? » en requête autonome avant appel RAG. Gating via `RAG_QUERY_REWRITE_ENABLED`. Intégré dans `conversationOrchestrator` et exposé dans `MaxPromptTestTab`.
- **Mémoire de session compressée** :
  - Nouvelle table `session_summaries` (session_id, summary, last_turn)
  - Edge function `summarize-session` (gemini-3-flash-preview) : résumé en bullet points (Faits, Sujets, Promesses) déclenché tous les `RAG_SUMMARY_EVERY_N_TURNS` (4) tours en fire-and-forget
  - Service `sessionMemoryService.ts` (fetch + déclenchement asynchrone)
  - Injection automatique dans le prompt système Max sous `## SOUVENIRS DE LA SESSION`
- **Banc d'essai Max enrichi** :
  - Nouvelle étape « 0. Query rewrite » dans la chronologie (original → réécrite)
  - Badge `embedding_provider` (+ `rerank` si actif) sur l'accordéon RAG
  - Par chunk : badge `character_id` (ou `shared`), `rerank_score` Voyage, `retrieval_similarity` brute, score final

### Modifié
- `ragService.ts` : `RAGMatch` étendu (`retrieval_similarity`, `rerank_score`, `character_id`) ; `RAGQueryOptions` (provider, rerank, retrieveK, characterId, rewrittenQuery) ; nouvelle helper `rewriteRAGQuery()`.
- `maxAgent.ts` : `MaxAgentInput` accepte `sessionSummary` ; `buildMaxSystemPrompt` injecte le bloc « SOUVENIRS » avant l'historique récent.
- `conversationOrchestrator.ts` : pipeline étendu — rewrite optionnel → RAG (avec query réécrite) → summary fetch parallèle → résumé background tous les N tours.
- `supabase/config.toml` : déclaration des nouvelles edge functions `rewrite-query` et `summarize-session`.

### Migrations
- `20260510115532_*` — ajout `embedding_v`, `embedding_provider`, `character_id` + RPC `match_embeddings_v`
- `20260510121928_*` — remplacement des indexes `ivfflat` par HNSW

### Notes
- Aucun secret supplémentaire visible côté front (clés Voyage stockées en backend uniquement).
- Les anciennes fonctions et les chunks OpenAI restent fonctionnels en fallback transparent.
- **Bug majeur résolu en cours de route** : retrieval Voyage retournait quasi rien à cause d'un index `ivfflat lists=100` sur ~226 vecteurs (scoring quasi-aléatoire). Fix : passage en HNSW.

## [0.19.0] - 2026-05-08 — Banc d'essai complet « Test de réponse Max »


### Ajouté
- **Banc d'essai d'inspection du pipeline Max** — refonte complète de l'onglet `MaxPromptTestTab` en outil de fine-tuning éditorial qui rejoue un tour réel étape par étape :
  - **Inputs enrichis** : sélecteur de personnage (depuis la table `characters`), phrase utilisateur libre, historique simulé parsé (`USER: ... / MAX: ...`), paramètres avancés repliés (`RAG_TOP_K`, `RAG_THRESHOLD`, `currentTrustLevel`, `triggeredIds`, `timeElapsedSeconds`)
  - **Chronologie verticale du pipeline** — 5 étapes visuelles avec statut (`pending` → `running` → `ok/error/skipped`), durée en ms, modèle utilisé, tokens in/out/total : (1) RAG query, (2) Knowledge build, (3) GM pré-tour, (4) Max response, (5) Validateur. Totaux cumulés (latence + tokens) affichés en pied de chronologie.
  - **Détails RAG dépliables** — tableau des `RAGMatch` bruts avec `source_table`, `source_id`, extrait textuel et badge de similarité (couleur selon le score), plus message d'erreur explicite si le quota OpenAI embeddings est épuisé.
  - **Contexte injecté décomposé** — quatre blocs visuels : `allowed_facts`, `active_memories`, `hypotheses`, `forbidden_topics` / `blocked_assertions`, permettant d'auditer exactement ce qui est chargé dans le prompt.
  - **Brief GM pré-tour** — JSON formaté du `GameMasterTurnBrief` (`response_mode`, `openness_level`, `reveal_budget`, `style_instructions`, `trust_change`, `video_trigger_id`) avec badge fallback éventuel (timeout / no_json / llm_error).
  - **Prompt système final** — vue texte intégral du `systemPrompt` réellement envoyé à Max, avec compteur de caractères et estimation de tokens (`estimateTokens`).
  - **Réponse Max + diagnostic validateur** — texte généré, badge de conformité (vert/rouge/orange), liste explicite des `violations` et `safe_points`, tokens Max vs tokens validateur, bouton « Régénérer avec prudence ».
  - **Export JSON** — téléchargement du trace complet (inputs, résultats de chaque étape, prompts bruts, usages) pour analyse externe ou tickets.
  - **Presets rapides** — 3-4 scénarios pré-écrits accessibles en un clic pour tester des configurations typiques.
- **Instrumentation détaillée des appels LLM** (variantes additives, zéro régression sur le pipeline temps réel) :
  - `openRouterLLM.ts` : `callLLMWithUsage()` retourne `{ content, usage, generationId, model, latencyMs }`
  - `ragService.ts` : `queryRAGDetailed()` expose les matches bruts et la latence réelle de l'edge function
  - `maxAgent.ts` : `simulateMaxResponse()` retourne `{ response, systemPrompt, usage, latencyMs, model }` ; `validateMaxResponseDetailed()` retourne `{ result, usage, latencyMs, model, validatorPrompt }`
  - `gameMasterAgent.ts` : `planGameMasterTurnDetailed()` retourne `{ brief, usage, latencyMs, model, systemPrompt, userPrompt }` (sans timeout dur, pour mesurer la latence réelle en test)
- **Nouveau service `maxTestPipeline.ts`** — orchestrateur de test UI-only qui exécute séquentiellement les 5 étapes (RAG → Knowledge → GM Pre → Max → Validator) avec mise à jour incrémentale de l'état (`onUpdate`) pour rendu temps réel. Gestion du `skipRAG`, `skipGM`, `skipValidator`. Parseur d'historique libre (`parseHistory`).
- **Document de plan** : `docs/plan_max_test_inspector.md` — spécification complète du flux de simulation, des modifications backend et de la refonte UI.

### Modifié
- `MaxPromptTestTab.tsx` : refonte intégrale du simple simulateur de réponse en banc d'essai pipeline complet (voir Ajouté).
- `Admin.tsx` : raccordement du nouvel onglet avec le selecteur de personnage dynamique.

### Notes
- Aucune migration DB, aucune nouvelle edge function. Toutes les variantes détaillées (`*Detailed`) coexistent avec les fonctions prod existantes sans modifier `conversationOrchestrator.ts`.
- Le tracking des coûts LLM fonctionne pour les appels de test via la `feature_key` dédiée `max_prompt_test_full`.

## [0.18.0] - 2026-05-02 — Diagnostic latence enrichi + guide Game Master

### Ajouté
- **Analyse factuelle des latences au survol des segments** (`LatencyBlockingTab`) :
  - `STEP_BUDGET_MS` : cibles de référence par étape (RAG 250 ms, GM pre 400 ms, Max LLM 800 ms, TTS 600 ms, validateur 500 ms, GM post 400 ms)
  - `STEP_HYPOTHESES` : pistes d'optimisation actionnables par étape (streaming token-per-token, switch modèle, cache RAG, etc.)
  - `computeBaselines` (`useMemo`) : calcule moyenne, médiane et **p95** sur l'ensemble des sessions visibles pour donner un contexte comparatif
  - `analyzeStep` : produit une sévérité (`ok` / `high` / `critical`) basée sur le budget, un ratio vs médiane et un drapeau "outlier ≥ p95"
  - Tooltip Radix UI riche par segment avec badge de sévérité + diagnostic + hypothèses
- **Panneau latéral détaillé au clic sur un segment** (`SegmentDetailSheet` via Shadcn `Sheet`) :
  - Contexte tour/session, badge sévérité
  - Métriques : durée mesurée vs **budget cible**, **part du tour** en %
  - Benchmarking sur le dataset visible : médiane, p95, moyenne
  - Liste d'hypothèses techniques pour réduire la latence sur ce step précis
  - Sélection partagée via `SegmentSelection`, segments transformés en boutons accessibles (`aria-label`)
- **Filtre de sévérité minimum** dans le bandeau de comparaison :
  - Type `SeverityFilter` (`all` / `high` / `critical`) + `SEVERITY_RANK`
  - Dropdown "Sévérité min." avec options "Toutes", "Élevée et plus", "Critique uniquement"
  - Les segments sous le seuil sont visuellement atténués (opacité 25 % + grayscale) tout en restant cliquables
- **Guide Game Master** : nouveau document `documents/guide_game_master_contenus_et_tests.md` — tutoriel complet pour rédiger les prompts, variables et choix de gameplay du GM, avec hypothèses, variantes à tester (technique + UX) et paramètres-clés à arbitrer

### Modifié
- `LatencyBlockingTab` : `StackedRow` reçoit `onSelectSegment`, calcul `dimmed` selon le filtre actif, segments rendus comme `<button>` interactifs
- État de sélection de segment remonté à `LatencyVisualization`
- Calculs d'analyse 100 % côté client sur des données déjà chargées : aucune latence ajoutée au pipeline conversationnel

### Notes
- Aucune migration DB ni appel réseau supplémentaire pour l'analyse de latence (purement dérivé de `pipeline.*_ms` déjà persisté)

## [0.17.0] - 2026-04-25 — Visualisation comparative des latences réelles par session et par tour

### Ajouté
- **Comparaison visuelle multi-sessions dans "Latence & blocage"** :
  - Une barre empilée **par session sélectionnée** (RAG / GM pre-turn / Max / Validateur / TTS / GM post-turn) sur une échelle commune
  - **Barres dépliables par tour** : chaque session peut être ouverte via un chevron pour afficher une barre par tour individuel (`Tour #N`), avec le blocker du tour s'il y en a un
  - **Marqueur de cible 2 s** positionné de manière cohérente sur toutes les barres (session + tours)
  - **Indicateur de dispersion** par session : bracket min–max sur la barre + badge `[min – max] · σ` dans l'en-tête (écart-type sur le total des tours)
  - **Auto-dépliage** : cliquer sur une session dans la liste la coche, la focalise et déplie automatiquement ses barres de tours
  - **Répartition relative (moyenne)** activable via toggle, calculée sur les sessions cochées uniquement
- **Filtres de session** dans le panneau de gauche :
  - Période (Toutes / 24h / 7 jours / 30 jours / personnalisée avec dates)
  - Nombre minimum de tours Max
  - Filtre blocage (Toutes / Avec blocage / Sans blocage)
  - Bouton "Réinitialiser les filtres" + compteur `Sessions (n / total)`
- **Sélection multi-sessions** via cases à cocher + boutons "Tout" / "Aucune" (limités aux sessions visibles après filtres)
- **Mini-graphique GM fallback** (`SessionsTab`) : comparaison `elapsed_ms` vs `timeout_ms` sur les derniers fallbacks Game Master pour visualiser les dépassements

### Modifié
- `LatencyVisualization` refactorée : présente exclusivement les **données réelles** des sessions (plus d'estimations best/moyen/pire). Une seule barre par session, autant de lignes que de sessions cochées.
- `scaleMax` recalculé dynamiquement pour intégrer la plus longue valeur (moyenne session, max de dispersion, max d'un tour individuel ou cible 2 s).
- État `expandedIds` remonté au composant parent pour permettre l'auto-dépliage depuis la liste de sessions.

### Notes
- Aucune migration DB. Toutes les données viennent du `pipeline.*_ms` déjà persisté dans `conversation_log`.

## [0.16.0] - 2026-04-24 — Performance pipeline, panneau latence et accès admin protégé

### Ajouté
- **Panneau admin "Latence & blocage"** (`LatencyBlockingTab`) : visualisation du temps passé à chaque étape du pipeline conversationnel
  - Vue globale : moyenne et max par étape (RAG, GM pre-turn, Max, validateur, TTS, GM post-turn) sur les 50 dernières sessions
  - Vue détail par session : timeline tour par tour avec identification du **dernier point de blocage** (étape la plus lente au-dessus du seuil)
  - Seuils de détection : RAG > 1.5s, GM > 1.5s, Max > 3s, validateur > 2s, TTS > 4s
- **Instrumentation des timings du pipeline** :
  - Nouveau type `ConversationPipelineTimings` (rag_ms, gm_pre_ms, max_ms, validator_ms, tts_ms, gm_post_ms, total_ms)
  - Nouveau champ `pipeline` sur `ConversationMessage`, persisté dans `conversation_log`
  - L'orchestrateur mesure RAG / GM pre-turn / boucle Max+validateur (retries inclus)
  - `Index.tsx` mesure le TTS et calcule le total du tour
  - Utilitaire `pickBlocker` qui flagge l'étape la plus lente dépassant les seuils
- **Protection mot de passe pour `/admin`** :
  - Nouveau composant `AdminAuthGate` avec écran de login (utilisateur `game-master`, mot de passe `jesuisdieu`)
  - Persistance via `sessionStorage` (clé `admin_auth_ok`) — survit au rechargement de l'onglet
  - Bouton "Déconnexion" en haut à droite du dashboard admin
  - Sécurité légère : objectif = éviter les accès accidentels via URL connue, pas une protection forte

### Modifié
- **Orchestrateur de conversation** : parallélisation `planGameMasterTurn` (GM pre-turn) et `simulateMaxResponse` (Max) via `Promise.all` pour réduire la latence
  - Max consomme désormais le contexte RAG initial (rapide) et la validation post-génération s'appuie sur le brief GM
  - Économie typique : ~2-5s par tour selon le modèle LLM
- **Validateur anti-hallucination — fail-open** :
  - Timeout dur `VALIDATION_TIMEOUT_MS = 4000` : si la validation dépasse 4s, la réponse est libérée avec une trace `fail-open sur timeout`
  - Si le LLM validateur renvoie un JSON malformé ou erreur, l'agent retourne `compliant: true` au lieu de bloquer
  - Les bypass restent visibles dans `HallucinationMetricsTab` pour audit
- **`App.tsx`** : route `/admin` désormais wrappée dans `<AdminAuthGate>`
- **`Admin.tsx`** : ajout de l'onglet "Latence & blocage"

### Notes
- Le `pipeline` étant stocké dans `conversation_log` (jsonb), aucune migration DB nécessaire
- Le mot de passe est en clair dans le code — protection volontairement faible (anti-curieux, pas anti-attaquant)

## [0.15.0] - 2026-04-24 — Validateur anti-hallucination, métriques et finitions du plan Max/GM

### Ajouté
- **Validateur anti-hallucination pré-TTS** : avant la synthèse vocale, la réponse de Max est validée contre les faits autorisés globaux + le contexte autorisé du tour
  - Logique de **retry** puis **fallback** quand une hallucination est détectée
  - Onglet admin `AntiHallucinationValidatorTab` avec aperçu de la fusion (faits globaux + contexte du tour) avant validation et TTS
  - Colonnes "Preview" et "MiniList" dans l'aperçu pour visualiser ce qui est réellement transmis au validateur
- **Persistance de la trace de validation par message** : chaque message de Max stocke sa `ConversationValidationTrace` dans `conversation_log` (jsonb)
  - Nouveau champ optionnel `validation` sur `ConversationMessage`
  - L'orchestrateur attache la trace renvoyée par le validateur au message Max avant push dans l'historique
- **Onglet admin `HallucinationMetricsTab`** : taux de régénération et de fallback agrégés sur les 50 dernières sessions à partir des traces persistées
- **Catalogue formel de modes de parole** (`src/services/speechModes.ts`) : 6 styles éditoriaux (`ferme_mefiant`, `fragile`, `revelateur_partiel`, etc.) exposés dans `GameMasterConfigTab`
- **Schéma visuel du pipeline** (`PipelineSchema`) intégré à l'onglet Pipeline : séquence en 8 étapes (User → STT → RAG → GM pre-turn → Max → Validateur → TTS → GM post-turn) avec glossaire interactif
- **Tests automatisés** :
  - `conversationOrchestrator.test.ts` : vérifie la logique "retry puis fallback" quand le validateur détecte une hallucination
  - `speechModes.test.ts` : valide le catalogue de modes
  - `PipelineSchema.test.tsx` : vérifie le rendu du schéma pipeline
  - `AntiHallucinationValidatorTab.test.tsx` : garantit la présence des composants `PreviewColumn` et `MiniList`

### Modifié
- **Orchestrateur de conversation** : intègre l'étape de validation entre la génération Max et le TTS, avec stratégie retry/fallback
- **Page `Index`** : la boucle conversationnelle attache la trace de validation au message Max avant la mise à jour de la session
- **`PipelineTraceTab`** : enrichi du schéma pipeline et du glossaire des étapes
- **`Admin.tsx`** : nouvel onglet "Métriques hallucinations" et raccordement du catalogue de modes au config GM

### Notes
- Aucune migration de schéma : `conversation_log` étant `jsonb`, la trace de validation y est stockée sans changement de structure
- La politique de vérité à 4 niveaux (certain / probable / inconnu / interdit) reste à implémenter — elle nécessite un refactor structurel de `MaxTurnKnowledgeContext` et du prompt LLM du validateur

## [0.14.0] - 2026-04-24 — Contrôle éditorial de Max, simulation et robustesse OpenRouter

### Ajouté
- **Contrôle structuré du prompt de Max** : nouveau système de pilotage séparant la persona, les objectifs, l'historique injecté et les garde-fous d'affirmation
  - Nouvel onglet admin `MaxPromptControlTab`
  - Paramètres persistés via `settingsService` pour cadrer ce que Max sait, ce qu'il peut dire et ce qu'il doit refuser d'affirmer
- **Écran de test de conformité** : nouvel onglet `MaxPromptTestTab` pour simuler une réponse de Max à partir d'un exemple de contexte RAG
  - Visualisation du contexte injecté
  - Vérification explicite du respect des contraintes d'interdiction d'affirmation
  - Retour lisible pour l'équipe éditoriale avant test en conversation réelle
- **Pipeline conversationnel visible dans l'admin** : nouvel onglet `PipelineTraceTab`
  - Affiche l'entrée utilisateur, le contexte RAG, le brief pré-tour du GM et la trace du dernier tour
  - Première matérialisation de la Phase 1 du plan d'implémentation Max/GM
- **Pré-turn planner GM** : introduction d'un brief structuré `GameMasterTurnBrief` généré avant la réponse de Max
  - Champs de direction éditoriale : `response_mode`, `openness_level`, `reveal_budget`, `style_instructions`
  - Prompt dédié éditable depuis l'admin via `preTurnPlannerPrompt`

### Modifié
- **Orchestrateur de conversation** : `processConversationTurn()` suit maintenant une logique en deux temps
  - préparation du tour par le Game Master
  - génération de Max sous contraintes
  - post-analyse légère pour la progression narrative
- **Agent Max** : prise en compte du nouveau contrat de contrôle éditorial (persona + contexte + contraintes du tour)
- **Services RAG et settings** : alignés pour exposer et persister les nouvelles briques de contrôle, de simulation et de traçabilité

### Corrigé
- **Lookup OpenRouter non bloquant** : correction du crash provoqué par les réponses 404/5xx lors de la récupération différée des coûts de génération
  - `proxy-llm` renvoie désormais une réponse structurée non fatale pour `get_generation_cost` quand la génération n'est pas encore disponible
  - `llmUsageTracker` traite ces cas comme "coût indisponible pour l'instant" au lieu de faire échouer le runtime
  - Élimine le blank screen lié au message `Generation lookup failed: 404`

## [0.13.0] - 2026-04-17 — Phase 1 PRD : A/B onboarding, PTT, sélection personnage, questionnaire enrichi

### Ajouté
- **Flow A/B testing onboarding** : nouvel écran `ABChoiceScreen` à l'entrée de l'app
  - Variante **A — Co-création** : le joueur définit lui-même son rôle/intention dans l'enquête (`OnboardingAScreen`)
  - Variante **B — Narrateur omniscient** : cadrage classique imposé par le Game Master (`OnboardingBScreen`)
  - Variante stockée dans la session (`variante_onboarding`) et trackée PostHog (`ab_choice_made`)
- **Sélection de personnage** : nouvel écran `CharacterSelectScreen` après l'onboarding
  - Choix entre Max / Emma / Léo / Ava (Max actif, autres en *coming soon*)
  - Personnage persisté dans `sessions.personnage_appele` + event `character_selected`
- **Écran d'appel entrant** : nouveau `RingingScreen` avec sonnerie animée, boutons Répondre / Raccrocher
- **Push-to-Talk (PTT)** : modalité voix assignée aléatoirement 50/50 par session
  - Nouveau hook `usePushToTalk` : binding global barre Espace + pointer events (mouse/touch) avec pointer capture et release sur blur
  - Nouvelle méthode `DeepgramSTT.flush()` qui force la finalisation du transcript courant au relâchement du bouton
  - Bouton PTT dédié dans `ConversationScreen` activé selon `voiceModality`
  - Auto-reprise du micro désactivée en mode PTT après réponse de Max ou cinématique
  - Modalité stockée dans `sessions.modalite_voix` + events `voice_modality_assigned`
- **Indicateur audio temps réel** : nouveau hook `useAudioLevel` (Web Audio API, RMS lissé)
  - Halos concentriques animés autour du bouton micro/PTT, réagissant au volume capté
  - `DeepgramSTT.getStream()` exposé pour permettre la visualisation
- **Bouton "Raccrocher"** présent dans `RingingScreen` et `ConversationScreen` (déclenche game over `hang_up`)
- **Bouton "Questionnaire"** apparaît après 4 minutes en bas à droite (sortie anticipée)
- **Questionnaire enrichi paginé** (~50 champs sur 8 blocs) :
  - Bloc 1 — Global (NPS, rating, mot-clé)
  - Bloc 2 — Game Master / onboarding (clarté, rôle compris, immersion)
  - Bloc 3A/3B — Variante reçue (co-création vs narrateur, freeform)
  - Bloc 4 — Voix & modalité (naturalité Max/GM, confort modalité, sous-bloc PTT conditionnel)
  - Bloc 5 — Latence détaillée (perçue + moments)
  - Bloc 6 — Immersion / mécanique (legacy)
  - Bloc 7 — Valeur perçue (paiement, prix, format)
  - Bloc 8 — Contact (opt-in feedback / updates)
  - Barre de progression + navigation Précédent/Suivant + logique conditionnelle (variant + modality)
- **Sync Notion étendu** : 15 nouvelles colonnes créées dans la base Questionnaire (GM clarte, A cocreation engage, B narrateur immersif, PTT relachement, Latence percue, etc.) avec mapping `SELECT_MAPS` côté Edge Function

### Modifié
- **Routing global** : nouveau `GamePhase` étendu (`ab_choice`, `onboarding_a`, `onboarding_b`, `character_select`, `ringing`, …)
- **`useGameState`** : ajout de `variant`, `voiceModality`, `character` + setters dédiés
- **`Index.tsx`** : remplacement de l'OnboardingScreen unique par le flow A/B + sélection perso + ringing
- **`syncQuestionnaireToNotion`** : signature étendue avec `variant` et `voiceModality`

---

## [0.12.0] - 2026-03-12

### Corrigé
- **Closure stale `isProcessing`** : remplacement du state React par un `useRef` pour le guard anti-double-processing, éliminant les blocages silencieux des tours de conversation suivants
- **Sync Notion "Failed to fetch"** : refactoring de la sync pour traiter les bases table par table avec timeout 120s par appel, au lieu d'un seul appel global qui dépassait le timeout des Edge Functions

### Ajouté
- **PostHog Analytics** : intégration complète du tracking utilisateur avec session recording
  - Événements trackés : `game_started`, `phase_changed`, `intro_video_completed`, `video_trigger_activated`, `game_over`, `questionnaire_submitted`
  - Identification des sessions pour le suivi longitudinal
  - Autocapture et session replay activés

---

## [0.10.0] - 2026-03-08

### Ajouté
- **Debug Panel** : panneau de diagnostic latéral activé via `?debug` dans l'URL
  - Capture tous les appels sortants (LLM, TTS, STT, RAG, Notion, Session, Game Master) avec payload, durée, status
  - Filtrage par service et par niveau (info/success/warn/error)
  - Entrées expansibles avec détail URL + payload tronqué (2000 chars)
  - Copie individuelle ou globale des logs
  - Auto-scroll avec bouton "scroll to bottom"
  - Colorisation par service (badges) et par niveau (indicateurs)
  - Zero impact en production : simple test booléen si `?debug` absent

### Corrigé
- **Hint micro** : le message "Cliquez sur le micro pour parler à Max" ne s'affiche plus après la première activation du micro (tracking `micEverStarted`)

---

## [0.9.0] - 2026-03-08

### Ajouté
- **Player vidéo Gumlet** : intégration du player Gumlet via iframe embed (`GumletVideoPlayer.tsx`) pour jouer de vraies vidéos au lieu des placeholders texte
  - Contrôles : play/pause + volume uniquement (configurable dans le dashboard Gumlet)
  - Mode responsive plein écran avec overlays (HUD timer/confiance sur les vidéos mid-conversation, sans micro)
  - Bouton "Passer →" superposé sur la vidéo
  - Détection de fin de vidéo via `postMessage` events
  - Fallback automatique vers `VideoPlaceholder` si aucun `video_url` n'est défini sur un trigger
- **Vidéo d'intro** : cinématique d'introduction (`67a281cac82041cdc3714c0c`) jouée via Gumlet entre l'onboarding et la conversation
- Champ `video_url` optionnel ajouté au type `VideoTrigger`

### Ajouté (v0.8.0)
- **Persistance des réglages de jeu** : bouton Sauvegarder dans l'onglet Mécanique de /admin, avec indicateur de modifications non enregistrées

---

## [0.8.0] - 2026-03-08

### Ajouté
- **Champs contact dans le questionnaire** : nom/prénom, email, et 2 cases à cocher (opt-in feedback, opt-in suivi du projet) — synchronisés dans la base de données et dans Notion (colonnes "Nom contact", "Email contact", "Opt-in feedback", "Opt-in updates")

### Optimisé
- **Latence première réplique** : 6 optimisations pour réduire drastiquement le temps de réponse initial de Max :
  - Preload du system prompt pendant la cinématique d'intro
  - Warm-up des Edge Functions (OPTIONS preflight sur proxy-llm, proxy-tts, query-rag)
  - RAG réduit de 5 à 3 matches
  - TTS : format `mp3_22050_32` (~4x plus léger) + `optimize_streaming_latency=4`
  - Seuil de phrase TTS abaissé (enqueue plus tôt)
  - RAG fetch parallélisé avec le preload du system prompt

---

## [0.7.1] - 2026-03-08

### Corrigé
- **Récupération des coûts OpenRouter** : ajout des headers d'authentification manquants (`apikey`, `Authorization`) dans `fetchGenerationCost`, mécanisme de retry robuste (15s → 30s → 60s) pour pallier le délai d'indexation de l'API OpenRouter
- **Protection du system prompt au sync Notion** : `sync-notion/index.ts` vérifie maintenant si un prompt custom existe en base avant d'écraser avec les données Notion — le prompt personnalisé de Max est préservé
- **Bouton "Recalculer coûts manquants"** dans l'onglet Consommation pour relancer la récupération des coûts sur les entrées en `cost_fetch_failed`

---

## [0.7.0] - 2026-03-08

### Ajouté
- **LLM Cost Tracker** : module complet de suivi des coûts OpenRouter dans `/admin` → Technique → Consommation
  - KPI cards : coût total, coût 30 jours, coût aujourd'hui, requêtes totales, tokens totaux
  - Graphiques : coût par jour, par modèle, par feature
  - Tableau filtrable des 100 dernières requêtes (date, feature, model, tokens, cost, status)
  - Pipeline de collecte : chaque appel OpenRouter est loggé automatiquement avec tokens + generation_id, puis le coût USD exact est récupéré via l'API OpenRouter
- **Persistance des réglages admin en base** : tous les réglages LLM, Voix, Gameplay et Game Master sont maintenant stockés dans la table `admin_settings` (clé/valeur JSONB) au lieu de localStorage seul
  - Boutons **Sauvegarder** explicites dans les onglets LLM Config et Voix
  - Hydratation automatique des réglages au chargement de la page admin
  - Les choix de modèle, température, voix, presets survivent au rechargement et au changement de navigateur
- **Vérification du system prompt** : relecture de contrôle en base après sauvegarde, invalidation forcée du cache mémoire
- **Rapport de sync Notion détaillé** : après chaque synchronisation, affichage structuré par table avec :
  - Nombre d'entrées synchronisées / total
  - Chunks RAG créés par table
  - Caractères et tokens estimés pour les embeddings
  - Total d'embeddings en base
- Table `admin_settings` créée avec RLS ouverte (prototype)
- Table `llm_usage` créée avec index sur `created_at`, `model`, `feature_key`, `session_id`

### Modifié
- `openRouterLLM.ts` : intégration du tracking automatique (log initial + récupération coût async via generation_id)
- `proxy-llm/index.ts` : action `get_generation_cost` ajoutée, données d'usage incluses dans le stream
- `settingsService.ts` : refonte avec couche de persistance DB (`loadFromDB`, `saveToDB`, `hydrateAllSettings`)
- `sync-notion/index.ts` : retourne maintenant `embedding_stats` et `total_embeddings_in_db` dans la réponse
- `Admin.tsx` : sync Notion affiche un rapport visuel au lieu du JSON brut
- `maxAgent.ts`, `gameMasterAgent.ts`, `conversationOrchestrator.ts` : propagation du `session_id` et `feature_key` pour le tracking

---

## [0.6.0] - 2026-03-08

### Ajouté
- **Config LLM dynamique** dans `/admin` — onglet dédié pour sélectionner le modèle LLM de Max et du Game Master indépendamment, avec température, max tokens et top_p ajustables
- **Multi-modèles** : Qwen 2.5 72B, Claude Sonnet 4, Claude Haiku 3.5, Llama 4 Scout, Gemini 2.5 Flash, Grok 3 Mini, Grok 3, Grok 2
- **Config voix ElevenLabs** dans `/admin` — onglet Voix avec sliders pour stability, similarity boost, style, speed et speaker boost
- **5 presets vocaux** : Défaut, Claire et articulé, Calme et mesuré, Expressif, Rapide et naturel
- **Bouton test voix** dans la config pour pré-écouter les réglages avant une conversation
- **HUD conversationnel** : timer + jauge de confiance regroupés dans une cartouche sobre en haut à gauche avec tooltip explicatif au hover
- **Bouton info (i)** en haut à droite, plus visible, ouvrant une modale détaillée sur le projet (concept, pipeline technique, objectifs, limitations, indicateurs)
- **Onglet questionnaire anticipé** : bouton discret en bas à droite après 4 minutes d'expérience pour accéder au questionnaire sans attendre la fin
- **Explication des indicateurs** ajoutée dans la modale info (timer + confiance)

### Modifié
- `settingsService.ts` : ajout `OPENROUTER_MODELS` (8 modèles), gestion des settings LLM et TTS séparés par personnage
- `elevenLabsTTS.ts` : récupération dynamique des voice_settings depuis settingsService avant chaque appel TTS
- `proxy-tts/index.ts` : accepte et transmet les `voice_settings` complets à l'API ElevenLabs
- `ConversationScreen.tsx` : refonte du layout HUD (cartouche timer+trust en haut gauche, bouton i en haut droite, tooltip hover)
- `Admin.tsx` : ajout onglets LLM Config et Voix

---

## [0.5.0] - 2026-03-08

### Ajouté
- Micro persistant en mode continu : la connexion Deepgram reste ouverte pendant toute la conversation, le micro est mis en pause/reprise sans reconnexion
- Méthodes `pause()` et `resume()` sur `DeepgramSTT` pour gérer le mute sans couper le WebSocket
- Onglet **Questionnaires** dans `/admin` avec tableau récapitulatif de toutes les réponses (NPS, immersion, écoute, prix, etc.)
- Edge Function `sync-questionnaire` — synchronise les réponses du questionnaire vers Notion (18 champs)
- Sauvegarde de session complète (conversation log, trust level, triggers activés, durée, game over reason)
- Édition du system prompt des personnages dans `/admin` avec sauvegarde en base
- Durée de l'expérience augmentée à 10 minutes (600s)

### Modifié
- `deepgramSTT.ts` : refactorisé en mode persistant (pause/resume au lieu de stop/start)
- `Index.tsx` : le micro se relance automatiquement après chaque réponse de Max ou cinématique, sans action utilisateur
- `Admin.tsx` : ajout onglets Questionnaires + édition system prompt fonctionnelle
- Politiques RLS sur `characters` ouvertes pour permettre l'édition depuis le prototype (anon + authenticated)

### Corrigé
- Sauvegarde du system prompt dans `/admin` qui ne persistait pas (problème RLS)

---

## [0.4.0] - 2026-03-08

### Ajouté
- Pipeline RAG complet : Notion → Supabase → embeddings → prompt enrichi
- Edge Function `sync-notion` — synchronise 4 bases Notion (Characters, Storyworld, Gameplay, Vidéos) vers Supabase avec génération d'embeddings OpenAI
- Edge Function `query-rag` — recherche sémantique pgvector via `match_embeddings`
- Service client `ragService.ts` avec `queryRAG()`, `getRAGContext()`, `syncNotion()`
- IDs des bases Notion AVA intégrés dans `ragService.ts` (`AVA_NOTION_DATABASES`)
- Fetch du contenu de page Notion (blocks) pour les characters (backstory complet)
- Injection automatique du contexte RAG dans l'orchestrateur de conversation
- Migration SQL : contraintes UNIQUE `notion_id` sur tables narratives + politiques RLS

### Modifié
- `conversationOrchestrator.ts` : intégration RAG automatique avant chaque réponse de Max
- `supabase/config.toml` : ajout des entrées sync-notion et query-rag (verify_jwt = false)

### Résultats du premier sync
- 4 characters synchronisés (Max, Ava, Emma, +1)
- 38 éléments storyworld synchronisés
- 42 embeddings générés (text-embedding-3-small, 1536 dim)
- 0 gameplay steps (base Notion vide)
- 0/1 video triggers (page sans titre)

---

## [0.3.0] - 2026-03-08

### Ajouté
- Intégration TTS ElevenLabs dans le flux conversationnel (Max parle avec sa voix)
- Edge Function `proxy-tts` pour proxy sécurisé vers ElevenLabs API
- Service client `elevenLabsTTS.ts` avec `generateSpeech()`, `playAudioBlob()`, `speakText()`
- Image de fond cinématique pour l'écran de conversation (Max devant chalet)
- Overlay semi-transparent + vignette pour lisibilité des sous-titres sur le background
- Documents projet : PRD, CHANGELOG, STORY, README

### Modifié
- `ConversationScreen.tsx` : background image plein écran avec parallaxe
- `Index.tsx` : intégration TTS après réponse LLM de Max, avec fallback gracieux si TTS échoue

---

## [0.2.0] - 2026-03-08

### Ajouté
- Edge Function `proxy-stt` pour fournir token Deepgram au client
- Service client `deepgramSTT.ts` avec WebSocket streaming + VAD
- Edge Function `proxy-llm` pour proxy vers OpenRouter API
- Service client `openRouterLLM.ts` avec streaming LLM (`streamLLM`) et appel simple (`callLLM`)
- Agent Max (`maxAgent.ts`) — personnage conversationnel, prompt système français
- Agent Game Master (`gameMasterAgent.ts`) — orchestrateur JSON, évaluation trust/triggers/game_over
- Orchestrateur de conversation (`conversationOrchestrator.ts`) — coordonne Max + Game Master + triggers vidéo
- Système de triggers vidéo mid-conversation (3 démo : famille, secret, disparition)
- Hook `useGameState.ts` — state machine complète (phases, trust, triggers, audio)
- Hook `useTimer.ts` — countdown 4 minutes avec warning
- Fichier `settings.json` — variables configurables centralisées

---

## [0.1.0] - 2026-03-07

### Ajouté
- Setup initial du projet React + Vite + Tailwind + TypeScript via Lovable
- Design system dark/cinématique (index.css tokens, couleurs HSL)
- Écran d'onboarding skippable ("Où est Ava ?")
- Écran placeholder vidéo (écran noir + texte descriptif + barre de progression + skip)
- Écran de conversation principal avec portrait Max, micro, sous-titres, timer, trust
- Composant SubtitleOverlay (sous-titres utilisateur + Max)
- Écran Game Over avec raison + boutons restart/questionnaire
- Écran Gate de confiance
- Écran Questionnaire de fin intégré (expérience, immersion, mécanique, narration, valeur)
- Écran de remerciement
- Types TypeScript partagés (`types/index.ts`)
- Schema Supabase : tables characters, storyworld, video_triggers, gameplay_steps, rules, sessions, embeddings + pgvector
- Fonction SQL `match_embeddings` pour recherche sémantique

---

<!-- 
GUIDE RAPIDE:
- "Ajouté" pour les nouvelles fonctionnalités
- "Modifié" pour les changements de fonctionnalités existantes  
- "Déprécié" pour les fonctionnalités qui seront supprimées
- "Supprimé" pour les fonctionnalités supprimées
- "Corrigé" pour les corrections de bugs
- "Sécurité" pour les vulnérabilités corrigées

VERSIONING:
- 0.x.x = prototype/dev
- 1.0.0 = première release stable
- x.Y.x = nouvelle fonctionnalité
- x.x.Z = correction de bug
-->
