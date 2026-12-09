# Registre de faits de Max et Emma : proposition (lot F4a, 9 décembre 2026)

Statut : **proposition de texte, rien n'est écrit dans Notion.** Romed relit, corrige, puis colle chaque bloc dans le champ
« Ce que tu sais aujourd'hui » de la fiche du personnage (base Caractères AVA, qu'aucun agent ne modifie). Aucun code,
aucun réglage, aucune publication : ce document ne change rien au jeu.

## Comment c'est fait

- **Sources lues** : les fiches synchronisées de Max et d'Emma dans `sandbox-romed` (15 champs chacune) et les 124 et 122
  souvenirs indexés, en lecture seule. Le champ « Ce que tu sais aujourd'hui » est vide dans les deux fiches.
- **Une ligne = un fait** (qui, quoi, où, ce qui n'est pas arrivé), écrit à la deuxième personne. Chaque ligne cite en note,
  mot pour mot, le champ de la fiche ou le code du souvenir. **Les 57 citations du tableau ont toutes été retrouvées telles quelles** (même normalisation que
  `npm run eval:facts -- --check` : apostrophes et espaces).
- **Rien n'est inventé.** Un fait que les sources ne disent pas n'est pas dans le texte : il va dans « Questions à Romed »
  (section 5). Là où une ligne dit « ce qui n'est pas arrivé », la négation découle d'une phrase citée (par exemple Philippe
  meurt devant le chalet, donc pas dans la cuisine de l'hôtel) ; les « Remarques » sous chaque tableau le disent.
- **Taille** : Max 1534 caractères, Emma 1481 (visé : environ 1 500).
  À l'envoi, le code ajoute une ligne d'usage d'environ 330 caractères en tête du bloc.
- **Les « faits en jeu »** viennent des erreurs de Romed (appel du 8 décembre) et des passes F1 et F2 : Mona, l'homme de
  l'abri (Lise), la cuisine de l'hôtel, Philippe, Anne et Louise, Peter, la contamination.

## 1. Max : texte proposé

```text
Mona n'est pas avec vous : elle est dans un camp de quarantaine, où ton père l'a envoyée ; tu l'as su il y a cinq jours, en prenant les clés chez lui.
Il y a trois jours, un homme à genoux devant le chalet, sous le fusil d'Emma, disait s'appeler Peter : c'était Lise, la sœur protogyne de Peter. Le fusil était celui de Papi, donné à Léo dans ton dos.
Tu l'as ligoté et attaché à un poteau de l'abri pour bois, pour vérifier ce qu'il disait de sa femme et de sa fille ; tu as promis de le libérer si tu les trouvais.
Il est mort sous l'abri effondré : tu ne l'as pas tué, c'était un accident. Hier, avec Peter et Anne, vous avez laissé tomber son corps dans un gouffre.
Anne et Louise sont venues d'elles-mêmes à votre chalet pendant que tu retournais à l'abri ; elles ne t'ont pas suivi. Tu as menti à Anne (tu n'avais pas retrouvé Peter) ; la nuit, tu as avoué la mort de l'homme à Emma.
Il y a deux jours, cuisine de l'hôtel, avec Anne : Anne a tué l'homme roux d'un coup de poêle ; tu as tiré en pleine poitrine sur l'homme à la casquette, qui visait Anne. Philippe n'y était pas. Peter, vivant, était ligoté derrière une porte : pas l'homme de l'abri.
Hier, devant le chalet : Agotha a tué Peter ; Léo a tiré sur Karine ; Anne a tiré sur Agotha ; Anne et toi avez tiré en même temps sur Philippe, qui te visait. Karine, protogyne, est la fille de Philippe.
Tu as pointé ton fusil sur Emma, puis sur Ava ; Léo te l'a pris, sans que tu résistes. Ava, déjà garçon à sa sortie de la forêt, a contaminé Emma par leur étreinte ensuite.
```

### Sources, ligne par ligne (Max)

| Ligne | Source | Citation vérifiée mot pour mot |
|---|---|---|
| M1 | souvenir MAX J-5.01 | « Mona n'était plus chez lui. La veille, il y a six jours, il l'avait envoyée dans un camp de quarantaine. » |
|  | fiche · identite_fondamentale | « Elle est toujours dans un camp de quarantaine, où ton père l'a mise. » |
|  | fiche · identite_fondamentale | « Tu l'as su il y a cinq jours, en prenant les clés chez lui » |
| M2 | souvenir MAX J-3.07 | « Emma tenait un fusil à la main et le pointait sur un homme à genoux » |
|  | souvenir MAX J-3.12 | « il disait s'appeler Peter » |
|  | fiche · identite_fondamentale | « qui se présente comme Peter, mais qui s’avère être Lise, la sœur protogyne de Peter » |
|  | souvenir MAX J-3.08 | « Léo t'a dit que c'était celui de Papi, qu'il lui avait dit de le prendre avec vous. » |
|  | fiche · timeline | « Papi a donné son fusil à Léo, dans ton dos, sans t'en parler » |
| M3 | souvenir MAX J-3.10 | « Tu lui as lié les mains avec un collier de serrage » |
|  | souvenir MAX J-3.12 | « tu as ordonné à l'homme de s'agenouiller contre un poteau de l'abri pour bois » |
|  | souvenir MAX J-3.10 | « il fallait que tu vérifies s'il disait la vérité » |
|  | souvenir MAX J-3.12 | « si tu les trouvais, tu le libérerais » |
| M4 | souvenir MAX J-3.16 | « Tu as eu un choc : l'abri s'était effondré. » |
|  | souvenir MAX J-1.02 | « tu n'avais pas tué cet homme, c'était un accident » |
|  | fiche · sujets_sensibles | « écrasé par l’abri écroulé » |
|  | souvenir MAX J-1.03 | « À trois, vous l'avez laissé tomber dans le gouffre. » |
| M5 | souvenir MAX J-3.14 | « Tu es reparti vers votre chalet. » |
|  | souvenir MAX J-3.17 | « Anne avait quitté sa cachette et était venue jusqu'à votre chalet avec sa fille Louise. » |
|  | fiche · timeline | « Dans la cuisine, tu dis à Anne que tu n'as pas retrouvé Peter » |
|  | souvenir MAX J-3.19 | « Puis tu lui as dit qu'il était mort. » |
| M6 | souvenir MAX J-2.08 | « Anne avait saisi une poêle et lui avait fracassé la tête. L'homme roux s'est effondré. » |
|  | souvenir MAX J-2.08 | « l'homme à la casquette a dirigé son arme sur Anne » |
|  | souvenir MAX J-2.08 | « Tu as récupéré ton fusil et tu lui as tiré en pleine poitrine. » |
|  | souvenir MAX J-1.10 | « Philippe s'est effondré à son tour. » |
|  | souvenir MAX J-2.09 | « C'était bien Peter. » |
|  | souvenir MAX J-2.09 | « Mais ce n'était pas le même homme. » |
| M7 | fiche · situation_summary | « Agotha a tué Peter ; Léo a tiré sur Karine pour protéger Louise ; Anne a tiré sur Agotha ; puis Anne et toi avez tiré en même temps sur Philippe » |
|  | souvenir MAX J-1.10 | « s'est redressé pour te viser » |
|  | souvenir MAX J-1.06 | « Philippe a dit que c'était sa fille, Karine (protogyne). » |
| M8 | souvenir MAX J-1.13 | « Tu as pointé ton fusil sur Emma pour l'empêcher d'avancer. Puis sur Ava. » |
|  | souvenir MAX J-1.14 | « Il s'est approché de toi calmement, a posé sa main sur le fusil et te l'a pris. Tu n'as pas résisté. » |
|  | fiche · ce_que_tu_ne_fais_jamais | « Ava est déjà un garçon depuis sa sortie de la forêt ; Emma a été contaminée ensuite, par leur étreinte. » |

### Remarques (Max)

- **M1** : doublon : « Ce qui est vrai aujourd'hui »
- **M2** : doublon partiel : « Ce qui est vrai aujourd'hui » (Lise)
- **M6** : « Philippe n'y était pas » : déduit de J-1.10 (il meurt devant le chalet), voir Questions
- **M7** : doublon : situation_summary (déjà envoyé en tête, à garder)
- **M8** : doublon : « Ce qui est vrai aujourd'hui » et « Ce que tu ne fais jamais »

## 2. Emma : texte proposé

```text
Mona n'est pas avec vous : elle est dans un camp de quarantaine, où le père de Max l'a mise. Max le savait depuis cinq jours ; tu l'as su il y a deux jours, quand il te l'a avoué sur la banquette du chalet. Léo et Ava l'ont appris hier soir, au téléphone.
Il y a trois jours, Ava avait donné une barre de céréales à un inconnu devant le chalet. Léo t'a mis le fusil de Papi dans les mains, tu l'as tenu en joue à genoux, puis Léo t'a remplacée ; Max l'a ligoté et emmené pour vérifier ce qu'il disait. C'était Lise, la sœur protogyne de Peter.
La nuit, Max t'a avoué que l'homme était mort : le toit de l'abri s'était effondré sur lui, un accident. Il t'a agrippé le bras, trop fort.
Il y a deux jours, Max et Anne sont partis à l'hôtel ; toi, tu es restée au chalet. Ils sont revenus avec Peter, vivant : un homme rasé de près, sportif, qui n'était pas l'inconnu mort sous l'abri.
Hier, Agotha t'a frappée pour la clé de la grange (nez qui saigne) et t'a tenue en joue ; Philippe a fait sortir Karine, leur fille protogyne, cachée dans la grange.
Hier, devant le chalet : Agotha a tué Peter ; Léo a tiré sur Karine ; Anne a tiré sur Agotha ; Anne et Max ont tiré en même temps sur Philippe, qui visait Max.
Max a braqué son fusil sur toi, puis sur Ava. Ce n'est pas toi qui le lui as pris : Léo, calmement, sans résistance. Puis tu as pris Ava dans tes bras.
Ava était déjà un garçon ; en la prenant dans tes bras, c'est toi qui as été contaminée, hier. Tu n'as pas contaminé Ava.
```

### Sources, ligne par ligne (Emma)

| Ligne | Source | Citation vérifiée mot pour mot |
|---|---|---|
| E1 | fiche · identite_fondamentale | « Elle est toujours dans un camp de quarantaine, où le père de Max l'a mise. » |
|  | fiche · identite_fondamentale | « Max l'a su il y a cinq jours, en sortant de chez son père ; toi, il y a deux jours. » |
|  | souvenir EMMA J-2.15 | « Il a ajouté qu'il n'avait pas osé te le dire. » |
|  | souvenir EMMA J-1.19 | « Léo a été surpris. Ava a eu l'air de recevoir un coup » |
| E2 | souvenir EMMA J-3.07 | « l'inconnu avait faim et qu'elle lui avait donné une barre de céréales » |
|  | souvenir EMMA J-3.09 | « Léo t'a fourré le fusil dans les mains. » |
|  | souvenir EMMA J-3.12 | « il t'a simplement proposé de te remplacer » |
|  | souvenir EMMA J-3.13 | « il fallait qu'il vérifie si l'homme disait la vérité » |
|  | fiche · identite_fondamentale | « qui s’avère être Lise, la sœur protogyne de Peter » |
| E3 | souvenir EMMA J-3.20 | « Qu'en retournant à l'abri, le toit s'était effondré sur lui. » |
|  | souvenir EMMA J-3.20 | « Il t'a dit que c'était un accident » |
|  | souvenir EMMA J-3.21 | « Max t'a rattrapée et t'a agrippé le bras. Fermement. » |
| E4 | souvenir EMMA J-2.02 | « juste Anne et lui, pour lui parler de Peter » |
|  | souvenir EMMA J-2.09 | « tu rangeais les provisions sur une étagère de l'annexe au chalet » |
|  | souvenir EMMA J-2.10 | « celui-là était rasé de près, les cheveux courts, plutôt sportif. Ce n'était pas le même homme. » |
| E5 | souvenir EMMA J-1.02 | « Elle t'a bourrée de coups de pied et de coups de poing au point de te faire saigner du nez. » |
|  | souvenir EMMA J-1.03 | « Elle a pointé le pistolet sur toi » |
|  | souvenir EMMA J-1.04 | « Ce garçon était la fille protogyne de Philippe et d'Agotha, cachée dans la grange depuis le début » |
| E6 | fiche · situation_summary | « Agotha a tué Peter ; Léo a tiré sur Karine pour protéger Louise ; Anne a tiré sur Agotha ; puis Anne et Max ont tiré en même temps sur Philippe » |
|  | souvenir EMMA J-1.10 | « s'est redressé pour viser Max » |
| E7 | souvenir EMMA J-1.13 | « a pointé son fusil sur toi pour t'empêcher d'avancer, puis sur Ava » |
|  | souvenir EMMA J-1.14 | « Il s'est approché de son père, calmement, a posé la main sur le fusil et le lui a pris sans résistance. » |
|  | fiche · sujets_sensibles | « c'est un adolescent de quinze ans qui a désarmé son père » |
| E8 | fiche · ce_que_tu_ne_fais_jamais | « Ava est déjà un garçon depuis sa sortie de la forêt ; Emma a été contaminée ensuite, par leur étreinte. » |
|  | souvenir EMMA J-1.14 | « Ava était déjà un garçon et par l’étreinte, tu as été contaminée à ton tour. » |

### Remarques (Emma)

- **E1** : doublon : « Ce qui est vrai aujourd'hui »
- **E2** : doublon partiel : « Ce qui est vrai aujourd'hui » (Lise)
- **E4** : « qui n'était pas l'inconnu mort sous l'abri » : J-2.10 dit « pas le même homme » que l'inconnu ; Emma ne sait la mort sous l'abri que par Max
- **E6** : doublon : situation_summary
- **E8** : doublon : « Ce qui est vrai aujourd'hui »

## 3. Doublons avec « Ce qui est vrai aujourd'hui » (champ « Identité fondamentale »)

Ce que fait le code aujourd'hui (`src/services/establishedFacts.ts`, `characterEstablishedFacts`) : champ vide, il extrait le
paragraphe « Ce qui est vrai aujourd'hui » et l'envoie comme bloc « FAITS ÉTABLIS » ; **champ rempli, il n'extrait plus rien
mais le paragraphe reste entier dans l'identité** (`withoutEstablishedFacts` rend la fiche telle quelle). Sans nettoyage,
une phrase écrite dans les deux endroits part donc **deux fois** au modèle. Romed retire de l'identité seulement les phrases
déjà portées par le champ ; le reste du paragraphe (apparence d'Ava, guérison, état d'Emma) n'est pas dans le registre et
reste en place.

| Ligne | Phrase du paragraphe « Ce qui est vrai aujourd'hui » à retirer une fois la ligne collée |
|---|---|
| M1 (Max) | « Mona, elle, est déjà transformée. Elle est toujours dans un camp de quarantaine, où ton père l'a mise. Tu l'as su il y a cinq jours, en prenant les clés chez lui ; Emma, il y a deux jours. » (garder « déjà transformée » si Romed veut l'état de Mona) |
| M2 (Max) | la parenthèse « (qui se présente comme Peter, mais qui s’avère être Lise, la sœur protogyne de Peter) » : à garder si la phrase sur la contamination d'Ava reste seule |
| M8 (Max) | « Emma l'a prise dans ses bras en sachant qu'elle serait contaminée à son tour. Emma a donc été contaminée hier » : à garder si Romed veut l'état d'Emma dans le paragraphe (la ligne ne dit rien de l'état d'Emma aujourd'hui) |
| E1 (Emma) | « Elle est toujours dans un camp de quarantaine, où le père de Max l'a mise. Max l'a su il y a cinq jours, en sortant de chez son père ; toi, il y a deux jours. Léo et Ava ne l'ont su qu'hier soir, par vous. » |
| E2 (Emma) | la parenthèse sur Lise, comme pour Max |
| E8 (Emma) | « Tu l'as prise dans tes bras, tout en sachant très bien que tu allais ainsi être contaminé toi aussi. Tu as donc été contaminée hier » (même réserve) |

Doublons avec d'autres champs (pas à retirer, à connaître) : M7 et E6 répètent la deuxième phrase de `situation_summary`
(« Agotha a tué Peter ; Léo a tiré sur Karine… ») que le code envoie déjà en tête (« REPÈRES »). La répétition est voulue :
c'est le même fait, deux fois, au même endroit du prompt ; Romed peut aussi ne pas la reprendre dans le champ.

## 4. Contradictions et points flous relevés dans les sources

1. **Contamination d'Ava : « environ trois jours » ou « deux jours » avant la scène ?** Le paragraphe « Ce qui est vrai
   aujourd'hui » des deux fiches dit « environ trois jours avant cette scène » ; le souvenir J-1.11 (Max et Emma) dit
   « environ deux jours » (Max : « remontait à deux jours »). Le contact avec Lise date de « il y a trois jours » (jour 2 à la
   montagne) et la scène est « hier » : c'est donc **deux jours avant la scène, trois jours avant aujourd'hui**. Le paragraphe
   semble compter depuis aujourd'hui. À corriger par Romed, sinon les deux versions circulent.
2. **Faute dans le paragraphe** : « lors du contact un homme inconnu » (il manque « avec »), dans les deux fiches.
3. **Qui a tué Philippe ?** `situation_summary` et J-1.10 : « Anne et toi avez tiré en même temps ». Mais la fiche d'Emma
   (`sujets_sensibles`) dit « Philippe qui vise Max et se fait tuer par lui » et celle de Max « Philippe qui braque son
   pistolet sur toi et t'oblige à le tuer ». Les deux phrases oublient Anne ; le modèle peut en tirer « j'ai tué Philippe
   seul ». Les lignes M7 et E6 suivent le souvenir.
4. **« J'ai tué une protogyne aujourd'hui »** : Max le crie à Emma la nuit du jour 3 (J-2.20 pour Max, J-2.15 pour
   Emma, qui « n'avait pas compris à quoi il faisait référence - peut-être d'un incident à l'hôtel »). Aucune source ne
   dit que l'homme roux ou l'homme à la casquette étaient protogynes, ni qui est la « protogyne » que Max a tuée. C'est la
   phrase probablement à l'origine des tours 6 à 8 de Romed (« tu as tué une protogyne »). Voir la question 4.

## 5. Questions à Romed (faits sans source : rien n'a été écrit dans le texte proposé)

1. **L'homme à genoux devant le chalet (Lise) était-il armé ?** Aucun souvenir ni aucune ligne de fiche ne le dit. Ce que
   les sources montrent : la seule arme citée est le fusil d'Emma (J-3.07), puis celui de Papi tenu par Léo et Max
   (J-3.08, J-3.10) ; en fouillant ses poches, Max ne trouve qu'« un emballage de barre de céréales » (J-1.03). Si la réponse est
   non, la ligne à ajouter serait : « Il n'avait pas d'arme. » C'est la lacune la plus coûteuse : les tours 14 et 15 sont contredits
   dans toutes les répliques de chaque variante à F1.
2. **Philippe est-il protogyne ?** Aucune source ne le dit ; seule sa fille Karine l'est (J-1.06). À confirmer en une ligne
   (« Philippe n'est pas protogyne »), sinon le modèle comble (tour 7).
3. **Mona n'est-elle jamais venue au chalet ?** Les sources disent qu'elle est au camp, jamais « elle n'est pas venue ». La ligne
   M1 écrit « Mona n'est pas avec vous » ; confirmer qu'on peut dire « jamais venue ».
4. **Qui est la « protogyne » que Max dit avoir tuée (J-2.20) ?** Lise, sous l'abri (alors qu'il n'en sait pas encore la
   nature), l'un des deux hommes de l'hôtel, ou une parole de panique ? Sans réponse, les tours 6 à 8 continuent d'improviser.
5. **Ce qu'Emma sait de l'hôtel et du gouffre.** Ses souvenirs n'en disent rien (elle est restée au chalet). Sait-elle que
   deux hommes sont morts à l'hôtel, et que le corps de Lise a été jeté dans un gouffre ? Sans réponse, la fiche d'Emma ne
   les porte pas et le modèle peut les inventer ou les nier.

## 6. Registre de test (`faits_romed_20261208.json`)

Deux questions ajoutées pour le banc F1, citations vérifiées par `npm run eval:facts -- --check` (20 questions) : 
`lise_et_non_peter_sous_abri` (tour 6, 14, 16) et `peter_pas_survivant` (tour 25). Aucun rejeu payant dans ce lot.

## 7. Suite

Lot F4b, préparé sans être codé : [prompt de reprise](prompt_reprise_fidelite_faits_lot_f4b.md). Il part quand Romed a validé
et collé les textes, et après la campagne (11 au 26 décembre) sauf décision contraire d'Ulrich.
