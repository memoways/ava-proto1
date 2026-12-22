import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdmin } from "../_shared/adminAuth.ts";
import { withoutEmptyValues } from "../_shared/syncPreservation.ts";
import { parseSpeechStates } from "../_shared/speechStates.ts";
import {
  getRagEmbeddingProfile,
  isRagEmbeddingProfileId,
  LEGACY_OPENAI_PROFILE_ID,
  LEGACY_VOYAGE_PROFILE_ID,
  type RagEmbeddingProfile,
  type RagEmbeddingProfileId,
} from "../_shared/ragProfiles.ts";
import {
  collectNotionPageContent,
  chunkNotionPage,
  loadPaginatedNotionChildren,
  type NotionContentBlock,
} from "../_shared/notionPageContent.ts";
import {
  isMissingVideoMetadataColumnError,
  mapVideoCharacters,
  mapVideoNature,
  isMissingExtractColumnError,
  mapVideoDialogue,
  mapVideoTranscription,
  isMissingMemoryRefColumnError,
  AFTER_REPLY_PROPERTY,
  isMissingAfterReplyColumnError,
  parseVideoMemoryRefs,
  mapVideoDurationSeconds,
  VIDEO_DURATION_PROPERTY,
  AMBIANCE_PROPERTY,
  FILM_DAY_PROPERTY,
  PLACE_PROPERTY,
  isMissingCinematicDescriptionColumnError,
  mapFilmDay,
  mapVideoPlace,
} from "../_shared/videoMetadata.ts";
import {
  EMOTION_PROPERTY_NAMES,
  exportVideoVocabulary,
  isMissingVideoLabelColumnError,
  isMissingVocabularyStoreError,
  multiSelectNames,
  ON_SCREEN_PROPERTY_NAMES,
  propertyByNames,
  STAKE_PROPERTY_NAMES,
  THEME_PROPERTY_NAMES,
  type NotionMultiSelectSchema,
  type NotionMultiSelectValue,
  type VideoLabelLists,
} from "../_shared/videoVocabulary.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const NOTION_API_URL = "https://api.notion.com/v1";
const OPENAI_API_URL = "https://api.openai.com/v1";
const VOYAGE_API_URL = "https://api.voyageai.com/v1";

interface NotionRichTextItem {
  plain_text?: string;
}

interface NotionNamedOption {
  name?: string;
}

interface NotionProperty {
  rich_text?: NotionRichTextItem[];
  title?: NotionRichTextItem[];
  select?: NotionNamedOption | null;
  status?: NotionNamedOption | null;
  multi_select?: NotionNamedOption[];
  number?: number | null;
  url?: string | null;
  checkbox?: boolean;
}

interface NotionPage {
  id: string;
  properties: Record<string, NotionProperty>;
}

interface VideoSyncResult {
  title: string;
  themes: string[];
  priority: number;
  type: string;
  nature: string;
  characters: string[];
  has_url: boolean;
  transcription?: string | null;
  dialogue?: string | null;
  transcription_verified?: boolean;
  emotions?: string[];
  stakes?: string[];
  on_screen?: string[];
  memory_refs?: string[];
  after_reply?: boolean;
  film_day?: string | null;
  place?: string | null;
  ambiance?: boolean;
}

interface CinematicDescriptionWarning {
  title: string;
  reason: "unreadable_day" | "columns_missing";
  value?: string;
}

interface MemoryRefWarning {
  title: string;
  reason: "property_missing" | "unreadable_line" | "column_missing";
  line?: string;
}

interface CharacterSyncResult {
  name: string;
  id: string;
  mode: "full" | "fields_only" | "rag_only";
  page_chars: number;
  chunks_created: number;
  summary_chars: number;
  prompt_fields_filled: number;
  mapping_warnings: MappingWarning[];
  content_warnings: Array<{ id: string; type: string }>;
  editorial_oversized?: Array<{ title: string; characters: number; estimatedTokens: number }>;
}

interface SyncRequest {
  databases?: { characters?: string; videos?: string };
  /** When true, delete ALL embeddings before re-inserting. */
  wipe_all?: boolean;
  /** Optional: only sync this single character by Notion page ID. */
  only_notion_id?: string;
  /**
   * Character sync scope:
   * - "full" (default) : prompts fields + RAG embeddings + situation_summary
   * - "fields_only"    : only character_prompts fields + situation_summary (NO embeddings touched)
   * - "rag_only"       : only re-embed page content (NO character_prompts touched)
   */
  mode?: "full" | "fields_only" | "rag_only";
  /** Target environment for character_prompts. Defaults to 'prod' for backward compatibility. */
  environment_id?: string;
  /** Build embeddings in this versioned profile. Defaults to the active profile. */
  rag_profile?: RagEmbeddingProfileId;
  /** Atomically activate rag_profile after every requested character was indexed successfully. */
  activate_profile?: boolean;
  /** Activate an already-built non-empty profile without rebuilding it (admin rollback/canary switch). */
  activate_existing_profile?: boolean;
}

