import { CHARACTER_KEYS, CHARACTER_NAMES, type CharacterKey } from "./characterKeys.ts";

/** Reference lines, lot 4 — what the Notion base gives to the table. Pure: no network, nothing written to Notion. */
export interface NotionReferencePage {
  id: string;
  created_time?: string;
  properties: Record<string, unknown>;
}

export interface ReferenceLineRow {
  notion_page_id: string;
  character_key: CharacterKey;
  question: string;
  reply: string;
  sort_order: number;
}

export interface ReferenceSyncPlan {
  rows: ReferenceLineRow[];
  /** Ticked lines kept away from the character until their author corrects them. */
  held: Array<{ character: string; question: string }>;
  /** Not ticked, or ticked without a reply. */
  unticked: number;
  empty: number;
}

/** « Questions et répliques de référence (Ava) », workspace Gamilab. */
export const REFERENCE_LINES_DATABASE_ID = "43c62322e59581b1bbebc159d37cbf02";
const COLUMNS = { question: "Question du joueur", character: "Personnage", reply: "Réplique de Romed", ready: "À synchroniser" } as const;
/** « Léo », « leo »: the name as Notion writes it, accents and case aside. */
const fold = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const keyOf = (name: string) => CHARACTER_KEYS.find((key) => fold(CHARACTER_NAMES[key]) === fold(name));

/**
 * Lines whose dictated text cannot be understood (lot 3): never sent as they are. Only the fingerprint of the text is
 * here, this repository being public. As soon as the author corrects the line, its text no longer matches and it serves.
 */
export const HELD_LINES: Readonly<Record<string, string>> = {
  "43c62322e595814d9248f295ff078104": "bdc57c1d7eec75299a1b12362fe81646350a014bb8a2d23a5cb5360a19d12537",
};

/** Letters and digits only: layout or punctuation alone is not a correction. */
export async function lineFingerprint(text: string): Promise<string> {
  const letters = text.normalize("NFC").toLowerCase().replace(/<br\s*\/?>/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(letters));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const plain = (parts: unknown) => (Array.isArray(parts) ? parts : []).map((part) => (part as { plain_text?: string }).plain_text ?? "").join("");

/** Throws when the base does not look as expected: an unread column must never empty the table. */
export async function planReferenceSync(pages: NotionReferencePage[], heldLines: Readonly<Record<string, string>> = HELD_LINES): Promise<ReferenceSyncPlan> {
  if (pages.length === 0) throw new Error("Base des répliques vide ou non partagée avec l'intégration : rien n'a été changé");
  const plan: ReferenceSyncPlan = { rows: [], held: [], unticked: 0, empty: 0 };
  const ordered = [...pages].sort((a, b) => (a.created_time ?? "").localeCompare(b.created_time ?? "") || a.id.localeCompare(b.id));
  for (const page of ordered) {
    const missing = Object.values(COLUMNS).filter((name) => !(name in page.properties));
    if (missing.length) throw new Error(`Colonne introuvable dans Notion : ${missing.join(", ")}. Rien n'a été changé`);
    const read = (name: string) => page.properties[name] as { title?: unknown; rich_text?: unknown; checkbox?: unknown; select?: { name?: string } | null };
    if (read(COLUMNS.ready).checkbox !== true) { plan.unticked += 1; continue; }
    // As dictated: the app only removes the numbering, when it shows the line.
    const reply = plain(read(COLUMNS.reply).rich_text);
    if (!reply.trim()) { plan.empty += 1; continue; }
    const question = plain(read(COLUMNS.question).title).trim();
    const character = read(COLUMNS.character).select?.name ?? "";
    const key = keyOf(character);
    if (!question || !key) throw new Error(`Ligne cochée sans question ou sans personnage connu (« ${question || "sans question"} », « ${character || "aucun"} »). Rien n'a été changé`);
    const id = page.id.replace(/-/g, "");
    if (heldLines[id] && heldLines[id] === await lineFingerprint(reply)) { plan.held.push({ character, question }); continue; }
    plan.rows.push({ notion_page_id: id, character_key: key, question, reply, sort_order: plan.rows.length });
  }
  return plan;
}
