/**
 * Client for the tests of a whole admin page: settings go to the in-memory `admin_settings`
 * (`fakeAdminSettings.ts`), other tables answer the declared rows (none by default). Any write outside
 * `admin_settings` is recorded, never silently accepted: check `fakeOtherWrites()`.
 *
 * `vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }))`
 */
import { fakeSupabase, resetFakeAdminSettings } from "./fakeAdminSettings";

type Row = Record<string, unknown>;
export interface OtherWrite { table: string; op: string; value: unknown; filters: Array<[string, unknown]> }

const tables = new Map<string, Row[]>();
const answers = new Map<string, unknown>();
const failures = new Map<string, string>();
const applied = new Map<string, Row>();
let writes: OtherWrite[] = [];

export function resetFakeAdminClient(settings: Parameters<typeof resetFakeAdminSettings>[0] = []): void {
  resetFakeAdminSettings(settings);
  tables.clear();
  answers.clear();
  failures.clear();
  applied.clear();
  writes = [];
}
export const setFakeTable = (table: string, rows: Row[]): void => { tables.set(table, rows); };
export const fakeTable = (table: string): Row[] => structuredClone(tables.get(table) ?? []);
/** Inserts and updates of this table also change its rows, for a page that reads again. `defaults`: columns the database fills on insert. */
export const applyFakeWrites = (table: string, defaults: Row = {}): void => { applied.set(table, defaults); };
/** Answer of a server function, by its name: database (`rpc`) or Edge. A function receives the arguments of a `rpc`. */
export const setFakeAnswer = (name: string, data: unknown): void => { answers.set(name, data); };
export const failFake = (name: string, message = "lecture refusée"): void => { failures.set(name, message); };
export const fakeOtherWrites = (): OtherWrite[] => writes;

function query(table: string) {
  const filters: Array<[string, unknown]> = [];
  let limit = Infinity;
  let written: { op: string; value: unknown } | null = null;
  const run = () => {
    const message = failures.get(table);
    if (message) return { data: null, error: { message }, count: null };
    if (written) writes.push({ table, ...written, filters });
    const matching = () => (tables.get(table) ?? []).filter((row) => filters.every(([column, value]) => !(column in row) || (Array.isArray(value) ? value.includes(row[column]) : row[column] === value)));
    const defaults = applied.get(table);
    if (written && defaults && written.op === "insert") {
      const row = { ...defaults, ...(structuredClone(written.value) as Row) };
      tables.set(table, [row, ...(tables.get(table) ?? [])]);
      return { data: [structuredClone(row)], error: null, count: 1 };
    }
    if (written && defaults && written.op === "update") {
      const found = matching();
      tables.set(table, (tables.get(table) ?? []).map((row) => (found.includes(row) ? { ...row, ...(structuredClone(written?.value) as Row) } : row)));
      return { data: [], error: null, count: found.length };
    }
    const rows = matching();
    return { data: structuredClone(rows.slice(0, limit)), error: null, count: rows.length };
  };
  const one = async () => { const { data, error } = run(); return { data: data?.[0] ?? null, error }; };
  const builder: unknown = new Proxy({}, {
    get: (_target, name) => {
      if (name === "then") return (resolve: (result: unknown) => unknown, reject?: (error: unknown) => unknown) => Promise.resolve().then(run).then(resolve, reject);
      if (name === "single" || name === "maybeSingle") return one;
      return (...args: unknown[]) => {
        if (name === "eq" || name === "in") filters.push([String(args[0]), args[1]]);
        if (name === "limit") limit = Number(args[0]);
        if (["insert", "update", "upsert", "delete"].includes(String(name))) written = { op: String(name), value: args[0] };
        return builder;
      };
    },
  });
  return builder;
}

const answer = async (name: string, args?: unknown) => {
  const message = failures.get(name);
  const found = answers.get(name);
  const data = typeof found === "function" ? (found as (args?: unknown) => unknown)(args) : found;
  return { data: message ? null : structuredClone(data ?? null), error: message ? { message } : null };
};

export const fakeAdminClient = {
  from: (table: string) => (table === "admin_settings" ? tolerant(table) : query(table)),
  rpc: (name: string, args: { p_environment_id: string }) => {
    try { return answers.has(name) || failures.has(name) ? answer(name, args) : fakeSupabase.rpc(name, args); } catch { return answer(name); }
  },
  functions: { invoke: (name: string) => answer(name) },
  auth: {
    getUser: async () => ({ data: { user: { id: "admin" } }, error: null }),
    getSession: async () => ({ data: { session: { access_token: "jeton-de-test", user: { id: "admin" } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
};

/** The settings table with the filters only used by reports (`like`, `order`…), which it ignores. */
function tolerant(table: string) {
  const inner = fakeSupabase.from(table);
  const wrap = (target: object): unknown => new Proxy(target, {
    get: (object, name) => {
      const value = (object as Record<PropertyKey, unknown>)[name];
      if (typeof value !== "function") return name === "then" || typeof name === "symbol" ? value : () => wrap(object);
      if (name === "then" || name === "maybeSingle" || name === "upsert" || name === "insert") return value.bind(object);
      return (...args: unknown[]) => {
        if (name === "in" && args[0] !== "environment_id") return wrap(object);
        return wrap((value as (...all: unknown[]) => object).apply(object, args));
      };
    },
  });
  return wrap(inner);
}
