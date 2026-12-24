/** Messages of the synchronisation in the new admin, given by its frame to `useNotionSync`. */
import type { NotionSyncWords } from "@/components/admin/frame/useNotionSync";

const many = (count: number, one: string, more: string) => `${count.toLocaleString("fr-CH")} ${count > 1 ? more : one}`;

export const NOTION_SYNC_WORDS: NotionSyncWords = {
  start: (mode, wipeAll) => wipeAll ? "Reconstruction des souvenirs…" : mode === "rag_only" ? "Mise à jour des souvenirs…" : "Mise à jour des souvenirs et des fiches…",
  errors: (_mode, count) => `Synchronisation partielle : ${many(count, "erreur", "erreurs")}. Le détail est dans Synchro Notion.`,
  warnings: (_mode, count) => `Synchronisation terminée, mais ${many(count, "champ non récupéré", "champs non récupérés")}. Le détail est dans Synchro Notion.`,
  done: (_mode, characters, memories) => `Synchronisation terminée : ${many(characters ?? 0, "personnage", "personnages")}, ${many(memories ?? 0, "souvenir", "souvenirs")} en base.`,
  failed: (message) => `Synchronisation échouée : ${message}`,
};
