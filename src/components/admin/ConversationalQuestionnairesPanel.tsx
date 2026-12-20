/**
 * Admin — conversational questionnaire (lot 3): aggregated radar (means over
 * the given scores only), « non évalué » counts, verbatims per dimension and a
 * device filter. PRD4 and legacy answers keep their own rendering.
 */
import { useEffect, useMemo, useState } from "react";
import { Loader2, Languages } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ConversationalDimensionKey, QuestionnaireConversationalData } from "@/types";
import { CONVERSATIONAL_DIMENSIONS, GLOBAL_OPINION_LABEL, globalOpinionText } from "@/services/conversationalQuestionnaire";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import {
  aggregateConversational,
  DEVICE_LABELS,
  filterByDevice,
  meaningfulText,
  filterByLocale,
  type ConversationalRow,
  type DeviceFilter,
  type LocaleFilter,
} from "@/services/conversationalQuestionnaireAggregate";
import ConversationalRadar from "@/components/questionnaire/ConversationalRadar";
import { DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, isLocale } from "@/services/locale/locales";
import {
  estimateFrenchReading, loadFrenchReading, needsFrenchReading, questionnaireTexts, readCachedFrench,
  saveFrenchReading, translateQuestionnaireToFrench, untranslated,
} from "@/services/locale/questionnaireFrench";
import { formatUsd } from "@/services/locale/translationDrafts";

const CALL_MODE_LABELS = { streaming_avatar: "Avatar vidéo", tts: "Voix seule" } as const;

const FILTERS: Array<{ value: DeviceFilter; label: string }> = [
  { value: "all", label: "Tous" },
  { value: "smartphone", label: DEVICE_LABELS.smartphone },
  { value: "tablet", label: DEVICE_LABELS.tablet },
  { value: "desktop", label: DEVICE_LABELS.desktop },
];

