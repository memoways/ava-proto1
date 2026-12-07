/**
 * Texts of the souvenirs, read from the RAG index for the back-office
 * (memories lot 17). Display only: nothing here takes part in a call.
 *
 * Rows are matched by their « ### SOUVENIR » heading (`souvenirHeadingRefs`),
 * never by row id. Access rules answer zero rows without an error, so an empty
 * read is reported as such and never as « this souvenir does not exist ».
 */
import { supabase } from "@/integrations/supabase/client";
import { souvenirHeadingRefs } from "@/services/memoryReferences";

export interface IndexedRow {
  content: string;
  chunk_index: number | null;
  character_id: string | null;
}

export interface MemoryFragment {
  /** Souvenir heading without its « ### ». */
  title: string;
  /** Period heading of the character page, when the unit carries one. */
  period: string | null;
  body: string;
}

export type MemoryTexts =
  | { status: "loading" }
  | { status: "unreadable"; message: string }
  /** The read succeeded and returned nothing: access rules and an empty index look the same. */
  | { status: "empty" }
  | { status: "ready"; byRef: ReadonlyMap<string, MemoryFragment[]> };

export const MEMORY_TEXTS_LOADING: MemoryTexts = { status: "loading" };

const SOUVENIR_LINE = /^###[ \t]+SOUVENIR\b/i;
const PAGE = 500;
const MAX_ROWS = 5_000;

function readFragment(content: string): MemoryFragment {
  const lines = content.split("\n");
  // First line written by the synchronisation: « Personnage: … | Partie i/n ».
  if (/^Personnage\s*:/i.test(lines[0]?.trim() ?? "")) lines.shift();
  const start = lines.findIndex((line) => SOUVENIR_LINE.test(line.trim()));
  const period = lines.slice(0, Math.max(start, 0)).map((line) => line.trim()).find((line) => /^##\s+/.test(line));
  return {
    title: (lines[start] ?? "").trim().replace(/^#+\s*/, ""),
    period: period ? period.replace(/^#+\s*/, "") : null,
    body: lines.slice(start + 1).join("\n").trim(),
  };
}

/** Units of each reference, in page order; the same text indexed twice is shown once. */
export function memoryTextsByRef(rows: readonly IndexedRow[]): Map<string, MemoryFragment[]> {
  const ordered = [...rows].sort((a, b) =>
    (a.character_id ?? "").localeCompare(b.character_id ?? "") || (a.chunk_index ?? 0) - (b.chunk_index ?? 0));
  const byRef = new Map<string, MemoryFragment[]>();
  for (const row of ordered) {
    const refs = souvenirHeadingRefs(row.content);
    if (!refs.length) continue;
    const fragment = readFragment(row.content);
    for (const ref of refs) {
      const fragments = byRef.get(ref) ?? [];
      if (!fragments.some((known) => known.title === fragment.title && known.body === fragment.body)) fragments.push(fragment);
      byRef.set(ref, fragments);
    }
  }
  return byRef;
}

/** Never throws: every failure is a status the screen can say. */
export async function loadMemoryTexts(): Promise<MemoryTexts> {
  try {
    // Several embedding profiles can hold the same page: read the one the characters use.
    // Unknown state → every profile, identical texts being merged afterwards.
    const state = await supabase.from("rag_index_state").select("active_profile").eq("id", true).maybeSingle();
    const profile = state.data?.active_profile;
    const rows: IndexedRow[] = [];
    for (let from = 0; from < MAX_ROWS; from += PAGE) {
      let query = supabase.from("embeddings").select("content,chunk_index,character_id").ilike("content", "%### SOUVENIR%");
      if (profile) query = query.eq("embedding_profile", profile);
      const { data, error } = await query.order("id").range(from, from + PAGE - 1);
      if (error) return { status: "unreadable", message: error.message };
      rows.push(...((data ?? []) as IndexedRow[]));
      if ((data ?? []).length < PAGE) break;
    }
    return rows.length ? { status: "ready", byRef: memoryTextsByRef(rows) } : { status: "empty" };
  } catch (error) {
    return { status: "unreadable", message: error instanceof Error ? error.message : String(error) };
  }
}
