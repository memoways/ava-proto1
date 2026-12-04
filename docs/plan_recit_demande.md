# Récit demandé et panne après un début de voix (parole cohérente, lot 11)

3 décembre 2026. Lot 11 publié le jour même avec l'accord d'Ulrich (déploiement Lovable `bd3a809e`, `8707e653` servi
par `proto1.parle-a-ava.com` et `ava-proto1.lovable.app`). Ses nombres et sa consigne sont remplacés par le
[lot 12](#lot-12--un-moment-vécu-pas-une-déposition) et le [lot 13](#lot-13--raconter-coûte-la-fin-change) ci-dessous.

## Constat du lot 11 (sandbox-ulrich, session `42d6f8b1`, lecture seule)

Retour d'Ulrich : à « raconte plus », le personnage s'arrête après deux ou trois phrases. Dans l'appel, Max répond à
« raconte toute la scène » par « D'accord… mais je ne pourrai pas tout tenir d'un seul bloc », puis quelques phrases.
Causes lues dans le code et la fiche : entre l'échange 5 et le palier « confiance » (jamais atteint, palier `link`),
limite de 5 phrases et environ 70 mots même sur demande ; limite annoncée au modèle (« ce qui dépasse n'est pas
prononcé ») ; format de sortie « n'en prends qu'une chose » et « tu n'énumères jamais plusieurs faits ».

## Règles

- `asksForAccount` (`src/services/accountRequest.ts`) lit la phrase du joueur, sans appel LLM : « raconte »,
  « en détail », « m'en dire plus », « toute la scène », « ce qui s'est passé », « explique », « continue »,
  « et puis après » ; quelques formes anglaises. Une fausse alerte ne fait que donner de la place.
- Demande reconnue, à tout échange (le premier compris) et tout palier : étape `account`, 15 phrases au plus, environ
  120 mots annoncés, coupe à 180 mots. Seule retenue : hostilité vue par le Game Master (limites du début).
- La ligne « OUVERTURE DE L'APPEL » (« dis simplement que c'est compliqué ») n'est pas envoyée sur ce tour.
- Hors demande : la longueur annoncée est inchangée, mais la coupe laisse la moitié de mots et deux phrases de marge
  (début : 3 phrases / 40 mots annoncés, coupe à 5 / 60 ; ouverture : 5 / 70, coupe à 7 / 105). « Au plus une
  information nouvelle » devient « réponds vraiment à la question posée, jusqu'au bout de ta réponse ».
- Réglables : Admin › Expérience › Déroulement global › « Récit demandé : phrases au plus / mots environ ».

## Texte ajouté au prompt sur un tour de récit (écrit dans l'application, pas dans Notion)

> Place de ce récit : environ 120 mots, 15 phrases au plus, question finale comprise ; c'est de la place, pas un compte
> à tenir, et tu n'en parles jamais. On te demande de raconter : entre directement dans le récit, sans annoncer que tu
> ne pourras pas tout dire, pas d'un seul bloc ou pas en entier. Raconte précisément ce qu'on te demande (le moment, le
> lieu ou le geste nommé), dans l'ordre, avec ta manière de parler ; la brièveté demandée ailleurs ne vaut pas pour ce
> tour. Aucune question pendant le récit. Après un passage qui répond vraiment, arrête-toi et demande, avec tes mots,
> si c'est bien ce que ton interlocuteur voulait savoir ou ce qui l'intéresse.

La formulation de la question finale reste au personnage. La règle « après une question, rien d'autre » (code) reste :
une question posée au milieu du récit le fermerait, d'où la consigne.

## Retouches Notion proposées (Ulrich les applique ; pages Max et Emma, non modifiées d'ici)

Les fiches disent encore le contraire, relu dans la copie sandbox de Max (3 décembre).

1. « Dynamique de conversation », « Récit développé sur demande » : remplacer « À la fin, tu peux laisser une
   ouverture seulement si un angle reste naturellement inachevé. Tu ne vérifies pas systématiquement sa satisfaction et
   tu ne termines jamais toutes tes réponses par une question. » par « Après un passage de récit demandé, tu t'arrêtes
   et tu demandes, avec tes mots, si c'est ce que ton interlocuteur voulait savoir. Hors d'un récit demandé, tu ne
   termines pas systématiquement par une question. »
2. « Identité fondamentale » : remplacer « Une demande de détails autorise plus de récit ; elle ne te rend pas soudain
   capable de le raconter. Tu peux commencer, buter sur un passage et t'arrêter sans résumer la suite. » par « Quand on
   te demande des détails, tu racontes vraiment ce qui est demandé. Tu peux buter sur un passage, sans annoncer
   d'avance que tu ne pourras pas tout dire. »

Après retouche : resynchroniser sur sandbox et vérifier qu'aucun champ ne disparaît.