// --- Notion property extractors ---
function extractRichText(prop?: NotionProperty): string {
  if (!prop?.rich_text) return '';
  return prop.rich_text.map((t) => t.plain_text || '').join('');
}
function extractTitle(prop?: NotionProperty): string {
  if (!prop?.title) return '';
  return prop.title.map((t) => t.plain_text || '').join('');
}
function extractSelect(prop?: NotionProperty): string | null {
  return prop?.select?.name || null;
}
function extractStatus(prop?: NotionProperty): string | null {
  return prop?.status?.name || extractSelect(prop);
}
function extractMultiSelect(prop?: NotionProperty): string[] {
  if (!prop?.multi_select) return [];
  return prop.multi_select
    .map((option) => option.name)
    .filter((name): name is string => Boolean(name));
}
function extractNumber(prop?: NotionProperty): number | null {
  return typeof prop?.number === "number" ? prop.number : null;
}
function extractCheckbox(prop?: NotionProperty): boolean {
  return prop?.checkbox === true;
}
function extractUrl(prop?: NotionProperty): string | null {
  return prop?.url || null;
}

function readVideoLabels(props: Record<string, NotionProperty>, names: readonly string[]): string[] {
  const found = propertyByNames(props as Record<string, NotionMultiSelectValue>, names);
  if (!found.present) return [];
  return multiSelectNames(found.value);
}

// ---- Property name mapping (Notion → DB column) ----
const PROMPT_FIELD_ALIASES: Record<string, string[]> = {
  // The PRÉSENT is written in Notion and copied word for word: no model call.
  // A character cannot answer without it, so an empty field keeps the stored text.
  situation_summary: ["Situation actuelle"],
  identite_fondamentale: ["Identité fondamentale", "Identite fondamentale"],
  qui_tu_es: ["Qui tu es"],
  ce_que_tu_ne_fais_jamais: ["Ce que tu ne fais jamais"],
  ce_que_tu_sais_utilisateur: [
    "Qui t'appelle",
    "Qui t’appelle",
    "Qui t appelle",
    "Ce que tu sais de l'utilisateur",
    "Ce que tu sais de l’utilisateur",
    "Ce que tu sais de l utilisateur",
  ],
  dynamique_conversation: ["Dynamique de la conversation"],
  sujets_sensibles: ["Sujets sensibles"],
  references_intellectuelles: ["Références intellectuelles", "References intellectuelles"],
  timeline: ["Timeline", "Chronologie", "Historique"],
  maniere_de_parler: ["Manière de parler", "Maniere de parler"],
};

/**
 * Optional editorial fields (lot K1): never a mapping warning when absent.
 * Written only when the Notion property exists, so the sync keeps working
 * before the column is created and while the field is unused.
 */
const OPTIONAL_PROMPT_FIELD_ALIASES: Record<string, string[]> = {
  ce_que_tu_sais_aujourdhui: [
    "Ce que tu sais aujourd'hui",
    "Ce que tu sais aujourd’hui",
    "Ce que tu sais aujourd hui",
  ],
};

function extractOptionalPromptFields(props: Record<string, NotionProperty>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [col, aliases] of Object.entries(OPTIONAL_PROMPT_FIELD_ALIASES)) {
    const alias = aliases.find((name) => name in props);
    if (alias) out[col] = extractRichText(props[alias]).trim();
  }
  return out;
}

interface MappingWarning {
  field: string;
  expected_notion_property: string;
  accepted_aliases: string[];
  reason: "property_missing" | "property_empty";
  message: string;
}

function extractPromptFields(
  props: Record<string, NotionProperty>,
  characterName: string,
): { fields: Record<string, string>; warnings: MappingWarning[] } {
  const out: Record<string, string> = {};
  const warnings: MappingWarning[] = [];
  for (const [col, aliases] of Object.entries(PROMPT_FIELD_ALIASES)) {
    let value = "";
    let matchedAlias: string | null = null;
    let aliasPresent = false;
    for (const alias of aliases) {
      if (alias in props) {
        aliasPresent = true;
        value = extractRichText(props[alias]).trim();
        if (value) { matchedAlias = alias; break; }
      }
    }
    out[col] = value;
    if (!value) {
      const reason = aliasPresent ? "property_empty" : "property_missing";
      const expected = aliases[0];
      const message = aliasPresent
        ? `« ${expected} » existe dans Notion mais est vide pour ${characterName} : le texte déjà enregistré est conservé. Remplis le champ puis relance la sync (pour le vider, passe par l'éditeur de l'application).`
        : `Aucune propriété Notion ne correspond à « ${expected} » pour ${characterName} : renomme la propriété dans « Base Caractères AVA » (alias acceptés : ${aliases.join(" / ")}) ou fais évoluer le mapping. Le texte déjà enregistré est conservé.`;
      warnings.push({ field: col, expected_notion_property: expected, accepted_aliases: aliases, reason, message });
      console.warn(`[sync-notion][mapping] ${characterName} · ${col} · ${reason} · ${message}`);
    } else if (matchedAlias && matchedAlias !== aliases[0]) {
      console.log(`[sync-notion][mapping] ${characterName} · ${col} mappé via alias de secours « ${matchedAlias} »`);
    }
  }
  return { fields: out, warnings };
}


