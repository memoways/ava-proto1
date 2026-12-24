import { Button } from "@/components/ui/button";
import CharacterPromptEditorPanel from "@/components/CharacterPromptEditorPanel";
import { useCharacterList } from "@/components/admin/characters/sheets/useCharacterList";
import { useConfirmLeave } from "@/components/admin/unsaved/context";

export default function CharacterEditorTab() {
  const { list, activeId, setActiveId, refreshList } = useCharacterList();
  const confirmLeave = useConfirmLeave();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
      {/* Sélecteur personnage */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Personnages</h3>
          <Button size="sm" variant="outline" onClick={() => void refreshList()}>↻</Button>
        </div>
        {list.map((c) => (
          <button
            key={c.character_id}
            onClick={() => { if (c.character_id !== activeId) confirmLeave(() => setActiveId(c.character_id)); }}
            className={`w-full text-left p-3 border rounded-lg hover:bg-accent/50 transition-colors ${
              activeId === c.character_id ? "bg-accent border-primary" : ""
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="font-medium">{c.name}</span>
              <span className={`text-xs ${c.has_prompt ? "text-green-400" : "text-muted-foreground"}`}>
                {c.has_prompt ? "✓" : "—"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{c.prompt_chars} chars éditoriaux</p>
          </button>
        ))}
        {list.length === 0 && (
          <p className="text-xs text-muted-foreground">Aucun personnage. Lance une sync Notion.</p>
        )}
      </div>

      {/* Éditeur */}
      <div>
        {!activeId ? (
          <p className="text-sm text-muted-foreground">Sélectionne un personnage…</p>
        ) : (
          <CharacterPromptEditorPanel characterId={activeId} />
        )}
      </div>
    </div>
  );
}
