# Constat — invitations refusées au test de Quentin (4 décembre 2026)

Lot « Préparation de la campagne de tests du 11 décembre », 7 décembre 2026. Sources : base Lovable Cloud
(lecture seule par le MCP Lovable Ava), transcription MeetGeek de la page Notion
[04.12.2026 (Quentin)](https://app.notion.com/p/42962322e59580a08079ee415f70d3fd), code du dépôt.
Heures en UTC (Suisse = UTC + 1). L'appel commence à 10:01:39 : « 31:38 » = 10:33, « 39:44 » = 10:41.

## Ce que disent les deux messages

| Message vu par le testeur | Ce qui s'est passé côté serveur |
|---|---|
| « Mot de passe incorrect ou invitation indisponible. » | la fonction SQL `redeem_external_test_invitation` a refusé (réponse `ok: false`) |
| « Impossible de vérifier l'invitation. Réessayez dans quelques instants. » | l'appel n'a pas abouti ; ici, la limite de **5 essais par navigateur et par 10 minutes** (`redeem-test-invitation`, erreur 429) |

## Chronologie reconstituée (base de données)

| Heure | Invitation (sandbox-benoit) | Fait |
|---|---|---|
| 09:53 | 1 « Quentin Blum », un seul testeur | créée |
| 10:10 | 1 | ouverte par le navigateur de Quentin (`ccc919c7…`), accès valable jusqu'au 5 déc. 23:59 |
| 10:24 | 1 | session de Quentin (Emma puis Max) |
| 10:32 → 10:35 | 2, 3, 4 | Benoît veut « recharger complètement » et génère de nouveaux liens ; 2 et 3 révoquées en 2 min, jamais ouvertes |
| 10:33 → 10:43 | — | **17 essais** du navigateur de Quentin dans la même fenêtre de 10 min : 5 vérifiés et refusés, 12 bloqués par la limite |
| 10:34 | 1 | révoquée |
| 10:39 | 5 | ouverte par un **autre** navigateur (Benoît : « New window… moi j'arrive »), ce qui la lie à lui |
| 10:40 | 5 | deux nouveaux onglets de Quentin (`bb29c3c3…`, `2edbe6ca…`) : 2 essais chacun, refusés (lien déjà lié à Benoît) |
| 10:41 → 10:43 | 6 | ouverte par un troisième navigateur ; session 10:43 → 10:52 |
| 11:09 → 11:11 | 7, « Plusieurs testeurs » | ouverte au téléphone de Quentin après 3 essais (saisie manuelle puis copie depuis WhatsApp) |

Rien dans les données n'indique une faute de frappe, une casse ou des espaces : le mot de passe est normalisé
(majuscules, séparateurs retirés) avant comparaison, et les invitations 2 à 4 n'ont jamais été refusées pour un
mauvais code.

## Cause prouvée

La fonction SQL en service (version `drizzle/migrations/0001`, lue en base le 7 décembre) contient :

```sql
IF EXISTS (SELECT 1 FROM external_test_access_grants g
           WHERE g.anonymous_user_id = <ce navigateur> AND g.invitation_id <> <nouvelle invitation>
             AND g.expires_at > now()) THEN RETURN; END IF;
```

Un navigateur qui a déjà ouvert une invitation garde un accès jusqu'à la fin de sa validité, **même quand
l'invitation est révoquée**. Tant que cet accès existe, le bon mot de passe de toute autre invitation est refusé.
Chaque nouveau lien envoyé à Quentin dans le même navigateur était donc refusé d'avance ; les essais répétés ont
ensuite déclenché la limite, d'où le second message.

Deux facteurs aggravants :

1. **La console ne peut pas réafficher un mot de passe** : la colonne `code_ciphertext`
   (`supabase/migrations/20261108110000_…`, 8 novembre) n'a jamais été appliquée en base. Seule voie offerte :
   générer un nouveau lien, précisément ce qui déclenche le refus.
2. **Ouvrir le lien d'un testeur soi-même** lie une invitation « un seul testeur » au navigateur de l'animateur
   (invitation 5).

## Correctif (ce lot)

- `supabase/migrations/20261207120000_external_test_invitation_switch_and_code_copy.sql` : le bon mot de passe
  d'une invitation valide remplace l'accès précédent du navigateur (un seul accès par navigateur, comme avant).
  Inchangés : liaison d'une invitation « un seul testeur » à son premier navigateur, période de validité,
  révocation, comparaison du code. Ajoute aussi la colonne `code_ciphertext` manquante.
- Écran du mot de passe : sur la limite d'essais, le message dit « Trop d'essais depuis ce navigateur. Patientez
  N minutes, puis entrez le mot de passe une seule fois. » au lieu de « dans quelques instants ».
  L'en-tête `Retry-After` n'est pas exposé au navigateur (CORS) : l'attente affichée est en pratique 10 minutes,
  durée maximale de la fenêtre.
- Tests : `src/integration/externalTestInvitationSwitch.integration.test.ts` rejoue le 4 décembre (refus avec la
  fonction en service, accès avec le correctif, autres refus conservés) ; `src/services/externalTestInvitations.test.ts`.

**Non fait : la migration n'est pas appliquée.** Elle touche la base commune (production comprise) ; elle attend
l'accord d'Ulrich, puis s'applique par le chat Lovable (prompt prêt dans
[configuration_campagne_tests_decembre.md](configuration_campagne_tests_decembre.md#prompt-lovable--migration-des-invitations)).
Aucune Edge Function ne change : `redeem-test-invitation` et `manage-test-invitations` gèrent déjà la colonne
présente ou absente ; aucun redéploiement nécessaire.

## Consigne pour Benoît tant que la migration n'est pas appliquée

1. Une invitation par testeur, case **« Plusieurs testeurs » cochée** (le lien ne sert qu'à lui, mais il peut
   changer d'appareil ou d'onglet privé). Période : du jour du test à J + 7.
2. Envoyer lien et mot de passe **par écrit** (mail ou WhatsApp) pour un copier-coller.
3. **Ne jamais ouvrir le lien du testeur soi-même** ; pour essayer, « Tester moi-même » dans le back-office.
4. En cas de souci dans l'appel : recharger **le même lien** (l'accès revient sans mot de passe). Ne pas
   régénérer de lien pour le même navigateur.
5. Si un nouveau lien est inévitable : le testeur l'ouvre dans un **autre navigateur** ou une fenêtre privée
   neuve, et n'entre le mot de passe qu'une fois. Après un refus, attendre 10 minutes.
