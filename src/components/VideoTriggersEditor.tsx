import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Pencil, X, RefreshCw, ExternalLink, Sparkles, Mic, LayoutGrid, List } from "lucide-react";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { adminTabPath } from "@/services/adminNavigation";
import { playCountLabel } from "@/services/videoDecisionLog";
import { CATALOGUE_FILTERS, type CatalogueFilter } from "@/services/videoCatalogueFilter";
import { transcribeBlockedReason } from "../../supabase/functions/_shared/videoTranscription";
import { VideoMemories } from "@/components/admin/VideoMemories";
import { extractTranscriptStatus } from "../../supabase/functions/_shared/videoMetadata";
import CinematicPreview from "@/components/CinematicPreview";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { CinematicRules } from "@/components/admin/video/CinematicRules";
import { ExtractRules } from "@/components/admin/video/ExtractRules";
import { NotionVideoSyncPill } from "@/components/admin/video/NotionVideoSyncPill";
import { useVideoCatalogue } from "@/components/admin/video/useVideoCatalogue";
import { useVideoDraft } from "@/components/admin/video/useVideoDrafts";
import { TRANSCRIPT_STATUS_LABEL, TRANSITION_OPTIONS, TYPE_OPTIONS } from "@/components/admin/video/videoLabels";

function MetaField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function TextField({ label, clamp, children }: { label: string; clamp?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[8rem_1fr] sm:gap-3">
      <dt className="font-medium text-foreground/80">{label}</dt>
      <dd className={`text-muted-foreground ${clamp ?? ""}`}>{children}</dd>
    </div>
  );
}

function TranscriptStatusBadge({ video }: { video: VideoTriggerRow }) {
  const { label, ok } = TRANSCRIPT_STATUS_LABEL[extractTranscriptStatus(video)];
  return <Badge variant={ok ? "outline" : "destructive"} data-testid="extract-transcript-status">{label}</Badge>;
}

