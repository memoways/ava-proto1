# Plan — appel par boutons, fin du passage direct entre personnages

Date : 2 décembre 2026. Tâches Notion : [Remplacer le passage direct entre personnages](https://app.notion.com/p/48a62322e59582ea90d401c4383b9afb) et [Gérer l'au revoir et la mémoire d'un raccrochage](https://app.notion.com/p/a4c62322e59583079fcb81bdcf05b640). Source : réunion avec Romed du 2 décembre.

Ce plan remplace le contrat de passage décrit dans [plan_changement_interlocuteur_manuel.md](plan_changement_interlocuteur_manuel.md) (historique conservé, plus à exécuter).

## Décisions d'Ulrich (2 décembre 2026)

1. **Plus aucun transfert pendant l'appel.** Un personnage ne passe plus la ligne à un autre. Le Game Master n'écoute plus les demandes de passage, n'évalue plus d'accord, ne retient plus de réplique : il a moins de travail.
2. **« Terminer l'appel » dans l'écran du personnage**, toujours actif, à la place du bouton actuel « Terminer ». Il raccroche et ramène à la « centrale » (grille des personnages actifs). « Terminer l'expérience » (puis questionnaire) n'existe que sur la grille, jamais dans l'appel.
3. **Raccourci d'appel après X échanges.** Après X échanges complets dans l'appel en cours, les personnages actifs **pas encore appelés dans la session** apparaissent en haut à gauche. Un clic sort de la conversation actuelle (fermeture d'appel normale) puis passe par l'écran d'appel du personnage choisi ; jamais de bascule directe en pleine conversation.
4. **X réglable** dans Expérience (préférences globales de l'expérience). Valeur par défaut : **6** (confirmé par Ulrich le 2 décembre). Échange complet = une phrase du joueur + la réponse du personnage entendue jusqu'au bout (`completedCallExchanges`). Le compteur repart de zéro à chaque appel.
5. **Au revoir.** Le code cherche une formule d'adieu du joueur (au revoir, salut, à plus, bye, ciao, bonne soirée, je te laisse, je dois y aller…) dans sa dernière phrase de l'appel. Liste modifiable dans le back-office. Sans adieu, quitter par « Terminer l'appel » ou par le raccourci = départ abrupt. Le chrono épuisé, un rechargement ou une coupure réseau ne comptent jamais comme départ abrupt.
6. **Souvenir du départ abrupt** : seule chose consignée, sur la fermeture de l'appel (session en cours, personnage concerné, jamais partagé avec un autre personnage, jamais d'une session à l'autre). Au rappel du même personnage : salut court et neutre, puis une consigne dans son prompt (« la dernière fois, le joueur a quitté l'appel sans rien dire ») ; il le relève avec ses propres mots, sans phrase imposée.

## État du code (vérifié le 2 décembre, main `46e3c5eb`)

- Déjà là : grille (`CharacterSelectScreen`, bouton « Terminer et répondre au questionnaire »), raccrochage → grille (`handleHangUp`, fermeture `callClose` raison `user_hangup` dans `conversation_log`), rappel depuis la grille (`answerGridCallRef`, `characterRecallGreeting`), chrono partagé suspendu entre les appels (`callCycle.ts`).
- À retirer (ancienne mécanique) : évaluation GM du passage (`handoff_assessment`, `characterHandoff.ts`, `materializeHandoffAssessment`, `recoverHandoffAssessment`), état d'offre (`characterHandoffState.ts`, `pending_handoff` comme offre), bail de passage du `handoffCoordinator` (garder seulement ce qui sert à fermer proprement le post-tour GM d'un appel), rétention de réplique (`needsHandoffPreparation`, `withoutTransferOffer`, `withheldHandoffReply`, `characterHandoffPauseLine`), appel transféré (`callTransfer`, `characterHandoffGreeting`), capsule « Appeler X » de `ConversationScreen`, fragments de prompt GM (`handoffFragment`, `handoffRulesFragment`, `handoffCode`), réglages GM `allowHandoffs`, `minimumHandoffTurn`, `maximumHandoffsPerSession`, `minimumTurnsBetweenHandoffs`, `handoffRules`, `VOICE_HANDOFF_WAIT_ON_NAME`, et événements `handoff_*` produits.
- À garder et rendre fixe : la consigne `FORBID_SPONTANEOUS_HANDOFF_TEXT` devient « ne propose jamais de passer la ligne ou de transférer l'appel ; tu peux parler des autres personnages ». Le réglage `forbidSpontaneousHandoff` disparaît.
- Base : colonnes `pending_handoff` et `handoff_count` conservées (aucune migration). L'écriture CAS de `writeHandoffSnapshot` s'appuie sur la révision de `pending_handoff` : garder un état neutre ou passer à une autre garde de concurrence, sans casser la reprise. Les anciennes sessions (avec `callTransfer`) restent lisibles en Admin › Sessions et à la reprise.

## Lots

- **Lot 1 — appel par boutons, ancienne mécanique retirée.** Décisions 1 à 4 ; retrait du code et des réglages de l'ancienne mécanique. [Prompt de reprise](prompt_reprise_appel_par_boutons_lot_1.md). **Fait le 2 décembre** (voir CHANGELOG) : code et tests ; rejeu d'appel complet à faire par Ulrich sur sandbox.
- **Lot 2 — souvenir du départ sans au revoir.** Décisions 5 et 6 : détection de l'adieu (liste dans le back-office), drapeau sur `callClose`, consigne au rappel, salut neutre. [Prompt de reprise](prompt_reprise_appel_par_boutons_lot_2.md). **Fait le 3 décembre** (voir CHANGELOG), élargi au complément A2 de la [feuille de route](feuille_de_route_decembre_2026.md) : `callFarewell.ts`, liste `CALL_FAREWELL_PHRASES` (Expérience › Déroulement global), `callClose.abrupt`, salut neutre puis ligne « CONTINUITÉ DE L'APPEL » du cadre partagé au premier tour du rappel, fin GM ignorée sur un adieu. Recette d'appel réel à faire par Ulrich. Aucun lot ne suit dans ce plan ; le personnage qui raccroche de lui-même reste hors périmètre (décision d'Ulrich après les tests).

## Points d'attention

- Une réponse GM tardive de l'appel précédent ne doit rien modifier au nouvel appel (générations d'appel déjà en place : `callGenerationRef`).
- Ava et Léo restent verrouillés tant qu'ils ne sont pas prêts (`activeCharacters` du directeur + `profile.ready`).
- Le raccourci n'affiche que les personnages actifs, prêts, pas encore appelés dans la session et différents du personnage en ligne. Si tous ont déjà été appelés, rien n'apparaît : on repasse par la grille.
