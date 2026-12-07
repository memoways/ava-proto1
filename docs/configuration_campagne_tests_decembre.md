# Configuration de la campagne de tests du 11 au 26 décembre 2026

Lot « Préparation de la campagne de tests », 7 décembre 2026. **Document de décision : rien n'a été modifié.**
Chaque changement de réglage ou de texte attend l'accord explicite d'Ulrich dans le chat.

Campagne (base Notion « Tests utilisateurs ») : 10 tests en visio menés par Benoît, du 11 au 26 décembre
(11 : Fiden, Danli, + 1 ; 14 : Joaquim, Daniela ; 15 : Marc ; 16 : Laetitia, Cinzia ; 17 : Mael ; 26 : Dorian).
Site publié : `51e01868` (`data-commit-sha` lu le 7 décembre à 18 h), lot 17 des extraits compris.

## 1. Accès des testeurs

Cause prouvée de la panne du 4 décembre et correctif : [constat](constat_invitation_refusee_20261204.md).
Le correctif n'agit qu'une fois la migration appliquée (prompt Lovable plus bas) **et** le site republié pour le
nouveau message. D'ici là, la consigne à Benoît du constat suffit à éviter la panne (une invitation « Plusieurs
testeurs » par personne, mot de passe envoyé par écrit, jamais de lien régénéré pour le même navigateur).

## 2. Réglages qui changent ce que voit un testeur

