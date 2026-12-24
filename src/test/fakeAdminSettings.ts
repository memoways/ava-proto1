/**
 * In-memory `admin_settings` for tests: what a screen saves is observed here, never in the
 * real database. Only the calls made by the settings services are supported; any other table,
 * filter or function throws, so a test can never pass on an unnoticed call.
 *
 * Usage: `vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminSettings")).fakeSupabase }))`.
 */
type Row = { key: string; environment_id: string; value: unknown };
export interface FakeWrite { op: "upsert" | "insert" | "update"; key: string; environment_id: string; value: unknown }

let rows: Row[] = [];
let writes: FakeWrite[] = [];
let deletions: Array<{ key: string; environment_id: string }> = [];
let failingReads: (key: string, environments: string[]) => boolean = () => false;
let beforeWrite: (() => void) | null = null;

export function resetFakeAdminSettings(initial: Row[] = []): void {
  rows = structuredClone(initial);
  writes = [];
  deletions = [];
  failingReads = () => false;
  beforeWrite = null;
}
export const fakeWrites = (): FakeWrite[] => structuredClone(writes);
export const fakeDeletions = () => structuredClone(deletions);
export const clearFakeWrites = (): void => { writes = []; };
export const fakeRow = (key: string, environment: string): unknown =>
  structuredClone(rows.find((row) => row.key === key && row.environment_id === environment)?.value);
/** Another person saves at the same time: the row changes without going through this browser. */
export function setFakeRow(key: string, environment_id: string, value: unknown): void {
  rows = [...rows.filter((row) => !(row.key === key && row.environment_id === environment_id)), { key, environment_id, value: structuredClone(value) }];
}
export function failFakeReads(when: typeof failingReads): void { failingReads = when; }
/** Runs once, just before the next write lands. */
export function onNextFakeWrite(run: () => void): void { beforeWrite = run; }

function write(op: FakeWrite["op"], row: Row): void {
  const run = beforeWrite;
  beforeWrite = null;
  run?.();
  const entry = structuredClone({ key: row.key, environment_id: row.environment_id, value: row.value });
  writes.push({ op, ...entry });
  setFakeRow(entry.key, entry.environment_id, entry.value);
}

function query() {
  const filters: Array<[string, unknown]> = [];
  let environments: string[] | null = null;
  let patch: { value: unknown } | null = null;
  let erased = false;
  const matching = () => rows.filter((row) => (!environments || environments.includes(row.environment_id))
    && filters.every(([column, expected]) => column === "value->>version"
      ? (row.value as { version?: unknown } | null)?.version === expected
      : column === "value" ? JSON.stringify(row.value) === expected
        : row[column as keyof Row] === expected));
  const failure = () => {
    const key = String(filters.find(([column]) => column === "key")?.[1] ?? "");
    const own = filters.find(([column]) => column === "environment_id")?.[1];
    return failingReads(key, environments ?? (own ? [String(own)] : [])) ? { message: "lecture refusée" } : null;
  };
  const run = () => {
    if (erased) {
      const error = failure();
      if (!error) for (const { key, environment_id } of matching()) {
        deletions.push({ key, environment_id });
        rows = rows.filter((row) => !(row.key === key && row.environment_id === environment_id));
      }
      return { data: null, error };
    }
    if (patch) {
      const found = matching();
      for (const row of found) write("update", { ...row, value: patch.value });
      return { data: found.map(({ key }) => ({ key })), error: null };
    }
    const error = failure();
    return { data: error ? null : structuredClone(matching()), error };
  };
  const builder = {
    select: () => builder,
    eq: (column: string, value: unknown) => { filters.push([column, value]); return builder; },
    in: (column: string, values: string[]) => {
      if (column !== "environment_id") throw new Error(`Filtre non prévu : ${column}`);
      environments = values;
      return builder;
    },
    maybeSingle: async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; },
    then: <T>(resolve: (result: ReturnType<typeof run>) => T, reject?: (error: unknown) => T) => Promise.resolve().then(run).then(resolve, reject),
    upsert: async (row: Row, options: { onConflict: string }) => {
      if (options?.onConflict !== "key,environment_id") throw new Error("Upsert sans la clé (key, environment_id)");
      write("upsert", row);
      return { error: null };
    },
    insert: (row: Row) => {
      write("insert", row);
      return Object.assign(Promise.resolve({ error: null }), { select: async () => ({ data: [{ key: row.key }], error: null }) });
    },
    update: (row: { value: unknown }) => { patch = row; return builder; },
    delete: () => { erased = true; return builder; },
  };
  return builder;
}

/** Server functions that read a settings row back. Declared by the test: this file imports no service (they import the client it replaces). */
const reports = new Map<string, { key: string; defaults: object }>();
export function setFakeReport(name: string, key: string, defaults: object): void { reports.set(name, { key, defaults }); }

/** Own row, else production, known fields only. */
function rpc(name: string, args: { p_environment_id: string }) {
  const entry = reports.get(name);
  if (!entry) throw new Error(`Fonction serveur non prévue : ${name}`);
  const { key, defaults } = entry;
  if (failingReads(key, [args.p_environment_id])) return Promise.resolve({ data: null, error: { message: "lecture refusée" } });
  const stored = (fakeRow(key, args.p_environment_id) ?? fakeRow(key, "prod") ?? {}) as Record<string, unknown>;
  const settings = Object.fromEntries(Object.entries(defaults).map(([field, value]) => [field, field in stored ? stored[field] : value]));
  return Promise.resolve({ data: { settings, days: [], totals: {}, cost: { totalUsd: 0 }, videoMinutesToday: 0, videoBlock: null, incidents: [], watching: true, lastError: null }, error: null });
}

export const fakeSupabase = {
  from: (table: string) => {
    if (table !== "admin_settings") throw new Error(`Table non prévue : ${table}`);
    return query();
  },
  rpc,
};