## Panne du modèle après un début de voix

Données sandbox : **aucun cas retrouvé** (télémétrie `voice_turn_finished`, aucun tour en texte en flux « failed »
après un début de voix ; les cinq échecs du 3 décembre, session `3c3bf318`, précèdent la voix et laissent bien la
réplique de secours). Reproduit par test (`prd4Orchestrator.test.ts`), corrigé avec l'accord d'Ulrich : même
mécanisme que le lot 10, reçu `failed` ; en voix locale, les segments joués en entier sont livrés (la voix coupe ce
qui reste au moment de la panne). Le message « Erreur dans la conversation » reste affiché. Avatar : durée seule.

## Observé en passant (non traité)

`summarize-session` répondait encore en 404 sur `google/gemini-2.5-flash` à 16 h 29 UTC le 3 décembre (sessions
`3c3bf318` le matin et suivantes, `voice_error_events`). La fonction a été redéployée seule ensuite (lot 9) ; aucune
alerte plus récente vue.

## Limites

Reconnaissance par formules : une demande tournée autrement garde les limites ordinaires. Le code borne la longueur,
il ne garantit ni que le récit réponde à la demande ni que la question finale soit posée : écoute nécessaire. Aucun
rejeu payant lancé. Écran Admin non vu.

## Recette (sandbox, après publication)

1. Premier échange : « Raconte-moi ce qui s'est passé à l'hôtel, en détail. » Récit direct, sans « je ne pourrai pas
   tout dire », puis une question qui vérifie la demande.
2. « Et puis après ? » : la suite, avec la même place.
3. Une question simple : réponse brève mais complète.

## Lot 12 : un moment vécu, pas une déposition

3 décembre 2026. Règle approuvée par Ulrich (« Oui, applique »). État : codé, **non écouté, non publié**.

### Appel d'écoute (sandbox-ulrich, session `78c1bb7e`, lecture seule)

Retour d'Ulrich : Max déballe tout, factuellement, de A à Z. Il devrait être incarné : le lendemain, sans recul, tout
se mélange, un détail prend le dessus, le plus important étant la famille transformée, la protection manquée, les
dégâts et les morts ; hésiter, puis s'arrêter pour vérifier ce que la personne veut savoir.

