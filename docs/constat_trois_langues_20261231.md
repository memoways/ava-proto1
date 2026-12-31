# Constat — l'expérience en français, anglais et allemand (31 décembre 2026)

Demande d'Ulrich : vérifier que tout fonctionne dans les trois langues alors que fiches, souvenirs et consignes sont en français.
Sous-titres des vidéos parlées : manquants, connus, hors de ce lot. Tâche :
[Multilingue AVA (FR/EN/DE)](https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac).

## Ce qui a été joué

- Lecture du code langue par langue : écoute, voix, prompts, souvenirs, Game Master, cinématiques, écrans, questionnaire, reprise.
- 96 tours sur la chaîne réelle (`sandbox-ulrich`, sans voix) : Max, Emma, Ava, Léo × 8 questions équivalentes × 3 langues, avec Game Master, moment raconté et
  choix de la cinématique. Puis 80 tours en anglais et en allemand après corrections : aucune erreur, plus aucun tour sans souvenir (4 avant),
  « Mum », « Dad », « Mama » et « Papa » dits à la place des prénoms.
- 41 questions parallèles pour la seule recherche de souvenirs (`npm run eval:language:souvenirs`, sans modèle de personnage).
- Écrans : 17 parcours automatiques, et captures en anglais et en allemand avec les vrais textes, téléphone (360 px) et ordinateur.

## Défauts trouvés et corrigés

| Défaut | Effet | Correction |
| --- | --- | --- |
| Léo : « léo » comparé à la clé `leo` avec son accent | **Aucune réponse de Léo, dans aucune langue** (il n'avait jamais été appelé) | Comparaison sans accent |
| Seuil de ressemblance des souvenirs (0,35) réglé sur le français | EN : 70 bons souvenirs gardés sur 122, 16 questions sur 41 sans aucun souvenir (3 en français). DE : 68, et 14. Emma a dit que Max était dans la même pièce | 0,10 de moins hors français (`ragLocaleThreshold.ts`) : EN 111/122 et 3 ; DE 121/122 et 2 |
| « I'm Leo » / « Ich bin Leo » sans accent | La garde d'identité ne le voyait pas ; prononciation différente | « Leo » s'écrit et se contrôle comme « Léo » |
| « grange », « Euh » laissés en français ; Léo dit « Emma » pour « maman » | Mots étrangers dans la réplique | Deux lignes au contrat de langue |
| 43 textes sans traduction (phrases d'Ava et de Léo, ligne occupée, accès, micro du questionnaire, une vidéo) | Ava et Léo décrochaient en français | `20261231200000_translations_ava_leo_line_busy.sql`, appliquée, statut « relu » : lue par les testeurs, pas encore par la production |

## Ce qui était déjà bon

Langue tenue sur tous les tours, même quand on demande d'en changer ; mêmes faits et mêmes souvenirs principaux ; mêmes moments racontés
et mêmes cinématiques quand le récit est le même ; secret d'Ava gardé ; au revoir reconnu. Le Game Master et le résumé écrivent en français et lisent les trois langues.

## Limites connues, sans confusion entre langues

- **Game Master, réponse illisible (JSON non refermé)** : sur 21 jours d'appels réels, 28 évaluations sur 1190 en français et 1 sur 97 en
  anglais. Pas un effet de langue, malgré 7 cas sur 80 en anglais au banc. Le personnage répond, mais ce tour perd sa consigne et sa mémoire. Traité à part le même jour : [constat](constat_gm_json_non_referme_20261231.md).
- Les essais « Mémoire » de l'admin et les rejeux (`replaySouvenirs`, `poolReplay`, `queryReplay`, `replayCharacterTurn`) cherchent au seuil
  français, même pour une question ou une session dans une autre langue. Sans effet pour les joueurs.
- « Euh » est encore passé une fois en allemand sur 80 tours, et « chausse-trape » n'a pas été traduit.
- Un joueur prénommé Leo sera appelé « Léo », comme Eva devient déjà Ava.

- L'émotion de la voix lue dans les mots (`performanceIntent.ts`) ne connaît que le français : en EN/DE, elle suit l'état de parole du Game Master.
- Les répliques de référence de Romed restent réservées au français.
- Reconnaissance des noms propres en anglais (« Protogyne », « Hermes ») imparfaite sur deux appels réels du 1er au 10 décembre.
- Aucune écoute humaine d'Ava et de Léo en anglais ou en allemand : leur voix est la voix française.

## Décidé et fait le 31 décembre

Accord d'Ulrich : publication (`49dd6bc3`), points 1 et 2 ci-dessous appliqués par
`20261231210000_translations_validate_three_languages.sql`. Reste le point 3, et l'écoute d'Ava et de Léo. Laissés « relus », sans effet en
production : trois boutons plus affichés (`micSetup.skip`, `.granted`, `.test`) et trois phrases de décroché que la porte ne compte pas.

## À décider par Ulrich

1. **Valider pour la production** les textes relus : EN 72 (50 écran, 20 répliques, 2 vidéo), DE 74. L'anglais est public : sans validation, ces textes s'y affichent en français.
2. **Remplacer 10 textes déjà validés par une personne** (jamais écrasés d'office) :

| Texte | Langue | Aujourd'hui | Proposé |
| --- | --- | --- | --- |
| `voiceQuestionnaire.start` | EN | Okay, I’ll answer out loud | I’ll answer |
| `voiceQuestionnaire.start` | DE | Okay, ich antworte mündlich | Ich antworte |
| `voiceQuestionnaire.privacy3` | EN | The microphone stays open during the questions. … | If you turn on the microphone, it stays open during the questions. Your voice is transcribed into text by a specialized service; we don’t keep any audio recordings. |
| `voiceQuestionnaire.privacy3` | DE | Das Mikrofon bleibt während der Fragen geöffnet. … | Wenn Sie das Mikrofon einschalten, bleibt es während der Fragen geöffnet. Ihre Stimme wird von einem spezialisierten Dienst in Text umgewandelt; wir speichern keine Audioaufnahme. |
| `voiceQuestionnaire.intro` | EN | Answer out loud, freely, … | Answer freely, as if you were telling someone a story, out loud or in writing, then tap “Next question”. |
| `voiceQuestionnaire.intro` | DE | Antworten Sie frei laut, … | Antworten Sie frei, als würden Sie jemandem etwas erzählen, laut oder schriftlich, und tippen Sie dann auf „Nächste Frage“. |
| `voiceQuestionnaire.dimension.start_role` | DE | Start und deine Rolle (« du » au milieu de « Sie ») | Start und Ihre Rolle |
| `voiceQuestionnaire.answerPlaceholder` | DE | Antworte laut oder schreibe hier… (idem) | Antworten Sie laut oder schreiben Sie hier… |
| `notice.resumeSheetText` | DE | Ihre Akte oder Zuordnung ist nicht vollständig. … (se lit « votre dossier ») | Das Profil dieser Figur ist nicht vollständig. Das Gespräch wurde nicht fortgesetzt, um ihre Identität zu schützen. |
| `notice.noDialogueText` | DE | Ihre Akte oder Zuordnung ist nicht vollständig. … (idem) | Das Profil dieser Figur ist nicht vollständig. Es wird kein Dialog erzeugt. |

3. **Ouvrir l'allemand au public** (prévu pour Soleure) : fermé partout sauf aux testeurs.
