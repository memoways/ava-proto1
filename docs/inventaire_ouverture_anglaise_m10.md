# Inventaire — ce qui manque pour l'anglais « Publique » (lot M10, 9 décembre 2026)

Relevé **en lecture seule** : code de `main` `e9ca2456` et base Lovable Cloud (projet Ava, requêtes `SELECT` du
9 décembre 2026, fin de matinée). Rien n'a été saisi, traduit, validé ni publié. Les chiffres valent pour ce jour ;
ils se relisent dans Expérience › Langues. **Depuis le lot M10b**, la section 1 se lit à jour dans Expérience ›
Langues › « Porte de publication — bilan par portée » (les répliques y comptent 23 phrases, dont 1 sans ligne ;
les textes vidéo 216 textes manquants).

## 0. État de départ (à connaître avant tout)

| Environnement | `ava_locale_settings` (fr / en / de / es) | Sessions anglaises sur 30 jours |
| --- | --- | --- |
| prod | public / **public** / sandbox / closed | aucune session lue en production sur 30 jours |
| sandbox-ulrich | public / sandbox / sandbox / closed | 1 (8 décembre) |
| sandbox-benoit, -julien, -romed | public / sandbox / sandbox / closed | 0 (une session `de` sur sandbox-romed) |

- **L'anglais est déjà « Publique » en production** depuis le lot M3c (décision d'Ulrich du 8 décembre, recette
  native encore due). Ce passage a été fait quand les 226 textes d'écran étaient tous validés.
- **La porte de publication refuserait ce passage aujourd'hui** (`publicationCheck`, `src/services/locale/review.ts`) :
  M8 a ajouté 97 textes d'écran (questionnaire à la voix et sa synthèse), tous en brouillon. La porte ne
  s'applique qu'au moment du changement de statut ; rien ne revient en arrière tout seul. En production, un
  brouillon s'affiche en français : un participant anglais voit le questionnaire à la voix en français.
- Site publié sur `5035af90` (M6b) : M7 (avatars par langue) et M10 ne sont pas en ligne.

## 1. Textes (table `translations_global`, mêmes textes partout)

| Portée | Lignes `en` | Validées | Brouillons | Périmées | Manquantes |
| --- | --- | --- | --- | --- | --- |
| `ui` — écrans (catalogue du code : 323 clés) | 323 | 226 | **97** | 0 | 0 |
| `character` — répliques scriptées (Max, Emma) | 22 | 21 | **1** | 0 | voir note |
| `questionnaire` — questions du back-office | 12 | 0 | **12** | non mesuré | voir note |
| `video` — titres et textes des extraits (M6) | 0 | 0 | 0 | — | **toutes** |

- `ui` : les 323 lignes correspondent exactement au catalogue actuel (empreintes `source_hash` comparées une à une
  au code : aucune manquante, aucune périmée). Les 97 brouillons sont **tous** les textes `voiceQuestionnaire.*`
  (67) et `voiceReview.*` (30). Les 226 validés couvrent accueil, accès, briefing, film, choix, appel, notices,
  confidentialité, questionnaire classique et remerciements. Origine de toutes les lignes : `llm` (aucune relue
  par un locuteur natif, aucune écrite par l'agent de ce lot).
- `character` : Emma 11 validées ; Max 10 validées et 1 brouillon, « C’est bien Max. Reprenons. » (correction
  d'identité, `characterIdentityGuard.ts`). Une réplique française sans ligne est dite en français et signalée
  (`characterLines.ts`) ; l'inventaire complet des phrases scriptées est dans Expérience › Langues.
- `questionnaire` : 12 questions en brouillon (les six principales et leurs compléments). Leur concordance avec les
  questions actuellement réglées par environnement n'est pas mesurée ici (elles vivent dans les réglages).
- `video` : aucun texte vidéo traduit ; en anglais, les sélecteurs lisent donc les textes français (effet M6 nul).

## 2. Voix et avatars (`ava_locale_services`, identique dans les cinq environnements)

| Élément | Réglage `en` lu | Conséquence en jeu |
| --- | --- | --- |
| STT | `provider: deepgram`, code et modèle vides | Deepgram en `language=en` (vérifié par E2E) |
| TTS | moteur et voix par personnage vides, aucun dictionnaire ni prononciation | voix françaises du personnage, code `en` |
| Avatar (M7) | aucun bloc `avatar` | service de l'appareil ; **repli vocal** (voix du personnage avec le code `en`) |
| Voix PAL Tavus, persona Nuance | réglées chez le fournisseur | voix d'origine |

À décider par Ulrich : voix EN de Max et Emma (TTS M2, puis HeyGen et Anam M7), dictionnaire STT des noms
propres (Léo, Protogyne, Agotha). Aucune écoute ni synchro labiale EN n'a été faite.

## 3. Vidéos

- Teaser d'introduction : une seule adresse, française (`src/services/locale/teaser.ts`) ; l'anglais joue le
  teaser français, signalé en console.
- Sous-titres : fichiers dans Gumlet (décision du 9 décembre). Au lot M6b, aucune vidéo Ava n'avait de piste ;
  non relu dans Gumlet pendant ce lot (pas d'accès). Génération et envoi : M6c, proposé, non accordé.

## 4. Questionnaire et analyse

- Questionnaire classique : 29 textes validés (`questionnaire.*`). Questionnaire à la voix (`conversational-v2`) : 97 textes d'écran
  et 12 questions en brouillon → français en production.
- Langue dans Notion (M8b) et lecture française en base : livrées ; aucune session anglaise en production pour les
  observer.

## 5. Contrôles existants

- Porte de publication (écrans seulement : ni répliques, ni questions, ni vidéos) — section 0.
- Garde anti-`"fr"` (`noHardcodedLocale.test.ts`), liste d'exceptions vide.
- E2E : parcours écrans anglais (M3b) et, depuis M10, **parcours complet avec un échange à la voix** (accueil →
  appel → fin → questionnaire, services simulés).
- Admin › Alertes : filtre et tableau **par langue de session** (M10).
- Juge `native_language` : rapport par langue avec code, corpus, total et part native (M10). Corpus anglais seul.

## 6. Ce qui reste pour mériter « Publique » en anglais

| Action | Qui | Coût |
| --- | --- | --- |
| Relire et valider 97 textes du questionnaire à la voix, 12 questions, 1 réplique de Max | Ulrich ou relecteur natif | humain |
| Traduire et valider les textes vidéo (si les extraits doivent être choisis en anglais) | relecteur | humain (brouillons LLM : à annoncer) |
| Choisir les voix EN (TTS, HeyGen, Anam) et le dictionnaire STT | Ulrich | écoutes ; minutes d'avatar à annoncer |
| Teaser anglais, pistes de sous-titres Gumlet (M6c) | Ulrich | production vidéo |
| Recette native : parcours, dix échanges Max puis Emma, synchro labiale ordinateur et iPad | humain | minutes et LLM à annoncer |
| Décider : garder l'anglais « Publique » en production pendant ce temps, ou le repasser en « Sandbox » | Ulrich | réglage, sur accord |
