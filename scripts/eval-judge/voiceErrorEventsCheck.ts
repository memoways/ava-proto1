/**
 * Read-only check of the failure alerts (lot 4, part 3):
 *
 *   npm run eval:voice-errors -- [--hours 48]
 *
 * Lists the `voice_error_events` rows recorded in the last hours (what
 * Admin › Alertes shows), grouped by component and error type. Admin sandbox
 * session, SELECT only: nothing is written.
 */
import { fail, log, openEvalSession, readArgs } from "./session";

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const hours = Math.max(1, Number(args.get("hours") ?? 48));
  const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const since = new Date(Date.now() - hours * 3600_000).toISOString();
  const { data, error } = await session.supabase
    .from("voice_error_events")
    .select("created_at, component, error_type, environment_id, context_type, session_id, error_message")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) fail(`Lecture refusée : ${error.message}`);
  const rows = data ?? [];
  log(`${rows.length} événement(s) d'erreur sur ${hours} h (environnement ${session.environment}).`);
  const groups = new Map<string, { n: number; last: string; message: string }>();
  for (const row of rows) {
    const key = `${row.component} / ${row.error_type} · ${row.environment_id}/${row.context_type}`;
    const g = groups.get(key);
    if (g) g.n += 1; else groups.set(key, { n: 1, last: row.created_at, message: String(row.error_message ?? "").slice(0, 100) });
  }
  for (const [key, g] of groups) log(`  ${String(g.n).padStart(3)} × ${key} · dernier ${g.last} · ${g.message}`);
  await session.close();
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
