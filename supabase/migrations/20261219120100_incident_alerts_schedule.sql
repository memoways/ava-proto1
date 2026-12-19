-- Festival outage alerts, lot 1: the timer. Apply after 20261219120000_incident_alerts.sql and after
-- the Edge Function `incident-alerts` is deployed. Stop everything: SELECT cron.unschedule('incident-alerts');
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule('incident-alerts', '* * * * *', 'SELECT private.incident_alert_tick()');
-- The timer writes one line per minute in its own journal: keep a week.
SELECT cron.schedule('incident-alerts-journal', '17 4 * * *',
  $$DELETE FROM cron.job_run_details WHERE end_time < now() - interval '7 days'$$);
