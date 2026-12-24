import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { supabase } from "@/integrations/supabase/client";
import {
  estimateFrenchReading, loadFrenchReading, needsFrenchReading, questionnaireTexts, readCachedFrench,
  saveFrenchReading, translateQuestionnaireToFrench, untranslated, type QuestionnaireText,
} from "@/services/locale/questionnaireFrench";
import { formatUsd } from "@/services/locale/translationDrafts";
import type { QuestionnaireConversationalData } from "@/types";

/**
 * French reading of an answer given in another language, shared by the two admins. `sessionId`: the same component
 * must not be kept for another session (`key`).
 */
export function useFrenchReading({ data, locale, sessionId: rowId }: { data: QuestionnaireConversationalData; locale?: string | null; sessionId?: string }) {
  const texts = useMemo(() => questionnaireTexts(data), [data]);
  const sessionId = rowId ?? data.session_context?.session_id ?? data.started_at;
  const [french, setFrench] = useState<ReadonlyMap<string, string>>(() => readCachedFrench(sessionId, texts));
  const [busy, setBusy] = useState(false);
  const foreign = needsFrenchReading(locale);
  useEffect(() => {
    if (!foreign) return;
    let alive = true;
    void loadFrenchReading(sessionId, texts).then((saved) => { if (alive && saved.size) setFrench(saved); });
    return () => { alive = false; };
  }, [foreign, sessionId, texts]);
  const missing = untranslated(texts, french);
  const estimate = useMemo(() => estimateFrenchReading(missing), [missing]);

  const run = async (asked: readonly QuestionnaireText[], known: ReadonlyMap<string, string>, strict = false) => {
    setBusy(true);
    try {
      const done = await translateQuestionnaireToFrench(asked, String(locale));
      if (strict && done.size === 0) throw new Error("Traduction impossible : la réponse du modèle est illisible. Rien n’est enregistré.");
      const merged = new Map([...known, ...done]);
      setFrench(merged);
      const result = await saveFrenchReading(sessionId, String(locale), texts, merged);
      if (result.saved && result.notion) toast.success(`${done.size} texte(s) traduit(s) en français, enregistrés pour l'équipe et dans Notion`);
      else if (result.saved) toast.warning(`${done.size} texte(s) traduit(s) et enregistrés ; Notion non mis à jour : ${result.error}`);
      else toast.warning(`${done.size} texte(s) traduit(s), gardés dans ce navigateur seulement : ${result.error}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Traduction impossible.");
    } finally {
      setBusy(false);
    }
  };
  const translate = () => run(missing, french);

  /** New admin: what a colleague translated since is taken before asking to pay for the rest. */
  const askAndTranslate = async (confirm: Confirm) => {
    setBusy(true);
    // The loader falls back on this browser without a word: ask apart whether the team's reading can be read.
    const { error: unread } = await supabase.from("questionnaire_french_readings" as never).select("session_id").eq("session_id", sessionId).limit(1);
    const known = new Map([...french, ...await loadFrenchReading(sessionId, texts)]);
    setFrench(known);
    setBusy(false);
    const left = untranslated(texts, known);
    if (left.length === 0) {
      toast.info("Déjà traduit par l’équipe : rien à payer.");
      return;
    }
    const cost = estimateFrenchReading(left);
    if (!cost.allowed) {
      toast.error(cost.reason ?? "Traduction refusée.");
      return;
    }
    const agreed = await confirm({
      title: `Lire ${left.length} texte(s) en français ?`,
      text: `${unread ? `Traductions de l’équipe non lues (${unread.message}) : ces textes sont peut-être déjà traduits. ` : ""}Un appel LLM, coût estimé ${formatUsd(cost.costUsd)}. La traduction est gardée pour toute l’équipe et écrite dans la ligne Notion du questionnaire. Les réponses d’origine ne changent pas.`,
      action: "Traduire",
    });
    if (agreed) await run(left, known, true);
  };

  return { french, busy, foreign, missing, estimate, translate, askAndTranslate };
}
