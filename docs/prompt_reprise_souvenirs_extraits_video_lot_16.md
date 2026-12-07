# Prompt de reprise — Souvenirs et extraits vidéo, lot 16 (case « Après la réplique » par vidéo)

À copier dans un nouveau chat Ava.

---

Ava (memoways/ava-proto1) — en français, simplement, lot 16 de « Souvenirs et extraits vidéo ». Un seul lot : livrer puis
t'arrêter. Lire AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/constat_hotel_trop_tot_et_case_apres_replique_lot_15.md,
git status, les six derniers commits de main, le début du CHANGELOG. Tâche Notion Ava (Gamilab) :
10162322-e595-83bb-b825-816717ee18ca. Base : main après la fusion du lot 15 (SHA à relire).

Demande approuvée par Ulrich (7 décembre 2026) : le réglage général des extraits silencieux reste « À la phrase repère » (ne
pas le changer). Ajouter une case par vidéo « Après la réplique » : cochée, l'extrait joue quand le personnage a fini de
parler et avant que le joueur puisse répondre ; non cochée, rien ne change. Exemple : « Max tue un protogyne à l'hôtel »,
trop violent pendant le récit. Les imperfections de calage des autres vidéos sont acceptées.

Périmètre :
- propriété case à cocher « Après la réplique » dans Vidéos AVA : avant tout, demander à Ulrich s'il la crée lui-même ou s'il
  t'autorise à ajouter cette seule propriété ; c'est lui qui coche les vidéos ;
- colonne additive dans video_triggers (faux par défaut), migration appliquée via le chat Lovable ;
- synchronisation (`supabase/functions/sync-notion`, tolérante à la colonne ou à la propriété absente), puis redéploiement de
  la fonction avec accord, prouvé par un appel réel ;
- lecture dans l'appel : `extractPresentation` (src/services/extractSelection.ts) rend « interrupt » pour une vidéo cochée,
  quel que soit le réglage ; vérifier que le micro et les mains libres attendent la fin de la vidéo, réplique courte ou longue,
  et reprise de la conversation après une vidéo passée ou en erreur ;
- onglet Extraits : montrer l'état de la case ; journal « Décisions vidéo » : dire qu'une vidéo a joué après la réplique à
  cause de la case. Cinématiques inchangées.

À confirmer avec Ulrich à l'ouverture, sans coder avant sa réponse : (a) reprendre le correctif de la PR #418 (jamais de vidéo
calée sans voix audible ; conflit de CHANGELOG seulement) puis la fermer ; (b) en « À la phrase repère », l'attente est
plafonnée à 20 s (`CUE_START_MAX_DELAY_MS`) : sur une longue réplique l'image devance sa phrase (essai du 07.12 : phrase finie
vers 33 s, image vers 21 s). Proposer de relever le plafond, avec l'effet attendu.

Limites : Base Caractères en lecture seule ; aucune autre écriture dans Vidéos AVA ; pas de production, pas de Supabase
direct, pas de Trousseau. Publication, redéploiement et opérations Lovable avec l'accord d'Ulrich ; rejeu payant seulement
avec son accord, coût annoncé. Gami DigiDouble exclu, aucun animal affiché. Préserver les PR 24, 235, 263,
docs/prompt_reprise_ci_fiabilite_tous_projets.md et le chantier fiabilité de la CI.

Validations : lint, typecheck, test:regression, test:quality, test:delivery, `npm run test:e2e:prepush` avant push, CI
`regression-gates` verte sur le HEAD exact. Après publication : relire `data-commit-sha`, puis appel d'écoute par Ulrich
(hôtel : l'image vient après la réplique ; abri : toujours à la phrase repère), journal lu. Lire le réglage réel à l'écran
avant d'expliquer un résultat d'écoute.

Livraison selon AGENTS.md : branche de lot, PR, garde `ship-pr.mjs` via `github-delivery-exec`, vérification sur origin/main,
synchronisation locale, STORY, CHANGELOG, docs/etat_courant.md, tâche Notion.

Suite prévue (lot 17, pas dans ce lot) : dans l'onglet Extraits, sous chaque vidéo, ses souvenirs (`memory_refs`, propriété
« Timeline ») avec un volet dépliant le texte du souvenir lu dans `embeddings` (en-tête « ### SOUVENIR »).

Clôture : si du travail reste, donner dans le compte rendu le prompt autonome du lot 17 (objectif, état vérifié, dépôt,
branche/SHA, sources, périmètre, limites, validations, livraison, et cette même obligation de prompt de reprise).