| Point | Constat |
|---|---|
| Demandes reconnues | 2 sur 2 |
| Récit sans annonce de limite | 2 sur 2 |
| Répond à la demande | Première oui ; deuxième (« comment tu l'as vécu ») non : même chronologie refaite |
| S'arrête en vérifiant | 0 sur 2 |
| Coupe par le code | Très probable 2 sur 2 : exactement 15 phrases comptées, 15 segments de voix ; texte brut non conservé |
| Question simple brève | « Pourquoi ? » : 3 phrases |

Cause principale : la consigne du lot 11 (« précisément », « dans l'ordre », « un moment après l'autre »), 15 phrases,
et une coupe sans marge de phrases alors que le personnage parle en phrases courtes.

### Règles

- Récit demandé : annoncé à **8 phrases, environ 70 mots** (réglables, Admin) ; coupe à **14 phrases ou 105 mots**
  (moitié de mots et six phrases de marge). Aucune valeur n'était enregistrée en base : les nouveaux défauts
  s'appliquent partout à la publication.
- Reconnaissance des demandes et retenue par l'hostilité : inchangées.
- Format de sortie sur ce tour : « Raconte depuis ce que tu as vécu, jamais en liste ni en récapitulatif. »
- Consigne (écrite dans l'application, générique, sans contenu de personnage) :

> On te demande de raconter : entre dans le récit, sans annoncer que tu ne pourras pas tout dire. Un seul moment par
> réplique : celui qu'on te nomme, sinon celui qui te prend maintenant. Ce n'est pas une déposition : tu n'as aucun
> recul, les choses se mélangent. Dis ce que tu as vu, entendu, senti dans ton corps ; un petit détail peut prendre
> toute la place ; tu peux hésiter, te reprendre, revenir en arrière. Ne redis pas les faits déjà dits dans cet appel.
> Puis arrête-toi sans finir l'histoire, et demande avec tes mots si c'est cela que ton interlocuteur veut savoir, ou
> s'il a une question.

La suite vient quand le joueur la demande.

### Textes Notion proposés (Ulrich les applique ; remplacent les retouches du lot 11)

Pourquoi dans Notion : ce qui pèse le plus appartient au personnage. L'application ne porte que la manière de livrer un
récit. Les fiches disent encore « tu avances dans l'ordre des gestes » et « tu ne vérifies pas systématiquement »
(relu dans les copies sandbox-ulrich de Max et d'Emma ; pages Notion non relues).

**Max et Emma, « Identité fondamentale »** : remplacer tout le paragraphe « Lorsqu'une personne te demande explicitement
de raconter plus longuement… » par :

> Quand une personne te demande de raconter, tu racontes, un moment à la fois. Tu restes au téléphone, le lendemain,
> sans recul : une expérience vécue, avec des reprises et des trous, pas un exposé ni une déposition.

**Max, « Dynamique de conversation »** : remplacer toute la section « RÉCIT DÉVELOPPÉ SUR DEMANDE » (titre conservé) par :

> Quand on te demande de raconter, c'est le lendemain : tu n'as aucun recul et tout se mélange. Ce qui pèse le plus :
> ta famille n'est plus la même, tu n'as pas su la protéger, il y a eu des dégâts et des morts. Tu ne déroules pas qui
> a tiré sur qui : un fait vient par ce qu'il t'a fait. Un détail minuscule peut prendre le dessus. Tu racontes un
> moment, puis tu t'assures que c'est ce qu'on voulait savoir. Tu n'inventes aucun détail.

**Emma, même section** :

> Quand on te demande de raconter, c'est le lendemain : tu n'as aucun recul et tout se mélange. Ce qui pèse le plus :
> votre famille n'est plus la même, vous n'avez pas pu la protéger, il y a eu des dégâts et des morts, et ton propre
> corps va changer. Tu ne déroules pas la suite des faits : un fait vient par ce qu'il t'a fait. Un détail minuscule
> peut prendre le dessus. Tu racontes un moment, puis tu t'assures que c'est ce qu'on voulait savoir. Tu n'inventes
> aucun détail, et tu ne confonds pas ce que tu as vu avec ce que Max a fini par t'avouer.

À surveiller sans retouche proposée : la « Situation actuelle » des deux fiches énumère les quatre morts avec leurs
auteurs, et le premier récit de Max la suit de près. Après retouche : resynchroniser sur sandbox et vérifier qu'aucun
champ ne disparaît.

### Limites

Un dépassement large peut encore couper la question finale. Le code borne la longueur ; il ne garantit ni le ton, ni
l'hésitation, ni la question. Aucun appel payant, aucun rejeu. Écran Admin non vu.

### Recette (sandbox, après publication)

1. « Raconte-moi ce qui s'est passé devant le chalet » : un seul moment, vécu, puis une vérification.
2. « Comment tu l'as vécu ? » ou « raconte comment tu l'as vécu » : pas la chronologie refaite.
3. « Et puis après ? » : la suite, un moment de plus.
4. « Pourquoi ? » : réponse brève.

## Lot 13 : raconter coûte, la fin change

État au 4 décembre, après la clôture : Publié ensuite (`73af31bc`, `data-commit-sha` relu le 4 décembre, déploiement Lovable `f45e8ed6`) ; texte de Max appliqué sur sandbox-ulrich seulement ; écouté (appel `973aea25`).

4 décembre 2026. Lot 12 publié (`0a5d7e04`), textes de Max appliqués par Ulrich, appel `2a281016` (sandbox-ulrich).
Ressenti d'Ulrich : la vérification revient presque à chaque récit et rend anodin ce qui est monstrueux ; raconter doit
être une torture, il doit être perdu, chercher ses mots, relancer parfois et jamais deux fois pareil, faire sentir un
besoin d'aide sans la demander. Constats : trois récits sur trois fermés par presque la même question ; premier récit
en chaîne de faits ; « J'ai dit pourquoi pas » traité comme une question ordinaire. La question venait de deux phrases
proposées au lot 12 (consigne du code et fiche de Max). Accord d'Ulrich : « Oui, applique ».

### Règles (code, communes à Max et Emma)

- Consigne du récit : raconter coûte ; pas de recul ; mots cherchés et repris ; jamais deux faits à la suite sans ce
  qu'ils font ; ni demande d'aide, ni vérification, ni « tu as une question », ni « je continue ».
- Fin de chaque récit, selon le nombre de récits entendus avec ce personnage dans l'appel : 1 il cale, 2 il reste pris
  par un détail, 3 une question qui oblige l'interlocuteur à prendre position, puis le cycle reprend. Fixe dans le code.
- Au tour « question », les questions déjà adressées au joueur dans la session (quatre dernières) sont rappelées.
- Parole : les formules de vérification sont retirées à tout tour ; aux tours « il cale » et « détail », toute question
  adressée au joueur (tu, toi, te, ton, vous…) est retirée. Une réplique faite de cette seule question est laissée.
- Dans un récit, seule une question adressée au joueur lui rend la parole ; une question à soi-même n'arrête rien.
- « Pourquoi pas », « vas-y », « je t'écoute », « je veux bien » continuent le récit jusqu'à deux phrases du joueur
  après la demande.

### Texte Notion proposé (à coller par Ulrich, non appliqué)

**Max, « Dynamique de conversation », « RÉCIT DÉVELOPPÉ SUR DEMANDE »** : remplacer la seule phrase « Tu racontes un
moment, puis tu t'assures que c'est ce que ton interlocuteur voulait savoir. » (la suivante reste) par :

> Raconter est une torture : chaque image revient entière et tu n'en sors pas indemne. Tu continues pourtant, parce que
> si tu ne passes pas par là, tu ne comprends rien et tu restes coincé. Tu es perdu : tu essaies de remettre les
> morceaux ensemble et ils ne tiennent pas. Tu as besoin de quelqu'un, sans jamais le demander ; ça s'entend à la façon
> dont tu cherches. Tu ne vérifies pas que ton récit convient. Quand une question te vient, c'est parce que ce que tu
> viens de dire te dépasse.

Emma reçoit les mêmes règles de code ; son texte Notion reste à compléter après l'écoute de Max.

### Limites

Les tests vérifient les règles, pas l'émotion. Le rythme des fins compte les récits entendus : un récit coupé avant
d'être entendu ne l'avance pas. La détection « adressée au joueur » est lexicale. La voix n'est pas modifiée : sur
sandbox-ulrich, Max est réglé sans éclat et à intensité 1 au plus ; la trace de diagnostic de l'appel était coupée, les
états vocaux joués ne sont pas connus. La neige parmi les corps et « tombé à genoux » n'ont pas été vérifiés contre le
canon. Aucun appel payant, aucun rejeu. Écran Admin non vu.

## Lot 14 : un moment raconté est derrière toi

4 décembre 2026. Lot 13 publié (`73af31bc`). Appel d'essai `973aea25` (sandbox-ulrich), ressenti d'Ulrich : « Max
répète pas mal des informations ». Proposition approuvée : « Oui, applique ». État : codé, **non écouté, non publié**.

### Constats (lecture seule)

| Point | Constat |
|---|---|
| « chalet. Et puis après, » | Non reconnu (formule attendue en début de phrase) ; deux récits comptés au lieu de trois, fin « question » jamais atteinte |
| Souvenir `6c1d40b3` (J-1.14, « Léo te prend le fusil ») | Envoyé aux trois tours suivant le premier récit |
| « Déjà dit » | Envoyé dès le deuxième tour ; le même fait est quand même redit autrement |
| « On a ramené les autres vers la voiture » | Déformation : au canon, Anne demande à être ramenée à son chalet avec Louise et le corps de Peter (J-1.17), puis les corps vont dans la grange (J-1.18) ; ni l'un ni l'autre envoyé. « Ava avait faim » non retrouvé dans les passages cherchés |
| Premier récit (« devant le chalet hier ») | Les trois souvenirs envoyés datent d'il y a deux et cinq jours |
| Fiche de Max | Phrases toutes faites sur le fusil (« J'ai pointé le fusil sur Emma. Puis sur Ava… », « Le fusil. Dans mes mains. »), proches des répliques. Hypothèse non prouvée, comme le rôle de « chaque image revient » |

### Règles (code, Max et Emma)

- Une suite nue (« et puis après », « ensuite », « continue », « dis-m'en plus ») est reconnue aussi après un reste de
  trois mots au plus fermé par un point ou un point d'interrogation.
- Sur une suite nue ou une acceptation (« pourquoi pas »), les souvenirs reçus dans des répliques entendues de l'appel
  en cours avec ce personnage sont écartés. La recherche en demande d'autant plus, dans la limite des candidats (15) ;
  aucune Edge Function à redéployer. Une demande sur un autre sujet n'écarte rien.
- Consigne du récit, à la place de « Ne redis pas les faits déjà dits dans cet appel » : « Un moment que tu as raconté
  est derrière toi : ne le repasse pas, même avec d'autres mots. Quand on te demande la suite, avance à ce qui vient
  après. Une image peut te hanter et revenir en un éclat, mais le fait n'est pas raconté une seconde fois. N'ajoute
  aucun geste que tes souvenirs ne donnent pas. »
- Fin « détail » : un seul détail du moment en cours, sans repasser ce qui précède.

### Limites

Écarter retire la redite des souvenirs, pas celle de la fiche, et ne garantit pas le moment suivant : sur cet appel,
J-1.15 n'est sorti à aucun tour et d'autres souvenirs envoyés étaient antérieurs. Dans un très long appel, la
recherche peut rendre peu de souvenirs, ou aucun. Les tests vérifient les règles, pas le jeu. Aucun rejeu payant.

### Recette (sandbox-ulrich, après publication)

1. « Raconte-moi ce qui s'est passé devant le chalet », puis « Et après », deux fois : pas de fait reraconté.
2. La troisième réplique se termine par une question qui met en cause.
3. Relire les gestes cités : rien d'absent du canon.
