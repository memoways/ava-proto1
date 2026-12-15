# Prompt de reprise — Soleure, lot 3 : essai réel à 12

À coller dans un nouveau chat du projet Ava, après publication du site avec le lot 2.

```text
Ava (memoways/ava-proto1) — Soleure, lot 3 : essai réel à 12 (2 vidéo + 10 voix) et mesure du coût réel.

Lis la tâche Notion Gamilab https://app.notion.com/p/43462322e595810fb857faba9b3cb239 (sections 3, 4 et 6 D), puis
AGENTS.md, CLAUDE.md, docs/etat_courant.md, docs/plan_soleure_places_stations.md et
docs/plan_soleure_budget_mesure.md. Repars du main à jour, sur une nouvelle branche.

État au 15 décembre 2026 : lot 1 (places, stations, écran « ligne occupée ») et lot 2 (Diffusion › Festival : budget,
plafond vidéo, « Voix partout », mesure) fusionnés. Vérifie avant tout, en lecture seule :
- le SHA publié (data-commit-sha de la page) contient le lot 2 ;
- public.admin_festival_report et private.conversation_usage existent en base ;
- concurrency_limits en production est toujours éteint et sans station ; festival_budget n'y est pas réglé.

Première action : un appel voix court sur sandbox-ulrich, puis lire private.conversation_usage (une ligne
transcription, secondes plausibles) et l'écran Diffusion › Festival. Sans cette ligne, corriger la mesure avant l'essai.

Périmètre (section 6 D) :
1. Relever ce qui est lisible sans compte : offres et tarifs Tavus, Anam, ElevenLabs, Deepgram. Solde OpenRouter : dans
   le back-office, tableau des abonnements. Demander à Ulrich le reste, une action à la fois.
2. Préparer l'essai sur sandbox-ulrich : 2 stations déclarées, 2 vidéo / 10 voix, enveloppe et plafond vidéo d'essai.
   Feuille de déroulé courte dans docs/ : qui appelle quoi, quand, ce qu'on regarde.
3. Pendant l'essai : 2 tablettes vidéo + 10 appels voix en même temps, 3e vidéo (passe en voix), 11e voix (refus),
   onglet fermé (place rendue après 90 s), « Voix partout » allumé puis éteint, plafond vidéo atteint.
4. Après : erreurs 429 ou 5xx par service, temps de réponse à 12 contre un appel seul, export CSV, coût mesuré contre
   factures et contre la section 4. Écrire le constat dans docs/ et proposer enveloppe, plafond et offres.
Ne corriger que ce que l'essai montre cassé ; une correction importante devient un lot à part.

Pièges connus :
- Refus = private.conversation_admissions avec reason voice_full. video_full, not_station, voice_everywhere,
  video_daily_cap et budget_reached sont des passages en voix.
- Place occupée = released_at vide ET heartbeat_at de moins de 90 s.
- Limites allumées sans station déclarée : plus personne n'a la vidéo.
- festival_budget est propre à chaque environnement : régler la sandbox ne règle pas la production.
- Aucun banc d'essai pendant l'essai : il partage le quota du modèle.
- Nouveaux visiteurs : 30 par heure et par adresse réseau par défaut, risque si 12 appareils partagent un Wi-Fi.

Limites : aucun réglage de production sans accord d'Ulrich ; aucune souscription d'offre ; SQL via le chat Lovable ;
Edge Functions redéployées explicitement et vérifiées par un appel réel ; Base Caractères Notion en lecture seule ;
aucun accès au Trousseau.

Livraison : constat et plan dans docs/, tests si du code change, CI verte, PR, fusion par ship-pr.mjs, CHANGELOG,
etat_courant et tâche Notion à jour. Un seul lot, puis arrêt avec une explication simple et le prompt de reprise du lot
suivant (activation en production, section 6 A), précédé de son explication : ce qu'il fait, pourquoi, quand, avant de
le lancer, comment.
```
