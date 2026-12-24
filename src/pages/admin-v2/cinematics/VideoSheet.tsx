import { useState } from "react";
import { MAX_VIDEO_TEXT, videoKey, withTheme } from "@/components/admin/video/useVideoDrafts";
import { memoryRefLabel, notionPageUrl, TRANSCRIPT_STATUS_LABEL } from "@/components/admin/video/videoLabels";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import type { MemoryTexts } from "@/services/memoryTexts";
import type { VideoTriggerRow } from "@/services/videoTriggerService";
import { extractTranscriptStatus } from "../../../../supabase/functions/_shared/videoMetadata";
import { transcribeBlockedReason } from "../../../../supabase/functions/_shared/videoTranscription";
import type { CataloguePage } from "./useCataloguePage";
import { VideoPreview } from "./VideoPreview";
import { charactersWord, moment, natureWord, plural, TRANSITION_CHOICES, TYPE_CHOICES } from "./videoWords";

function ThemesInput({ id, value, onChange, disabled }: { id?: string; value: string[]; onChange: (themes: string[]) => void; disabled?: boolean }) {
  const [typed, setTyped] = useState("");
  const add = () => { if (typed.trim()) onChange(withTheme(value, typed)); setTyped(""); };
  return (
    <div className="adm2-video-parts">
      {value.length > 0 ? (
        <ul className="adm2-actions" aria-label="Thèmes de la vidéo">
          {value.map((theme) => (
            <li key={theme} className="adm2-tag">
              {theme}
              <button type="button" aria-label={`Retirer le thème ${theme}`} disabled={disabled} onClick={() => onChange(value.filter((other) => other !== theme))}>×</button>
            </li>
          ))}
        </ul>
      ) : <p className="adm2-help">Aucun thème</p>}
      <div className="adm2-actions">
        {/* Leaving the field keeps what was typed: nothing is lost by a save. */}
        <input id={id} type="text" className="adm2-input" placeholder="Ajouter un thème…" value={typed} disabled={disabled} onChange={(event) => setTyped(event.target.value)} onBlur={add}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); add(); } }} />
        <button type="button" className="adm2-button" disabled={disabled} onClick={add}>Ajouter</button>
      </div>
    </div>
  );
}

function LongText({ id, value, onChange, disabled, ...field }: { id?: string; value: string; onChange: (text: string) => void; disabled?: boolean; "aria-describedby"?: string }) {
  return (
    <>
      <textarea {...field} id={id} className="adm2-input adm2-input-full" rows={4} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      <span className={value.length > MAX_VIDEO_TEXT ? "adm2-tag adm2-tag-bad" : "adm2-unit"}>
        {value.length} / {MAX_VIDEO_TEXT} caractères{value.length > MAX_VIDEO_TEXT ? " : la fin sera coupée" : ""}
      </span>
    </>
  );
}