export function ConversationalQuestionnairesPanel({ rows }: { rows: ConversationalRow[] }) {
  const [device, setDevice] = useState<DeviceFilter>("all");
  const [language, setLanguage] = useState<LocaleFilter>("all");
  const languages = useMemo(() => [...new Set(rows.map((row) => row.locale))].sort(), [rows]);
  const filtered = useMemo(() => filterByLocale(filterByDevice(rows, device), language), [rows, device, language]);
  const aggregate = useMemo(() => aggregateConversational(filtered), [filtered]);
  const means = useMemo(() => {
    const values: Partial<Record<ConversationalDimensionKey, number | null>> = {};
    for (const key of CONVERSATIONAL_DIMENSIONS) values[key] = aggregate.dimensions[key].mean;
    return values;
  }, [aggregate]);

  return (
    <section className="mb-6 space-y-4 rounded-lg border p-4" aria-label="Questionnaire conversationnel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold">
          Questionnaire conversationnel <span className="text-sm font-normal text-muted-foreground">({aggregate.total} réponse{aggregate.total > 1 ? "s" : ""})</span>
        </h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrer par appareil">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={device === filter.value}
              onClick={() => setDevice(filter.value)}
              className={`rounded-md border px-3 py-1 text-xs ${device === filter.value ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary"}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {languages.length > 1 ? (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrer par langue">
            {["all", ...languages].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={language === value}
                onClick={() => setLanguage(value)}
                className={`rounded-md border px-3 py-1 text-xs ${language === value ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground hover:border-primary"}`}
              >
                {value === "all" ? "Toutes langues" : isLocale(value) ? LOCALE_ADMIN_NAMES[value] : "Langue inconnue"}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {aggregate.total === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune réponse conversationnelle pour ce filtre.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,320px)_1fr]">
          <ConversationalRadar
            values={means}
            title="Moyenne par dimension"
            notRatedLabel="Aucune note"
            describe={(key, value) => `${value.toFixed(1)}/5 (moyenne de ${aggregate.dimensions[key].rated} note${aggregate.dimensions[key].rated > 1 ? "s" : ""})`}
          />
          <table className="w-full self-start text-sm" aria-label="Moyennes par dimension">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="p-2 font-medium">Dimension</th>
                <th className="p-2 text-right font-medium">Moyenne</th>
                <th className="p-2 text-right font-medium">Notes</th>
                <th className="p-2 text-right font-medium">Non évalué</th>
              </tr>
            </thead>
            <tbody>
              {CONVERSATIONAL_DIMENSIONS.map((key) => {
                const d = aggregate.dimensions[key];
                return (
                  <tr key={key} className="border-b" data-testid={`aggregate-${key}`}>
                    <td className="p-2">{DIMENSION_LABELS[key]}</td>
                    <td className="p-2 text-right tabular-nums">{d.mean === null ? "—" : `${d.mean.toFixed(1)}/5`}</td>
                    <td className="p-2 text-right tabular-nums">{d.rated}</td>
                    <td className="p-2 text-right tabular-nums">{d.notRated}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {aggregate.total > 0 && (
        <div className="space-y-3" data-testid="verbatims">
          <h4 className="text-sm font-medium">Verbatims <span className="font-normal text-muted-foreground">(seulement les réponses écrites ou dites)</span></h4>
          {CONVERSATIONAL_DIMENSIONS.filter((key) => aggregate.verbatims[key].length > 0).map((key) => (
            <details key={key} open className="rounded-md border p-3" data-testid={`verbatims-${key}`}>
              <summary className="cursor-pointer text-sm font-medium">
                {DIMENSION_LABELS[key]}{" "}
                <span className="font-normal text-muted-foreground">
                  ({aggregate.verbatims[key].length}{aggregate.dimensions[key].mean === null ? "" : ` · moyenne ${aggregate.dimensions[key].mean!.toFixed(1)}/5`})
                </span>
              </summary>
              <ul className="mt-3 gap-3 sm:columns-2 xl:columns-3">
                {aggregate.verbatims[key].map((v) => (
                  <li key={v.sessionId} className="mb-3 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-muted/20 p-3">
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{v.label}</span>
                      <span>{v.device ? DEVICE_LABELS[v.device] : "appareil inconnu"}</span>
                      {isLocale(v.locale) && v.locale !== DEFAULT_LOCALE ? <span>{LOCALE_ADMIN_NAMES[v.locale]}</span> : null}
                      <span className="ml-auto rounded bg-background px-1.5 py-0.5 font-medium text-foreground tabular-nums">{v.score === null ? "non noté" : `${v.score}/5`}</span>
                    </p>
                    {v.answer && <VerbatimText text={v.answer} />}
                    {v.followUp?.answer && (
                      <div className="border-l-2 pl-2">
                        <p className="text-xs text-muted-foreground">{v.followUp.question}</p>
                        <VerbatimText text={v.followUp.answer} />
                      </div>
                    )}
                    {v.comment && <p className="text-sm text-muted-foreground">Sur la note : {v.comment}</p>}
                  </li>
                ))}
              </ul>
            </details>
          ))}
          {aggregate.opinions.length > 0 && (
            <details open className="rounded-md border p-3" data-testid="aggregate-global-opinion">
              <summary className="cursor-pointer text-sm font-medium">
                {GLOBAL_OPINION_LABEL} <span className="font-normal text-muted-foreground">({aggregate.opinions.length})</span>
              </summary>
              <ul className="mt-3 gap-3 sm:columns-2 xl:columns-3">
                {aggregate.opinions.map((o) => (
                  <li key={o.sessionId} className="mb-3 flex break-inside-avoid flex-col gap-2 rounded-lg border bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{o.label}</span> · {o.device ? DEVICE_LABELS[o.device] : "appareil inconnu"}</p>
                    <VerbatimText text={o.text} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

/** « FR : … » under a text written in another language, once the reading was asked for. */
function FrenchLine({ french, id }: { french: ReadonlyMap<string, string>; id: string }) {
  const text = french.get(id);
  return text ? <p className="text-xs text-muted-foreground" lang={DEFAULT_LOCALE} data-testid={`french-${id}`}>FR : {text}</p> : null;
}

/**
 * `locale`: the language of the session. In another language than French the answers stay as given and a French
 * reading can be asked for (cost shown first, one call). Since lot M8b it is saved for the whole team and written
 * into the questionnaire's Notion row.
 */
export function ConversationalQuestionnaireDetail({ data, locale, sessionId: rowId }: { data: QuestionnaireConversationalData; locale?: string | null; sessionId?: string }) {
  const context = data.session_context;
  const texts = useMemo(() => questionnaireTexts(data), [data]);
  const sessionId = rowId ?? context?.session_id ?? data.started_at;
  const [french, setFrench] = useState<ReadonlyMap<string, string>>(() => readCachedFrench(sessionId, texts));
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const foreign = needsFrenchReading(locale);
  useEffect(() => {
    if (!foreign) return;
    let alive = true;
    void loadFrenchReading(sessionId, texts).then((saved) => { if (alive && saved.size) setFrench(saved); });
    return () => { alive = false; };
  }, [foreign, sessionId, texts]);
  const missing = untranslated(texts, french);
  const estimate = useMemo(() => estimateFrenchReading(missing), [missing]);
  const translate = async () => {
    setBusy(true);
    try {
      const done = await translateQuestionnaireToFrench(missing, String(locale));
      const merged = new Map([...french, ...done]);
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
  const values: Partial<Record<ConversationalDimensionKey, number | null>> = {};
  for (const key of CONVERSATIONAL_DIMENSIONS) values[key] = data.dimensions[key]?.score ?? null;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Conversationnel · {context?.device_class ? DEVICE_LABELS[context.device_class] : "appareil inconnu"}
        {context?.call_mode ? ` · ${CALL_MODE_LABELS[context.call_mode]}${context.avatar_fallback ? " (repli voix)" : ""}` : ""}
        {" · "}synthèse {data.summary?.edited_by_user ? "corrigée par la personne" : "non modifiée"}
        {foreign && isLocale(locale) ? ` · langue de la personne : ${LOCALE_ADMIN_NAMES[locale]}` : ""}
      </p>
      {foreign ? (
        <div className="flex flex-wrap items-center gap-2" data-testid="french-reading">
          <Button variant="outline" size="sm" disabled={busy || missing.length === 0 || !estimate.allowed} onClick={() => setConfirm(true)}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Languages className="mr-2 h-4 w-4" />}
            {missing.length === 0 ? "Lu en français" : `Lire en français (${missing.length} textes, coût estimé ${formatUsd(estimate.costUsd)})`}
          </Button>
          {!estimate.allowed && missing.length > 0 ? <span className="text-xs text-destructive">{estimate.reason}</span> : null}
          <span className="text-xs text-muted-foreground">Les réponses restent dans la langue de la personne ; la traduction est une aide de lecture.</span>
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_1fr]">
        <ConversationalRadar values={values} title="Notes par dimension" />
        {data.summary?.text?.trim() ? (
          <div className="self-start rounded-lg border bg-muted/20 p-3" data-testid="detail-summary">
            <p className="text-xs text-muted-foreground">Synthèse {data.summary.edited_by_user ? "corrigée" : "validée"} par la personne</p>
            <p className="mt-1 max-w-prose text-[15px] leading-relaxed">{data.summary.text.trim()}</p>
          </div>
        ) : null}
      </div>
      {CONVERSATIONAL_DIMENSIONS.map((key) => {
        const d = data.dimensions[key];
        if (!d) return null;
        const answer = meaningfulText(d.answer);
        const followAnswer = meaningfulText(d.follow_up?.answer);
        const comment = meaningfulText(d.score_comment);
        // Nothing said and nothing rated: no empty block.
        if (!answer && !followAnswer && !comment && d.score === null) return null;
        return (
          <div key={key} className="rounded-lg border p-3" data-testid={`detail-${key}`}>
            <p className="flex items-baseline justify-between gap-2 text-sm font-semibold">
              <span>{DIMENSION_LABELS[key]}</span>
              <span className="tabular-nums">{d.score === null ? "non noté" : `${d.score}/5`}</span>
            </p>
            {answer && (
              <>
                <p className="mt-1 text-xs text-muted-foreground">{d.question}</p>
                <FrenchLine french={french} id={`dimensions.${key}.question`} />
                <p className="mt-1 max-w-prose text-[15px] leading-relaxed">« {answer} »</p>
                <FrenchLine french={french} id={`dimensions.${key}.answer`} />
              </>
            )}
            {d.follow_up && followAnswer && (
              <div className="mt-2 border-l-2 pl-2">
                <p className="text-xs text-muted-foreground">{d.follow_up.question}</p>
                <FrenchLine french={french} id={`dimensions.${key}.follow_up.question`} />
                <p className="max-w-prose text-[15px] leading-relaxed">« {followAnswer} »</p>
                <FrenchLine french={french} id={`dimensions.${key}.follow_up.answer`} />
              </div>
            )}
            {comment && <p className="mt-2 text-sm text-muted-foreground">Sur la note : {comment}</p>}
            <FrenchLine french={french} id={`dimensions.${key}.score_comment`} />
          </div>
        );
      })}
      {meaningfulText(globalOpinionText(data.choices)) && (
        <div className="border-t pt-2">
          <p className="text-sm font-medium">{GLOBAL_OPINION_LABEL}</p>
          <p className="max-w-prose text-[15px] leading-relaxed">« {globalOpinionText(data.choices)} »</p>
          <FrenchLine french={french} id="choices.opinion" />
        </div>
      )}
      {data.consent?.contact_email && (
        <p className="border-t pt-2 text-xs">
          Contact : {data.consent.contact_email}
          {data.consent.opt_in_updates ? " · actualités" : ""}
          {data.consent.opt_in_feedback ? " · feedback détaillé" : ""}
        </p>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lire {missing.length} texte(s) en français ?</AlertDialogTitle>
            <AlertDialogDescription>
              Un appel LLM, coût estimé {formatUsd(estimate.costUsd)}. La traduction reste dans ce navigateur : rien n'est écrit dans
              la base ni dans Notion, et les réponses d'origine ne changent pas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirm(false); void translate(); }}>Traduire</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const VERBATIM_CLAMP_CHARS = 420;

/** Verbatim en carte : les réponses longues sont repliées pour garder les colonnes lisibles. */
function VerbatimText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > VERBATIM_CLAMP_CHARS;
  return (
    <div>
      <p className={`text-[15px] leading-relaxed ${long && !open ? "line-clamp-[9]" : ""}`}>« {text} »</p>
      {long && (
        <button
          type="button"
          className="mt-1 text-xs font-medium text-primary underline-offset-2 hover:underline"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Replier" : "Lire la suite"}
        </button>
      )}
    </div>
  );
}