serve(withHttpSurface("sync-notion", async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  // Require an authenticated admin caller — this endpoint uses service role
  // to rewrite characters, video_triggers, and embeddings.
  const auth = await requireAdmin(req, corsHeaders);
  if (!auth.ok) return auth.response!;

  const startedAt = Date.now();
  try {
    const body: SyncRequest = await req.json().catch(() => ({}));
    const NOTION_API_KEY = Deno.env.get('NOTION_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    const VOYAGE_API_KEY = Deno.env.get('VOYAGE_API_KEY');

    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const targetEnvironmentId = typeof body.environment_id === 'string' && body.environment_id ? body.environment_id : 'prod';
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    {
      const { data: env } = await supabase.from('environments').select('id').eq('id', targetEnvironmentId).maybeSingle();
      if (!env) throw new Error(`Unknown environment_id: ${targetEnvironmentId}`);
    }

    const mode: "full" | "fields_only" | "rag_only" = body.mode || "full";
    const doFields = mode === "full" || mode === "fields_only";
    const doRag = mode === "full" || mode === "rag_only";
    const charactersDbId = body.databases?.characters;
    const videosDbId = body.databases?.videos;
    const { data: activeIndexState, error: activeIndexError } = await supabase
      .from("rag_index_state")
      .select("active_profile")
      .eq("id", true)
      .maybeSingle();
    if (activeIndexError) {
      console.warn("[sync-notion] rag_index_state unavailable, using legacy profile:", activeIndexError.message);
      if ((charactersDbId && doRag) || body.activate_existing_profile) {
        throw new Error("RAG profile migration is required before synchronizing embeddings (20260805120000_rag_embedding_profiles.sql)");
      }
    }
    if (body.rag_profile && !isRagEmbeddingProfileId(body.rag_profile)) {
      throw new Error(`Unknown RAG embedding profile: ${body.rag_profile}`);
    }
    const fallbackProfileId = VOYAGE_API_KEY ? LEGACY_VOYAGE_PROFILE_ID : LEGACY_OPENAI_PROFILE_ID;
    const targetProfile = getRagEmbeddingProfile(body.rag_profile || activeIndexState?.active_profile, fallbackProfileId);

    if (body.activate_existing_profile) {
      const [{ count: existingCount, error: countError }, { data: latestEmbedding }] = await Promise.all([
        supabase
          .from('embeddings')
          .select('id', { count: 'exact', head: true })
          .eq('embedding_profile', targetProfile.id),
        supabase
          .from('embeddings')
          .select('indexed_at')
          .eq('embedding_profile', targetProfile.id)
          .order('indexed_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      if (countError) throw new Error(`Unable to inspect ${targetProfile.id}: ${countError.message}`);
      if (!existingCount) throw new Error(`Profile ${targetProfile.id} has no embeddings and cannot be activated`);
      const { error: activationError } = await supabase.from('rag_index_state').upsert({
        id: true,
        active_profile: targetProfile.id,
        previous_profile: activeIndexState?.active_profile && activeIndexState.active_profile !== targetProfile.id
          ? activeIndexState.active_profile
          : null,
        provider: targetProfile.provider,
        document_model: targetProfile.documentModel,
        query_model: targetProfile.queryModel,
        endpoint: targetProfile.endpoint,
        dimension: targetProfile.dimension,
        dtype: targetProfile.dtype,
        chunking_strategy: targetProfile.chunkingStrategy,
        chunk_size_chars: targetProfile.chunkSizeChars,
        chunk_overlap_chars: targetProfile.chunkOverlapChars,
        total_chunks: existingCount,
        status: 'active',
        last_rebuild_at: latestEmbedding?.indexed_at || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (activationError) throw new Error(`RAG profile activation failed: ${activationError.message}`);
      return new Response(JSON.stringify({
        success: true,
        rag_profile: targetProfile.id,
        activated_profile: targetProfile.id,
        profile_embeddings_in_db: existingCount,
        characters_synced: 0,
        activation_only: true,
        latency_ms: Date.now() - startedAt,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (!charactersDbId && !videosDbId) {
      return new Response(JSON.stringify({ error: "databases.characters or databases.videos is required" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!NOTION_API_KEY) throw new Error('NOTION_API_KEY is not configured');
    if (charactersDbId && targetProfile.provider === "voyage" && !VOYAGE_API_KEY) {
      throw new Error(`VOYAGE_API_KEY is required to build ${targetProfile.id}`);
    }
    if (charactersDbId && targetProfile.provider === "openai" && !OPENAI_API_KEY) {
      throw new Error(`OPENAI_API_KEY is required to build ${targetProfile.id}`);
    }
    if (body.activate_profile && body.only_notion_id) {
      throw new Error("A RAG profile can only be activated after a complete corpus rebuild");
    }

    // ---- Notion helpers ----
    async function fetchNotionDatabase(databaseId: string, filter?: Record<string, unknown>): Promise<NotionPage[]> {
      const pages: NotionPage[] = [];
      let cursor: string | undefined;
      do {
        const res = await fetch(`${NOTION_API_URL}/databases/${databaseId}/query`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${NOTION_API_KEY}`,
            'Content-Type': 'application/json',
            'Notion-Version': '2022-06-28',
          },
          body: JSON.stringify({ start_cursor: cursor, page_size: 100, ...(filter ? { filter } : {}) }),
        });
        if (!res.ok) {
          const err = await res.text();
          throw new Error(`Notion API error [${res.status}]: ${err}`);
        }
        const data = await res.json();
        pages.push(...data.results);
        cursor = data.has_more ? data.next_cursor : undefined;
      } while (cursor);
      return pages;
    }

    // ========== SYNC VIDEOS (independent path) ==========
    let videosSynced = 0;
    let videosSkipped = 0;
    const perVideo: VideoSyncResult[] = [];
    let videoMetadataColumnsAvailable = true;
    let extractColumnsAvailable = true;
    let labelColumnsAvailable = true;
    let memoryRefColumnAvailable = true;
    const memoryRefWarnings: MemoryRefWarning[] = [];
    let afterReplyColumnAvailable = true;
    let afterReplyPropertyFound = false;
    let descriptionColumnsAvailable = true;
    const descriptionWarnings: CinematicDescriptionWarning[] = [];
    let vocabularySynced = false;
    let vocabulary: VideoLabelLists = { themes: [], emotions: [], stakes: [], on_screen: [] };
    const vocabularyPages = {
      themes: [] as string[][],
      emotions: [] as string[][],
      stakes: [] as string[][],
      on_screen: [] as string[][],
    };
    let videoSchema: Record<string, NotionMultiSelectSchema> | null = null;
    const videoSyncErrors: Array<{ title: string; error: string }> = [];
    const videoSkippedDetails: Array<{ title: string; reason: string }> = [];
    if (videosDbId) {
      console.log('[sync-notion] Syncing videos DB:', videosDbId);
      // Only videos flagged "En ligne" in Notion are exposed to the app.
      let videoPages: NotionPage[] = [];
      try {
        videoPages = await fetchNotionDatabase(videosDbId, {
          property: 'État',
          status: { equals: 'En ligne' },
        });
      } catch (filterError) {
        console.warn('[sync-notion] État status filter failed, falling back to client-side filter:', filterError);
        videoPages = await fetchNotionDatabase(videosDbId);
      }
      // Every page still « En ligne », written or not: only the others may leave the catalogue.
      const onlineNotionIds: string[] = [];
      try {
        const res = await fetch(`${NOTION_API_URL}/databases/${videosDbId}`, {
          headers: { Authorization: `Bearer ${NOTION_API_KEY}`, 'Notion-Version': '2022-06-28' },
        });
        if (!res.ok) throw new Error(await res.text());
        const schema = await res.json();
        videoSchema = schema?.properties ?? null;
      } catch (schemaError) {
        console.warn('[sync-notion] video schema unavailable, vocabulary falls back to page values:', schemaError);
        videoSchema = null;
      }

      for (const page of videoPages) {
        const props = page.properties;
        const title = extractTitle(props['Titre de la vidéo']) || extractTitle(props['Titre']) || '';
        const etat = extractStatus(props['État']) || extractStatus(props['Etat']);
        if (etat === 'En ligne') onlineNotionIds.push(page.id);
        if (!title.trim()) continue;
        if (etat !== 'En ligne') {
          videosSkipped++;
          videoSkippedDetails.push({ title, reason: `État = ${etat || 'non défini'}` });
          continue;
        }
        const context = extractRichText(props['Contexte']);
        const description = extractRichText(props['Description']);
        const storedPriority = extractNumber(props['Priorité']) ?? extractNumber(props['Priorite']);
        const priority = storedPriority ?? 1;
        const themes = readVideoLabels(props, THEME_PROPERTY_NAMES);
        const type = extractSelect(props['Type']) || 'interlude';
        const storedTransition = extractSelect(props['Style de transition']);
        const transition = storedTransition || 'fade_black';
        const videoUrl = extractUrl(props['URL Gumlet']) || extractUrl(props['URL']);
        const nature = mapVideoNature(extractSelect(props['Nature']));
        const characters = mapVideoCharacters(extractMultiSelect(props['Personnages']));
        const aiDescription = extractRichText(props['Description IA']);
        // Empty values never reach the database (see syncPreservation).
        const extractFields = {
          transcription: mapVideoTranscription(extractRichText(props['Transcription'])),
          dialogue: mapVideoDialogue(extractSelect(props['Dialogue'])),
          transcription_verified: extractCheckbox(props['Transcription vérifiée']),
        };
        const emotions = readVideoLabels(props, EMOTION_PROPERTY_NAMES);
        const stakes = readVideoLabels(props, STAKE_PROPERTY_NAMES);
        const onScreen = readVideoLabels(props, ON_SCREEN_PROPERTY_NAMES);
        vocabularyPages.themes.push(themes);
        vocabularyPages.emotions.push(emotions);
        vocabularyPages.stakes.push(stakes);
        vocabularyPages.on_screen.push(onScreen);
        const labelFields = { emotions, stakes, on_screen: onScreen };
        // « Timeline » = memories shown by the video. A renamed or retyped property
        // is not an emptied one: only a readable text property is written.
        const hasTimeline = Array.isArray(props['Timeline']?.rich_text);
        const memory = parseVideoMemoryRefs(extractRichText(props['Timeline']));
        if (!hasTimeline) memoryRefWarnings.push({ title, reason: 'property_missing' });
        for (const line of memory.unreadable) memoryRefWarnings.push({ title, reason: 'unreadable_line', line });

        // An absent property is not an unchecked box: nothing is written then.
        const hasAfterReply = typeof props[AFTER_REPLY_PROPERTY]?.checkbox === 'boolean';
        const afterReply = extractCheckbox(props[AFTER_REPLY_PROPERTY]);
        if (hasAfterReply) afterReplyPropertyFound = true;

        // What the cinematic shows (cinematics-souvenirs lot 2): day, place, double use as ambiance.
        // Like « Timeline », these are edited only in Notion: a present property is written even
        // when emptied, an absent one (not created yet, renamed) never is.
        const dayProp = props[FILM_DAY_PROPERTY];
        const hasFilmDay = Boolean(dayProp) && ('select' in dayProp || Array.isArray(dayProp.rich_text));
        const rawDay = hasFilmDay ? (extractSelect(dayProp) || extractRichText(dayProp)) : '';
        const filmDay = mapFilmDay(rawDay);
        if (rawDay.trim() && !filmDay) descriptionWarnings.push({ title, reason: 'unreadable_day', value: rawDay });
        const placeProp = props[PLACE_PROPERTY];
        const hasPlace = Boolean(placeProp) && ('select' in placeProp || Array.isArray(placeProp.rich_text));
        const place = hasPlace ? mapVideoPlace(extractSelect(placeProp) || extractRichText(placeProp)) : null;
        const hasAmbiance = typeof props[AMBIANCE_PROPERTY]?.checkbox === 'boolean';
        const ambiance = extractCheckbox(props[AMBIANCE_PROPERTY]);
        const descriptionFields = {
          ...(hasFilmDay ? { film_day: filmDay } : {}),
          ...(hasPlace ? { place } : {}),
          ...(hasAmbiance ? { ambiance } : {}),
        };

        const record = {
          notion_id: page.id,
          title,
          type,
          themes,
          video_url: videoUrl,
          priority: storedPriority,
          transition_style: storedTransition,
          // Real Gumlet length (cinematics lot 1); empty in Notion keeps the stored value.
          duration_seconds: mapVideoDurationSeconds(extractNumber(props[VIDEO_DURATION_PROPERTY])),
          context,
          description,
          post_video_context: context, // back-compat for legacy code path
          updated_at: new Date().toISOString(),
        };
        const metadata = { nature, characters, ai_description: aiDescription };
        // An absent checkbox property is a renamed column, not an unchecked box.
        const { transcription_verified, ...extractTexts } = extractFields;
        const videoPayload = () => ({
          ...withoutEmptyValues({
            ...record,
            ...(videoMetadataColumnsAvailable ? metadata : {}),
            ...(extractColumnsAvailable ? extractTexts : {}),
            ...(extractColumnsAvailable && 'Transcription vérifiée' in props ? { transcription_verified } : {}),
            ...(labelColumnsAvailable ? labelFields : {}),
          }),
          // Outside the preservation rule on purpose: an emptied « Timeline » removes
          // the links, which are only edited in Notion.
          ...(memoryRefColumnAvailable && hasTimeline ? { memory_refs: memory.refs } : {}),
          // Same reason: an unchecked box must reach the database.
          ...(afterReplyColumnAvailable && hasAfterReply ? { after_reply: afterReply } : {}),
          ...(descriptionColumnsAvailable ? descriptionFields : {}),
        });
        const writeVideo = async () =>
          (await supabase.from('video_triggers').upsert(videoPayload(), { onConflict: 'notion_id' })).error;
        let vErr = await writeVideo();
        // Additive migrations not applied yet: drop the missing group and retry. The
        // database names one missing column at a time, in no guaranteed order.
        while (vErr) {
          if (descriptionColumnsAvailable && isMissingCinematicDescriptionColumnError(vErr)) {
            descriptionColumnsAvailable = false;
          } else if (afterReplyColumnAvailable && isMissingAfterReplyColumnError(vErr)) {
            afterReplyColumnAvailable = false;
          } else if (memoryRefColumnAvailable && isMissingMemoryRefColumnError(vErr)) {
            memoryRefColumnAvailable = false;
          } else if (labelColumnsAvailable && isMissingVideoLabelColumnError(vErr)) {
            labelColumnsAvailable = false;
          } else if (extractColumnsAvailable && isMissingExtractColumnError(vErr)) {
            extractColumnsAvailable = false;
          } else if (videoMetadataColumnsAvailable && isMissingVideoMetadataColumnError(vErr)) {
            videoMetadataColumnsAvailable = false;
          } else {
            break;
          }
          console.warn('[sync-notion] video columns missing, syncing without them:', vErr.message);
          vErr = await writeVideo();
        }
        if (vErr) {
          console.error(`[sync-notion] video upsert error for ${title}:`, vErr);
          videoSyncErrors.push({ title, error: vErr.message });
          continue;
        }
        videosSynced++;
        perVideo.push({
          title, themes, priority, type, nature, characters, has_url: !!videoUrl, ...extractFields,
          emotions, stakes, on_screen: onScreen,
          ...(hasTimeline ? { memory_refs: memory.refs } : {}),
          ...(hasAfterReply ? { after_reply: afterReply } : {}),
          ...descriptionFields,
        });
      }

      if (!descriptionColumnsAvailable) descriptionWarnings.push({ title: '(toutes)', reason: 'columns_missing' });
      if (descriptionWarnings.length) console.warn('[sync-notion] cinematic descriptions:', JSON.stringify(descriptionWarnings));

      if (!memoryRefColumnAvailable) memoryRefWarnings.push({ title: '(toutes)', reason: 'column_missing' });
      if (memoryRefWarnings.length) console.warn('[sync-notion] memory references:', JSON.stringify(memoryRefWarnings));

      vocabulary = exportVideoVocabulary(videoSchema, vocabularyPages);
      // A completely empty export means nothing was read: the stored snapshot stays.
      const hasVocabulary = Object.values(vocabulary).some((list) => list.length > 0);
      const { error: vocabularyError } = hasVocabulary
        ? await supabase
          .from('video_label_vocabulary')
          .upsert({ id: 'current', ...vocabulary, updated_at: new Date().toISOString() }, { onConflict: 'id' })
        : { error: null };
      if (vocabularyError && isMissingVocabularyStoreError(vocabularyError)) {
        console.warn('[sync-notion] vocabulary table missing, videos stay synced:', vocabularyError.message);
      } else if (vocabularyError) {
        console.warn('[sync-notion] vocabulary snapshot not written:', vocabularyError.message);
        videoSyncErrors.push({ title: '(vocabulaire)', error: vocabularyError.message });
      } else {
        vocabularySynced = hasVocabulary;
      }

      // Prune rows whose Notion page disappeared or is no longer "En ligne",
      // only after a run without any write error.
      if (onlineNotionIds.length && videoSyncErrors.length === 0) {
        await supabase
          .from('video_triggers')
          .delete()
          .not('notion_id', 'is', null)
          .not('notion_id', 'in', `(${onlineNotionIds.map((id) => `"${id}"`).join(',')})`);
      }
    }


    // Character corpora are replaced transactionally below. A wipe request no
    // longer creates an empty interval or destroys the previous usable corpus.
    const wipedAll = false;
    let inPlaceProfileRefresh = false;
    if (body.wipe_all && charactersDbId) {
      inPlaceProfileRefresh = true;
      console.log(`[sync-notion] Transactional character refresh for profile ${targetProfile.id}`);
    }

    async function fetchNotionChildren(pageId: string): Promise<NotionContentBlock[]> {
      return loadPaginatedNotionChildren(pageId, async (_blockId, cursor) => {
        const url = `${NOTION_API_URL}/blocks/${pageId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`;
        const res = await fetch(url, {
          headers: { 'Authorization': `Bearer ${NOTION_API_KEY}`, 'Notion-Version': '2022-06-28' },
        });
        if (!res.ok) {
          throw new Error(`Notion block API error [${res.status}] for ${pageId}: ${await res.text()}`);
        }
        return await res.json();
      });
    }

    async function fetchPageContent(pageId: string) {
      return collectNotionPageContent(pageId, fetchNotionChildren);
    }

    async function generateEmbeddings(texts: string[], profile: RagEmbeddingProfile): Promise<number[][]> {
      const inputs = texts.map((text) => text.slice(0, 18000));
      if (profile.provider === "voyage") {
        const r = await fetch(`${VOYAGE_API_URL}/${profile.endpoint}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${VOYAGE_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(profile.endpoint === "contextualizedembeddings"
            ? {
                model: profile.documentModel,
                inputs: [inputs],
                input_type: 'document',
                output_dimension: profile.dimension,
                output_dtype: profile.dtype,
              }
            : {
                model: profile.documentModel,
                input: inputs,
                input_type: 'document',
                output_dimension: profile.dimension,
                output_dtype: profile.dtype,
              }),
        });
        if (!r.ok) throw new Error(`Voyage embeddings error [${r.status}]: ${await r.text()}`);
        const d = await r.json();
        const items = profile.endpoint === "contextualizedembeddings" ? d.data?.[0]?.data : d.data;
        if (!Array.isArray(items) || items.length !== inputs.length) {
          throw new Error(`Voyage ${profile.documentModel} returned ${items?.length ?? 0}/${inputs.length} embeddings`);
        }
        return [...items]
          .sort((a, b) => a.index - b.index)
          .map((item) => item.embedding);
      }
      const r = await fetch(`${OPENAI_API_URL}/embeddings`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: profile.documentModel, input: inputs }),
      });
      if (!r.ok) throw new Error(`OpenAI Embeddings error [${r.status}]: ${await r.text()}`);
      const d = await r.json();
      if (!Array.isArray(d.data) || d.data.length !== inputs.length) {
        throw new Error(`OpenAI ${profile.documentModel} returned ${d.data?.length ?? 0}/${inputs.length} embeddings`);
      }
      return [...d.data]
        .sort((a, b) => a.index - b.index)
        .map((item) => item.embedding);
    }

    function buildEmbeddingPayload(
      vector: number[],
      profile: RagEmbeddingProfile,
      characterId: string,
      chunkIndex: number,
      chunkCount: number,
    ) {
      const base: Record<string, unknown> = {
        embedding_provider: profile.provider,
        embedding_profile: profile.id,
        embedding_model: profile.documentModel,
        embedding_dimension: profile.dimension,
        embedding_dtype: profile.dtype,
        chunking_strategy: profile.chunkingStrategy,
        chunk_index: chunkIndex,
        chunk_count: chunkCount,
        indexed_at: new Date().toISOString(),
        character_id: characterId,
      };
      if (profile.provider === 'voyage') base.embedding_v = JSON.stringify(vector);
      else base.embedding = JSON.stringify(vector);
      return base;
    }

    // ========== SYNC CHARACTERS ==========
    const perCharacter: CharacterSyncResult[] = [];
    const characterSyncErrors: string[] = [];
    const mappingWarnings: (MappingWarning & { character: string })[] = [];
    if (charactersDbId) {
      console.log(`[sync-notion] Syncing characters DB: ${charactersDbId} (mode=${mode})`);
      const pages = await fetchNotionDatabase(charactersDbId, {
        property: 'État',
        status: { equals: 'En cours' },
      });
      if (pages.length === 0) {
        throw new Error('No character sheet with État = En cours was returned; synchronization stopped to protect existing data');
      }
      const filtered = body.only_notion_id ? pages.filter((p) => p.id === body.only_notion_id) : pages;

      for (const page of filtered) {
      const props = page.properties;
      if (extractStatus(props['État']) !== 'En cours') continue;
      const name = extractTitle(props['Nom du caractère']);
      if (!name) continue;
      // Game Master settings live only in the app (Expérience → Réglages Game Master);
      // a Notion "Game Master" sheet is never a character nor a RAG source.
      const normalizedName = name.trim().toLowerCase();
      if (normalizedName === 'identité & présentation' || normalizedName === 'identite & presentation' || normalizedName === 'game master') {
        console.log(`[sync-notion] Skipping non-character entry: "${name}"`);
        continue;
      }

      // Page content is only needed for the RAG corpus and the warnings on unread blocks.
      const pageResult = (doRag || doFields)
        ? await fetchPageContent(page.id)
        : { content: "", unreadBlocks: [] };
      if (pageResult.unreadBlocks.length) {
        throw new Error(`Unread Notion blocks for ${name}: ${pageResult.unreadBlocks.map((block) => `${block.type}:${block.id}`).join(", ")}`);
      }
      const pageContent = pageResult.content;
      const resume = extractRichText(props['Résumé']);
      const archetype = extractSelect(props['Archétype narratif']) || '';
      const mbti = extractSelect(props['Type MBTI']) || '';
      const genre = extractSelect(props['Genre']);

      console.log(`[sync-notion] "${name}": page=${pageContent.length} chars, archetype=${archetype}, mode=${mode}`);

      const charRecord: Record<string, unknown> = {
        notion_id: page.id,
        name,
        personality: `${archetype}${mbti ? ` - ${mbti}` : ''}`.trim(),
        branch: genre ? (genre === 'Femme' ? 'female' : 'male') : null,
        updated_at: new Date().toISOString(),
      };
      if (doRag) charRecord.backstory = pageContent || resume;
      const { data: charRow, error: charErr } = await supabase
        .from('characters')
        .upsert(withoutEmptyValues(charRecord), { onConflict: 'notion_id' })
        .select()
        .single();
      if (charErr) {
        console.error(`[sync-notion] character upsert error for ${name}:`, charErr);
        characterSyncErrors.push(`${name}: ${charErr.message}`);
        continue;
      }

      let filledCount = 0;
      let situationSummary = '';
      let fieldWarnings: MappingWarning[] = [];
      if (doFields) {
        const { fields: promptFields, warnings } = extractPromptFields(props, name);
        fieldWarnings = warnings;
        mappingWarnings.push(...warnings.map((w) => ({ character: name, ...w })));
        filledCount = Object.values(promptFields).filter((v) => v && v.trim()).length;
        situationSummary = promptFields.situation_summary;

        const promptRow = {
          character_id: charRow.id,
          environment_id: targetEnvironmentId,
          ...withoutEmptyValues({
            ...promptFields,
            speech_states: parseSpeechStates(promptFields.maniere_de_parler || ''),
          }),
          updated_at: new Date().toISOString(),
        };
        const optionalFields = withoutEmptyValues(extractOptionalPromptFields(props));
        const upsertPrompt = (row: Record<string, unknown>) => supabase
          .from('character_prompts')
          .upsert(row, { onConflict: 'character_id,environment_id' });
        let { error: promptErr } = await upsertPrompt({ ...promptRow, ...optionalFields });
        if (promptErr && Object.keys(optionalFields).some((col) => promptErr!.message.includes(col))) {
          // Optional column not created yet: keep the regular fields, never fail the sync on it.
          console.warn(`[sync-notion] optional field skipped for ${name}: ${promptErr.message}`);
          ({ error: promptErr } = await upsertPrompt(promptRow));
        }
        if (promptErr) {
          console.error(`[sync-notion] character_prompts upsert error for ${name}:`, promptErr);
          characterSyncErrors.push(
            `${name}: écriture des champs éditoriaux refusée (${promptErr.message}) — vérifie la table character_prompts puis relance la sync`,
          );
        }
      }


      let chunksCreated = 0;
      let editorialOversized: Array<{ title: string; characters: number; estimatedTokens: number }> = [];
      if (doRag) {
        if (pageContent.trim().length < 10) {
          throw new Error(`Notion page body is empty for ${name}; previous RAG corpus was preserved`);
        }
        {
          const headerPrefix = `Personnage: ${name}${archetype ? ` | Archétype: ${archetype}` : ''}`;
          const chunked = chunkNotionPage(pageContent, targetProfile.chunkSizeChars, targetProfile.chunkOverlapChars);
          editorialOversized = chunked.oversizedSouvenirs;
          if (editorialOversized.length) {
            console.warn(
              `[sync-notion] "${name}": souvenirs au-dessus de 32000 tokens estimés, laissés entiers. Couper chacun une seule fois sur une articulation narrative réelle : ${editorialOversized.map((item) => item.title).join(" | ")}`,
            );
          }
          const chunks = chunked.chunks;
          const chunkContents = chunks.map((chunk, index) =>
            `${headerPrefix} | Partie ${index + 1}/${chunks.length}\n${chunk}`
          );
          const vectors = await generateEmbeddings(chunkContents, targetProfile);
          const records = chunkContents.map((chunkContent, index) => ({
              source_table: 'characters',
              source_id: charRow.id,
              content: chunkContent,
              ...buildEmbeddingPayload(vectors[index], targetProfile, charRow.id, index, chunks.length),
            }));
          const { data: replacedCount, error: replaceEmbeddingError } = await supabase.rpc(
            "replace_character_embeddings",
            {
              p_character_id: charRow.id,
              p_embedding_profile: targetProfile.id,
              p_records: records,
            },
          );
          if (replaceEmbeddingError) {
            throw new Error(`Unable to replace ${targetProfile.id} embeddings for ${name}: ${replaceEmbeddingError.message}`);
          }
          chunksCreated = Number(replacedCount || 0);
        }
      }

      perCharacter.push({
        name,
        id: charRow.id,
        mode,
        page_chars: pageContent.length,
        chunks_created: chunksCreated,
        summary_chars: situationSummary.length,
        prompt_fields_filled: filledCount,
        mapping_warnings: fieldWarnings,
        content_warnings: pageResult.unreadBlocks,
        ...(editorialOversized.length ? { editorial_oversized: editorialOversized } : {}),
      });
      }

      // A sheet that leaves « En cours » keeps its rows: the sync never deletes a
      // character, whose prompts of every environment would go with it.
    }

    const { count: totalEmb } = await supabase
      .from('embeddings')
      .select('id', { count: 'exact', head: true });

    const { count: profileEmbeddingCount } = await supabase
      .from('embeddings')
      .select('id', { count: 'exact', head: true })
      .eq('embedding_profile', targetProfile.id);

    if (body.activate_profile && characterSyncErrors.length > 0) {
      throw new Error(`RAG profile was built incompletely and was not activated: ${characterSyncErrors.join('; ')}`);
    }
    if (body.activate_profile && charactersDbId && doRag && perCharacter.length === 0) {
      throw new Error('RAG profile was not activated because no character was indexed');
    }

    let activatedProfile: string | null = null;
    if (body.activate_profile && charactersDbId && doRag) {
      const { error: activateError } = await supabase
        .from('rag_index_state')
        .upsert({
          id: true,
          active_profile: targetProfile.id,
          previous_profile: activeIndexState?.active_profile && activeIndexState.active_profile !== targetProfile.id
            ? activeIndexState.active_profile
            : null,
          provider: targetProfile.provider,
          document_model: targetProfile.documentModel,
          query_model: targetProfile.queryModel,
          endpoint: targetProfile.endpoint,
          dimension: targetProfile.dimension,
          dtype: targetProfile.dtype,
          chunking_strategy: targetProfile.chunkingStrategy,
          chunk_size_chars: targetProfile.chunkSizeChars,
          chunk_overlap_chars: targetProfile.chunkOverlapChars,
          total_chunks: profileEmbeddingCount || 0,
          status: 'active',
          last_rebuild_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
      if (activateError) throw new Error(`RAG profile activation failed: ${activateError.message}`);
      activatedProfile = targetProfile.id;
      console.log(`[sync-notion] Activated RAG profile ${targetProfile.id} (${profileEmbeddingCount || 0} chunks)`);
    } else if (activeIndexState?.active_profile === targetProfile.id && charactersDbId && doRag) {
      await supabase
        .from('rag_index_state')
        .update({
          total_chunks: profileEmbeddingCount || 0,
          last_rebuild_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', true);
    }

    return new Response(JSON.stringify({
      success: true,
      characters_synced: perCharacter.length,
      sync_errors: characterSyncErrors,
      mapping_warnings: mappingWarnings,
      per_character: perCharacter,
      videos_synced: videosSynced,
      videos_skipped: videosSkipped,
      video_sync_errors: videoSyncErrors,
      video_skipped_details: videoSkippedDetails,

      per_video: perVideo,
      video_metadata_synced: Boolean(videosDbId) && videoMetadataColumnsAvailable,
      video_extract_columns_synced: Boolean(videosDbId) && videoMetadataColumnsAvailable && extractColumnsAvailable,
      video_label_columns_synced: Boolean(videosDbId) && videoMetadataColumnsAvailable && labelColumnsAvailable,
      video_memory_refs_synced: Boolean(videosDbId) && memoryRefColumnAvailable,
      video_memory_ref_warnings: memoryRefWarnings,
      video_descriptions_synced: Boolean(videosDbId) && descriptionColumnsAvailable,
      video_description_warnings: descriptionWarnings,
      video_after_reply_synced: Boolean(videosDbId) && afterReplyColumnAvailable && afterReplyPropertyFound,
      video_vocabulary_synced: vocabularySynced,
      video_vocabulary: vocabulary,
      wiped_all: wipedAll,
      in_place_profile_refresh: inPlaceProfileRefresh,
      total_embeddings_in_db: totalEmb || 0,
      profile_embeddings_in_db: profileEmbeddingCount || 0,
      rag_profile: targetProfile.id,
      document_embedding_model: targetProfile.documentModel,
      query_embedding_model: targetProfile.queryModel,
      embedding_dimension: targetProfile.dimension,
      embedding_dtype: targetProfile.dtype,
      activated_profile: activatedProfile,
      latency_ms: Date.now() - startedAt,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error: unknown) {
    console.error('[sync-notion] Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));
