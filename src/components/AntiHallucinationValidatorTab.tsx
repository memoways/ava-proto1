import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AntiHallucinationValidatorSettings } from "@/services/settingsService";
import { useOldValidator } from "@/components/admin/help/useOldValidator";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";

export default function AntiHallucinationValidatorTab() {
  const { settings, saving, hasChanges, stats, trace, refreshTrace, merged, updateField, handleSave, handleReset } = useOldValidator();

  return (
    <div className="max-w-5xl space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">🛡️ Validateur anti-hallucination</h2>
          <p className="text-sm text-muted-foreground">
            Configuration du validateur utilisé par le banc d’essai.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleReset}>Réinitialiser</Button>
          <SaveButton dirty={hasChanges} saving={saving} onClick={() => void handleSave()} />
        </div>
      </div>

      <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">
        Le validateur n’est actuellement pas exécuté dans le pipeline PRD4 live. Les traces live l’indiquent explicitement comme « non exécuté ».
      </div>

      <section className="rounded-lg border p-4 space-y-3">
        <Label htmlFor="validator-mode" className="text-base">Mode opérationnel</Label>
        <select
          id="validator-mode"
          value={settings.mode}
          onChange={(e) => updateField("mode", e.target.value as AntiHallucinationValidatorSettings["mode"])}
          className="bg-muted/30 border rounded px-3 py-2 text-sm"
        >
          <option value="off">off — aucun appel validateur (défaut, zéro latence)</option>
          <option value="observe">observe — test non bloquant dans le simulateur</option>
          <option value="enforce">enforce — retry/fallback dans le simulateur</option>
        </select>
        <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-1">
          <li><strong>off</strong> : Max parle directement, sans deuxième appel LLM. À utiliser quand on stabilise sa voix éditoriale.</li>
          <li><strong>observe</strong> : le simulateur exécute le contrôle après coup, sans altérer sa réponse.</li>
          <li><strong>enforce</strong> : le simulateur applique le comportement historique — retry puis fallback « Je ne peux pas l'affirmer… ».</li>
        </ul>
      </section>

      <section className="space-y-5 rounded-lg border p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-3 text-sm">
            <p className="text-xs uppercase text-muted-foreground">Faits globaux</p>
            <p className="mt-1 font-medium">{stats.facts} entrée(s)</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3 text-sm">
            <p className="text-xs uppercase text-muted-foreground">Règles de blocage</p>
            <p className="mt-1 font-medium">{stats.rules} règle(s)</p>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
          Dans le simulateur, le validateur combine ces listes avec le contexte autorisé du tour (RAG + brief GM).
        </div>

        <div className="space-y-2">
          <Label htmlFor="validator-authorized-facts">Faits autorisés globaux</Label>
          <p className="text-xs text-muted-foreground">Une ligne = un fait durable que Max peut mobiliser si le tour reste cohérent.</p>
          <Textarea
            id="validator-authorized-facts"
            value={settings.authorizedFacts}
            onChange={(event) => updateField("authorizedFacts", event.target.value)}
            className="min-h-[220px] font-mono text-sm tablet-lg:min-h-[30vh]"

          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="validator-blocked-rules">Règles d’assertions bloquées</Label>
          <p className="text-xs text-muted-foreground">Une ligne = une règle opérationnelle que le validateur doit faire respecter.</p>
          <Textarea
            id="validator-blocked-rules"
            value={settings.blockedAssertionRules}
            onChange={(event) => updateField("blockedAssertionRules", event.target.value)}
            className="min-h-[220px] font-mono text-sm tablet-lg:min-h-[30vh]"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-lg border p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold">🔬 Aperçu de la fusion validateur</h3>
            <p className="text-sm text-muted-foreground">
              Visualise, dans le simulateur, comment les listes globales se combinent avec le brief pré-tour du Game Master.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={refreshTrace}>
            Rafraîchir
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {trace?.updatedAt
            ? `Dernier tour observé : ${new Date(trace.updatedAt).toLocaleString("fr-FR")}`
            : "Aucune trace de tour disponible — joue une conversation pour alimenter cet aperçu."}
        </p>

        <div className="grid gap-3 md:grid-cols-3">
          <PreviewColumn
            title="Faits autorisés (fusion)"
            globalLabel="globaux"
            globalItems={merged.globalFacts}
            turnLabel="brief du tour"
            turnItems={merged.turnAllowed}
            mergedItems={merged.mergedFacts}
            mergedTone="positive"
          />
          <PreviewColumn
            title="Assertions bloquées (fusion)"
            globalLabel="règles globales"
            globalItems={merged.globalRules}
            turnLabel="brief du tour"
            turnItems={merged.turnBlocked}
            mergedItems={merged.mergedBlocked}
            mergedTone="negative"
          />
          <PreviewColumn
            title="Sujets interdits (tour)"
            globalLabel="—"
            globalItems={[]}
            turnLabel="brief du tour"
            turnItems={merged.turnForbidden}
            mergedItems={merged.mergedForbidden}
            mergedTone="negative"
          />
        </div>

        <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground">
          Règle de fusion : les entrées globales et celles du tour sont concaténées puis dédupliquées (insensible à la casse). Cette liste fusionnée est exactement ce que le validateur reçoit avant d’autoriser la synthèse vocale.
        </div>
      </section>
    </div>
  );
}
function PreviewColumn({
  title,
  globalLabel,
  globalItems,
  turnLabel,
  turnItems,
  mergedItems,
  mergedTone,
}: {
  title: string;
  globalLabel: string;
  globalItems: string[];
  turnLabel: string;
  turnItems: string[];
  mergedItems: string[];
  mergedTone: "positive" | "negative";
}) {
  const mergedClass =
    mergedTone === "positive"
      ? "border-emerald-700/40 bg-emerald-900/20"
      : "border-red-700/40 bg-red-900/20";

  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm font-semibold">{title}</p>
      <MiniList label={globalLabel} items={globalItems} />
      <MiniList label={turnLabel} items={turnItems} />
      <div className={`rounded-md border p-2 ${mergedClass}`}>
        <p className="text-xs uppercase text-muted-foreground">
          Fusion envoyée au validateur ({mergedItems.length})
        </p>
        {mergedItems.length === 0 ? (
          <p className="text-xs italic text-muted-foreground">— aucune entrée —</p>
        ) : (
          <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
            {mergedItems.map((item, idx) => (
              <li key={`merged-${idx}`}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function MiniList({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="rounded-md border bg-muted/10 p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label} ({items.length})</p>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">—</p>
      ) : (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
          {items.slice(0, 6).map((item, idx) => (
            <li key={`${label}-${idx}`}>{item}</li>
          ))}
          {items.length > 6 && (
            <li className="italic text-muted-foreground">+{items.length - 6} de plus…</li>
          )}
        </ul>
      )}
    </div>
  );
}
