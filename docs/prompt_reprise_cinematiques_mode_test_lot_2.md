# Prompt de reprise : lot 2, mode test cinématiques et note en direct

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : un réglage « Mode test cinématiques » dans le back-office ; quand il est allumé, six pastilles
0 à 5 apparaissent pendant chaque cinématique pour la noter d'un toucher, sans rien changer à la conversation.
**Pourquoi** : on ne peut pas améliorer le choix des cinématiques sans savoir lesquelles tombent juste ; ces notes
sont la matière des lots 4 à 8 (retours, banc de rejeu, sélection). Sans elles, on réglerait à l'aveugle.
**Quand** : après un appel réel qui confirme le lot 1 (cinématiques jouées jusqu'au bout), pour noter des vidéos
entières. **Avant de le lancer** : faire cet appel en sandbox-ulrich, et dire si `sync-notion` peut être redéployée.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 2), puis réalise ce lot, et seulement ce lot : un « Mode test
cinématiques » activé dans le back-office, et une note 0 à 5 en direct pendant chaque cinématique.

État au 10 décembre 2026 : main contient le lot 1 (cinématiques en superposition jouées jusqu'à leur fin, fondu de
fermeture, journal visibleMs / mediaDurationMs / played_after_reply). sync-notion lit « Durée (s) » mais n'était pas
redéployée à la livraison du lot 1 : vérifier avec Ulrich, et ne la redéployer via Lovable qu'avec son accord
explicite, preuve par un appel réel. Vérifier aussi qu'un appel réel du lot 1 a été fait (experience_events :
part reply_ended, vu / durée réelle) ; s'il manque, le dire avant de coder.

Périmètre :
1. Réglage « Mode test cinématiques » (Admin › Expérience › Cinématiques, par environnement, éteint par défaut),
   visible dans « Comparer les environnements ». Bandeau discret en jeu quand il est actif.
2. Table cinematic_feedback (migration collée dans le chat Lovable, qui la commite dans drizzle/migrations) : id,
   session_id, turn_index, turn_id, video_id (nul pour un moment manqué), source live|admin, kind
   rating|comment|missed, score 0-5, video_position_ms, reply_excerpt, user_excerpt, comment_text, structured (jsonb,
   lot 4), rater, created_at. RLS : écriture par le testeur de la session, lecture admin.
3. Pendant une cinématique (superposition et interruption) : six pastilles 0 à 5, un toucher, aucune attente,
   modifiable jusqu'à la fin de la vidéo (la dernière note gagne), position dans la vidéo enregistrée. Rien envoyé au
   personnage ni au Game Master, rien dans conversation_log. Échelle : 0 contresens, 1 gratuite, 2 faible,
   3 acceptable, 4 juste, 5 renforce vraiment le moment.
4. Admin › Décisions vidéo : la note sous la cinématique (lecture seule à ce lot).

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Avant de coder : data-commit-sha publié, git status, branches et PR
ouvertes, tâche Notion https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f. Données en lecture par le MCP
Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc ; Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Limites : machine d'état des cinématiques intacte (src/services/cinematicTransition.ts) ; sélection inchangée
(lots 5 à 7) ; Base Caractères et Vidéos AVA en lecture seule ; aucun réglage admin ni production modifié ; une
seule migration, additive ; pas de latence ajoutée avant le premier son ; aucun commentaire vocal (lot 3).

Validations : tests unitaires (aucune note hors mode test, une note par cinématique, la dernière gagne, rien dans
conversation_log ni l'entrée du personnage) ; npm run test:quality, test:delivery, test:e2e:prepush ; iPhone :
pastilles atteignables sans couvrir la vidéo ; puis un appel réel d'Ulrich en sandbox-ulrich avec le mode test et
une requête cinematic_feedback.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md, docs/etat_courant.md, le plan, et la tâche Notion (case du lot 2, reçu daté).

À la clôture : un lot puis stop, avec le prompt de reprise du lot 3 (commentaire vocal, conversation suspendue)
écrit dans docs/ et précédé de son explication en langage simple.
```
