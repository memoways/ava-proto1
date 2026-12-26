# Plan — nouvelle adresse publique d'Ava

Demande d'Ulrich, 17 décembre 2026 : passer de `https://proto1.parle-a-ava.com` à
`https://www.experience.ou-est-ava.com`, l'ancienne adresse redirigeant vers la nouvelle.

## État au 26 décembre 2026

Bascule faite le 19 décembre vers 16 h 50, avec l'accord d'Ulrich : `www.experience.ou-est-ava.com` est l'adresse
principale. La suite de ce plan décrit la préparation ; le détail de la bascule est dans la
[tâche Notion](https://app.notion.com/p/43962322e59581aeb0b7d0cb6b3d62cb).

Vérifié le 26 décembre, sans rien modifier :

- `experience.ou-est-ava.com`, `proto1.parle-a-ava.com` et `ava-proto1.lovable.app` redirigent en 301 vers la nouvelle
  adresse, chemin et paramètres conservés (essai avec `/test/abc?x=1`). `www.ou-est-ava.com` répond toujours.
- `verify-public-access`, `redeem-test-invitation` et `manage-test-invitations` acceptent la nouvelle et l'ancienne
  `Origin`, et pas une adresse inconnue.
- PostHog (projet « AVA prototype 1 ») reçoit les données de la nouvelle adresse : tours de conversation sur ordinateur
  jusqu'au 26, et sur téléphone par un lien d'invitation le 22.

Mot de passe d'entrée : essayé par Ulrich sur la nouvelle adresse le 26 décembre, il fonctionne.
Sans preuve à ce jour : ancien lien d'invitation suivi jusqu'à une partie, lien d'invitation créé
dans l'admin, statistiques Grain, testeurs et équipe prévenus.

## État relevé le 17 décembre 2026

- Les deux domaines ont leurs DNS chez Infomaniak (`ns11` / `ns12.infomaniak.ch`). Aucun enregistrement CAA sur
  `ou-est-ava.com`.
- `proto1.parle-a-ava.com` → A `185.158.133.1` (Lovable), seul domaine principal connu.
- `experience.ou-est-ava.com` et `www.experience.ou-est-ava.com` n'existent pas encore dans les DNS.
- `www.ou-est-ava.com` est un autre site (e42.ch) : **ne pas toucher à ses enregistrements**.
- Lovable redirige déjà `ava-proto1.lovable.app` vers le domaine principal en 301, chemin et paramètres conservés
  (vérifié avec `/test/abc?env=sandbox-ulrich&x=1`). Le même mécanisme doit servir pour l'ancienne adresse.

## Ce qui dépend de l'adresse

- `verify-public-access` (mot de passe d'entrée), `redeem-test-invitation` et `manage-test-invitations` n'acceptent que
  des adresses connues : liste commune `supabase/functions/_shared/publicOrigins.ts`.
- Les liens d'invitation et de station prennent l'adresse de la page ouverte : rien à changer.
- Le navigateur range ses données par adresse. Après la bascule, chacun ressaisit le mot de passe, autorise de nouveau
  le micro, se reconnecte à l'admin ; une partie en cours et les réglages gardés dans le navigateur ne suivent pas.
  Basculer hors d'une séance de test.

## Ordre de bascule

1. Fusionner la liste commune, puis redéployer les trois fonctions par Lovable (production, accord d'Ulrich). Preuve :
   une requête `OPTIONS` avec la nouvelle `Origin` doit la renvoyer dans `Access-Control-Allow-Origin`.
2. Lovable › More › Domains › Connect domain : `www.experience.ou-est-ava.com`, type « Subdomain », « Set up manually ».
   **Ne pas encore choisir « Set as primary ».**
3. Infomaniak, zone `ou-est-ava.com` : ajouter les enregistrements A (et AAAA si affiché) et TXT donnés par Lovable.
4. Faire de même pour `experience.ou-est-ava.com`, pour qui tape l'adresse sans `www`.
5. Attendre « Active » et le certificat.
6. « Set as primary » sur `www.experience.ou-est-ava.com`. `proto1.parle-a-ava.com` **reste connecté** et ses DNS restent
   en place : c'est ce qui porte la redirection. Garder aussi le domaine `parle-a-ava.com` renouvelé.
7. Vérifier : 301 depuis l'ancienne adresse avec chemin et paramètres, mot de passe, invitation, admin, micro et un appel.

Retour arrière : remettre `proto1.parle-a-ava.com` en principal dans Lovable.

## Non vérifié

- La documentation Lovable ne dit pas si un sous-domaine à deux niveaux (`www.experience`) est accepté. En cas de refus,
  `experience.ou-est-ava.com` devient l'adresse principale ; la liste commune l'accepte déjà.
- Restrictions éventuelles par adresse dans les comptes PostHog et Grain.
