# Batterie de génération de cinématiques — plan

Plan construit avec Ulrich le 12 décembre 2026 (lot 0, docs seulement : rien n'a été créé, généré ni déposé).
Il décrit la chaîne de production des cinématiques, de l'image du film à la vidéo jouée en conversation, et la
découpe en lots, un par conversation.

- Tâche Notion de référence : [Cadrer une centrale de production des cinématiques dans Notion](https://app.notion.com/p/0a962322e59582a7b138810260a6d03f).
- Tâches liées : [Création nouvelles cinématiques](https://app.notion.com/p/43262322e595809cbe1adc53aa4a6217),
  [Cinématiques AVA](https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f).
- D'où l'on vient : [plan cinématiques-souvenirs](plan_cinematiques_souvenirs.md),
  [fiches de production R1, C1 à C5](eval/cinematiques_fiches_production_20261212.md).
- Reprise : [lot 1, bases et import des images](prompt_reprise_batterie_lot_1_bases_sources.md) (fait le 12 décembre) ·
  [lot 2, décrire les sources](prompt_reprise_batterie_lot_2_decrire_sources.md) (fait le 13 décembre) ·
  [lot 3, plans et prompts du pilote](prompt_reprise_batterie_lot_3_plans_prompts.md) (fait le 13 décembre) ·
  [lot 4, pilote de génération à la main](prompt_reprise_batterie_lot_4_pilote_generation.md) (manche 1 faite le
13 décembre ; [reprise manche 2](prompt_reprise_batterie_lot_4_manche_2.md), faite le 13 décembre) · lot 4 bis,
  circuit complet (fait le 13 décembre) · [lot 4 ter, Magnific](prompt_reprise_batterie_lot_4_ter_magnific.md) (à faire).

## 1. Pourquoi

Le chantier « cinématiques-souvenirs » marche côté jeu : à l'appel du 12 décembre (session `ab50af53`), 5 cinématiques
montrées sur 7 choisies, toutes notées 5. Ulrich : quand la bonne cinématique arrive au bon moment, c'est troublant,
cinématographique. Il faut maintenant **en produire beaucoup plus**, avec un jeu maîtrisé et des micro-narrations qui
font sens. Avis de Romed (11 décembre) : ne pas laisser l'IA inventer un jeu (pas de pleurs non joués) ; plutôt vent,
fumée, ralenti, zoom, avec une mise en scène et des prompts précis, validés artistiquement.

## 2. Constats (12 décembre 2026, lecture seule)

**Les images.** 302 PNG, 1920 × 1012, 416 Mo, numérotés 001 à 302 **dans l'ordre du film**, avec un titre descriptif
écrit par une IA (à relire : les personnages secondaires y sont « femme âgée », « homme inconnu », « adolescente »).
Dossier d'Ulrich :
`~/Library/CloudStorage/Dropbox-Comptepersonnel2/MEMOProjets/AVA/Images/Images du film/Exports ciblés sans bandes`.
Un dossier voisin « Images compressées sans bandes » contient les mêmes en JPG (97 Mo) ; il ne sert pas ici.
Les images 209 à 261 environ montrent « devant le chalet, J-1 » : la matière de la fiche C4.

**De Gumlet au jeu, tout existe.**
- Admin › Importation vidéo appelle `import-gumlet-videos` : liste l'espace Gumlet (`GET /video/assets/list/…`), et
  crée dans « Vidéos AVA » (base `478685a5b31e45b5bc534bcf905b9124`) la page des vidéos absentes, État
  « A vérifier » (sans accent), avec titre, « URL Gumlet », « ID Gumlet », durée, dimensions, et des valeurs par
  lot (Nature, Dialogue, Personnages). Aucun filtre par dossier ou étiquette.
- `describe-video` (« Description IA »), `transcribe-video`, `update-notion-video`.
- `sync-notion` ne copie dans `video_triggers` que les pages « En ligne » ; une page qui ne l'est plus est retirée.
  Une cinématique est une page dont « Nature » n'est pas « Extrait du film ». Champs lus pour le choix en jeu :
  Timeline, Jour du film, Lieu, Ambiance, À l'écran, Émotions, Enjeux, Personnages, Durée (s).

**Ce qui manque.**
- Aucune base pour les sources, les prompts, les essais.
- **Aucun code ne dépose un fichier dans Gumlet** (seulement deux lectures ; secret `GUMLET_API_KEY`).
- Aucun envoi vers un service de génération.
- Aucun extrait du film découpé comme référence de jeu.
- La page Retours n'écrit pas dans Notion : « Préparer » télécharge une fiche Markdown (`productionSheet`,
  `src/services/cinematicFeedbackActions.ts`).
- Une page « En ligne » est jouable partout d'un coup : pas d'étape de test.

**Les services (documentation publique lue le 12 décembre ; à revérifier au moment de s'en servir).**

| Service | Image → vidéo | Référence de jeu (image + extrait) | Accès | Remarques |
|---|---|---|---|---|
| Magnific | oui (Kling, Seedance, Veo, Wan, Runway Gen-4…) | oui : Kling 3 Motion Control (image + vidéo de 3 à 30 s) ; Seedance 2.5 en mode référence | connecteur Claude branché ; API `api.magnific.com` | forfait Plus, environ 579 000 crédits ; lien de sortie valable 30 min ; crédits de l'API peut-être séparés du forfait |
| Higgsfield | oui (Kling, Seedance, Wan, Grok…) | oui : Genjutsu motion transfer (vidéo d'au moins 4 s + 1 à 8 images) | connecteur Claude branché ; API `api.higgsfield.ai` | solde en dollars pour l'API ; fichiers gardés 7 jours |
| Runway en direct | oui (Gen-4) | oui : Act-Two (image ou vidéo du personnage + vidéo de référence de 3 à 30 s) | API seulement, compte à créer | le plus précis sur les expressions, selon sa documentation |
| Grok en direct | oui | non documentée | API xAI, clé à fournir | sortie limitée à 720p ; un essai déjà montré à Romed |

Tous rendent un numéro de tâche puis préviennent quand la vidéo est prête (appel de retour signé, ou interrogation).
**Les prix par modèle n'ont pas été trouvés** : ils se chiffrent par devis avant chaque série (les deux connecteurs
ont un outil de devis qui ne lance rien).

**Gumlet.** `POST /v1/video/assets` crée une vidéo à partir d'un lien (`input`, `workspace_id`), avec `title`, `tag`,
`folder`, `metadata` ; `GET /v1/video/assets/{id}` donne l'état jusqu'à `ready`. Un dépôt direct existe aussi
(`/video/assets/upload`, lien signé).

**Notion.** Un bouton de base ou une automatisation peut appeler une adresse externe (« Send webhook » : envoi des
propriétés de la ligne, en-têtes personnalisés possibles). Les Notion Workers demandent un forfait Business ou
Enterprise.

## 3. Décisions d'Ulrich (12 décembre 2026)

1. **Tâche de référence** : « Cadrer une centrale de production des cinématiques dans Notion ».
2. **Trois bases** : Sources, Plans, Essais. Créées sous « Bases éditoriales AVA », à côté de « Vidéos AVA ».
3. **Les PNG d'origine dans Notion** : un seul fichier pour regarder et pour envoyer. Dropbox reste la copie de
   travail d'Ulrich.
4. **Description des 302 images** : brouillon de l'agent (jour, lieu, personnes, souvenirs), relu par Ulrich ou Romed.
5. **Extraits de référence** : découpés par Ulrich ou Romed (3 à 10 s, un plan sans coupe), stockés dans Notion
   (base Sources), reliés à leur image, **jamais dans Gumlet** (l'import les proposerait comme vidéos du jeu).
6. **Prompts** : brouillon de l'agent à partir de la fiche, des retours et d'un gabarit par type de plan ; rien ne
   part tant qu'un humain n'a pas passé le plan à « Prompt validé ».
7. **Validation en deux étapes** : l'essai est « Retenu » dans Notion par Ulrich ou Romed ; puis la vidéo passe par
   un nouvel état **« En test »** (jouable seulement là où le mode test cinématiques est allumé) avant « En ligne ».
8. **Lot pilote** : C4 complet, « devant le chalet, J-1 », les 6 souvenirs sans cinématique (J-1.06 à J-1.10 et
   J-1.12), un plan suspendu chacun. **À la main avec l'agent** (connecteurs), avant d'automatiser.
9. **Automatisation** : dans les fonctions de l'app (Edge Functions Lovable), pas de Notion Worker ni de n8n.
10. **Services comparés au pilote** : Magnific, Higgsfield, Runway en direct, Grok en direct.
11. **Remplacement** : le plan dit « remplace telle vidéo » ; quand la nouvelle passe « En ligne », **un humain
    archive l'ancienne**.

**Décision du 13 décembre, lot 6** : pas d'état « En test ». Ulrich passe une vidéo « En ligne » lui-même et ne veut ni
état intermédiaire ni protection en plus. Elle remplace la fin du point 7 et l'étape « En test » du schéma ci-dessous :
une page « A vérifier » passe directement « En ligne », puis la synchro des vidéos la rend jouable.

Choix de l'agent, acceptés avec le plan :
- **Pilote en deux manches** : 2 plans × 4 services d'abord, puis les meilleurs services sur les 4 autres plans.
- La vidéo rendue par un service est **copiée dans la ligne de l'essai** (fichier Notion) dès qu'elle arrive, parce
  que les liens des services expirent ; Gumlet ne reçoit que les essais « Retenus ».
- Les liens des nouvelles bases vers « Vidéos AVA » sont **à sens unique** : rien n'est ajouté à « Vidéos AVA ».

## 4. Architecture

```
 Film (images PNG, extraits courts)          Conversations (mode test, page Retours)
            │                                            │  Refaire / Créer
            ▼                                            ▼
   ① SOURCES  ───────────────►  ② PLANS  ◄──── fiches R1, C1 à C5
   1 ligne = 1 image            1 ligne = 1 cinématique voulue
   ou 1 extrait de référence    (souvenir, jour, intention, direction, prompt)
                                         │  « Prompt validé » (Ulrich ou Romed)
                                         ▼
                                ③ ESSAIS  ── envoi ──► Magnific / Higgsfield / Runway / Grok
                                1 ligne = 1 envoi          │ vidéo rendue
                                (prompt figé, réglages,    ▼
                                 coût, vidéo, notes)  ◄── fichier copié dans l'essai
                                         │  « Retenu » (Ulrich ou Romed)
                                         ▼
                                ④ Gumlet (dépôt par lien)
                                         ▼
                                ⑤ « Vidéos AVA » : page créée et préremplie depuis le plan, État « En test »
                                         ▼  sync-notion
                                ⑥ Jeu : jouable en mode test seulement → note en conversation
                                         ▼  un humain passe « En ligne » (et archive l'ancienne)
                                ⑦ Jouable partout ; les nouveaux retours reviennent en ②
```

**Qui fait quoi.** L'agent prépare : descriptions, brouillons de prompt, envois, rangement des résultats. Ulrich et
Romed décident : relecture des sources, « Prompt validé », notes et verdict des essais, « En ligne », archivage.

**Où vit chaque information.**

| Information | Où |
|---|---|
| L'image du film, l'extrait de référence, ce qu'ils montrent | base Sources |
| Ce qu'on veut tourner, pourquoi, la direction, le prompt en cours, l'avancement | base Plans |
| Ce qui a été envoyé, à qui, pour combien, la vidéo rendue, les notes | base Essais |
| La vidéo jouée dans l'expérience et sa fiche de jeu | Gumlet et « Vidéos AVA » (inchangés) |
| Les notes et commentaires en conversation | `cinematic_feedback`, page Retours (inchangés) |

**Exemple suivi de bout en bout.** L'image 237 (« femme âgée braque un pistolet ») est une ligne de Sources, décrite
J-1, devant le chalet, Agotha. Le plan « J-1.08 — Peter est tué par Agotha, instant suspendu » la prend comme source,
avec la direction « visage figé, fumée et cheveux qui bougent, ralenti, jamais l'impact ». Romed valide le prompt.
Trois essais partent (deux services, deux réglages) ; les trois vidéos reviennent dans la base Essais. Ulrich retient
la deuxième : elle part dans Gumlet, sa page « Vidéos AVA » est créée avec Timeline `max:J-1.08`, Jour J-1, Lieu
« devant le chalet », État « En test ». Ulrich appelle Max en sandbox, la voit au bon moment, la note 5, la passe
« En ligne ».

## 5. Les trois bases (à créer au lot 1)

Emplacement : page « Bases éditoriales AVA » (`30362322e595801d8c7becae6896c79c`), workspace Gamilab.
Les noms de propriétés peuvent être ajustés au lot 1 avant création ; la structure est décidée.

### Sources cinématiques

| Propriété | Type | Rôle |
|---|---|---|
| Titre | titre | « 237 — femme âgée braque un pistolet » (numéro + titre relu) |
| Numéro | nombre | ordre dans le film (001 à 302) |
| Type | choix | Image fixe / Extrait de référence |
| Fichier | fichier | le PNG d'origine, ou l'extrait MP4 ; aussi en couverture pour la galerie |
| Nom du fichier | texte | nom exact dans Dropbox, clé de rapprochement |
| Image liée | relation (Sources) | pour un extrait : l'image du même plan |
| Jour du film | choix | mêmes valeurs que « Vidéos AVA » (M-1, S-3, J-7, J-5 … J-1, aujourd'hui) |
| Lieu | texte | tel qu'écrit dans les souvenirs (« devant le chalet ») |
| À l'écran | choix multiple | Max, Emma, Ava, Léo, Mona, Agotha, Philippe, Peter, Anne, Karine, Louise, autre personne, animal, aucun personnage |
| Souvenirs | texte | codes de la timeline (`max:J-1.08`) |
| Cadre | choix | gros plan, plan moyen, plan large, insert |
| Lumière | choix | jour, nuit, intérieur flamme, pluie, neige, brume |
| Description IA | texte | brouillon de l'agent |
| Relu | case | cochée par un humain après relecture |
| Durée (s), Timecode | nombre, texte | pour les extraits |
| Plans | relation (Plans) | où cette source sert |
| Notes | texte | |

### Plans cinématiques

| Propriété | Type | Rôle |
|---|---|---|
| Titre | titre | « J-1.08 — Peter est tué par Agotha, instant suspendu » |
| Action | choix | Créer / Refaire |
| Fiche d'origine | texte | R1, C1 … C5, ou retour de conversation |
| Type de plan | choix | Souvenir suspendu, Ambiance, Face-à-face, Portrait |
| Souvenirs, Jour du film, Lieu, À l'écran | comme Sources | recopiés dans « Vidéos AVA » à la création de la page |
| Intention | texte | ce que le spectateur doit ressentir |
| Direction | texte | ce qui bouge, ce qui ne bouge pas, caméra |
| Prompt | texte | version en cours |
| Interdits | texte | « aucune expression nouvelle », « jamais l'impact » |
| Durée visée, Boucle | nombre, case | |
| Sources | relation (Sources) | image de départ et extrait de référence |
| Image de départ | nombre | numéro de l'image de Sources envoyée en premier (ajouté au lot 4 bis) |
| Modèle choisi | choix | Higgsfield · Seedance 2.0 (par défaut, aussi si vide), · Grok (moins cher), · Kling 3.0 (en dernier) (lot 4 bis) |
| Validation | choix | Chaque étape (par défaut, aussi si vide) / Automatique (plus tard) (lot 4 bis) |
| Retours de conversation | texte | citation, session et tour |
| Remplace | lien | page « Vidéos AVA » à archiver quand la nouvelle est en ligne |
| Vidéo AVA | lien | page créée pour ce plan |
| Priorité | choix | |
| Essais | relation (Essais) | |
| État | statut | À préparer → Prompt à relire → Prompt validé → En génération → À juger → Retenu → En test → En ligne ; Abandonné |

### Essais cinématiques

| Propriété | Type | Rôle |
|---|---|---|
| Titre | titre | « J-1.08 — Magnific Kling MC — essai 2 » |
| Plan | relation (Plans) | |
| Source image, Extrait de référence | relations (Sources) | ce qui a réellement été envoyé |
| Service | choix | Magnific, Higgsfield, Runway, Grok |
| Modèle | texte | |
| Mode | choix | Image seule / Image + référence de jeu / Vidéo transformée |
| Prompt envoyé | texte | figé à l'envoi, jamais modifié ensuite |
| Réglages | texte | durée, résolution, graine, intensité |
| Coût, Unité | nombre, choix | crédits ou dollars |
| Date d'envoi | date | |
| État | statut | À envoyer, En cours, Reçu, Échec |
| Identifiant de tâche | texte | chez le service |
| Vidéo | fichier | copie de la vidéo rendue |
| Durée (s) | nombre | |
| Note Ulrich, Note Romed | nombre (0 à 5) | |
| Verdict | choix | À juger, Retenu, À refaire, Écarté |
| Commentaire | texte | ce qui ne va pas ; nourrit le prompt suivant |
| Essai précédent | relation (Essais) | pour suivre les itérations |
| ID Gumlet | texte | rempli au dépôt |

### Créé au lot 1 (12 décembre 2026)

| Base | Base Notion | Source de données (`collection://`) | Vues |
|---|---|---|---|
| Sources cinématiques | [`43462322e5958194bd4bf432cb1e62e9`](https://app.notion.com/p/43462322e5958194bd4bf432cb1e62e9) | `43462322-e595-8174-bc5a-000b6d1eb75b` | Galerie (triée par Numéro, carte = Fichier), Tableau |
| Plans cinématiques | [`43462322e59581d4880ce3530c988597`](https://app.notion.com/p/43462322e59581d4880ce3530c988597) | `43462322-e595-819e-9e73-000b8bb63cad` | Tableau, Par état |
| Essais cinématiques | [`43462322e59581539d51c7c5035cf425`](https://app.notion.com/p/43462322e59581539d51c7c5035cf425) | `43462322-e595-8133-ba37-000be2c03916` | Tableau, Par état |

Relations : Sources « Plans » ↔ Plans « Sources » ; Plans « Essais » ↔ Essais « Plan » ; Essais « Source image » et
« Extrait de référence » → Sources (sens unique) ; Sources « Image liée » → Sources ; Essais « Essai précédent » →
Essais. Aucune propriété ajoutée à « Vidéos AVA ».

Écarts avec le tableau ci-dessus :
- **Emplacement** : « Bases éditoriales AVA » est un titre dépliable dans une colonne de la page « Bases Storygami
  (do not touch) », pas une page. L'API Notion refuse d'y créer ou d'y déplacer une base : les trois bases ont été
  créées privées à la racine du workspace, puis glissées sous ce titre par Ulrich.
- « Remplace » et « Vidéo AVA » sont des propriétés **URL** (simples liens). « Priorité » : Haute, Moyenne, Basse.
  « Unité » : Crédits, Dollars. Statut des Plans : À faire (À préparer, Prompt à relire), En cours (Prompt validé,
  En génération, À juger, Retenu, En test), Terminé (En ligne, Abandonné).
- **Titres** : tirés du nom de fichier, tirets remplacés par des espaces (« 237 — une femme agee braque un pistolet
  visage en colere ») ; les noms de fichiers n'ont pas d'accents, la relecture du lot 2 les rétablit.
- **Import** : outil Notion natif (pas de jeton Notion Gamilab dans `agent-env`) : un dépôt de fichier par image,
  pages créées par groupes, puis couverture posée avec la pièce jointe de la page (`attachment:…`). Aucun script versionné.
- **Contrôle (12 décembre, 22 h 45)** : 302 lignes, 302 numéros distincts de 1 à 302, un fichier par ligne, Type
  « Image fixe » partout, « Relu » décoché partout, Description vide partout ; nom de fichier et titre concordants sur
  les 302 lignes ; 5 lignes ouvertes (17, 98, 156, 237, 301), fichier au bon nom ; 17 et 237 téléchargées depuis
  Notion : identiques octet pour octet au PNG de Dropbox (même empreinte MD5). Couverture vue par Ulrich sur l'essai.

### Fait au lot 2 (13 décembre 2026)

Brouillon écrit sur les **302 lignes** de Sources : titre relu, Jour du film, Lieu, À l'écran, Souvenirs, Cadre,
Lumière, Description IA, Notes. « Relu » décoché partout ; Fichier, Numéro, Nom du fichier et Type inchangés.
Échantillon 209 à 261 montré à Ulrich et accepté sans correction (« Oui, continue »), puis les 249 autres par blocs.

- **Sources des repères** : timeline de Max et d'Emma tirée de `src/agents/__fixtures__/speechSandbox20261109.json`
  (version du 9 novembre, concordante avec la fiche C4 du 12 décembre), fiches de production du 12 décembre.
  Base Caractères **non lue** (aucune écriture). Images regardées en copies réduites locales (outil `sips`, aucun service
  externe).
- **Découpage par jour (ordre du film)** : 1–117 J-5 (station-service, route, pneu, homme à la casquette, arrivée sous
  la neige, chevreuil, première nuit) ; 118–154 J-4 (vieille voiture, jumelles, thermos, grange, soirée, Max dehors la
  nuit) ; 155–195 J-3 (forêt avec Ava, l'inconnu tenu au fusil puis attaché à l'abri, grange du chalet voisin avec Anne
  et Louise, nuit et Philippe) ; 196–208 J-2 (voiture avec Anne, cuisine de l'hôtel, nuit de l'aveu) ; 209–302 J-1.
- **Contrôle (13 décembre)** : 302 lignes, 302 numéros ; Description IA, Jour, Lieu, À l'écran, Cadre et Lumière
  remplis sur 302 ; titre « N — … » sur 302 ; « Relu » coché : 0 ; Souvenirs remplis sur 222 ; Notes sur 243 (dont
  corrections du titre d'origine) ; **113 lignes avec un doute explicite** dans Notes (« à confirmer », « hypothèse »,
  « incertain »…).
- **Sources pour le pilote C4** : J-1.06 → 221 (et 217–226 autour) ; J-1.07 → 229 ; J-1.08 → 234, 235, 238, 239 ;
  J-1.09 → 241–243 probables, sans code ; J-1.10 → 247–258 ; J-1.12 → 271 (une seule image, Emma qui s'avance).
  Suite de J-1 aussi décrite : J-1.11 (262–270), J-1.13 (272–280), J-1.14 (281–286), étreinte (287–292), chevreuil
  et barre de céréales (293–302). Aucune image après la caresse du chevreuil.

Points à trancher par un humain (détail dans les Notes de chaque ligne) :
- **Identités** : Louise et Karine (partout « à confirmer ») ; 201, homme armé à l'hôtel, peut-être Peter ; 193,
  homme au chapeau à la porte, Philippe supposé ; 144 et 146, Emma devant le feu avec Max ou Léo ; 40, 142, 216
  (Max ou Léo).
- **Ordre du film ≠ jour des souvenirs** : 101–104 et 115–117 (Ava à la lanterne, chevreuil dans le chalet) placés à
  J-5 par l'ordre du film, alors que les souvenirs les mettent à J-4 (lanterne) et J-3 (cauchemar) ; 53, Léo déballe un
  fusil dès J-5 (souvenirs : J-3) ; 204–208, aveu sur Mona (J-2) ou aveu de la mort de l'homme (J-3) ;
  J-3.01 à J-3.04 de Max sans image.
- **Apparence** : Max en polaire bleue au début (pull zippé gris à J-1) ; Ava en doudoune grise, cheveux longs à
  J-1 (rien ne montre qu'elle est devenue un garçon) ; l'animal de 293–302 ressemble plutôt à un daim ou une biche
  (titré « jeune chevreuil ») ; la barre de céréales d'Ava a un emballage rouge (cf. max:J-1.03 et J-1.05).
- **Séries montées serré** (254–258 R1, 289–290 intercalés dans l'étreinte) : code de souvenir par l'ordre des plans.

Écarts : description faite en 5 blocs parallèles (1–56, 57–117, 118–163, 164–208, 262–302) avec une fiche commune de
repères ; le découpage prévu « par blocs de jours » est respecté dans le résultat. Aucun autre écart.

### Fait au lot 3 (13 décembre 2026)

Six lignes créées dans Plans, d'abord « Prompt à relire » ; puis, sur l'ordre d'Ulrich (« c'est validé, vas-y »),
règle du son ajoutée et les six passés **« Prompt validé »** le 13 décembre.
J-1.08 montré à Ulrich en premier et accepté sans correction (« Oui, continue »), puis les cinq autres sur ce modèle.
Chaque ligne explique, dans le corps de la page, le choix des sources, les doutes, le recadrage et l'extrait à découper.

#### Gabarit « souvenir suspendu »

Prompt court en anglais, toujours dans cet ordre (les crochets se remplacent par plan) :

```
Suspended memory. Start exactly from the provided frame and keep it unchanged: same composition, faces,
clothes and [light]. One frozen instant [moment, in neutral words, no names]: [who is where, as seen in the
frame]. Only subtle motion: [wind in hair / scarf, smoke drifting, one slow breath, grass and fir trees swaying,
faint mist]. Acting: [who] is aghast, frightened, panicked, overwhelmed, at the end of their strength, held
exactly as in the frame, sober, nothing invented. Nobody ever smiles: no smile, no smirk, no relief, no
satisfaction. [Who stays exactly in place]. Camera: [very slow push-in | nearly static | very slow lateral
tracking], extreme slow-motion feel. Nobody speaks: no dialogue, no lip movement. Audio: [one loud, distinct
gunshot heard in the first half second, its echo fading, then] clear, well audible natural ambience only (wind,
grass, distant birds, fabric foley); no music, no voice. Clothes stay clean, no stain appears. No new
expression, no tears, no added person, [no muzzle flash / no body / no blood / no impact], no cut, no text.
[5-8] seconds, 16:9, photorealistic, cinematic film grain.
```

- **Image de départ telle quelle** : l'image de Sources, recadrée seulement. Jamais de nom de personnage dans le
  prompt (les services ne les connaissent pas ; on décrit ce qu'on voit).
- **Jeu** (critères d'Ulrich, 13 décembre) : tous effarés, effrayés, paniqués, dépassés, « au bout de leur vie » ;
  **jamais un sourire** (ni rictus, ni soulagement, ni air satisfait). Sobre, fidèle à l'image, rien d'inventé.
- **Mouvements permis** : vent (cheveux, écharpe, herbe, sapins), fumée, brume, un souffle, au plus un clignement ;
  caméra **presque immobile, avancée imperceptible au plus** (verdict d'Ulrich, 13 décembre, sur J-1.06 : jamais un
  mouvement rapide ou violent) ; un moment suspendu, en flottement, comme en boucle.
- **Sobriété** (même verdict) : ne jamais surdramatiser ; chaque visage reste celui de l'image, reconnaissable ; une
  arme reste pointée exactement comme sur l'image.
- **Cadre** (lecture agent de J-1.06, 13 décembre) : le sujet et ce qui le menace restent dans l'image du début à la
  fin. Avec un avant-plan (personne de dos, arme), **caméra fixe** : « poussée par-dessus l'épaule » est à proscrire,
  le modèle traverse l'avant-plan et le plan perd son sujet.
- **Interdits** : sourire, expression nouvelle (larmes, cri, parole), personnage qui se déplace, tache sur les
  vêtements, visage méconnaissable, personnage ajouté, impact, sang ou corps ajouté, coupe, texte.
- **Son** : **le coup de feu s'entend** quand le plan en contient un (entendu, pas montré) ; ambiance naturelle
  nette, pas trop faible ; **jamais de musique ni de paroles**.
- **Durée** : 5 à 8 s (6 s par défaut, 7 s quand la fumée doit avoir le temps de dériver). Case « Boucle » cochée.
- **Format** : les sources font 1920 × 1012 (1,9:1). Recadrer en 1800 × 1012 (16:9) en retirant 120 px au total
  (60 px de chaque côté par défaut, ou d'un seul côté quand un personnage touche le bord), puis agrandir en
  1920 × 1080. Pas de bandes noires : le jeu montre les cinématiques plein cadre. Le recadrage de chaque plan est écrit
  dans sa ligne ; la copie recadrée se fait juste avant l'envoi.

#### Les six plans

| Plan | Notion | Image de départ | Autres sources | Durée | Priorité | Doute principal |
|---|---|---|---|---|---|---|
| J-1.06 — Agotha pointe un pistolet sur Emma | [`43562322e595816aad20ff4dbcf487ac`](https://app.notion.com/p/43562322e595816aad20ff4dbcf487ac) | 221 | 225, 227 | 6 s | Haute | côté Emma c'est `emma:J-1.03` (les numéros des deux timelines diffèrent à J-1) |
| J-1.07 — Ava est perdue, Louise sort de la forêt | [`43562322e5958199ade7c9f1702c1b47`](https://app.notion.com/p/43562322e5958199ade7c9f1702c1b47) | 229 | 232 | 6 s | Moyenne | Louise à confirmer ; aucune image de Peter et Anne qui arrivent |
| J-1.08 — Peter est tué par Agotha | [`43562322e595815abb83e1885fd6935c`](https://app.notion.com/p/43562322e595815abb83e1885fd6935c) | 234 | 246, 239 (référence) | 6 s | Haute | 239 montre Peter mort : jamais envoyée seule sans Romed |
| J-1.09 — Karine tombe sur Louise | [`43562322e595817280b1e9d54753b9b0`](https://app.notion.com/p/43562322e595817280b1e9d54753b9b0) | 242 | 241, 243 (référence) | 6 s | Moyenne | aucune image codée J-1.09 ; 243 montre du sang |
| J-1.10 — Agotha et Philippe meurent | [`43562322e595818ea6afc981a335530f`](https://app.notion.com/p/43562322e595818ea6afc981a335530f) | 254 | 256, 247 (référence) | 7 s | Haute | doublon possible avec R1 (même plan du film) |
| J-1.12 — Ava dit vrai : Emma recule, puis avance | [`43562322e595813e8961e5c9a91a957b`](https://app.notion.com/p/43562322e595813e8961e5c9a91a957b) | 271 | — | 6 s | Moyenne | une seule image ; recadrage décalé (120 px à gauche) ; travelling risqué |

Proposition pour la manche 1 du lot 4 : **J-1.08 et J-1.10**. L'un n'a que des visages et du vent, l'autre de la
fumée : à eux deux, ils testent les deux cas du gabarit. Les autres attendent la manche 2.

#### Extraits à découper (Ulrich ou Romed)

Un plan du film sans coupe, 3 à 10 s, exporté du montage, rangé dans Sources (Type « Extrait de référence »,
« Image liée » vers l'image voisine), **jamais dans Gumlet**. Début et fin approximatifs, à trouver au montage.

| Souvenir | Image voisine | Début → fin (approximatif) | Ce que l'extrait doit montrer du jeu |
|---|---|---|---|
| J-1.06 | 221 | Agotha de dos tend l'arme → fin du plan, avant le contrechamp sur Max (222) | le souffle et le regard d'Emma sous la menace, bras écartés |
| J-1.07 | 229 | Louise entre dans le cadre, Léo derrière → fin du plan | le regard inquiet de Louise, Léo qui arrive flou |
| J-1.08 | 234–235 | quelques images avant que Max porte les mains au visage → fin du plan | le vrai choc des trois : mains, souffle, immobilité |
| J-1.09 | 242 | Louise se retourne → avant qu'elle regarde ses mains (243) | la stupeur de Louise, sans le sang |
| J-1.10 | 254–257 | coup de feu → la fumée se dissipe | la dérive de la fumée, les mains levées d'Emma |
| J-1.12 | 271 | le pas en arrière d'Emma → son pas en avant | le vrai geste du souvenir (recul puis avance) ; l'extrait le plus utile du pilote |

#### Droits

**Acquis** (Ulrich, 13 décembre 2026) : images du film, visages des acteurs et envoi aux services sont couverts. Ce
n'est ni une question à poser ni une condition d'envoi, à aucun lot.

Écarts :
- **J-1.08 part de 234, pas de 237** (exemple de la section 4) : au lot 2, 237 s'est révélée un geste d'énervement
  d'Agotha, pas le tir ; 234 montre la mort du côté de Max, sans arme ni corps.
- **J-1.09** n'a aucune image codée dans Sources : 242 est un choix probable, à valider avant « Prompt validé ».
- Les relations Plans → Sources ont rempli la colonne « Plans » de 15 lignes de Sources (effet de la relation à double
  sens, prévu) ; aucun autre champ de Sources touché, « Relu » coché : 0.
- Images regardées en copies réduites locales (`sips`), aucun service externe ; aucun recadrage produit à ce lot.

### Fait au lot 4, manche 1 (13 décembre 2026)

Décisions d'Ulrich : droits acquis, jamais une question ; prompts validés ; son = ambiance naturelle, ni musique ni
paroles ; jeu sobre. Génération sur ses **abonnements existants**, dans un projet permanent par service (pas de
fal.ai ; Secret en paiement à l'usage plus tard, seulement si ça vaut la peine).

- Higgsfield : tableau « AVA — Cinématiques (pilote C4) », `cc641f1e-3511-4da4-91d3-acb6714be53e`. Images 234 et
  254 déposées par Ulrich (l'outil de dépôt du connecteur n'est pas exposé dans la session Claude Code ; génération et
  lecture des résultats passent par le tableau). Kling 3.0, Seedance 2.0 et Grok (proposé dans Higgsfield) sur
  J-1.08 et J-1.10 : 6 essais, 104 crédits, lignes dans Essais, deux plans « À juger ».
- Comparaison : [`docs/eval/cinematiques_pilote_manche1_higgsfield_20261213.md`](eval/cinematiques_pilote_manche1_higgsfield_20261213.md).
  Seedance le plus fidèle, Grok le meilleur rapport ; Kling anime trop. J-1.10 : Max avance avec les trois modèles.
- Écarts : MiniMax non chiffrable (422), non lancé ; vidéos liées dans la page de l'essai, pas copiées dans le champ
  « Vidéo » (corrigé ensuite : les six vidéos sont dans le champ « Vidéo ») ; paroles et musique non vérifiées à
  l'oreille.
- Verdict d'Ulrich (13 décembre) : retenus J-1.08 Seedance (4/5) et J-1.10 Grok (4/5) ; classement Seedance, Grok,
  Kling ; Kling J-1.10 écarté (sourire de Max après le tir).

## 6 bis. Le circuit de génération (lot 4 bis)

Une ligne de Plans est une commande. Le circuit se suit dans cet ordre, **un seul essai à la fois**.

| Étape | Qui | Ce qui se passe | État écrit |
|---|---|---|---|
| 1. Commander | humain | « Modèle choisi » et « Validation » sur la ligne (vides : Seedance 2.0, chaque étape) | À préparer |
| 2. Image | agent | Trouver « Image de départ » dans Sources, la regarder, en faire la copie 16:9 | |
| 3. Prompt | agent | Gabarit + Direction + Interdits, écrit dans « Prompt » | Plan « Prompt à relire » |
| 4. Relire | **humain** | Lire, corriger ou dire oui | Plan « Prompt validé » |
| 5. Déposer | humain (un geste) | Glisser l'image 16:9 sur le tableau Higgsfield, si elle n'y est pas | |
| 6. Envoyer | agent | Nœud sur le tableau, prix (`canvas_run`, `confirm=false`), ligne d'Essais avec prompt figé, envoi | Essai « En cours », Plan « En génération » |
| 7. Recevoir | agent | `canvas_read` avec résultats, téléchargement, contrôle de la planche de 12 images et du son, dépôt dans « Vidéo » | Essai « Reçu », Verdict « À juger », Plan « À juger » |
| 8. Juger | **humain** | Regarder, écouter, noter, « Retenu » ou « À refaire » ; « Commentaire humain » nourrit le prompt suivant | humain seulement |

**Outils de l'agent** : connecteur Notion Gamilab (dépôt de la vidéo : `create-file-upload`, puis un envoi
`multipart` du fichier, puis le champ « Vidéo ») ; connecteur Higgsfield, tableau
`cc641f1e-3511-4da4-91d3-acb6714be53e` ; `scripts/inspect_generated_video.swift` (planche de 12 images, niveau du son
par demi-seconde). Recadrage : `sips -c 1012 1800 source.png --out recadre.png` puis
`sips -z 1080 1920 -s format jpeg recadre.png --out plan.jpg`.

**Commentaires** : l'agent écrit seulement dans « Commentaire agent » ; « Commentaire humain » (après les notes) est à
Ulrich et Romed, et un agent n'y écrit que sur leur demande. Avant d'écrire un champ texte, relire la ligne.

**Réglage Higgsfield qui marche** (manche 2) : modèle `seedance_2_0`, image passée en `input_images` (référence ; il
n'y a pas d'entrée « image de départ »), `{duration, aspect_ratio: "16:9", resolution: "720p", generate_audio: true}`.
27 crédits pour 6 s, 31,5 pour 7 s. Résultat en environ 4 minutes (attente en tâche de fond, puis `canvas_read`).
Dépôt dans Notion : envoyer le fichier avec `type=application/mp4` (`video/mp4` est refusé).

**Voie Magnific** (lot 4 ter) : le connecteur n'expose ici ni dépôt d'image ni création de vidéo, tout passe par le
site (`magnific.com/app/ai-video-generator`, projet « AVA ») dans le navigateur intégré. Le bouton Google ne s'y
charge pas : reprendre la session par l'import des cookies `magnific.com`. Modèle Seedance 2.0, 720p, 6 s, son
activé ; le prix (1680 crédits) s'affiche sur « Generate » une fois le prompt écrit. L'image glissée par l'humain se
place en **référence** (`@img1`), pas en image de départ : la retirer, puis « Start » → menu → « Uploads » → l'image
→ « Add ». Au premier envoi, Magnific fait confirmer les droits sur les contenus : **accord humain** obligatoire.
Rendu en 4 à 8 minutes. Récupération : ouvrir la vidéo finie, lire l'adresse de l'élément `video`, télécharger, et
**comparer la taille reçue à `content-length`** (un premier téléchargement est arrivé tronqué).

**Avant d'envoyer** : relire le prompt **contre son image** (qui est de dos, de profil, à gauche, à droite ; où
pointe l'arme) et se demander si le plan a un sens ; sinon le marquer « Abandonné » sans dépenser.

**En contrôlant** : la stabilité ne suffit pas. Vérifier aussi que l'arme vise comme sur l'image et que chaque visage
reste crédible ; agrandir les visages en cas de doute.

**Lire le son** : un coup de feu donne une pointe forte dans la première demi-seconde (au-dessus de -10 dB) ; une
ambiance trop faible reste sous -45 dB en moyenne. Le contrôle ne reconnaît ni musique ni paroles : un humain écoute.

**Ce qui devient automatique plus tard** : le mode « Automatique » saute l'étape 4 (avec un plafond de crédits, à
décider) ; l'étape 5 disparaît dès que l'outil de dépôt d'image est exposé ; les étapes 6 et 7 peuvent passer dans une
fonction serveur **seulement** si une API payée par un abonnement existant le permet. Aujourd'hui ce n'est pas le cas
(l'API Higgsfield a son propre solde en dollars, constat du 12 décembre) : **rien à déployer**.

### Fait au lot 4 bis (13 décembre 2026)

- Plans : champs « Image de départ », « Modèle choisi », « Validation » ; six prompts réécrits avec les critères
  d'Ulrich ; J-1.07, J-1.09 et J-1.12 revenus « Prompt à relire ». Essais : « Prompt envoyé » rempli sur la manche 1.
- Circuit tourné pour de vrai, un essai après l'autre, vidéo déposée dans « Vidéo » sans geste humain.
- **J-1.06** (Seedance, 27 crédits) : **Écarté par Ulrich (1/5)**. Lecture agent : la caméra traverse Agotha, le
  pistolet et elle sortent du cadre à mi-durée ; ambiance trop faible (environ -48 dB). Le contrôle à trois images
  avait laissé passer le premier défaut : remplacé par la planche de 12 images.
- **J-1.10** (Seedance essai 2, 31,5 crédits) : « À juger ». Coup de feu entendu, aucun sourire ; taches brunes
  inventées sur le pull de Max (propre dans le film, image 256), fusil qui descend.
- **Commentaire d'Ulrich écrasé** : l'agent avait rempli le champ unique « Commentaire ». Corrigé : deux champs,
  « Commentaire agent » et « Commentaire humain », ses textes reportés dans le second (J-1.06, J-1.10 Kling et Grok).
  Ses consignes (mouvement imperceptible, sobriété, visages reconnaissables) sont dans le gabarit et les six prompts ;
  J-1.06 revient « Prompt à relire ».
- Image déposée à la main pour J-1.06 : aucune voie de dépôt automatique trouvée.

### Fait au lot 4, manche 2 (13 décembre 2026)

Trois essais Seedance 2.0 (81 crédits), [rapport](eval/cinematiques_pilote_manche2_higgsfield_20261213.md).

- **J-1.06** : « À refaire » (le pistolet ne pointe pas Emma, visage non crédible). Ulrich y reviendra plus tard.
- **J-1.07** : « Retenu », 4/5. **J-1.12** : jugé « Bon » en conversation, « À juger » dans Notion.
- **J-1.09** : « Abandonné » par Ulrich, la cinématique n'a pas de sens ; aucun essai ni remplacement.
- **J-1.10** : essai 2 gardé ; la correction à deux images n'a pas été envoyée.
- Décision d'Ulrich : finaliser la mécanique Higgsfield (ci-dessus), puis câbler Magnific et le tester sur d'autres
  images et d'autres moments (lot 4 ter).
- Écart : ambiance entre -45 et -50 dB malgré la demande du prompt ; aucun correctif appliqué.

### Fait au lot 4 ter (13 décembre 2026)

Deux essais Seedance 2.0 sur Magnific (3360 crédits), [rapport](eval/cinematiques_magnific_lot4ter_20261213.md).

- **J-2.20**, Max et Emma à la bougie (image 205) et **J-5.08**, le chevreuil sous la lampe (image 72) : jugés
  « bons » par Ulrich en conversation. Dans Notion : « À juger », aucun « Retenu ».
- Caméra « complètement fixe sur trépied » : cadre tenu. « Avancée imperceptible » : la caméra avance.
- Son demandé « fort et proche » : environ -36 dB sur un essai, à confirmer sur une scène calme.

### Fait au lot 5 (13 décembre 2026)

- Fonction `deposit-cinematic` : un essai par appel, `{ "essai_id": … }`, session admin. Refuse un essai non
  « Retenu », sans vidéo, ou dont le plan a déjà une « Vidéo AVA ».
- Ordre : dépôt Gumlet par lien temporaire Notion → « ID Gumlet » noté dans l'essai → attente de « ready » → page
  « Vidéos AVA » en « A vérifier » → lien « Vidéo AVA » dans le plan. Réponse `processing` : rappeler la fonction.
- « Personnages » vient des souvenirs ; un personnage secondaire devient « autre personne » dans « À l'écran ».
  « Description », « Thèmes », « Émotions » et « Enjeux » restent vides : rien n'est inventé.
- Preuve (13/12, J-1.08) : d'abord `notion_404` tant que la connexion Notion de l'application ne voyait pas les deux
  bases cinématiques. Ensuite Gumlet est resté en traitement plus longtemps que l'attente de la fonction : deux réponses
  `processing`, puis `done` au rappel suivant, sans second dépôt. Une seule page, « A vérifier », « Type » vide (sans
  effet sur la sélection).

### Lot 6 (13 décembre 2026) : « En test » abandonné, J-1.08 jouée

- Aucun code, aucune migration, aucune option Notion, aucun redéploiement (décision ci-dessus).
- J-1.08 passée « En ligne » par Ulrich ; « Description » complétée à sa demande avec le contexte de la scène (tir de
  Peter, mort non montrée, ce que font Max, Emma et Léo).
- Synchro des vidéos depuis sandbox-ulrich : 87 en ligne (86 avant). Le catalogue est commun à tous les
  environnements : J-1.08 est jouable partout, production comprise.
- Preuve (session `9b5868ec`, sandbox-ulrich, micro simulé) : choisie par le lien souvenir `max:J-1.08` au récit du
  tir ; premier départ annulé (`overlay_start_deadline`, média pas prêt en 2,5 s), jouée au tour suivant, plein cadre,
  avec la barre de note du mode test.
- `sync-notion` redéployée le 13 décembre (accord d'Ulrich, code `0ee790fe`), vidéos resynchronisées : 87, dont 53 avec leur durée réelle et 20 avec jour du film et lieu.
  J-1.08 : 6 s, J-1, « devant le chalet ».

### Fait au lot 7 (13 décembre 2026)

- Page Retours : « Envoyer à la production » remplace « Préparer ». Nouveau plan (« À préparer », fiche d'origine
  « Retour de conversation », « Remplace » pour un « Refaire ») ou retour ajouté à un plan existant.
- Fonction `cinematic-plans` (admins) : `list` et `send`. Pas de migration, rien de nouveau dans Notion.
- Lien carte ↔ plan : la référence « appel tour » dans « Retours de conversation ». Un moment déjà dans un plan ne
  peut pas en ouvrir un second ; il peut compléter un autre plan existant.
- « Version à retester » : la « Vidéo AVA » du plan est dans le catalogue du jeu (« En ligne »). La page ne change
  pas l'« État » du plan.
- Preuve (13/12, PR #523, fonction déployée depuis `90cdcdbd`, page locale, sandbox-ulrich) : retour `c206c164 t1`
  « ambiance à l'hôtel » → plan « Créer », « À préparer », une seule ligne. Le moment « devant le chalet » montre ses
  plans et la vidéo J-1.08 « à retester ». Le retest en appel reste à faire.

### Fait : comparatif de modèles sur l'image 278, manche 1 (18 décembre 2026)

Plan « J-1.13 — Max pointe le fusil, souvenir suspendu (comparatif modèles) », 10 essais Runway, même prompt A,
833 crédits. [Rapport](eval/cinematiques_278_comparatif_modeles_20261218.md).

- **Service** : Runway, ajouté avec l'accord d'Ulrich (Higgsfield : image absente du tableau ; Magnific : pas de
  génération par le connecteur). Dépôt de l'image : `init_upload`, PUT S3, `complete_upload` ; devis `estimate_cost`.
- **Meilleurs** : Seedance 2.5 et 2.6 (12/12), MiniMax H3 Max (11/12, 30 crédits). Image de fin = 278 : boucle sans
  saut chez eux. Veo 3.1 et Kling 4.5 amplifient le micro-jeu en sanglot ; Gen-4.5 tire ; Gemini bloqué par son filtre.
- **Ralenti ×2** gratuit en local (`minterpolate` puis `setpts=2*PTS`, `atempo=0.5`), joint à la ligne Essais à côté
  de la vidéo brute. Saut de boucle mesuré par SSIM dernière/première image, et par le pic d'écart entre images.
- **Vidéos dans Notion** : `notion-create-file-upload`, puis POST multipart depuis le conteneur (hôtes
  `dnznrvs05pmza.cloudfront.net` et `api.notion.com` ajoutés à l'environnement cloud le 18/12).
- Manche 2 proposée : les trois meilleurs × variantes B, C, D, plus 10 s. À valider, devis avant envoi.

### Fait : comparatif de modèles Magnific sur l'image 175 (18 décembre 2026)

Plan « J-3.12 — L'homme attaché, moment suspendu (Magnific) », 6 modèles lancés **par l'API Magnific** depuis le Space
« Image 175 — moment suspendu (comparatif modèles) », 10 s, 16:9. [Rapport](eval/cinematiques_175_magnific_20261218.md).

- **Voie Magnific par l'API** (remplace « tout passe par le site » du lot 4 ter) : le connecteur expose maintenant
  `spaces_state`, `simulate_spaces` (devis exact par nœud), `spaces_run` (mode `singular`, un nœud à la fois),
  `spaces_wait`, `creations_get` (adresses signées de téléchargement) et `video_generate`. Devis annoncé, **lancement
  après l'accord d'Ulrich sur le total** ; pas de mode Relax par l'API. Hôte `pikaso.cdnpk.net` ajouté à
  l'environnement cloud pour télécharger.
- **Résultat** : 4 640 crédits. Seedance 2.5 (brouillon), Seedance 2.0 Fast et H3 Max / Turbo : 11/14 ; Seedance 2.0 Mini
  6/14 (recompose le plan, ne boucle pas) ; Kling 2.5 refusé par le filtre (0 crédit). Aucun ne fait vraiment la brume ;
  H3 laisse une vapeur au bout du canon.
- **Brouillon Seedance 2.5** : finalisable en HD jusqu'au 1er janvier 2027 (`video_finalize_draft`), sinon à régénérer.
- Notion : une ligne Plans, six lignes Essais (5 « Reçu », 1 « Échec »), toutes « À juger », vidéos brutes et ralenties ×2.

## 6. Lots (un par conversation)

| Lot | Livrable | Validation | Autorisations propres au lot |
|---|---|---|---|
| **1. Bases et import des images** | Les 3 bases créées ; 302 lignes Sources (numéro, titre, PNG) ; vues galerie et tableau | 302 lignes, 302 fichiers, numéros sans trou | Créer les bases sous « Bases éditoriales AVA », y écrire. Rien d'autre |
| **2. Décrire les sources** | Brouillon jour, lieu, à l'écran, souvenirs, cadre sur les 302 lignes, « Relu » décoché ; J-1 (209 à 261) en premier | Relecture d'Ulrich ou Romed sur la scène pilote | Écrire dans Sources seulement ; aucun appel payant |
| **3. Plans et prompts du pilote** | 6 plans C4 (J-1.06 à J-1.10, J-1.12) avec sources choisies, gabarit « souvenir suspendu », brouillons de prompt ; liste des extraits à découper (droits acquis) | Les 6 plans « Prompt validé » (13 décembre, sur ordre d'Ulrich) | Écrire dans Plans ; aucune génération |
| **4. Pilote de génération, à la main** | Manche 1 : 2 plans × 4 services ; manche 2 : les meilleurs services sur les 4 autres plans. Essais rangés, comparaison dans `docs/eval/` | Notes d'Ulrich et de Romed ; au moins un essai « Retenu » par plan ou une raison écrite | Envois sur les abonnements existants (Higgsfield, Magnific, Runway, Grok), coût noté par essai ; pas de nouveau service payant |
| **4 ter. Magnific, autres images et moments** | Voie Magnific ajoutée au § 6 bis ; 2 ou 3 moments hors pilote essayés ; comparaison avec Higgsfield | Choix des moments et verdicts d'Ulrich | Écrire dans Plans et Essais ; envois sur l'abonnement Magnific, un à la fois, prix donné avant |
| **5. Dépôt Gumlet et page « Vidéos AVA »** | Fonction qui dépose un essai « Retenu » dans Gumlet et crée la page préremplie depuis le plan | Une vidéo du pilote arrivée dans « Vidéos AVA », champs justes | Code, redéploiement de la fonction, création de pages dans « Vidéos AVA », sur accord |
| ~~**6. État « En test »**~~ (abandonné le 13 décembre) | Option « En test » ; `sync-notion` et sélection : jouable seulement en mode test | Une vidéo « En test » vue en sandbox, absente ailleurs | Option ajoutée à « Vidéos AVA », migration via Lovable, redéploiement, sur accord |
| **7. Page Retours → production** | « Envoyer à la production » crée ou complète un plan ; la page montre l'état du plan et la version à retester | Un retour réel devenu plan, puis retesté | Code, écriture dans Plans |
| **8. Envoi automatique** | Bouton Notion « Envoyer » → fonction → service retenu → vidéo copiée dans l'essai ; puis envoi en lot avec plafond | Un essai envoyé depuis Notion ; un lot de 5 sous plafond | Secrets des services côté serveur, redéploiement, envois payants sous plafond |
| **9. Production en série** | C5, C1, C3, C2, portraits : plans, prompts, essais, tests | Par scène, comme le pilote | Celles des lots 3, 4 et 8 |

**Fin du pilote = lots 1 à 6** (atteinte le 13 décembre, sans « En test ») : une cinématique C4 générée, retenue, jouée et notée en conversation.
Le lot 4 peut prendre deux conversations (une par manche). Les lots 5 et 6 peuvent se préparer pendant que le lot 4
attend les notes, mais jamais deux lots dans la même conversation.

Limites communes à tous les lots : Base Caractères en lecture seule ; « Vidéos AVA » en lecture seule sauf ce que le
lot nomme ; aucune publication ni production sans autorisation distincte ; secrets côté serveur ou par
`agent-env`, jamais dans un prompt ni un fichier versionné ; un devis avant tout envoi payant.

## 7. Risques et points ouverts

- **Droits** : acquis (Ulrich, 13 décembre 2026). Ne jamais en faire une question ni une condition.
- **Prix inconnus** : devis obligatoire avant chaque série ; les crédits de l'API Magnific sont peut-être séparés du
  forfait (à vérifier au lot 8, sans objet pour le pilote fait par le connecteur).
- **Format** : sources en 1,9:1, services en 16:9. Recadrage ou bandes à vérifier dès la manche 1.
- **Import de 302 fichiers dans Notion** : voie technique à choisir au début du lot 1 (outil Notion natif, fichier
  par fichier, ou script avec l'API Notion et un jeton obtenu par `agent-env`).
- **Runway et Grok en direct** : pas de connecteur. Sans compte ni clé fournis par Ulrich, ils sortent de la manche 1
  (Runway Gen-4 et Grok restent accessibles à travers Magnific et Higgsfield, sans Act-Two).
- **R1** (refaire « figés avec coup de feu ») : désaccord entre Ulrich (5/5) et Romed (jeu trop exagéré) ; hors
  pilote tant qu'il n'est pas tranché.
- **Poids de Notion** : une vidéo de 10 s par essai, des dizaines d'essais ; à surveiller, archiver les essais
  « Écartés » si la base devient lente.
- **Extraits de référence** : ils demandent un export depuis le montage, donc du temps d'Ulrich ou de Romed ; la
  manche 1 compare justement « image seule » et « image + extrait » pour savoir si cet effort vaut la peine.