function Memories({ refs, texts }: { refs: readonly string[]; texts: MemoryTexts }) {
  if (refs.length === 0) return <p className="adm2-help">Aucun souvenir relié : « Timeline » est vide ou illisible dans Notion.</p>;
  return (
    <>
      {texts.status === "unreadable" ? <p role="alert" className="adm2-help">Lecture des textes impossible : {texts.message}</p> : null}
      {texts.status === "empty" ? <p role="alert" className="adm2-help">Aucun texte de souvenir lisible : droits d’accès insuffisants ou index vide, l’écran ne peut pas les distinguer.</p> : null}
      <ul className="adm2-lines">
        {refs.map((reference) => {
          const fragments = texts.status === "ready" ? texts.byRef.get(reference) : undefined;
          if (!fragments?.length) {
            return (
              <li key={reference}>
                <strong>{memoryRefLabel(reference)}</strong>
                {texts.status === "loading" ? " · lecture du texte…" : null}
                {texts.status === "ready" ? " · aucun texte indexé pour cette référence : vérifier « Timeline » et la page du personnage, puis relancer « Sync RAG »." : null}
              </li>
            );
          }
          return (
            <li key={reference}>
              <Fold title={memoryRefLabel(reference)} note={`${fragments[0].title}${fragments.length > 1 ? ` · ${fragments.length} fragments` : ""}`}>
                {fragments.map((fragment, index) => (
                  <div key={index} className="adm2-result">
                    {fragments.length > 1 ? <strong>Fragment {index + 1}/{fragments.length} · {fragment.title}</strong> : null}
                    {fragment.period ? <p className="adm2-help">{fragment.period}</p> : null}
                    <p className="adm2-text-source">{fragment.body || "Titre sans texte."}</p>
                  </div>
                ))}
              </Fold>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function ReadText({ title, children }: { title: string; children: string | null | undefined }) {
  return children?.trim() ? <div className="adm2-result"><h3>{title}</h3><p className="adm2-text-source">{children}</p></div> : null;
}

/** Everything about one video: image, facts, sheet to edit, AI, transcription and souvenirs. */
export function VideoSheet({ video, page }: { video: VideoTriggerRow; page: CataloguePage }) {
  const { catalogue, drafts, form, confirm, playingKey, open } = page;
  const { busy, describingId, transcribingId, transcribeErrors } = catalogue;
  const key = videoKey(video);
  const field = (name: string) => ({ form, path: [key, name], within: video.title, disabled: drafts.saving });
  const changed = drafts.isChanged(key);
  const problem = changed ? drafts.problemOf(key) : null;
  const extract = video.nature === "extract";
  const status = TRANSCRIPT_STATUS_LABEL[extractTranscriptStatus(video)];
  const blocked = extract ? transcribeBlockedReason(video) : null;

  async function describe() {
    if (await confirm({
      title: `Analyser « ${video.title} » ?`,
      text: `1 vidéo envoyée à l’IA (payant). Seule « Description IA » sera écrite dans Notion${video.ai_description?.trim() ? " ; la description IA actuelle sera remplacée" : ""}.`,
      action: "Analyser",
    })) await catalogue.describeOne(video);
  }

  return (
    <div className="adm2-video-sheet" data-testid="video-sheet">
      <div className="adm2-stack">
        <VideoPreview videoUrl={video.video_url} title={video.title} playing={playingKey === key} onPlay={() => open(key, true)} onClose={() => open(key)} />
        <div className="adm2-actions">
          {video.video_url ? <a className="adm2-link" href={video.video_url} target="_blank" rel="noopener noreferrer">Ouvrir chez Gumlet</a> : null}
          {video.notion_id ? <a className="adm2-link" href={notionPageUrl(video.notion_id)} target="_blank" rel="noopener noreferrer">Ouvrir dans Notion</a> : null}
        </div>
        <ul className="adm2-lines">
          <li>Nature : <strong>{natureWord(video)}</strong></li>
          <li>Personnages : <strong>{charactersWord(video)}</strong></li>
          <li>Synchronisé : <strong>{video.updated_at ? moment(video.updated_at) : "date inconnue"}</strong></li>
        </ul>
        <div>
          <button type="button" className="adm2-button" disabled={busy || !video.notion_id || !video.video_url} onClick={() => void describe()}>
            {describingId === video.id ? "Analyse…" : video.ai_description?.trim() ? "Réanalyser l’image par l’IA" : "Analyser l’image par l’IA"}
          </button>
          {!video.video_url || !video.notion_id ? <p className="adm2-help">Demande un média et une fiche Notion.</p> : null}
        </div>
        <ReadText title="Description IA">{video.ai_description}</ReadText>
      </div>
      <div className="adm2-stack">
        <section aria-label={`Fiche de ${video.title}`}>
          <SettingField {...field("title")} id="cinematiques-video-title" stacked />
          <SettingField {...field("themes")} id="cinematiques-video-themes" stacked>
            {({ value, onChange, ...control }) => <ThemesInput {...control} value={(value as string[] | undefined) ?? []} onChange={onChange} />}
          </SettingField>
          <SettingField {...field("description")} id="cinematiques-video-description">
            {({ value, onChange, ...control }) => <LongText {...control} value={String(value ?? "")} onChange={onChange} />}
          </SettingField>
          <SettingField {...field("context")} id="cinematiques-video-context">
            {({ value, onChange, ...control }) => <LongText {...control} value={String(value ?? "")} onChange={onChange} />}
          </SettingField>
          <SettingField {...field("priority")} id="cinematiques-video-priority" />
          <SettingField {...field("video_url")} id="cinematiques-video-url" stacked placeholder="https://play.gumlet.io/…" />
          <Fold title="Type et transition" count={2} changed={form.count([key, "type"], [key, "transition_style"])}>
            <SettingField {...field("type")} id="cinematiques-video-type" options={TYPE_CHOICES} />
            <SettingField {...field("transition_style")} id="cinematiques-video-transition" options={TRANSITION_CHOICES} />
          </Fold>
          <div className="adm2-actions adm2-actions-end">
            <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
            {problem ? <p role="alert" className="adm2-help">{problem}</p> : null}
            <button type="button" className="adm2-button" disabled={!changed || drafts.saving} onClick={() => drafts.discard(key)}>Annuler</button>
            <button type="button" className="adm2-button adm2-button-main" disabled={!changed || drafts.saving || Boolean(problem)} onClick={() => void drafts.save(key)}>
              {drafts.saving ? "Enregistrement…" : "Enregistrer sur Notion"}
            </button>
          </div>
        </section>
        {extract ? (
          <section aria-label={`Extrait ${video.title}`}>
            <h3>Transcription</h3>
            <div className="adm2-actions">
              <span className={`adm2-tag adm2-tag-${status.ok ? "ok" : "bad"}`}>{status.label}</span>
              <span className="adm2-tag">{video.after_reply ? "Après la réplique : cochée" : "Après la réplique : non cochée"}</span>
              {blocked ? null : (
                <button type="button" className="adm2-button" disabled={busy} onClick={() => void catalogue.transcribeSingle(video)}>
                  {transcribingId === video.id ? "Transcription…" : video.transcription?.trim() ? "Retranscrire" : "Transcrire"}
                </button>
              )}
            </div>
            {blocked ? <p className="adm2-help">{blocked}</p> : null}
            {transcribeErrors[video.id] ? <p role="alert" className="adm2-help">{transcribeErrors[video.id]}</p> : null}
            {video.transcription ? <p className="adm2-text-source">{video.transcription}</p> : null}
            <h3>{plural(video.memory_refs?.length ?? 0, "souvenir relié", "souvenirs reliés")}</h3>
            <Memories refs={video.memory_refs ?? []} texts={catalogue.memoryTexts} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
