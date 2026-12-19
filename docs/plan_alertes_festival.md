# Alertes de panne pour le festival (Soleure, janvier 2027)

Tâche Notion : https://app.notion.com/p/39515ea2014640bb81bbca4fbe551494. Canal choisi par Ulrich : Telegram. Règle approuvée le
19 décembre 2026.

## Ce que fait le lot 1

Quand un appel écrit une erreur dans les journaux, la base vérifie l'environnement de cet appel, ouvre ou ferme une panne et demande
l'envoi du message. Entre deux erreurs, rien ne tourne.

**Pas de minuterie (choix d'Ulrich, 19 décembre 2026).** La première version passait chaque minute, soit 1 440 fois par jour. Lovable
compte chaque passage d'une tâche programmée en crédits et garde alors la base active. Ulrich ne veut payer que le message envoyé.
La minuterie n'a jamais été installée.

| Alerte | Déclenchement par défaut | Message |
|---|---|---|
| Service en panne | 3 erreurs du même service en 5 minutes | « 🔴 Production, 14 h 32 : le modèle ne répond plus. 2 appels touchés. » |
| Personnage muet | 3 réponses ratées de suite dans un appel | « 🔴 Production, 14 h 32 : un appel est muet, 3 réponses ratées de suite. » |
| Vidéo coupée | 2 appels perdent la vidéo en 10 minutes | « 🔴 Production, 14 h 32 : la vidéo coupe. Les appels continuent en voix. » |

- Services distingués : modèle, limite de requêtes, voix, transcription.
- Un message au début, un à la fin. La fin demande un vrai succès et 5 minutes sans erreur.
- Le message de fin part au premier appel qui remarche après ces 5 minutes. Personne ne joue : il attend l'appel suivant.
- Une heure sans erreur ni succès : la panne se ferme sans message, pour que la suivante alerte de nouveau.
- Telegram injoignable : trois essais en 13 secondes, puis un nouvel essai à chaque ligne d'appel, pendant 30 minutes. Un message peut arriver deux fois si la base ne répond pas
  juste après l'envoi.
- Ne comptent pas : erreur isolée, réplique interrompue, contenu refusé par le modèle, micro refusé, passage en voix prévu, limite
  de démarrages vidéo, bancs de mesure.
- Aucun nom ni parole de joueur. Rien ne passe par l'appel : la surveillance lit la base après coup.

Réglages : Admin › Qualité › Alertes, par environnement (`admin_settings.incident_alerts`), **éteint partout par défaut**, sans repli
sur la production. Les trois types d'alerte sont fixés dans le code ; les nombres et les durées se règlent.

## Pièces

- `supabase/migrations/20261219120000_incident_alerts.sql` : détection, état, accès.
- `supabase/migrations/20261219170000_incident_alerts_on_event.sql` : déclenchement à l'arrivée d'une erreur (`pg_net` pour l'envoi).
- `supabase/functions/incident-alerts` : envoi Telegram. Secrets `TELEGRAM_BOT_TOKEN` et `TELEGRAM_ALERT_CHAT_ID`.
- `IndexPRD4.tsx` : deux traces ajoutées dans `voice_error_events`, `stt` et `video`.
- `IncidentAlertsPanel.tsx` : réglages, message d'essai, dernières pannes, avertissement si la surveillance n'est pas installée.

Arrêt complet : `DROP FUNCTION private.incident_alert_on_event() CASCADE;`

## Vérifié avant livraison

Règle rejouée en lecture seule sur 30 jours, sandboxes comprises : 6 alertes, toutes sur un vrai incident. Modèle retiré (1er et
2 décembre), limite de requêtes (11 décembre), appels muets (8, 16 et 18 décembre). Transcription et vidéo ne se rejouent pas : leurs
erreurs n'étaient pas datées avant ce lot.

## Mise en service (accord d'Ulrich à chaque étape)

1. Fait le 19 décembre : migration de détection, par le chat Lovable (`0044`).
2. Fait le 19 décembre : fonction `incident-alerts` déployée, 401 sans jeton. À redéployer avec les nouveaux essais d'envoi.
3. Fait le 19 décembre : bot créé par Ulrich, deux secrets saisis par lui.
4. Fait le 19 décembre : message d'essai reçu depuis l'admin.
5. À faire : migration du déclenchement, puis publication.
6. À faire : panne d'essai sur `sandbox-ulrich`, puis en production.

## Limites

- Lovable ou la base entièrement en panne : aucune alerte. Il faut une surveillance extérieure.
- Une panne repérée reste « en cours » dans l'admin tant que personne ne rejoue.
- Aucun appel en cours : aucune panne visible, puisque la détection part des erreurs d'appels.
- Un joueur dont le réseau est coupé n'envoie plus ses traces.

## Lots suivants

2. Surveillance extérieure du site et de la base.
3. Repli audio et procédure de reprise testés en conditions réelles.
4. Fiche d'astreinte : qui intervient, comment, pendant les trois jours.
