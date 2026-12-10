# Prompt de reprise : lot 3, commentaire vocal, conversation suspendue

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : en mode test cinématiques, un bouton « Commentaire » met la conversation en pause (le personnage
n'écoute plus et se tait, le minuteur s'arrête, la cinématique se fige) ; on dit de vive voix ce qui va ou ne va pas,
ou la cinématique qui manquait ici ; le texte dicté est enregistré, puis la conversation reprend là où elle était.
**Pourquoi** et **enjeu** : une note dit « mauvais », pas « pourquoi » ni « quoi produire à la place ». Ces
commentaires deviennent la liste « à produire / à refaire » pour Romed (lot 4). Sans eux, on note mais on ne sait pas
quoi changer dans les vidéos.
**Quand** : après un appel réel qui confirme le lot 2 (notes en direct enregistrées). Pas urgent avant.
**Avant de le lancer** : coller la migration du lot 2 dans le chat Lovable (si ce n'est pas fait), puis faire un appel
en sandbox-ulrich avec le mode test allumé et noter quelques cinématiques.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 3), puis réalise ce lot, et seulement ce lot : en mode test
cinématiques, un bouton « Commentaire » qui suspend la conversation pour dicter un commentaire, enregistré dans
cinematic_feedback, puis reprise de la conversation.

État au 10 décembre 2026 : main contient le lot 2 (réglage LIVE_TEST_MODE dans ava_video_trigger_settings, bandeau
« Mode test cinématiques », six pastilles 0-5 pendant une cinématique, src/services/cinematicLiveRating.ts,
src/components/CinematicLiveRating.tsx, note en direct sous la cinématique dans Admin › Décisions vidéo). La table
cinematic_feedback (supabase/migrations/20261210200000_cinematic_feedback.sql) doit avoir été appliquée par le chat
Lovable : le vérifier par information_schema et pg_policies avant de coder ; si elle manque, le dire et s'arrêter.
Vérifier aussi qu'un appel réel du lot 2 a écrit des lignes (select ... from cinematic_feedback) ; sinon le dire.
L'écriture est en ajout seul (INSERT par le propriétaire de la session, source 'live', rater = auth.uid()) ; aucune
mise à jour possible côté joueur : un commentaire est une nouvelle ligne kind comment ou missed.

Périmètre :
1. Bouton « Commentaire » visible en mode test (pendant une cinématique ou à tout moment), à côté du bandeau.
2. À l'ouverture : micro de conversation détaché (le personnage n'entend rien), réplique en cours arrêtée proprement
   sans être recopiée au tour suivant (règles du lot 19, responseDelivery.ts), minuteur de session en pause
   (useTimer dans src/pages/IndexPRD4.tsx), cinématique en cours figée sur son image (pause, pas de fermeture : la
   machine d'état src/services/cinematicTransition.ts ne doit pas fermer la vidéo).
3. Dictée par la façade STT (src/services/stt, seule entrée), en réutilisant src/hooks/useDictation.ts : texte
   affiché pendant qu'on parle, modifiable, aucun audio conservé. Trois choix rapides : « Cette cinématique »,
   « Il en manquait une ici », « Hors sujet ici » (kind comment, missed, comment + structured.kind), modifiables.
4. À la fermeture : une ligne cinematic_feedback (kind comment ou missed, video_id nul pour missed, contexte du tour
   joint : turn_index, turn_id, extraits réplique / joueur, position dans la vidéo), la vidéo reprend jusqu'à sa fin,
   micro et minuteur repartent, la conversation reprend.
5. Admin › Décisions vidéo : le commentaire sous la cinématique (ou sous le tour pour « il en manquait une »),
   lecture seule.

Points à vérifier : deux sessions STT ne coexistent jamais (libérer celle de la conversation avant la dictée) ; le
mode mains libres ne renvoie pas le commentaire au personnage ; raccrocher pendant un commentaire enregistre le texte
déjà dicté ; iPhone (clavier, micro, bouton atteignable sans couvrir la vidéo).

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Avant de coder : data-commit-sha publié, git status, branches et PR
ouvertes, tâche Notion https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f. Données en lecture par le MCP
Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc ; Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Limites : sélection des cinématiques inchangée (lots 5 à 7 ; la règle du passé qui bloque la plupart des tours est
le lot 7) ; Base Caractères et Vidéos AVA en lecture seule ; aucun réglage admin ni production modifié ; aucune
migration sauf nécessité démontrée (alors une seule, additive, collée dans le chat Lovable) ; rien du commentaire dans
conversation_log, l'entrée du personnage ou le Game Master ; pas de latence ajoutée hors mode test ; pas de
structuration LLM (lot 4).

Validations : tests unitaires (rien du commentaire dans conversation_log ni l'entrée du personnage ni le GM ; reprise
sans double réponse ; raccrocher pendant un commentaire enregistre le texte ; une seule session STT à la fois) ;
npm run test:quality, test:delivery, test:e2e:prepush ; iPhone ; puis un appel réel d'Ulrich en sandbox-ulrich et une
requête cinematic_feedback.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md, docs/etat_courant.md, le plan, AGENTS.md (invariant) et la tâche Notion (case du lot 3,
reçu daté).

À la clôture : un lot puis stop, avec le prompt de reprise du lot 4 (retours structurés, notation après coup, carnet
de production) écrit dans docs/ et précédé de son explication en langage simple (ce qu'il fait, pourquoi et enjeu,
quand, avant de le lancer, comment).
```