export default function VideoTriggersEditor({ scope = "cinematics" }: { scope?: "cinematics" | "extracts" } = {}) {
  const isExtracts = scope === "extracts";

  const catalogue = useVideoCatalogue({ scope });
  const {
    triggers, visibleTriggers, loading, fetchTriggers, playById, playsUnreadable, sortByPlays, setSortByPlays,
    search, setSearch, filter, setFilter, filterOptions, character, setCharacter, characterOptions,
    describingId, describeOne, describeMissing, toDescribe, reanalyze, setReanalyze, bulkProgress,
    transcribingId, transcribeSingle, transcribeMissing, toTranscribe, retranscribe, setRetranscribe, transcribeProgress, transcribeErrors,
    memoryTexts, busy, aiProgress,
  } = catalogue;
  const {
    saving, editingId, draft, setDraft, newTheme, setNewTheme, startEdit, cancelEdit, addTheme, removeTheme, saveTrigger, triggerDirty,
  } = useVideoDraft(triggers, fetchTriggers);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [view, setView] = useState<"cards" | "list">("cards");
  const [barSlot, setBarSlot] = useState<HTMLDivElement | null>(null);
  // The card being edited stays on screen, whatever the search says.
  const listedTriggers = catalogue.listTriggers((t) => t.id === editingId);

  if (loading) return <p className="text-sm text-muted-foreground">Chargement des triggers…</p>;

  const rules = { sync: <NotionVideoSyncPill onSynced={fetchTriggers} />, barSlot };
  const selectClass = "h-9 rounded-md border border-input bg-background px-2 text-sm";

  return (
    <div className="space-y-4">
    {isExtracts ? <ExtractRules {...rules} /> : <CinematicRules {...rules} />}

    <section className="border rounded-lg p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-testid="video-toolbar">
        <h3 className="mr-2 text-base font-semibold">
          Catalogue
          <span className="ml-2 text-xs font-normal text-muted-foreground" data-testid="video-count">
            {listedTriggers.length === visibleTriggers.length ? visibleTriggers.length : `${listedTriggers.length} sur ${visibleTriggers.length}`}
          </span>
        </h3>
        <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-72"
          aria-label="Rechercher une vidéo" placeholder="Titre, thème, description…" />
        <select aria-label="Filtrer" className={selectClass} value={filter} onChange={(e) => setFilter(e.target.value as CatalogueFilter)}>
          {filterOptions.map((key) => <option key={key} value={key}>{CATALOGUE_FILTERS[key]}</option>)}
        </select>
        {characterOptions.length > 0 && (
          <select aria-label="Personnage" className={selectClass} value={character} onChange={(e) => setCharacter(e.target.value)}>
            <option value="">Tous les personnages</option>
            {characterOptions.map((key) => <option key={key} value={key}>{key}</option>)}
          </select>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            variant={sortByPlays ? "default" : "outline"}
            size="sm"
            onClick={() => setSortByPlays((current) => !current)}
            data-testid="video-sort-plays"
          >
            {sortByPlays ? "Les plus jouées" : "Ordre du catalogue"}
          </Button>
          <div className="flex" role="group" aria-label="Affichage">
            <Button variant={view === "cards" ? "secondary" : "ghost"} size="sm" aria-pressed={view === "cards"} aria-label="Cartes" title="Cartes"
              onClick={() => setView("cards")} data-testid="video-view-cards"><LayoutGrid className="h-4 w-4" /></Button>
            <Button variant={view === "list" ? "secondary" : "ghost"} size="sm" aria-pressed={view === "list"} aria-label="Liste compacte" title="Liste compacte"
              onClick={() => setView("list")} data-testid="video-view-list"><List className="h-4 w-4" /></Button>
          </div>
          <Button variant="outline" size="sm" onClick={fetchTriggers}>
            <RefreshCw className="h-3 w-3 mr-1" /> Actualiser
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" data-testid="video-ai-menu">
                <Sparkles className={`h-3 w-3 mr-1 ${busy ? "animate-pulse" : ""}`} />
                {aiProgress ?? "IA"}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[28rem] max-w-[90vw] space-y-4">
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  <strong>Description IA</strong> : Gemini regarde la vidéo (sans le son) et décrit ce qu'on voit.
                  Écrit seulement « Description IA » dans Notion ; la Description humaine n'est jamais lue ni écrasée,
                  et reste prioritaire pour le GM.
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <Switch checked={reanalyze} onCheckedChange={setReanalyze} disabled={busy} />
                  Réanalyser les Descriptions IA existantes
                </label>
                <Button size="sm" variant="outline" onClick={describeMissing} disabled={busy || toDescribe.length === 0}>
                  <Sparkles className="h-3 w-3 mr-1" />
                  {bulkProgress
                    ? `Analyse ${bulkProgress.done}/${bulkProgress.total}…`
                    : `Analyser les vidéos sans description (${toDescribe.length})`}
                </Button>
              </div>

              {isExtracts && (
                <div className="space-y-2 border-t pt-3" data-testid="extract-transcribe-panel">
                  <p className="text-xs text-muted-foreground">
                    <strong>Transcription IA</strong> : Gemini écoute la bande son des extraits <em>parlés</em> (label « Dialogue » de Notion)
                    et note les paroles dites, sans interprétation. Écrit seulement « Transcription » dans Notion, jamais « Description »,
                    « Dialogue » ni « Transcription vérifiée » : la relecture humaine reste nécessaire avant toute utilisation en jeu.
                  </p>
                  <label className="flex items-center gap-2 text-xs">
                    <Switch checked={retranscribe} onCheckedChange={setRetranscribe} disabled={busy} />
                    Retranscrire les transcriptions existantes non vérifiées
                  </label>
                  <Button size="sm" variant="outline" onClick={transcribeMissing} disabled={busy || toTranscribe.length === 0} data-testid="extract-transcribe-bulk">
                    <Mic className="h-3 w-3 mr-1" />
                    {transcribeProgress
                      ? `Transcription ${transcribeProgress.done}/${transcribeProgress.total}…`
                      : `Transcrire les extraits parlés sans transcription (${toTranscribe.length})`}
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Source : Notion · média : Gumlet · lectures des 30 derniers jours.</p>

      {visibleTriggers.length === 0 && (
        <p className="text-sm text-muted-foreground/60 text-center py-4">
          {isExtracts ? "Aucun extrait en base (Nature = « Extrait du film », État = « En ligne »). " : "Aucune cinématique en base. "} Lance une sync Notion depuis l'onglet <em>Contenu Notion → Vidéos</em>.
        </p>
      )}

      {visibleTriggers.length > 0 && listedTriggers.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">Aucune vidéo ne correspond à cette recherche.</p>
      )}

      <div className={view === "list" ? "divide-y rounded-lg border" : "grid items-start gap-3 min-[1600px]:grid-cols-2"} data-testid="video-catalogue">
      {listedTriggers.map((t) => {
        const isEditing = editingId === t.id;

        if (isEditing) {
          return (
            <div key={t.id} className="col-span-full m-0 border-2 border-primary/40 rounded-lg p-4 space-y-3 bg-muted/10">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Titre</label>
                  <Input value={draft.title ?? ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Type</label>
                  <select
                    value={draft.type ?? "interlude"}
                    onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Thèmes (déclencheurs pour le Game Master)</label>
                <div className="flex flex-wrap gap-1 mt-1 mb-2">
                  {(draft.themes ?? []).map((tag) => (
                    <span key={tag} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded flex items-center gap-1">
                      {tag}
                      <button onClick={() => removeTheme(tag)} className="hover:text-destructive">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={newTheme}
                    onChange={(e) => setNewTheme(e.target.value)}
                    placeholder="Ajouter un thème…"
                    className="flex-1"
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTheme())}
                  />
                  <Button variant="outline" size="sm" onClick={addTheme}>+</Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">URL Gumlet</label>
                  <Input value={draft.video_url ?? ""} onChange={(e) => setDraft({ ...draft, video_url: e.target.value })} placeholder="https://play.gumlet.io/…" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Priorité</label>
                    <Input type="number" value={draft.priority ?? 1} onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Transition</label>
                    <select
                      value={draft.transition_style ?? "fade_black"}
                      onChange={(e) => setDraft({ ...draft, transition_style: e.target.value })}
                      className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                    >
                      {TRANSITION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Contexte (injecté dans Max après la vidéo)</label>
                <Textarea value={draft.context ?? ""} onChange={(e) => setDraft({ ...draft, context: e.target.value })} className="min-h-[60px] text-sm" />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Description (ce qui se passe dans la vidéo, factuel)</label>
                <Textarea value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="min-h-[80px] text-sm" />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={cancelEdit} disabled={saving}><X className="h-3 w-3 mr-1" /> Annuler</Button>
                <SaveButton dirty={triggerDirty} saving={saving} label="Enregistrer sur Notion" onClick={() => void saveTrigger()} />
              </div>
            </div>
          );
        }

        if (view === "list") {
          return (
            <div key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2" data-testid="video-row">
              <h4 className="w-72 truncate font-mono text-sm font-semibold" title={t.title}>{t.title}</h4>
              <Badge variant="outline" data-testid="video-play-count">{playCountLabel(playById.get(t.id), playsUnreadable)}</Badge>
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{(t.themes ?? []).join(" · ") || "Aucun thème"}</span>
              <span className="text-xs text-muted-foreground">{t.priority != null ? `P${t.priority}` : "—"}</span>
              {isExtracts && <TranscriptStatusBadge video={t} />}
              {!t.video_url && <Badge variant="destructive">Média absent</Badge>}
              <Button variant="outline" size="sm" onClick={() => startEdit(t)}>
                <Pencil className="h-3 w-3 mr-1" /> Éditer
              </Button>
            </div>
          );
        }

        return (
          <div key={t.id} className="border rounded-lg p-4 bg-muted/10 group flex flex-col gap-5 md:flex-row">
            {/* Media: preview plus its sources, kept together under the video. */}
            <div className="w-full shrink-0 space-y-2 md:w-80 xl:w-96 min-[1600px]:w-64">
              <CinematicPreview
                videoUrl={t.video_url}
                title={t.title}
                playing={playingId === t.id}
                onPlay={() => setPlayingId(t.id)}
                onClose={() => setPlayingId(null)}
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {t.video_url && (
                  <a href={t.video_url} target="_blank" rel="noopener noreferrer" title={t.video_url} className="inline-flex items-center gap-1 hover:text-primary">
                    Gumlet <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {t.notion_id && (
                  <a
                    href={`https://www.notion.so/${t.notion_id.replace(/-/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-primary"
                  >
                    Notion <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <span className="ml-auto text-[11px]">Synchronisé : {t.updated_at ? new Date(t.updated_at).toLocaleString("fr-FR") : "date inconnue"}</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              {/* Identity and actions. */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-mono text-base font-semibold leading-tight">{t.title}</h4>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" data-testid="video-play-count">{playCountLabel(playById.get(t.id), playsUnreadable)}</Badge>
                    {!playsUnreadable && playById.get(t.id) && (
                      <span className="text-xs text-muted-foreground">
                        dernière lecture {new Date(playById.get(t.id)!.lastPlayedAt).toLocaleString("fr-FR", { dateStyle: "medium" })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void describeOne(t)}
                    disabled={busy || !t.notion_id || !t.video_url}
                  >
                    <Sparkles className={`h-3 w-3 mr-1 ${describingId === t.id ? "animate-pulse" : ""}`} />
                    {describingId === t.id ? "Analyse…" : "Analyser"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => startEdit(t)}>
                    <Pencil className="h-3 w-3 mr-1" /> Éditer
                  </Button>
                </div>
              </div>

              {/* Classification: one labelled field per kind of information. */}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-5 min-[1600px]:grid-cols-3">
                <MetaField label="Type"><span className="font-mono">{t.type}</span></MetaField>
                <MetaField label="Priorité">{t.priority != null ? `P${t.priority}` : "—"}</MetaField>
                <MetaField label="Nature">{t.nature ? (t.nature === "extract" ? "Extrait du film" : "Vidéo transformée") : "—"}</MetaField>
                <MetaField label="Personnages">
                  {t.characters && t.characters.length > 0 ? (t.characters.includes("all") ? "Tous" : t.characters.join(", ")) : "—"}
                </MetaField>
                <MetaField label="Média">
                  {t.video_url ? (
                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />Disponible</span>
                  ) : (
                    <Badge variant="destructive">Absent</Badge>
                  )}
                </MetaField>
              </dl>

              <dl>
                <MetaField label="Thèmes (déclencheurs)">
                  <div className="flex flex-wrap gap-1">
                    {(t.themes ?? []).map((tag) => (
                      <span key={tag} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">{tag}</span>
                    ))}
                    {(!t.themes || t.themes.length === 0) && <span className="text-xs text-muted-foreground/50 italic">Aucun thème</span>}
                  </div>
                </MetaField>
              </dl>

              {/* Editorial texts read by the Game Master. */}
              {isExtracts && (
                <div className="space-y-2 border-t pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <TranscriptStatusBadge video={t} />
                    <Badge variant={t.after_reply ? "default" : "outline"} data-testid="extract-after-reply">
                      {t.after_reply ? "Après la réplique : cochée" : "Après la réplique : non cochée"}
                    </Badge>
                  </div>
                  {t.transcription && <TextField label="Transcription" clamp="line-clamp-4 whitespace-pre-line">{t.transcription}</TextField>}
                  <div className="flex flex-wrap items-center gap-2">
                    {(() => {
                      const blocked = transcribeBlockedReason(t);
                      return blocked ? (
                        <span className="text-muted-foreground" data-testid="extract-transcribe-blocked">{blocked}</span>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => void transcribeSingle(t)} disabled={busy} data-testid="extract-transcribe-one">
                          <Mic className={`h-3 w-3 mr-1 ${transcribingId === t.id ? "animate-pulse" : ""}`} />
                          {transcribingId === t.id ? "Transcription…" : t.transcription?.trim() ? "Retranscrire" : "Transcrire"}
                        </Button>
                      );
                    })()}
                    {transcribeErrors[t.id] && <span className="text-destructive" data-testid="extract-transcribe-error">{transcribeErrors[t.id]}</span>}
                  </div>
                </div>
              )}

              {isExtracts && <VideoMemories refs={t.memory_refs ?? []} texts={memoryTexts} />}

              {(t.context || t.description || t.ai_description) && (
                <dl className="space-y-2 border-t pt-3 text-xs">
                  {t.context && <TextField label="Contexte">{t.context}</TextField>}
                  {t.description && <TextField label="Description" clamp="line-clamp-2">{t.description}</TextField>}
                  {t.ai_description && <TextField label="Description IA" clamp="line-clamp-3">{t.ai_description}</TextField>}
                </dl>
              )}
            </div>
          </div>
        );
      })}
      </div>
    </section>
    <p className="text-sm text-muted-foreground">
      Pourquoi une vidéo a été choisie ou écartée :{" "}
      <a className="underline" href={adminTabPath("video-decisions")}>ouvrir l'onglet Décisions vidéo</a>.
    </p>
    {/* Slot of the sticky action bar: last child, so the bar follows the whole screen. */}
    <div ref={setBarSlot} className="contents" />
    </div>
  );
}
