import { useMemo, useState } from "react";
import { CONVERSATIONAL_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import {
  aggregateConversational, filterByDevice, filterByLocale, type ConversationalRow, type DeviceFilter, type LocaleFilter,
} from "@/services/conversationalQuestionnaireAggregate";
import type { ConversationalDimensionKey } from "@/types";

/** Averages and words of the answers left by the two filters. Shared by the two admins. */
export function useConversationalMeans(rows: ConversationalRow[]) {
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
  return { device, setDevice, language, setLanguage, languages, aggregate, means };
}

export type ConversationalMeans = ReturnType<typeof useConversationalMeans>;
