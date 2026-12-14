# Prompt de reprise — Soleure, lot 2 : budget et mesure

À coller dans un nouveau chat du projet Ava.

```text
Ava (memoways/ava-proto1) — Soleure, lot 2 : vue « Festival », budget et mesure.

Lis en entier la tâche Notion Gamilab https://app.notion.com/p/43462322e595810fb857faba9b3cb239 (sections 4, 5 et 6 C),
puis AGENTS.md, CLAUDE.md, docs/etat_courant.md et docs/plan_soleure_places_stations.md.

État au 14 décembre 2026 : le lot 1 (places simultanées et stations vidéo) est fusionné ; vérifie son SHA sur main et
si la migration 20261214120000_conversation_seats.sql a été appliquée par Lovable (fonction
public.acquire_conversation_seat présente). Les décisions de places sont dans private.conversation_admissions
(raison voice_full = refus), les places dans private.conversation_seats. Limites encore désactivées en production
sauf accord écrit d'Ulrich : vérifie la clé concurrency_limits avant de conclure.

Avant de coder : revérifie main, les tarifs (Tavus, Anam, ElevenLabs, Deepgram) et le solde OpenRouter ; signale les
écarts, puis un court plan dans docs/.

Périmètre (section 6 C) : vue « Festival » dans le back-office — places en direct, par jour et en cumul :
conversations vidéo et voix, refus, minutes vidéo, crédits voix, coût du modèle, minutes de transcription
(Deepgram, à mesurer) ; enveloppe saisie avec alertes à 50, 80 et 100 % ; plafond de minutes vidéo par jour qui
fait passer la vidéo en voix ; coupe-circuit « voix partout » au même endroit ; export pour le bilan. Ne pas
refaire le lot 1.

Autorisations : aucun réglage de production sans accord d'Ulrich ; SQL appliqué via le chat Lovable ; Edge
Functions redéployées explicitement et vérifiées par un appel réel ; Base Caractères Notion en lecture seule ;
aucun accès au Trousseau.

Validations : tests des alertes, du plafond vidéo et du coupe-circuit ; qualité locale et tests de garde verts ;
CI verte sur le HEAD exact.

Livraison : commit, PR, fusion par ship-pr.mjs, CHANGELOG, etat_courant et tâche Notion à jour, prompt de reprise
du lot suivant (essai réel à 12, section 6 D) dans docs/. Un seul lot, puis arrêt avec une explication simple.
```
