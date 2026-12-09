# Inventaire — services allemands et registre (lot M9b, 9 décembre 2026)

Relevé **en lecture seule** : code de `main` `a240cf65`, base Lovable Cloud (projet Ava, `SELECT` du 9 décembre, soir).
Rien n'a été saisi, modifié, traduit ni publié. Site publié sur `d67788e1` (relu sur la page : `data-commit-sha`).

## 1. Statut des langues et services allemands, cinq environnements

| Environnement | `ava_locale_settings` (fr / en / de / es) | `ava_locale_services.de` |
| --- | --- | --- |
| prod | public / **public** / sandbox / closed | vide (hérite de tout) |
| sandbox-ulrich, -benoit, -julien, -romed | public / sandbox / sandbox / closed | vide (hérite de tout) |

Vide = STT : fournisseur de la config STT (Deepgram en production), code et modèle de la config ; TTS : moteur et
voix du personnage, code de langue envoyé par le code ; aucun dictionnaire, aucune prononciation ; aucun bloc
`avatar`. L'anglais n'a qu'une seule différence : `stt.provider = deepgram` explicite.

Config TTS globale (production et sandbox-ulrich) : ElevenLabs `eleven_v4_turbo`, `languageCode: fr`. Appareils :
aucun moteur ni voix imposés par `ava_device_services`.

## 2. Ce que le parcours envoie déjà en allemand sans aucun réglage (E2E M9b)

STT Deepgram avec `language=de` ; TTS avec `languageCode: de` ; réplique d'accueil de Max lue dans sa version
allemande (jamais le français) ; sessions enregistrées `locale: de`. Ce sont des services simulés : aucune voix
réelle n'a été entendue.

## 3. Propositions de réglages (non saisies, accord d'Ulrich requis)

| Réglage | Proposition | Raison / risque |
| --- | --- | --- |
| Voix DE de Max et Emma | **ne rien saisir avant d'avoir écouté** un appel : la voix française d'ElevenLabs v4 lit l'allemand avec le code `de` | choisir une voix allemande native seulement si l'accent gêne ; une voix saisie à l'aveugle se réécoute dans trois langues |
| STT allemand | `deepgram`, code `de` (comme l'anglais : fournisseur explicite) | Gamilab : français seulement, activation à valider avec Nicolas Goy ; à ne pas choisir pour l'allemand |
| Dictionnaire DE | Léo, Protogyne, Agotha (+ « Ava » si mal reconnu) | liste vide aujourd'hui ; à compléter après l'écoute |
| Avatar DE (HeyGen, Anam) | aucun bloc ; repli vocal | aucun avatar allemand n'a été essayé ; aucun appel réel avec avatar sans accord |
| Teaser, sous-titres | inchangés (français) | aucune piste allemande dans Gumlet |

## 4. Registre « du » / « Sie » dans les textes validés (lecture de la base)

Recherche de formes de « du » et de « Sie » dans `translations_global` allemand (écrans, répliques, questions, textes
vidéo, tous validés) : le registre suit le français. Constats :

- **Aucun « du » dans les répliques ni les questions** (« Sie » comme le français).
- Écrans : les occurrences de « Sie » hors questionnaire à la voix sont des « sie » (elle, elles, eux : « Sie steckt
  fest », « Sie brauchent deine Unterstützung ») ou des textes d'adresse formelle comme le français (remerciement,
  avis à l'administrateur). Rien à corriger.
- **Un défaut noté, non corrigé** (traductions validées non modifiées) : `voiceQuestionnaire.dimension.start_role`
  est « Start und deine Rolle » alors que le français « Démarrage et rôle » n'a aucun pronom, et que tout le
  questionnaire à la voix est au « Sie ». À reprendre à la correction suivante (« Start und Ihre Rolle » ou « Start und
  Rolle »).
- `privacy.necessaryStorage` : « du » (source française « tu » : « que tu ne souhaites pas partager ») ; cohérent
  avec le parcours.
