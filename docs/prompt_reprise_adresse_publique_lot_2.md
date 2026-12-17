# Prompt de reprise — nouvelle adresse publique, lot 2 (bascule)

```text
Ava, nouvelle adresse publique, lot 2 : brancher https://www.experience.ou-est-ava.com et rediriger l'ancienne adresse
https://proto1.parle-a-ava.com. Dépôt /Users/ulrich/CodeProjects/memoways/ava-proto1, main à jour.

Lis AGENTS.md, docs/etat_courant.md et docs/plan_changement_adresse_publique.md (état relevé, ordre, retour arrière).
Le lot 1 a ajouté la liste commune supabase/functions/_shared/publicOrigins.ts ; les fonctions servies ne changent
qu'après redéploiement.

Première action : envoyer une requête OPTIONS avec Origin: https://www.experience.ou-est-ava.com à verify-public-access,
redeem-test-invitation et manage-test-invitations. Si Access-Control-Allow-Origin ne renvoie pas cette adresse, demander
l'accord d'Ulrich puis faire redéployer ces trois fonctions par Lovable (projet
1265958d-b74e-40f2-917d-182fe05163fc), et refaire la requête.

Ensuite accompagner Ulrich, une seule action à la fois : connexion du domaine dans Lovable, enregistrements A et TXT chez
Infomaniak, même chose sans www, attente de « Active », puis « Set as primary ». Vérifier chaque étape soi-même (dig,
curl) avant de donner la suivante. Ne pas toucher à www.ou-est-ava.com ni aux DNS de proto1.parle-a-ava.com. Ne pas
déconnecter proto1.parle-a-ava.com de Lovable : il porte la redirection.

Validation : 301 depuis l'ancienne adresse avec chemin et paramètres conservés ; mot de passe, lien d'invitation, admin,
micro et un appel sur la nouvelle. Vérifier les restrictions d'adresse PostHog et Grain. Puis mettre à jour l'adresse dans
README.md, docs/etat_courant.md et CHANGELOG.md, livrer par la garde, et donner la suite ou dire que tout est fini.
```
