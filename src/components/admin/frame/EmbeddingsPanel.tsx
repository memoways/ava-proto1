import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { useEmbeddings } from "./useEmbeddings";

type Props = Omit<ReturnType<typeof useEmbeddings>, "loadEmbeddings">;

export function EmbeddingsPanel({ embeddings, selectedEmbedding, setSelectedEmbedding, embFilter, setEmbFilter }: Props) {
  const filteredEmbeddings =
    embFilter === "all"
      ? embeddings
      : embeddings.filter((e) => e.source_table === embFilter);

  const uniqueSources = [...new Set(embeddings.map((e) => e.source_table))];

  const fmt = (d: string | null) =>
    d ? new Date(d).toLocaleString("fr-CH") : "—";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div>
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <h2 className="text-lg font-semibold">Embeddings</h2>
          <Button size="sm" variant={embFilter === "all" ? "default" : "outline"} aria-pressed={embFilter === "all"} onClick={() => setEmbFilter("all")}>
            Tous ({embeddings.length})
          </Button>
          {uniqueSources.map((s) => (
            <Button key={s} size="sm" variant={embFilter === s ? "default" : "outline"} aria-pressed={embFilter === s} onClick={() => setEmbFilter(s)}>
              {s} ({embeddings.filter((e) => e.source_table === s).length})
            </Button>
          ))}
        </div>
        <ScrollArea className="h-[70vh] border rounded-lg">
          {filteredEmbeddings.map((e) => (
            <button
              key={e.id}
              onClick={() => setSelectedEmbedding(e)}
              className={`w-full text-left p-3 border-b hover:bg-accent/50 transition-colors ${
                selectedEmbedding?.id === e.id ? "bg-accent" : ""
              }`}
            >
              <div className="flex justify-between">
                <span className="text-xs font-mono text-muted-foreground">{e.source_table}</span>
                <span className="text-xs text-muted-foreground">{e.id.slice(0, 8)}</span>
              </div>
              <p className="text-sm mt-1 line-clamp-2">{e.content.slice(0, 120)}...</p>
            </button>
          ))}
        </ScrollArea>
      </div>

      <div>
        {selectedEmbedding ? (
          <div className="border rounded-lg p-4">
            <h2 className="text-lg font-semibold mb-2">Embedding Detail</h2>
            <div className="grid grid-cols-2 gap-2 text-sm mb-3">
              <Stat label="Source" value={selectedEmbedding.source_table} />
              <Stat label="Source ID" value={selectedEmbedding.source_id.slice(0, 8)} />
              <Stat label="Créé" value={fmt(selectedEmbedding.created_at)} />
              <Stat label="Longueur" value={`${selectedEmbedding.content.length} chars`} />
            </div>
            <ScrollArea className="h-[55vh] border rounded p-3">
              <pre className="text-sm whitespace-pre-wrap">{selectedEmbedding.content}</pre>
            </ScrollArea>
          </div>
        ) : (
          <div className="border rounded-lg p-8 text-center text-muted-foreground">
            Sélectionne un embedding pour voir le contenu complet
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
