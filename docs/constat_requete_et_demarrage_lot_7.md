# Bon souvenir et bon extrait au tour de la question (souvenirs et extraits, lot 7), constat

Date : 5 décembre 2026. Code et mesure. Aucune écriture Notion, deux réglages écrits en base (§ 2 et § 4), aucune
migration ni Edge Function, aucune production ; publication après la fusion (§ 2). **Rien écouté ; la recette humaine avec des
personnes n'ayant pas vu le film n'est toujours pas faite** (aucun testeur annoncé).

## 1. Texte cherché : mesure

104 questions réelles (`bc87b3f6`, `ffe45068`, `3146f3d3` d'Ulrich ; `57809577`, `78c8cee7`, `8ce352f4` de Benoît ;
`e019831f` de Romed), vivier 30, 312 recherches, coût estimé 0,13 $ (annoncé 0,15, plafond 0,30). Souvenirs
attendus de 19 questions fixés **avant** la mesure, sur les titres, par l'agent : indicatifs
([liste](eval/requete_attendus_20261205.json)).

| Texte cherché | Attendu 1er | 3 premiers (écrits dans le prompt) | 6 premiers | Questions sans aucun résultat (sur 104) |
|---|---|---|---|---|
| actuel (question + 2 derniers messages) | 8 / 19 | 10 | 16 | 3 |
| question seule | 12 | 15 | 17 | 25 |
| question + phrase précédente du joueur | 13 | 14 | 16 | 10 |
| **fusion** (question seule et actuel, alternés) | 12 | **16** | 17 | **2** |

- La question seule trouve mieux le sujet demandé, mais ne ramène rien une fois sur quatre : écartée.
- Relances « Et ensuite » : la question seule renvoie toujours les trois mêmes souvenirs. Elles restent inchangées.
- La fusion change les trois souvenirs écrits dans 22/39 (Ulrich), 22/40 (Benoît) et 21/25 (Romed) questions. Un
  changement n'est pas toujours un progrès : les questions courtes hors relances changent aussi (5/11, 7/18, 2/2).
- `bc87b3f6` : hôtel absent → 1er ; abri 5e → 1er ; Peter 4e → 1er ; « Tu peux me raconter plus » 1er → 2e ;
  Emma 1er → 2e ; phrase du thermos mal transcrite : 6e, inchangé.
- Latence serveur médiane d'une recherche : 524/507/517 ms (actuel) contre 458/409/478 (question seule). Les deux
  partent en parallèle ; **la latence en jeu de la fusion n'est pas mesurée**. Coût ajouté estimé : 0,0002 $ par réplique.

Détail par environnement : [Ulrich](eval/requete_20261205_ulrich.md) · [Benoît](eval/requete_20261205_benoit.md) ·
[Romed](eval/requete_20261205_romed.md). Outil : `npm run eval:replay:query` (appels payants ; `--dry-run` gratuit).

## 2. Recherche fusionnée : réglage (accord d'Ulrich)

Admin › configuration RAG, « Recherche fusionnée (question seule + contexte) » (`RAG_QUERY_FUSION`), **désactivée
par défaut**. Activée : deux recherches en parallèle, résultats alternés, question seule en premier, sans doublon.
Première phrase d'un appel et relances (« et puis après », acceptation d'un récit) : une seule recherche, comme
avant. Une des deux en échec ou trop lente : l'autre sert seule. Trace du tour : `rag.fusion` (identifiants de
chaque liste, erreurs, durée). Aucune Edge Function modifiée.

**Publication et activation (5 décembre, après la fusion)** : deux lancements par le connecteur Lovable restés sans
effet pendant plus de 30 minutes (cause inconnue) ; après le clic « Publish » d'Ulrich dans Lovable, le site servait
`dbc59587` (lu à 16:23 UTC). Puis `RAG_QUERY_FUSION` activé sur `sandbox-ulrich` seul (accord d'Ulrich ; seule cette
clé écrite, relue ; autres environnements sans la clé, donc désactivée). Retour : décocher le réglage dans Admin.

## 3. Extraits silencieux qui ne démarrent pas

- `bc87b3f6`, tour 5 : extrait annulé à 2,5 s ; le même a démarré en 0,5 s au tour 6. La voix était audible environ
  2 s avant la décision d'extrait : c'est la vidéo qui manquait (déduit des horodatages, non journalisé à l'époque).
- Mesure dans un navigateur, à froid, sans avatar : la première donnée lisible d'un extrait Gumlet est un segment
  entier de 4 s, chargé en 1,3 à 2,9 s selon l'extrait (manifeste 0,2 à 0,4 s). Abaisser le tampon de départ ne
  changerait rien.

Changement (accord d'Ulrich) : **4 s** pour les extraits silencieux ; la vidéo transformée en superposition reste à
2,5 s. À l'abandon, le journal note `startMissing` (vidéo, voix, ou les deux), l'attente et le délai ; Décisions vidéo
affiche « annulée avant la lecture : vidéo pas prête après 4 s ». Limite : l'extrait peut apparaître plus tard dans la
réplique, donc moins longtemps. Pas de préchargement : il demanderait de charger avant de savoir quel extrait sera choisi.

## 4. Extraits parlés

- Notion « Vidéos AVA » (lecture) : les 31 parlés « En ligne » portent « Transcription vérifiée » (cochée par Ulrich).
- Base du jeu (lecture) : 37 extraits, **0 vérifié** au moment de la lecture : synchronisation des vidéos non faite.
  Le catalogue est commun à tous les environnements, production comprise.
- **Synchronisation faite ensuite par Ulrich** (relu à la livraison, mise à jour 15:23 UTC) : 36 extraits vérifiés
  sur 37, dont les 31 parlés. Le seul non vérifié est silencieux (« Max tue un protogyne à l'hôtel »).
- Certaines transcriptions cochées gardent des erreurs visibles (« L'homme inconnu était Lise » : « J'ai dit pour la
  vulve / pour nos vacances à » ; « Max attache l'homme inconnu » : « Parlons de notre projet de vacances à
  l'Atlantique. »). Le sélecteur d'extraits lit ce texte.
- Écart entre extraits passé à **1** sur `sandbox-ulrich` seulement (accord d'Ulrich, après la synchronisation) :
  seule la clé `MIN_TURNS_BETWEEN` écrite par le connecteur Lovable, relue ; Benoît et Romed restent à 2.
  Retour : remettre 2. **Parlé non essayé.**

## 5. Validations

Lint (0 erreur), typecheck, `test:regression`, `test:quality`, `test:delivery` : verts en local. CI sur la PR.
