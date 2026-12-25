import { useState } from "react";
import { buildOptimizedPromptAssembly } from "@/agents/maxOptimizedPromptCompiler";
import { buildCharacterRulesInvariant, previewCharacterIdentity } from "@/agents/characterRulesInvariant";
import { loadReferenceBlocks, loadReferenceLinesSettings, type ReferenceBlocks } from "@/services/characterReferenceLines";
import { loadCharacterPrompt } from "@/services/characterPromptService";
import { describeCharacterPromptLayers, type CharacterLayerRow } from "@/services/characterPromptLayers";
import { compileCharacterStateBlock, normalizeStateProfile } from "@/services/characterState";
import { buildCharacterIdentityInvariant, toCharacterExecutionContext } from "@/services/characterIdentityGuard";
import { buildLongTurnSimulation } from "@/services/characterReceivedSimulation";
import { getActiveEnvironment } from "@/services/environmentContext";
import { describeReplyBlock } from "@/services/replyBlockStatus";
import { DEFAULT_SHEET_COMPRESSION, measureSheetCoverage, type SheetCompressionLevel, type SheetCoverage } from "@/agents/sheetCompression";
import type { RuntimeCharacter } from "@/types";

const DEFAULT_QUESTION = "Comment ce fusil est-il arrivé au chalet ?";

export interface ReceivedPreviewInput {
  characterId: string | null | undefined;
  characterName: string;
  stateProfile: unknown;
  /** Compression de la fiche lot 1: level shown (the one chosen on screen, saved or not). */
  sheetCompression?: SheetCompressionLevel;
}

/** What the character receives, compiled as the game does. Nothing is sent to any model, nothing is written. */
export function useReceivedPreview({ characterId, characterName, stateProfile, sheetCompression = DEFAULT_SHEET_COMPRESSION }: ReceivedPreviewInput) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<CharacterLayerRow[] | null>(null);
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState<Array<{ code: string; message: string }>>([]);
  const [longTurn, setLongTurn] = useState(false);
  const [question, setQuestion] = useState(DEFAULT_QUESTION);
  const [summary, setSummary] = useState("");
  const [replyBlock, setReplyBlock] = useState<ReturnType<typeof describeReplyBlock> | null>(null);
  const [busy, setBusy] = useState(false);
  const [coverage, setCoverage] = useState<{ level: SheetCompressionLevel; value: SheetCoverage } | null>(null);

  const compile = async (simulate: boolean) => {
    if (!characterId) { setError("Aucune fiche synchronisée pour ce personnage."); return; }
    setBusy(true);
    try {
      const sheet = await loadCharacterPrompt(characterId);
      if (!sheet) { setError("Fiche introuvable."); return; }
      const characterKey = (characterName.trim().split(/\s+/)[0] ?? "").toLocaleLowerCase("fr") as RuntimeCharacter;
      const { getCharacterRuntimeReadiness } = await import("@/services/experienceOrchestration");
      const runtime = characterKey === "max" || characterKey === "emma"
        ? await getCharacterRuntimeReadiness(characterKey).catch(() => null)
        : null;
      const context = toCharacterExecutionContext(runtime);
      // The exact live identity block when the runtime is ready, else the same wording.
      const identity = context
        ? buildCharacterIdentityInvariant(context)
        : previewCharacterIdentity({
          displayName: sheet.name ?? characterName, characterKey, characterId: sheet.character_id,
          environmentId: getActiveEnvironment(), promptUpdatedAt: sheet.updated_at ?? null,
        });
      const profile = normalizeStateProfile(stateProfile);
      let turn: Partial<ReturnType<typeof buildLongTurnSimulation>> = {};
      let found = "";
      if (simulate) {
        if (!context) { setError("Personnage non prêt dans cet environnement : souvenirs réels indisponibles."); return; }
        const [{ queryRAGDetailed }, { getGameplaySettings }, { characterRagTopKForVariant }, { RAG_DEFAULT_RETRIEVE_K }] = await Promise.all([
          import("@/services/ragService"),
          import("@/services/settingsService"),
          import("@/services/characterRagTopK"),
          import("@/config/experienceRuntime"),
        ]);
        const gameplay = getGameplaySettings();
        const topK = characterRagTopKForVariant("optimized_v3", gameplay.RAG_TOP_K);
        const rag = await queryRAGDetailed(question, undefined, topK, gameplay.RAG_MATCH_THRESHOLD, {
          characterId: context.characterId,
          characterContext: context,
          rerank: gameplay.RAG_RERANK_ENABLED,
          retrieveK: Math.max(gameplay.RAG_RETRIEVE_K ?? RAG_DEFAULT_RETRIEVE_K, topK),
          rerankModel: gameplay.RAG_RERANK_MODEL,
          rerankTruncation: gameplay.RAG_RERANK_TRUNCATION,
        });
        if (rag.error) { setError(`Recherche des souvenirs en erreur : ${rag.error}`); return; }
        turn = buildLongTurnSimulation({
          sheet, characterKey, question,
          ragCandidates: rag.matches.map((match, index) => ({ id: match.id, content: match.content, rank: index + 1 })),
        });
        found = `${rag.matches.length} souvenir(s) retrouvé(s)`;
      }
      // As the call does: shown only when switched on here; lines that cannot be read leave the usual prompt.
      const examples = (await loadReferenceLinesSettings()).enabled ? await loadReferenceBlocks().catch((): ReferenceBlocks => ({})) : {};
      const trace = buildOptimizedPromptAssembly({
        character: sheet,
        characterName,
        identityInvariant: buildCharacterRulesInvariant(identity),
        userMessage: "(message du joueur)",
        historyChars: 0,
        characterState: profile ? compileCharacterStateBlock(profile.initial, profile) : undefined,
        sheetCompression,
        referenceLines: characterKey === "max" || characterKey === "emma" ? examples[characterKey] : undefined,
        ...turn,
      });
      const budget = trace.budget;
      setRows(describeCharacterPromptLayers(trace));
      setPrompt(trace.finalSystemPrompt);
      setWarnings(budget?.warnings ?? []);
      setReplyBlock(describeReplyBlock(budget?.replyBlock));
      setCoverage({ level: sheetCompression, value: measureSheetCoverage(sheet, trace.finalSystemPrompt) });
      setSummary(`${budget?.totalSystemChars ?? trace.finalSystemPrompt.length} car. sur ${budget?.limitChars ?? "?"} (historique ${budget?.historyChars ?? 0})${simulate ? ` · ${found}, ${budget?.sentRagIds?.length ?? 0} envoyé(s)` : ""}`);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Aperçu indisponible.");
    } finally {
      setBusy(false);
    }
  };

  const toggle = async () => {
    if (open) { setOpen(false); return; }
    setOpen(true);
    await compile(longTurn);
  };

  return { open, rows, prompt, error, warnings, longTurn, setLongTurn, question, setQuestion, summary, replyBlock, busy, coverage, compile, toggle };
}
