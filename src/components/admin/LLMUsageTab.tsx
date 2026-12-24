import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import ServicePlanBoard from "@/components/admin/ServicePlanBoard";
import UsageRangeBar from "@/components/admin/UsageRangeBar";
import { fmtCost, fmtDate, fmtTokens, LLM_RANGES } from "@/components/admin/costs/usageFigures";
import { useModelUsage } from "@/components/admin/costs/useModelUsage";

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))", "#6366f1", "#f59e0b", "#10b981"];

export default function LLMUsageTab() {
  const {
    loading, filterModel, setFilterModel, filterFeature, setFilterFeature, filterStatus, setFilterStatus, filterPeriod, setFilterPeriod,
    includeSandbox, setIncludeSandbox, serviceId, setServiceId, loadData, loadPlanUsage, retryAllFailedCosts,
    filtered, costErrors, uniqueModels, uniqueFeatures, uniqueStatuses, errorCounts, errorsToday, uniqueErrorTypes,
    totalCost, costToday, cost30d, totalRequests, totalTokensSum, costPerDay, costPerModel, costPerFeature,
  } = useModelUsage();

  return (
    <div className="space-y-6">
      <ServicePlanBoard family="llm" serviceId={serviceId} onServiceId={setServiceId} loadUsage={loadPlanUsage} />
      <UsageRangeBar
        value={filterPeriod}
        options={LLM_RANGES}
        onChange={setFilterPeriod}
        includeSandbox={includeSandbox}
        onIncludeSandbox={setIncludeSandbox}
        onRefresh={loadData}
        refreshing={loading}
      />
      <p className="text-[11px] text-muted-foreground -mt-3">
        OpenRouter n'a pas de forfait minutes : le montant est déjà le prix des appels, RAG de rerank compris.
        Voyage, qui calcule les embeddings du RAG, n'est pas dans cette somme et n'est pas mesuré appel par appel.
        Le forfait et les graphiques incluent les sandboxes, tant que l'interrupteur reste activé.
      </p>
      {/* KPI Cards */}
      <div className="grid grid-cols-2 tablet-lg:grid-cols-5 gap-3">
        <KPICard label="Coût total (filtre)" value={fmtCost(totalCost)} />
        <KPICard label="Coût aujourd'hui" value={fmtCost(costToday)} />
        <KPICard label="Coût 30 jours" value={fmtCost(cost30d)} />
        <KPICard label="Requêtes" value={String(totalRequests)} />
        <KPICard label="Tokens total" value={fmtTokens(totalTokensSum)} />
      </div>

      <div className="grid grid-cols-2 tablet-lg:grid-cols-4 gap-3">
        <KPICard label="Erreurs coût total" value={String(costErrors.length)} />
        <KPICard label="Erreurs aujourd'hui" value={String(errorsToday)} />
        <KPICard label="404 coût" value={String(errorCounts.not_found || 0)} />
        <KPICard label="Timeouts / 5xx" value={String((errorCounts.timeout || 0) + (errorCounts.server_error || 0))} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Select value={filterModel} onValueChange={setFilterModel}>
          <SelectTrigger className="h-10 w-full min-w-[200px] text-sm sm:w-auto"><SelectValue placeholder="Modèle" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les modèles</SelectItem>
            {uniqueModels.map(m => <SelectItem key={m} value={m}>{m.split("/").pop()}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterFeature} onValueChange={setFilterFeature}>
          <SelectTrigger className="h-10 w-full min-w-[150px] text-sm sm:w-auto"><SelectValue placeholder="Feature" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes features</SelectItem>
            {uniqueFeatures.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-10 w-full min-w-[130px] text-sm sm:w-auto"><SelectValue placeholder="Statut" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous statuts</SelectItem>
            {uniqueStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Button size="sm" variant="outline" className="h-10" onClick={retryAllFailedCosts} disabled={loading}>
          Recalculer coûts manquants
        </Button>
      </div>

      {/* Charts */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Cost per day */}
          <div className="border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Coût / jour</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={costPerDay}>
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${v.toFixed(4)}`} />
                <Tooltip formatter={(v: number) => fmtCost(v)} />
                <Bar dataKey="cost" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Cost per model */}
          <div className="border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Coût / modèle</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={costPerModel} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name}: ${fmtCost(value)}`}>
                  {costPerModel.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmtCost(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Cost per feature */}
          <div className="border rounded-lg p-4">
            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Coût / feature</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={costPerFeature} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name}: ${fmtCost(value)}`}>
                  {costPerFeature.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => fmtCost(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="border rounded-lg p-8 text-center text-muted-foreground">
          Aucune donnée de consommation LLM pour la période sélectionnée.
          <br />
          <span className="text-xs">Les données apparaîtront après les prochains appels au LLM.</span>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30">
              <th className="text-left p-2 font-medium text-muted-foreground">Date</th>
              <th className="text-left p-2 font-medium text-muted-foreground">Feature</th>
              <th className="text-left p-2 font-medium text-muted-foreground">Modèle</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Prompt</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Compl.</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Total</th>
              <th className="text-right p-2 font-medium text-muted-foreground">Coût</th>
              <th className="text-center p-2 font-medium text-muted-foreground">Statut</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 100).map(r => (
              <tr key={r.id} className="border-b hover:bg-accent/30">
                <td className="p-2 text-xs">{fmtDate(r.created_at)}</td>
                <td className="p-2">
                  <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">{r.feature_key}</span>
                </td>
                <td className="p-2 text-xs font-mono">{r.model.split("/").pop()}</td>
                <td className="p-2 text-right text-xs">{fmtTokens(r.prompt_tokens)}</td>
                <td className="p-2 text-right text-xs">{fmtTokens(r.completion_tokens)}</td>
                <td className="p-2 text-right text-xs font-medium">{fmtTokens(r.total_tokens)}</td>
                <td className="p-2 text-right text-xs font-mono">{fmtCost(Number(r.cost_usd) || 0)}</td>
                <td className="p-2 text-center">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    r.status === "success" || r.status === "completed"
                      ? "bg-green-900/40 text-green-300"
                      : r.status === "error"
                      ? "bg-red-900/40 text-red-300"
                      : "bg-yellow-900/40 text-yellow-300"
                  }`}>
                    {r.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-4 text-muted-foreground text-sm text-center">Aucune donnée</p>
        )}
        {filtered.length > 100 && (
          <p className="p-2 text-xs text-muted-foreground text-center">Affichage limité aux 100 dernières entrées</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] gap-4">
        <div className="border rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground">Erreurs de coût par type</h3>
          {uniqueErrorTypes.length > 0 ? uniqueErrorTypes.map(({ type, count }) => (
            <div key={type} className="flex items-center justify-between text-sm">
              <span className="capitalize">{type.split("_").join(" ")}</span>
              <span className="font-mono text-xs px-2 py-1 rounded bg-muted/50">{count}</span>
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">Aucune erreur de coût journalisée.</p>
          )}
        </div>

        <div className="overflow-x-auto border rounded-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-2 font-medium text-muted-foreground">Timestamp</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Type</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Source</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Generation ID</th>
                <th className="text-left p-2 font-medium text-muted-foreground">HTTP</th>
                <th className="text-left p-2 font-medium text-muted-foreground">Message</th>
              </tr>
            </thead>
            <tbody>
              {costErrors.slice(0, 100).map((row) => (
                <tr key={row.id} className="border-b hover:bg-accent/30 align-top">
                  <td className="p-2 text-xs whitespace-nowrap">{fmtDate(row.occurred_at)}</td>
                  <td className="p-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary">{row.error_type}</span>
                  </td>
                  <td className="p-2 text-xs">{row.source}</td>
                  <td className="p-2 text-xs font-mono max-w-[220px] truncate">{row.generation_id || "—"}</td>
                  <td className="p-2 text-xs font-mono">{row.status_code ?? "—"}</td>
                  <td className="p-2 text-xs text-muted-foreground max-w-[420px] truncate">{row.error_message || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {costErrors.length === 0 && (
            <p className="p-4 text-muted-foreground text-sm text-center">Aucune erreur de coût</p>
          )}
          {costErrors.length > 100 && (
            <p className="p-2 text-xs text-muted-foreground text-center">Affichage limité aux 100 dernières erreurs</p>
          )}
        </div>
      </div>
    </div>
  );
}

function KPICard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border rounded-lg p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}
