import { SheetCheckList } from "@/components/admin/characters/sheets/SheetCheckList";
import { Button } from "@/components/ui/button";
import { AVA_NOTION_DATABASES } from "@/services/ragService";
import type { useNotionSync } from "./useNotionSync";

export function NotionSyncPanel({ syncing, syncReport, triggerSync, sheetCheck }: ReturnType<typeof useNotionSync>) {
  return (
    <div className="max-w-3xl">
      <h2 className="text-lg font-semibold mb-2">Sync Notion → DB</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Synchronise la base <strong>Caractères AVA</strong> (seule source) : champs éditoriaux,
        situation actuelle et embeddings RAG (corps de page uniquement, scoping strict par personnage).
      </p>
      <div className="border rounded-lg p-4 mb-4">
        <p className="text-xs font-mono text-muted-foreground mb-2">Database Notion configurée :</p>
        <div className="text-sm flex justify-between py-1">
          <span className="font-medium">characters</span>
          <span className="font-mono text-xs text-muted-foreground">{AVA_NOTION_DATABASES.characters}</span>
        </div>
      </div>
      <div className="flex gap-3 flex-wrap">
        <Button onClick={() => triggerSync({ mode: "rag_only" })} disabled={syncing} size="lg">
          {syncing ? "Sync en cours…" : "Sync RAG (pages Notion)"}
        </Button>
        <Button onClick={() => triggerSync({ mode: "full" })} disabled={syncing} size="lg" variant="outline">
          {syncing ? "Sync en cours…" : "Sync complète (RAG + champs)"}
        </Button>
        <Button onClick={() => triggerSync({ wipeAll: true, mode: "full" })} disabled={syncing} size="lg" variant="outline">
          {syncing ? "Sync en cours…" : "Rafraîchir le profil actif"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground mt-2">
        <strong>Sync RAG</strong> (par défaut) ne touche QUE les embeddings du corps des pages Notion — les champs éditoriaux des personnages restent intacts.
        <br/><strong>Sync complète</strong> re-synchronise aussi les 8 champs éditoriaux + le résumé de situation (équivalent à un « Resync » par personnage pour tous d'un coup).
        <br/><strong>Rafraîchir le profil actif</strong> remplace les vecteurs personnage par personnage, sans vider tout le corpus live. Pour changer de modèle, construire un profil parallèle dans <strong>Configuration RAG</strong>.
      </p>

      <div className="mt-4 space-y-2">
        <Button variant="outline" size="sm" onClick={() => void sheetCheck.run()} disabled={syncing || sheetCheck.checking}>Contrôler les fiches</Button>
        <SheetCheckList {...sheetCheck} />
      </div>

      {syncReport && !syncReport.error && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            ✅ Sync terminé le {new Date(syncReport.synced_at).toLocaleString("fr-FR")}
            {syncReport.wiped_all && <span className="text-xs text-yellow-400">(profil reconstruit)</span>}
            {syncReport.in_place_profile_refresh && <span className="text-xs text-muted-foreground">(remplacement progressif)</span>}
            {syncReport.rag_profile && <span className="text-xs text-muted-foreground">{syncReport.rag_profile}</span>}
          </div>

          <div className="space-y-2">
            {(syncReport.per_character || []).map((c) => (
              <div key={c.id} className="border rounded-lg p-3">
                <h4 className="font-semibold text-sm mb-1">🎭 {c.name}</h4>
                <div className="grid grid-cols-2 gap-x-4 text-xs text-muted-foreground">
                  <p>📄 Page : {c.page_chars} chars</p>
                  <p>🧩 RAG : {c.chunks_created} chunks</p>
                  <p>✏️ Champs : {c.prompt_fields_filled}/10 remplis</p>
                  <p>📝 Situation actuelle : {c.summary_chars} car.</p>
                </div>
              </div>
            ))}
          </div>

          {(syncReport.sync_errors || []).length > 0 && (
            <div className="border border-destructive/40 rounded-lg p-3 bg-destructive/10 space-y-1">
              <p className="text-sm font-medium text-destructive">
                ⛔ {syncReport.sync_errors!.length} erreur(s) pendant la sync — les données concernées n'ont pas été mises à jour
              </p>
              <ul className="list-disc pl-5 text-xs text-destructive space-y-1">
                {syncReport.sync_errors!.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}

          {(syncReport.mapping_warnings || []).length > 0 && (
            <div className="border border-yellow-500/40 rounded-lg p-3 bg-yellow-500/10 space-y-1">
              <p className="text-sm font-medium text-yellow-400">
                ⚠️ {syncReport.mapping_warnings!.length} champ(s) Notion non récupéré(s)
              </p>
              <ul className="list-disc pl-5 text-xs text-yellow-200/90 space-y-1">
                {syncReport.mapping_warnings!.map((w, i) => (
                  <li key={`${w.character}-${w.field}-${i}`}>
                    <strong>{w.character || "—"}</strong> · {w.expected_notion_property} :{" "}
                    {w.reason === "property_missing" ? "propriété absente de Notion" : "propriété vide dans Notion"} — {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border rounded-lg p-3 bg-muted/30">
            <p className="text-sm font-medium">
              📊 Total embeddings en base : <span className="font-bold">{syncReport.total_embeddings_in_db}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Latence sync : {syncReport.latency_ms}ms · {syncReport.characters_synced} personnage(s) traité(s)
            </p>
          </div>
        </div>
      )}

      {syncReport?.error && (
        <pre className="mt-4 text-xs bg-destructive/10 text-destructive rounded p-3 overflow-auto max-h-60">
          Erreur: {syncReport.error}
        </pre>
      )}
    </div>
  );
}
