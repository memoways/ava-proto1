import { useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface EmbeddingRow {
  id: string;
  source_table: string;
  source_id: string;
  content: string;
  created_at: string | null;
  has_embedding: boolean;
}

/** Kept by the frame, so that the filter and the open fragment survive a change of tab. */
export function useEmbeddings() {
  const [embeddings, setEmbeddings] = useState<EmbeddingRow[]>([]);
  const [selectedEmbedding, setSelectedEmbedding] = useState<EmbeddingRow | null>(null);
  const [embFilter, setEmbFilter] = useState<string>("all");

  const loadEmbeddings = useCallback(async () => {
    const { data } = await supabase
      .from("embeddings")
      .select("id, source_table, source_id, content, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    setEmbeddings(
      (data || []).map((e) => ({ ...e, has_embedding: true }))
    );
  }, []);

  return { embeddings, selectedEmbedding, setSelectedEmbedding, embFilter, setEmbFilter, loadEmbeddings };
}
