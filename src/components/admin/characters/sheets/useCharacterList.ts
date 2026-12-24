import { useCallback, useEffect, useState } from "react";
import { type CharacterListEntry, listCharactersWithPrompts } from "@/services/characterPromptService";

const HIDDEN_NAMES = new Set([
  "identité & présentation",
  "identite & presentation",
  // Game Master is configured only in the app (Conversation → Réglages Game Master), never from Notion
  "game master",
]);

/** Characters of the database and the one being edited, shared by the two admins. `check` throws when the list cannot be trusted. */
export function useCharacterList({ check }: { check?: () => Promise<unknown> } = {}) {
  const [list, setList] = useState<CharacterListEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshList = useCallback(async () => {
    try {
      await check?.();
      const entries = await listCharactersWithPrompts();
      const cleaned = entries
        .filter((e) => !HIDDEN_NAMES.has(e.name.trim().toLowerCase()))
        .sort((a, b) => {
          const aMax = a.name.toLowerCase().startsWith("max");
          const bMax = b.name.toLowerCase().startsWith("max");
          if (aMax && !bMax) return -1;
          if (!aMax && bMax) return 1;
          return a.name.localeCompare(b.name);
        });
      setList(cleaned);
      setError(null);
      if (cleaned.length > 0) {
        const max = cleaned.find((e) => e.name.toLowerCase().startsWith("max")) || cleaned[0];
        setActiveId((current) => current ?? max.character_id);
      }
    } catch (cause) {
      if (!check) throw cause;
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [check]);

  useEffect(() => { void refreshList(); }, [refreshList]);

  return { list, activeId, setActiveId, refreshList, loading, error };
}
