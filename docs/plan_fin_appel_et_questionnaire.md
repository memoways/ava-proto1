# Fin d'appel propre et questionnaire rattaché à la bonne session (C3 et C10)

22 décembre 2026. Points C3 (phrase de fin) et C10 des tests de décembre. Hors périmètre : voix anglaises et allemandes, sous-titres.

## Ce qui s'est passé (lu en base, sans rien modifier)

**C3.** Session `3e4b9d36` (anglais), tours 17 et 18 : Emma dit la phrase de fin en français, suivie de `[END_CALL]`, puis la
redit en anglais. Le marqueur ne s'affichait pas seulement : la garde qui refuse tout crochet dans la parole arrêtait la réponse,
et les deux tours sont enregistrés « annulés ». Deux réponses seulement portent le marqueur dans tout l'historique ; **aucun cas en
allemand trouvé en base**. La phrase et le marqueur viennent des fiches de Max et d'Emma, champ `ce_que_tu_sais_utilisateur`, dans les
cinq environnements : la fiche demande de dire « exactement » une phrase écrite en français.

**C10.** Le lendemain de son appel, la personne est revenue par la même invitation. L'app a ouvert une nouvelle session (`52bc80a2`,
2 s, aucune phrase) et le questionnaire s'y est rattaché. Déjà corrigé à la main le 20 décembre. Les 14 autres questionnaires depuis
le 15 octobre sont sur des sessions d'au moins 4 phrases.

## Ce qui change

**Fin d'appel** (`src/services/endCallMarker.ts`)
- Le marqueur est retiré de la voix (flux et bloc), de l'écran, de l'historique envoyé aux modèles, des exports et de l'admin. Les
  autres crochets arrêtent toujours la réponse. Une réponse sans marqueur n'est pas modifiée.
- Une trace reste : `pipeline.end_call_signal` sur la réplique, événement `prd4_end_call_signal`, ligne « Signal » de l'export.
- **L'app ne raccroche jamais seule** : ce choix revient à Romed.
- En anglais et en allemand, la phrase française de la fiche est remplacée par celle de la langue (`speech.hangUpLine` du
  lexique), et la consigne de langue dit qu'une phrase « exacte » se dit dans la langue de la partie. Textes à valider.

**Questionnaire** (`questionnaire_conversation`, `save_questionnaire_for_conversation`)
- Règle : si la session en cours a moins de 2 phrases du joueur, le questionnaire va à la dernière conversation d'au moins
  2 phrases, de la même personne (même identité anonyme), même invitation, même environnement, 7 jours au plus. Si cette conversation a
  déjà une réponse, on reste sur la session en cours ; on ne remonte jamais plus loin.
- La base vérifie la règle à la lecture et à l'écriture, et n'écrit que dans une case vide. En cas de refus, de panne ou de lenteur
  (2,5 s), la réponse reste sur la session en cours : elle n'est jamais perdue.
- `session_context.filled_from_session_id` garde la session d'où la personne a répondu. Aucune ancienne ligne n'est réécrite.
- Aucune question sur les vidéos dans ce cas : la page ne sait pas ce qui a été vu la veille.
- Limites connues : si la base refuse à la fin, la ligne Notion « En cours » de la vraie conversation reste en place à côté de la ligne
  « Complété » ; la « lecture en français » de l'admin se fie à la langue de la conversation, pas à celle du questionnaire ; une
  réponse faite du seul marqueur est refusée et peut ne laisser aucune trace.
- Non couvert : autre navigateur ou données effacées (autre identité), sessions sans invitation, ancien formulaire.

## Mise en ligne (22 décembre, accord d'Ulrich)

Dans l'ordre : `sync-questionnaire` redéployée, migration appliquée (`0054`, texte identique), site publié (`e87db869`). Lovable a
appliqué la migration pendant le redéploiement, sans attendre la demande ; contrôlée ensuite : droits `authenticated` seulement,
375 sessions et 14 questionnaires inchangés.

Preuve en base, transaction annulée : la session vide trouve la vraie conversation ; réponse écrite une fois, seconde écriture refusée ;
autre personne et mauvaise cible refusées. Fonction : répond, et refuse un appel sans identité.

## Vérification

- Tests fr, en et de, marqueur coupé à chaque position possible du flux ; règle SQL et droits dans PGlite.
- Navigateur simulé : raccrochage en trois langues, en flux et en bloc ; questionnaire du lendemain, accepté et refusé par la base.
- **Non vu** : aucun appel réel, aucune écoute, aucune ligne Notion écrite par un vrai retour du lendemain.

## À décider

- Romed : le personnage doit-il pouvoir raccrocher ? La trace permet de compter les cas.
- Romed : retirer `[END_CALL]` des fiches et écrire « dis cette phrase dans la langue de la conversation ». L'app n'en a plus besoin.
- Relire les phrases anglaise et allemande.
