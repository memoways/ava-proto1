import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { ENVIRONMENTS, getActiveEnvironment } from "@/services/environmentContext";
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_ADMIN_NAMES,
  getLocaleSettings,
  isTranslatableLocale,
  loadLocaleSettingsFromDB,
  loadTranslationRowsForAdmin,
  publicGateGaps,
  publicationCheck,
  publicationGateReports,
  saveLocaleSettingsToDB,
  type GateScope,
  type Locale,
  type LocaleSettings,
  type LocaleStatus,
  type PublicationCheck,
  type PublicationGateInputs,
  type TranslationRow,
} from "@/services/locale";
import { loadPublicationGateInputs } from "@/services/publicationGateSources";

/** Short status of a language for the folded lines: « sandbox », « publique », « fermée ». */
const STATUS_SHORT: Record<LocaleStatus, string> = { closed: "fermée", sandbox: "sandbox", public: "publique" };

/**
 * Which languages are open, and what the publication gate says: one state for the whole « Langues »
 * page, shared by the two admins. The translations loaded decide whether « Publique » may be chosen.
 */
export function useLocalePublication({ saveChanged }: { saveChanged?: SaveDraft<LocaleSettings> } = {}) {
  const [value, setValue] = useState<LocaleSettings>(() => getLocaleSettings());
  const [saved, setSaved] = useState<LocaleSettings>(() => getLocaleSettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const environmentId = getActiveEnvironment();
  const environment = ENVIRONMENTS.find((candidate) => candidate.id === environmentId);
  // Lot M3b: « Publique » needs every catalogue text validated and up to date.
  const [translationRows, setTranslationRows] = useState<TranslationRow[] | null>(null);
  const [translationsUnread, setTranslationsUnread] = useState(false);
  // Lot M10b: what the gate would say today, every scope, for a language already public too.
  const [gateInputs, setGateInputs] = useState<PublicationGateInputs | null>(null);
  const [gateLoading, setGateLoading] = useState(true);

  const reloadGate = useCallback(() => {
    setGateLoading(true);
    void loadPublicationGateInputs()
      .then(setGateInputs)
      .finally(() => setGateLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    void loadLocaleSettingsFromDB()
      .then((loaded) => { if (active) { setValue(loaded); setSaved(loaded); } })
      .catch((error) => { if (active) toastSaveError(error); })
      .finally(() => { if (active) setLoading(false); });
    void loadTranslationRowsForAdmin()
      .then((rows) => { if (active) setTranslationRows(rows); })
      .catch(() => { if (active) { setTranslationRows([]); setTranslationsUnread(true); } });
    return () => { active = false; };
  }, [environmentId]);

  useEffect(() => { reloadGate(); }, [environmentId, reloadGate]);

  const gateReports = useMemo(() => {
    if (!gateInputs) return null;
    // The screen rows edited in the Traductions panel below count at once.
    const ui = translationRows && gateInputs.ui ? { ...gateInputs.ui, rows: translationRows } : gateInputs.ui;
    return publicationGateReports({ ...gateInputs, ui });
  }, [gateInputs, translationRows]);
  // After a bulk action every panel rereads the database.
  const [refreshKey, setRefreshKey] = useState(0);
  const afterBulkAction = useCallback(() => {
    setTranslationRows(null);
    setRefreshKey((key) => key + 1);
    reloadGate();
    // The list of texts gives them too, when it is on screen: « Publique » must not wait for it to be opened.
    void loadTranslationRowsForAdmin()
      .then((rows) => { setTranslationRows(rows); setTranslationsUnread(false); })
      .catch(() => { setTranslationRows((rows) => rows ?? []); setTranslationsUnread(true); });
  }, [reloadGate]);
  const english = gateReports?.en ?? null;
  const scopeSummary = (scope: GateScope): string | undefined => {
    const line = english?.scopes.find((item) => item.scope === scope);
    if (!line) return undefined;
    if (!line.readable) return "Anglais : illisible";
    const left = line.total - line.validated;
    return left === 0 ? `Anglais : ${line.total} textes, tout validé` : `Anglais : ${line.validated} / ${line.total} validés · ${left} à valider`;
  };
  const gateSummary = english
    ? english.unknown ? "Anglais : illisible" : english.complete ? "Anglais : peut devenir publique, tout est validé" : english.ok ? "Anglais : peut devenir publique" : "Anglais : pas encore, écrans à valider"
    : undefined;
  const gateGaps = useMemo(() => (gateReports && !loading ? publicGateGaps(saved, gateReports) : []), [gateReports, loading, saved]);

  const publication = useMemo(() => {
    const checks: Partial<Record<Locale, PublicationCheck>> = {};
    for (const locale of LOCALES) {
      if (isTranslatableLocale(locale)) checks[locale] = publicationCheck(translationRows ?? [], locale);
    }
    return checks;
  }, [translationRows]);

  /** « Anglais : sandbox · 337 textes à valider » for every language but French. */
  const statusLine = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => {
    const check = publication[locale];
    const left = check && !check.ok ? check.notValidated.length : 0;
    // A closed language has nothing to validate yet worth a line.
    const texts = translationRows === null || saved[locale] === "closed" ? "" : left > 0 ? ` · ${left} textes à valider` : " · textes validés";
    return `${LOCALE_ADMIN_NAMES[locale]} : ${STATUS_SHORT[saved[locale]]}${texts}`;
  });

  /** Languages set to « Publique » by this edit that may not be. */
  const refusedPublic = (settings: LocaleSettings): PublicationCheck[] => LOCALES
    .filter((locale) => settings[locale] === "public" && saved[locale] !== "public" && publication[locale] && !publication[locale]!.ok)
    .map((locale) => publication[locale]!);

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);

  const save = async () => {
    const refused = refusedPublic(value);
    if (refused.length > 0) {
      toast.error(refused[0].reason);
      return false;
    }
    setSaving(true);
    try {
      const confirmed = await (saveChanged ? saveChanged(value, saved) : saveLocaleSettingsToDB(value));
      setValue(confirmed);
      setSaved(confirmed);
      toast.success("Statut des langues enregistré");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Langues", saving, save });

  const setStatus = (locale: Locale, status: LocaleStatus) => setValue((current) => ({ ...current, [locale]: status }));

  return {
    environment, value, saved, setValue, setStatus, loading, saving, dirty, save,
    translationRows, setTranslationRows, translationsUnread, publication, statusLine, gateReports, gateLoading, reloadGate, gateGaps, gateSummary, scopeSummary,
    refreshKey, afterBulkAction,
  };
}