Lus en base le 7 décembre (`admin_settings` par environnement, version d'orchestration publiée). Une clé absente
prend la valeur par défaut du code, indiquée entre parenthèses.

| Domaine | sandbox-benoit (tests) | sandbox-ulrich (réglé par les lots 13 à 17) | Effet pour le testeur |
|---|---|---|---|
| **Sortie** | avatar vidéo : Max sur **Tavus**, Emma sur Anam | **voix seule** (ElevenLabs), Max sans avatar | visage animé ou non ; coût vidéo (Benoît : « je désactiverai la vidéo » si l'essai dure) |
| **Cadre bénévole des personnages** | **désactivé** (`frame.enabled: false`) | activé | désactivé : le personnage ne reçoit ni le texte « bénévole d'un dispositif de soutien », ni la consigne film vu / pas vu, ni la posture ; il garde seulement l'ouverture « cellule de soutien » des premiers échanges |
| Passages Max ↔ Emma | 1 par session | 8 par session | chez Benoît, un seul passage possible |
| **Extraits du film : moment** | « Pendant la parole » (défaut) | « À la phrase repère » | la phrase repère évite l'extrait qui tombe avant la phrase qui l'appelle (hôtel, lots 14 à 16) |
| Extraits : espacement | 2 tours | 1 tour | Quentin a perçu les extraits comme du « teasing » |
| Case « Après la réplique » (par vidéo, Notion) | commune aux environnements | idem | — |
| **Cinématiques : calage** | non calées (`OVERLAY_CUE_ALIGNED` faux) | calées sur la phrase repère | idem extraits |
| Cinématiques : espacement | 2 tours | 3 tours | — |
| Cinématiques sur téléphone | son actif, format portrait | coupées, format courant | concerne un test fait au téléphone |
| **Recherche des souvenirs** | simple, vivier de 11 | **fusionnée** (question + réécriture), vivier de 30 | souvenirs plus justes chez Ulrich (lots 5 et 13) ; latence non mesurée chez Benoît |
| Longueur maximale d'une réplique (jetons) | 360 | 700 | le crescendo (3 phrases au début, 5 ensuite) borne déjà la longueur ; 360 peut couper un récit développé |
| Modèle du personnage : fournisseur | aucun choix | le plus rapide (`sort: latency`) | latence |
| Voix pendant la génération (`VOICE_STREAMED_LLM`) | non | oui | voix seule uniquement ; sans effet en avatar |
| Fin de parole (mains libres) | 800 ms + 550 ms | 850 ms + 650 ms | chez Ulrich, la personne peut hésiter un peu plus sans être coupée |
| Émotions : rythme par personnage (`pacing`) | défaut | réglé (Max sans éclat, Emma avec) | intensité de la voix |
| Questionnaire dans l'app | questions de base | + questions complémentaires | secondaire : Benoît interroge en visio |
| Fiche envoyée (compression) | complète (défaut) | complète | identique |
| Appareils (`ava_device_services`) | identique | identique | téléphone en voix seule, ordinateur et tablette selon le réglage général |
| Langues | FR public, EN/DE sandbox | idem | identique |

## 3. Configuration proposée (à valider)

Principe : **un seul réglage pour les dix tests**, pour pouvoir comparer les retours, et le réglage déjà écouté
par Ulrich plutôt que des valeurs jamais essayées ensemble.

| # | Proposition pour sandbox-benoit | Pourquoi | Décision d'Ulrich |
|---|---|---|---|
| 1 | **Activer le cadre bénévole** avec le texte publié chez Ulrich | sans lui, le personnage ignore le rôle que le joueur croit avoir ; Quentin ne savait pas quoi dire | à décider |
| 2 | Extraits et cinématiques **« À la phrase repère »**, espacement extraits **2 tours** | calage écouté par Ulrich ; 2 tours ménage le sentiment de « teasing » | à décider |
| 3 | Recherche **fusionnée, vivier 30** | réglage des lots 13 à 17 | à décider |
| 4 | Passages Max ↔ Emma : **3 par session** | 1 bride l'essai, 8 n'a pas été voulu pour un premier contact | à décider |
| 5 | Longueur 700, fournisseur le plus rapide, fin de parole 850 + 650 ms, rythme des émotions d'Ulrich | aligné sur ce qui a été écouté | à décider |
| 6 | **Sortie : choisir une fois pour toute la campagne** | voir ci-dessous | à décider |

Sortie (point 6), deux options :

- **A. Voix seule** (recommandée si la campagne juge le récit et le rôle) : c'est la configuration où le calage des
  extraits a été réglé et écouté ; pas de coût vidéo ; pas de durée à surveiller.
- **B. Avatar vidéo** (si la campagne doit aussi juger le réalisme des visages, comme l'a fait Quentin) : garder
  Tavus/Anam ; **le calage à la phrase repère n'a pas été écouté en mode avatar** ; prévoir une durée maximale
  (900 s aujourd'hui côté Tavus).

Mode d'application après accord : copie des valeurs dans Admin › Expérience sur sandbox-benoit (par Ulrich ou par
l'agent avec son accord), puis une écoute d'un appel complet avant le 11 décembre.

## 4. Rôle du joueur et accueil — où cela se décide

| Ce que voit ou reçoit qui | Où | État au 7 décembre |
|---|---|---|
| Film d'introduction (vidéo « teaser ») | média du parcours (`IndexPRD4`, phase `teaser`) | joué en premier ; à revoir par Ulrich : dit-il le rôle ? |
| Question « J'ai vu / je n'ai pas vu le film » | `FilmQuestionScreen.tsx` | réponse transmise au personnage et au Game Master |
| Phrase « Ils ont besoin de ton soutien. Approche-les avec douceur. » | `CharacterSelectScreen.tsx` | **seule indication du rôle donnée au joueur** |
| Trois cartes « Tu es bénévole. / Ton rôle : être là. / Ce que tu sais déjà. » | `volunteerBriefing.ts`, `VolunteerBriefingScreen.tsx` | codées, **retirées du parcours le 12 octobre** (plan [onboarding](plan_onboarding_benevole.md)) |
| Cadre bénévole du personnage et du Game Master | version d'orchestration publiée par environnement (`experienceFrame.ts`) | activé chez Ulrich, **désactivé chez Benoît** |
| Ouverture de l'appel (« tu savais que la cellule de soutien allait t'appeler… ») | `OPENING_PHASE_CONTEXT`, `volunteerBriefing.ts` | toujours envoyée pendant les premiers échanges |
| Fiche des personnages | base Caractères Notion (lecture seule) | inchangée |

Options pour Ulrich (aucune n'est codée ; plusieurs peuvent se combiner) :

1. **Consigne orale de Benoît** avant chaque test (rôle, ce qu'on peut demander). Rien à coder ; non reproductible
   hors visio.
2. **Activer le cadre bénévole chez Benoît** (proposition 1 ci-dessus) : les personnages jouent le rôle que le
   joueur est censé avoir. Réglage seulement.
3. **Remettre les trois cartes bénévole** entre la question du film et le choix du personnage. Textes existants,
   à relire par Ulrich (ils disent « la famille sait que la cellule de soutien va appeler ») ; lot de code court.
4. **Une carte « Ta mission »** plus concrète : écouter, comprendre ce qui s'est passé, puis faire un bilan
   (suggestion de Quentin). Nouveau texte d'Ulrich ; lot de code court.
5. **Trois suggestions de questions** affichées après un silence au début de l'appel (demande de Quentin). Textes
   fixes par personnage écrits par Ulrich, ou proposés par le Game Master ; lot de code moyen, à concevoir.
6. **Changer de rôle** (enquêteur plutôt que bénévole, préféré par Quentin) : décision éditoriale qui touche le
   cadre, l'ouverture et les fiches Notion. Hors campagne de décembre.

## Prompt Lovable — migration des invitations

À coller dans le chat Lovable Ava **seulement après l'accord d'Ulrich** :

````text
Contexte : au test du 4 décembre, un testeur ne pouvait plus entrer avec un nouveau lien d'invitation :
la fonction redeem_external_test_invitation refuse le bon mot de passe d'une nouvelle invitation quand le
navigateur garde un accès encore valide d'une autre invitation, même révoquée. La console ne peut pas non
plus réafficher un mot de passe, car la colonne code_ciphertext n'existe pas en base.

Tâche : applique exactement la migration du dépôt
supabase/migrations/20261207120000_external_test_invitation_switch_and_code_copy.sql
(ajout de la colonne code_ciphertext si absente, et nouvelle version de public.redeem_external_test_invitation
sans le blocage « autre accès en cours » ; le reste de la fonction est identique). Elle est rejouable.

Ne touche à aucune donnée, aucune autre table, aucune autre fonction, aucune Edge Function.
Enregistre-la dans drizzle/migrations (nouveau fichier, journal et snapshot) et commite sur main.
Confirme ensuite : la colonne code_ciphertext existe sur public.external_test_invitations, et le corps de
public.redeem_external_test_invitation ne contient plus « g.invitation_id <> v_invitation.id ».
````
