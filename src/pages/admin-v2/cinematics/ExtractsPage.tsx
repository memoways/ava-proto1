import { useState } from "react";
import { EXTRACT_RULES_KEY, useExtractRules } from "@/components/admin/video/useVideoRules";
import { EXTRACT_PLACEMENT_OPTIONS } from "@/components/admin/video/videoLabels";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import type { ExtractSettings } from "@/services/settingsService";
import { joinForms } from "../call/joinForms";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { DecisionsLink } from "./CinematicsPage";
import { CountField, DefaultsButton, Modified, RulesUnread } from "./RuleParts";
import { SyncCard } from "./SyncCard";
import { useCataloguePage } from "./useCataloguePage";
import { VideoCatalogue } from "./VideoCatalogue";
import { extractCanPlay, missingSummary, plural } from "./videoWords";

/** « Extraits »: the film excerpts shown to a player who has not seen the film. */
export default function ExtractsPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<ExtractSettings>(EXTRACT_RULES_KEY, names));
  const rules = useExtractRules({ saveChanged });
  const { settings, saved, loading, modified } = rules;
  const readable = useRead(checkSettingsReadable);
  const page = useCataloguePage("extracts", confirm, names);
  const { catalogue } = page;
  const form = useSettingForm({ value: settings, saved, setValue: rules.setSettings, names });
  const known = !loading && !readable.error;

  const videos = catalogue.visibleTriggers;
  const ready = videos.filter((video) => extractCanPlay(video, saved.REQUIRE_VERIFIED_TRANSCRIPT)).length;
  const missing = new Map(missingSummary(videos).map(({ part, count }) => [part, count]));
  const others = ["Média absent", "Sans thème", "Sans description"].filter((part) => missing.has(part)).map((part) => `${part} : ${missing.get(part)}`);

  return (
    <div className="adm2-stack" data-testid="extracts-page">
      {dialog}
      <ChangesInBar form={joinForms([form, page.form])} disabled={loading} />
      <RulesUnread error={readable.error} />
      <div className="adm2-stats">
        <Stat label="Pendant l’appel" value={known ? (saved.ENABLED ? "Allumés" : "Éteints") : null} state={known && !saved.ENABLED ? { tone: "watch", text: "Aucun extrait en jeu" } : undefined}
          detail={known ? `À partir du tour ${saved.MIN_TURNS_BEFORE_FIRST}, ${plural(saved.MIN_TURNS_BETWEEN, "tour")} d’écart` : undefined} />
        <Stat label="Extraits prêts à jouer" value={page.read && known ? `${ready} sur ${videos.length}` : null}
          help="Avec un média, un souvenir relié et une transcription acceptée par les règles ci-dessous." />
        <Stat label="Transcriptions à traiter" value={page.read ? String(missing.get("Transcription à traiter") ?? 0) : null} help="Parlés sans transcription vérifiée, ou « Dialogue » non renseigné." />
        <Stat label="Sans souvenir relié" value={page.read ? String(missing.get("Sans souvenir relié") ?? 0) : null} help="Sans code dans « Timeline », un extrait ne part jamais."
          detail={others.length > 0 ? others.join(" · ") : undefined} />
      </div>
      <SyncCard onSynced={catalogue.refresh} confirm={confirm} />
      {loading ? <p className="adm2-empty">Lecture des règles…</p> : (
        <div className="adm2-stack" data-testid="extract-rules">
          <SettingCard title="Quand un extrait part" help="Seulement pour un joueur qui n’a pas vu le film, et si la « Timeline » de l’extrait porte le code exact du souvenir que le personnage raconte. Sans code, jamais d’extrait.">
            <SettingField form={form} id="cinematiques-extracts-enabled" path={["ENABLED"]} more="Éteint par défaut." />
            <CountField form={form} id="cinematiques-extracts-min-turns-before-first" path={["MIN_TURNS_BEFORE_FIRST"]} />
            <CountField form={form} id="cinematiques-extracts-min-turns-between" path={["MIN_TURNS_BETWEEN"]} />
            <Modified count={modified(["ENABLED", "MIN_TURNS_BEFORE_FIRST", "MIN_TURNS_BETWEEN"])} />
          </SettingCard>
          <Fold title="Transcription, moment et limite" count={3} changed={form.count(["REQUIRE_VERIFIED_TRANSCRIPT"], ["PLACEMENT"], ["MAX_PER_SESSION"])}>
            <section className="adm2-card" aria-label="Transcription, moment et limite">
              <SettingField form={form} id="cinematiques-extracts-verified-transcript" path={["REQUIRE_VERIFIED_TRANSCRIPT"]}
                more="Un extrait parlé passe après la réplique, avec son propre son ; un extrait silencieux se superpose." />
              <SettingField form={form} id="cinematiques-extracts-placement" path={["PLACEMENT"]} options={EXTRACT_PLACEMENT_OPTIONS}
                more="Une vidéo cochée « Après la réplique » dans Notion attend toujours la fin de la réplique." />
              <p className="adm2-help">{EXTRACT_PLACEMENT_OPTIONS.find((option) => option.value === settings.PLACEMENT)?.hint}</p>
              <CountField form={form} id="cinematiques-extracts-max-per-session" path={["MAX_PER_SESSION"]} />
              <Modified count={modified(["REQUIRE_VERIFIED_TRANSCRIPT", "PLACEMENT", "MAX_PER_SESSION"])} />
            </section>
          </Fold>
          <div className="adm2-actions adm2-actions-end">
            <DefaultsButton rules={rules} form={form} confirm={confirm} disabled={!known} />
          </div>
        </div>
      )}
      <VideoCatalogue page={page} title="Extraits du film" />
      <DecisionsLink />
    </div>
  );
}
