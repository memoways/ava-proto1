# Prompt de reprise : souvenirs et extraits vidéo, lot 18 (aucun extrait d'un autre moment)

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

```
Lis docs/prompt_reprise_souvenirs_extraits_video_lot_18.md et docs/constat_extraits_hors_sujet_20261210.md, puis
réalise ce lot, et seulement ce lot : ne plus montrer un extrait qui ne correspond pas au souvenir que le personnage
vient de raconter.

Objectif d'Ulrich (10 décembre 2026) : « éviter à 100 % que des extraits soient présentés qui ne riment pas du tout
avec le souvenir qui vient d'être raconté ». Mieux vaut aucun extrait qu'un extrait d'un autre jour ou d'un autre lieu.

État vérifié le 10 décembre 2026 : origin/main à 70f05a72 ou après. Appel f014f1db-8069-4af9-88c7-3542307420dd
(sandbox-ulrich, Max, français) : 6 vidéos montrées, 3 fausses, toutes du sélecteur d'extraits (source
extract_selector), confiance 0,88 à 0,98 :
- tour 3 : récit « hier devant le chalet, Agotha, pistolet, fusil » → « homme inconnu devant le chalet », lien
  « pistolet braqué » ↔ « C'est quoi ce fusil ? » ;
- tour 6 : récit « Karine court vers Louise pour la contaminer » → « protogyne se bat pour l'égalité », lien
  « pour la contaminer » ↔ « Tu as pas compris encore ? » (aucun mot commun, porte paraphraseAccepted) ;
- tour 8 : récit « devant le chalet, hier » → « ils voient la maison des voisins », lien « devant le chalet » ↔
  « Il y a un chalet là-bas ».
Le lien est textuel ; rien ne vérifie que l'extrait montre le même moment (jour, lieu, personnes). Les souvenirs
attachés à un extrait (video_triggers.memory_refs) servent à préférer ou écarter, mais un extrait sans souvenir
attaché passe, et partager un souvenir avec le tour n'est pas exigé.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot à créer depuis origin/main à jour.

Sources : src/services/extractSelection.ts (extractOutOfChronology, extractSharedMemoryRefs, classement),
src/services/overlayVideoSelector.ts (contrôle du lien, paraphraseAccepted), src/pages/IndexPRD4.tsx (décision et
journal cinematic_recommended), docs/plan_souvenirs_extraits_video.md, docs/constat_selection_extraits_lot_9.md,
outil de rejeu des extraits (docs/eval/extraits_rejeu_lot_9_*.json). Données en lecture par le MCP Lovable Ava
1265958d-b74e-40f2-917d-182fe05163fc : experience_events, sessions.conversation_log, video_triggers.

Règle de démarrage : diagnostiquer d'abord. Lire en base, pour les 3 extraits faux et les 3 autres, leurs
memory_refs et ceux des souvenirs donnés à Max au même tour ; compter combien d'extraits utilisables de Max ont des
souvenirs attachés ; lire le réglage admin réel des extraits. Puis m'expliquer en langage simple, avec un exemple,
la règle proposée, ce qui est réglable dans l'admin et ce qui est figé dans le code, et le nombre d'extraits qu'elle
ferait perdre. Coder après mon accord. Piste principale à évaluer : n'autoriser un extrait que s'il partage un
souvenir (ou au moins le même jour et le même lieu) avec les souvenirs du tour, et refuser tout extrait sans
souvenir attaché ; supprimer la porte « paraphrase sans mot commun » pour les extraits.

Deux questions à me poser pendant le diagnostic, sans rien changer avant ma réponse :
1. Max sait qu'une vidéo a été vue (bloc watchedVideos de prd4Orchestrator) et s'en excuse : le lui laisser ou non ?
2. Max répète mot pour mot sa réplique précédente (messages 23/25 et 29/31 de l'appel) : lot séparé ?

Périmètre : code client de sélection des extraits. Limites : Base Caractères Notion et Vidéos AVA en lecture seule
(si des souvenirs doivent être attachés à des extraits, me donner la liste, je le fais dans Notion) ; aucun texte de
personnage généré côté application ; aucune Edge Function, aucune migration, aucun réglage admin changé sans
accord ; rejeu payant seulement avec mon accord et un plafond annoncé ; pas de latence ajoutée avant le premier son.

Validations : tests unitaires avec les 3 cas faux (refusés) et les cas justes hôtel et abri (gardés) ;
npm run test:quality, test:delivery, test:e2e:prepush ; rejeu si accordé ; puis un appel réel d'Ulrich.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md et docs/etat_courant.md dans la branche.

À la clôture : un lot puis stop. S'il reste du travail, donner le prompt de reprise suivant, précédé de son
explication en langage simple : ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment.
```
