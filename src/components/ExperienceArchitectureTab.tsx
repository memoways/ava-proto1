import { useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  AudioLines,
  Bot,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  CloudCog,
  Database,
  FileStack,
  Film,
  Gauge,
  LayoutDashboard,
  LockKeyhole,
  Mic2,
  Network,
  Radio,
  RefreshCw,
  Search,
  ServerCog,
  ShieldCheck,
  Sparkles,
  UserRound,
  Volume2,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { ARCHITECTURE_LAYERS, ARCHITECTURE_NODES, CALL_FLOWS, TURN_STEPS, type FlowId, type TurnStep } from "@/components/admin/help/callDiagram";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Names repeated here: the inventory of the current admin reads its buttons in this file. */
const FLOWS = [
  { label: "Tour vocal", ...CALL_FLOWS[0] },
  { label: "Contenu & RAG", ...CALL_FLOWS[1] },
  { label: "Pilotage & qualité", ...CALL_FLOWS[2] },
];

const NODE_ICONS: Record<string, LucideIcon> = {
  "prd4-ui": UserRound,
  "admin-ui": LayoutDashboard,
  "experience-state": RefreshCw,
  "turn-orchestrator": Workflow,
  "voice-runtime": AudioLines,
  "trace-runtime": Activity,
  "cloud-auth": LockKeyhole,
  "edge-functions": ServerCog,
  database: Database,
  "runtime-config": CloudCog,
  notion: FileStack,
  "ai-providers": BrainCircuit,
  "voice-providers": Radio,
  "media-analytics": Film,
};

const STEP_ICONS: Record<string, LucideIcon> = {
  capture: Mic2,
  context: Search,
  max: Bot,
  render: Volume2,
  persist: Gauge,
  director: BrainCircuit,
  "guard-loop": ShieldCheck,
};

function ArchitectureDiagram() {
  const [activeFlow, setActiveFlow] = useState<FlowId>("conversation");
  const [selectedNodeId, setSelectedNodeId] = useState("prd4-ui");
  const selectedNode = useMemo(
    () => ARCHITECTURE_NODES.find((node) => node.id === selectedNodeId) ?? ARCHITECTURE_NODES[0],
    [selectedNodeId],
  );

  const selectFlow = (flow: (typeof FLOWS)[number]) => {
    setActiveFlow(flow.id);
    setSelectedNodeId(flow.defaultNode);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border bg-card/40 p-3 tablet-lg:flex-row tablet-lg:items-center tablet-lg:justify-between">
        <div>
          <p className="text-sm font-semibold">Suivre un flux</p>
          <p className="text-xs text-muted-foreground">Les composants actifs s’illuminent ; chaque bloc reste sélectionnable.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Flux d’architecture">
          {FLOWS.map((flow) => (
            <Button
              key={flow.id}
              type="button"
              size="sm"
              variant={activeFlow === flow.id ? "default" : "outline"}
              aria-pressed={activeFlow === flow.id}
              onClick={() => selectFlow(flow)}
            >
              {flow.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-background/40 p-3 md:p-4">
        <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground">
          <Network className="h-4 w-4" aria-hidden="true" />
          <span>{FLOWS.find((flow) => flow.id === activeFlow)?.description}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>les flèches indiquent le sens principal des échanges</span>
        </div>

        <div className="space-y-2">
          {ARCHITECTURE_LAYERS.map((layer, layerIndex) => {
            const nodes = ARCHITECTURE_NODES.filter((node) => node.layer === layer.id);
            return (
              <div key={layer.id}>
                <section className="grid gap-3 rounded-lg border border-border/70 bg-card/50 p-3 lg:grid-cols-[13rem_1fr]" aria-labelledby={`layer-${layer.id}`}>
                  <div className="flex gap-3 lg:block">
                    <span className="font-mono text-xs text-primary">{layer.index}</span>
                    <div className="lg:mt-1">
                      <h3 id={`layer-${layer.id}`} className="text-sm font-semibold">{layer.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{layer.subtitle}</p>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    {nodes.map((node) => {
                      const Icon = NODE_ICONS[node.id];
                      const belongsToFlow = node.flows.includes(activeFlow);
                      const selected = node.id === selectedNode.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setSelectedNodeId(node.id)}
                          className={`min-h-28 rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                            selected
                              ? "border-primary bg-primary/10 shadow-[0_0_0_1px_hsl(var(--primary)/0.25)]"
                              : belongsToFlow
                                ? "border-border bg-background hover:border-primary/60 hover:bg-primary/5"
                                : "border-border/50 bg-background/40 opacity-45 hover:opacity-80"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Icon className={`h-4 w-4 ${belongsToFlow ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
                            {belongsToFlow && <span className="h-2 w-2 rounded-full bg-primary" aria-label="Inclus dans le flux actif" />}
                          </div>
                          <p className="mt-3 text-sm font-semibold">{node.label}</p>
                          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{node.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                </section>
                {layerIndex < ARCHITECTURE_LAYERS.length - 1 && (
                  <div className="flex h-7 items-center pl-8 lg:pl-[14.5rem]" aria-hidden="true">
                    <ArrowDown className="h-4 w-4 text-primary/70" />
                    <span className="ml-2 h-px flex-1 bg-gradient-to-r from-primary/40 to-transparent" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <Card aria-live="polite">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardDescription className="font-mono text-[11px] uppercase tracking-wider">{selectedNode.eyebrow}</CardDescription>
              <CardTitle className="mt-1 text-lg">{selectedNode.label}</CardTitle>
            </div>
            <div className="flex flex-wrap gap-1">
              {selectedNode.flows.map((flowId) => (
                <Badge key={flowId} variant="outline">
                  {FLOWS.find((flow) => flow.id === flowId)?.label}
                </Badge>
              ))}
            </div>
          </div>
          <p className="max-w-4xl pt-2 text-sm leading-6 text-muted-foreground">{selectedNode.description}</p>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-3">
          <DetailList title="Responsabilités" items={selectedNode.responsibilities} icon={Sparkles} />
          <DetailList title="Échanges" items={selectedNode.exchanges} icon={ArrowRight} />
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <FileStack className="h-3.5 w-3.5" aria-hidden="true" />
              Repères dans le code
            </p>
            <ul className="space-y-2">
              {selectedNode.implementation.map((path) => (
                <li key={path} className="rounded-md bg-muted/50 px-2.5 py-2 font-mono text-[11px] text-foreground">{path}</li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailList({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: LucideIcon;
}) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {title}
      </p>
      <ul className="space-y-2 text-sm">
        {items.map((item) => (
          <li key={item} className="flex gap-2 leading-5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TurnMechanicsDiagram() {
  const [selectedStepId, setSelectedStepId] = useState("capture");
  const selectedIndex = TURN_STEPS.findIndex((step) => step.id === selectedStepId);
  const selectedStep = TURN_STEPS[selectedIndex] ?? TURN_STEPS[0];
  const criticalSteps = TURN_STEPS.filter((step) => step.lane === "critical");
  const backgroundSteps = TURN_STEPS.filter((step) => step.lane === "background");

  const selectRelative = (delta: number) => {
    const next = Math.min(TURN_STEPS.length - 1, Math.max(0, selectedIndex + delta));
    setSelectedStepId(TURN_STEPS[next].id);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card/40 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
              Exemple fil rouge
            </p>
            <p className="mt-1 text-sm text-muted-foreground">« Pourquoi Ava ne vous faisait-elle plus confiance ? »</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge className="gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary-foreground" />Chemin critique</Badge>
            <Badge variant="outline" className="gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-accent" />Prépare le tour suivant</Badge>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-background/40 p-3 md:p-4">
        <TurnLane
          title="Réponse audible du tour N"
          subtitle="Ces étapes déterminent quand l’utilisateur voit puis entend la réponse."
          steps={criticalSteps}
          selectedStepId={selectedStep.id}
          onSelect={setSelectedStepId}
          accent="primary"
        />

        <div className="my-4 grid gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center" aria-label="Branchement asynchrone après la réponse de Max">
          <div className="hidden h-px bg-border md:block" />
          <div className="flex items-center justify-center gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent-foreground">
            <Workflow className="h-4 w-4" aria-hidden="true" />
            Après Max, le directeur part en parallèle de la restitution vocale
          </div>
          <div className="hidden h-px bg-border md:block" />
        </div>

        <TurnLane
          title="Mémoire et préparation du tour N+1"
          subtitle="Ces travaux ne retardent pas la voix déjà lancée."
          steps={backgroundSteps}
          selectedStepId={selectedStep.id}
          onSelect={setSelectedStepId}
          accent="accent"
        />
      </div>

      <Card aria-live="polite">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${selectedStep.lane === "critical" ? "bg-primary text-primary-foreground" : "bg-accent/20 text-accent"}`}>
                <span className="font-mono text-sm font-semibold">{selectedStep.number}</span>
              </div>
              <div>
                <CardDescription>{selectedStep.timing}</CardDescription>
                <CardTitle className="mt-1 text-lg">{selectedStep.label}</CardTitle>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Étape précédente"
                onClick={() => selectRelative(-1)}
                disabled={selectedIndex <= 0}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <span className="min-w-12 text-center font-mono text-xs text-muted-foreground">{selectedIndex + 1} / {TURN_STEPS.length}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Étape suivante"
                onClick={() => selectRelative(1)}
                disabled={selectedIndex >= TURN_STEPS.length - 1}
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p className="pt-2 text-sm font-medium leading-6">{selectedStep.promise}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <TurnDetailColumn title="Entrées" items={selectedStep.input} icon={ArrowDown} />
            <TurnDetailColumn title="Traitement" items={selectedStep.process} icon={ServerCog} />
            <TurnDetailColumn title="Sorties" items={selectedStep.output} icon={ArrowRight} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Exemple concret
              </p>
              <p className="text-sm leading-6">{selectedStep.example}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> En cas de problème
              </p>
              <p className="text-sm leading-6">{selectedStep.resilience}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
        <Gauge className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold">La règle de fluidité</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            La voix attend la transcription, le RAG, Max et le premier audio. Elle n’attend ni le directeur post-tour,
            ni les résumés, ni les écritures de trace. Le résultat du directeur influence le tour suivant, jamais la
            réponse que l’utilisateur est déjà en train d’entendre.
          </p>
        </div>
      </div>
    </div>
  );
}

function TurnLane({
  title,
  subtitle,
  steps,
  selectedStepId,
  onSelect,
  accent,
}: {
  title: string;
  subtitle: string;
  steps: TurnStep[];
  selectedStepId: string;
  onSelect: (id: string) => void;
  accent: "primary" | "accent";
}) {
  return (
    <section aria-label={title}>
      <div className="mb-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className={`grid gap-2 ${steps.length === 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}>
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[step.id];
          const selected = step.id === selectedStepId;
          return (
            <div key={step.id} className="relative flex md:block">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(step.id)}
                className={`relative z-10 flex min-h-20 w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:block ${
                  selected
                    ? accent === "primary"
                      ? "border-primary bg-primary/10"
                      : "border-accent bg-accent/10"
                    : "border-border bg-card hover:border-primary/60 hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${accent === "primary" ? "bg-primary/15 text-primary" : "bg-accent/15 text-accent"}`}>{step.number}</span>
                  <Icon className={`h-4 w-4 ${accent === "primary" ? "text-primary" : "text-accent"}`} aria-hidden="true" />
                </div>
                <div className="md:mt-2">
                  <p className="text-sm font-semibold">{step.shortLabel}</p>
                  <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{step.label}</p>
                </div>
              </button>
              {index < steps.length - 1 && (
                <ArrowRight className="absolute -right-3 top-1/2 z-20 hidden h-4 w-4 -translate-y-1/2 rounded-full bg-background text-muted-foreground md:block" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TurnDetailColumn({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: LucideIcon;
}) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {title}
      </p>
      <ol className="space-y-2 text-sm">
        {items.map((item, index) => (
          <li key={item} className="flex gap-2 leading-5">
            <span className="font-mono text-[11px] text-primary">{String(index + 1).padStart(2, "0")}</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function ExperienceArchitectureTab() {
  const [activeDiagram, setActiveDiagram] = useState("architecture");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="outline" className="border-primary/40 text-primary">PRD4 live</Badge>
            <span className="text-xs text-muted-foreground">Architecture actuelle · août 2026</span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight">Comment l’expérience est construite</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
            Une lecture interactive du système complet, puis du chemin exact parcouru par une prise de parole.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CloudCog className="h-4 w-4 text-primary" aria-hidden="true" />
          Livraison et backend : Lovable / Lovable Cloud
        </div>
      </div>

      <Tabs value={activeDiagram} onValueChange={setActiveDiagram} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-1 p-1 sm:grid-cols-2">
          <TabsTrigger value="architecture" onClick={() => setActiveDiagram("architecture")} className="min-h-11 gap-2 px-3">
            <Network className="h-4 w-4" aria-hidden="true" />
            1. Architecture technique
          </TabsTrigger>
          <TabsTrigger value="turn" onClick={() => setActiveDiagram("turn")} className="min-h-11 gap-2 px-3">
            <Workflow className="h-4 w-4" aria-hidden="true" />
            2. Mécanique d’un tour
          </TabsTrigger>
        </TabsList>

        <TabsContent value="architecture" className="mt-4">
          <ArchitectureDiagram />
        </TabsContent>
        <TabsContent value="turn" className="mt-4">
          <TurnMechanicsDiagram />
        </TabsContent>
      </Tabs>
    </div>
  );
}
