# Audit technique, lot A3c : quotas anonymes et surface HTTP (I6, I10, I11) — 22 décembre 2026

Source : [rapport A1](audit_technique_20261222.md). Rien en production, site non publié.

## Cadrage

1. **Lu en base (SELECT seulement)** : les quotas ne comptent que par identité (`private.game_rate_limits`) ; 27 identités
   anonymes créées le 21 décembre, 128 identités ayant appelé le modèle. Alertes de panne allumées en production.
2. **I6** : en plus du quota par identité, un plafond par adresse (hachée, un `/64` IPv6 compte pour une adresse) et un
   plafond global, par minute (ou fenêtre du quota) et par 24 h. 300 nouvelles identités anonymes par adresse et par 24 h.
   RPC `consume_edge_rate_limit` réservée à `service_role`. Les plafonds sont dans `private.edge_rate_caps` : modifiables
   par SQL sans redéploiement.
3. **Dimensionnement** : une salle entière derrière une seule adresse (20 joueurs à la fois, environ 200 par jour).
4. **Une panne du plafond ne bloque jamais un appel** (journal `caps unavailable, NOT applied`) ; le quota par identité reste.
5. **Alerte de volume** : à la moitié d'un plafond global, ou au premier refus, un incident `volume` part par les alertes de
   panne de la production (un message par épisode, il expire seul).
6. **I10** : CORS limité aux adresses publiques, aux aperçus Lovable de ce projet et à `localhost` ; en-têtes `nosniff`,
   `no-referrer`, `no-store`. Le 504 de `proxy-llm` reçoit ses en-têtes CORS.
7. **I11** : sur les fonctions des joueurs, le texte du fournisseur et de la base reste au journal ; le navigateur reçoit un
   code court et `request_id`. Les codes ElevenLabs sont gardés (l'app choisit son repli dessus). Tailles d'entrée bornées.
8. **Sans changer le jeu** : mêmes réponses sur le chemin normal ; une requête de base de plus par appel payant.

## Ordre de mise en ligne (Lovable)

1. Migration `20261222200000_edge_rate_caps.sql`.
2. Redéploiement de toutes les fonctions sauf `mcp` (l'enveloppe commune est dans `_shared/httpSurface.ts`).
3. Preuves : origine inconnue sans `Access-Control-Allow-Origin` ; erreur générique ; plafond par adresse refusé (429) ;
   un tour de jeu normal.

Si les fonctions partent avant la migration : plafonds absents, signalés au journal, rien ne casse.

## Retour arrière

- Plafonds : `UPDATE private.edge_rate_caps SET address_window = …` (relever), ou vider la table (plus aucun plafond).
- `GAME_SECURITY_ENFORCED=false` éteint quotas et plafonds (incident seulement).
- CORS et erreurs : redéployer la version précédente des fonctions ; une origine oubliée s'ajoute à `publicOrigins.ts`.

## Limites connues

- **Plafond global épuisable** : une attaque répartie sur beaucoup d'adresses peut le remplir et refuser les vrais joueurs
  jusqu'à la fin de la fenêtre. C'est le prix d'un coût borné ; l'alerte prévient.
- **Inscriptions anonymes** : le réglage Supabase n'est pas piloté d'ici ; la limite porte sur les identités qui appellent
  une fonction payante.
- **En-têtes du site** : Lovable n'envoie ni CSP ni `X-Frame-Options`. Une CSP minimale est en `<meta>`, et l'app refuse
  elle-même le cadre d'un autre site sur les adresses publiques (un lien ouvre l'onglet).
- **Jeton signé (reste de G2) reporté** : les plafonds bornent désormais le coût d'une identité créée à volonté ; le jeton
  demanderait un chemin de plus pour les admins et les invitations, sur 14 fonctions.
- `mcp` (généré par Lovable) garde son CORS et ses messages.
- Essai depuis un téléphone par l'adresse IP locale (`http://192.168…`) : refusé par le CORS, comme tout hôte inconnu.
- Un refus au plafond du jour reste jusqu'à la fin de sa fenêtre de 24 h ; relever la ligne du plafond le lève.
- Le code Edge n'a pas de test Deno : la logique est testée dans les modules `_shared` et la RPC sous PGlite.
