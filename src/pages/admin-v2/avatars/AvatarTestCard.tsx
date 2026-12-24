import { useEffect, useRef, useState } from "react";
import { ms, TEST_PHRASE, useAvatarTest } from "@/components/admin/avatars/useAvatarTest";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { AVATAR_LABELS } from "@/services/effectiveVoice";
import type { StreamingAvatarSettings } from "@/services/streamingAvatar";
import { readAvatarSettings } from "./avatarGuards";

function RunningTime({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, []);
  const seconds = Math.max(0, Math.floor((now - since) / 1_000));
  return <strong role="timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>;
}

/** One paid session at a time, asked first, closed on leaving, on an error and when the service changes. */
export function AvatarTestCard({ settings, saved, dirty, confirm }: { settings: StreamingAvatarSettings; saved: StreamingAvatarSettings; dirty: boolean; confirm: Confirm }) {
  const service = AVATAR_LABELS[saved.activeProvider];
  const { running, closing, logs, summary, openedAt, videoRef, run, stop } = useAvatarTest(saved, {
    load: readAvatarSettings,
    ask: ({ activeProvider }) => confirm({
      title: `Ouvrir une session vidéo payante chez ${AVATAR_LABELS[activeProvider]} ?`,
      text: `Ava joue une phrase avec la configuration enregistrée, puis ferme la session. ${AVATAR_LABELS[activeProvider]} facture ce temps. Quitter la page ferme aussi la session.`,
      action: "Ouvrir et tester",
    }),
  });
  const provider = `${settings.activeProvider} ${saved.activeProvider}`;
  const shown = useRef(provider);
  useEffect(() => {
    if (shown.current !== provider) stop();
    shown.current = provider;
  }, [provider, stop]);

  const outcome = !summary ? null
    : summary.stopped ? { tone: "watch", text: "Essai interrompu" }
      : !summary.sessionId ? { tone: "bad", text: "Essai non lancé" }
        : summary.finalMode === "video" ? { tone: "ok", text: "Mode final : vidéo" } : { tone: "bad", text: "Mode final : voix seule" };
  const lines: Array<[string, string]> = summary ? [
    ["Connexion", ms(summary.connectionMs)],
    ["Début de parole du service", ms(summary.firstPlaybackMs)],
    ["Durée de lecture", ms(summary.playbackTotalMs)],
    ["Durée totale du test", ms(summary.totalMs)],
    ["Session Ava", summary.sessionId?.slice(0, 8) ?? "—"],
    ["Session du service", summary.externalSessionId?.slice(0, 12) ?? "—"],
  ] : [];
  return (
    <section className="adm2-card adm2-avatars-test" aria-label="Tester l’avatar">
      <div className="adm2-card-head">
        <h2>Tester l’avatar</h2>
        <HelpTip subject="Tester l’avatar">
          Session privée avec {service}, le service enregistré, et ses identifiants généraux (pas ceux d’un personnage). Elle ne change rien pour les joueurs. Elle crée une partie de test dans Ava.
        </HelpTip>
        {running
          ? <button type="button" className="adm2-button" disabled={closing} onClick={stop}>Interrompre</button>
          : <button type="button" className="adm2-button adm2-button-main" disabled={dirty} onClick={() => void run()}>Tester l’avatar</button>}
      </div>
      {dirty ? <p className="adm2-help">Modifications non enregistrées : le test joue seulement la configuration enregistrée. Enregistrez d’abord.</p> : null}
      <div className={`adm2-video-image${openedAt ? "" : " adm2-video-none"}`}>
        {openedAt ? null : <span>L’image apparaît ici pendant l’essai</span>}
        <video ref={videoRef} autoPlay playsInline aria-label="Image de l’avatar testé" hidden={!openedAt} />
      </div>
      {openedAt ? <p className="adm2-line" role="status"><span className="adm2-tag adm2-tag-watch">{closing ? "Fermeture demandée" : "Session payante ouverte"}</span><RunningTime since={openedAt} /></p>
        : running ? <p className="adm2-help" role="status">Préparation…</p> : null}
      <p className="adm2-help">Phrase jouée : « {TEST_PHRASE} »</p>
      {summary && outcome ? (
        <div role="status">
          <p className="adm2-item-name">
            <span className={`adm2-tag adm2-tag-${outcome.tone}`}>{outcome.text}</span>
            {AVATAR_LABELS[summary.provider as keyof typeof AVATAR_LABELS] ?? summary.provider}
          </p>
          {summary.error ? <p className="adm2-error">{summary.error}</p> : null}
          <ul className="adm2-lines">{lines.map(([name, value]) => <li key={name} className="adm2-line"><span>{name}</span><strong>{value}</strong></li>)}</ul>
        </div>
      ) : null}
      {logs.length > 0 ? (
        <details open={running || Boolean(summary?.error)}>
          <summary>Journal de l’essai ({logs.length})</summary>
          <ol className="adm2-pre adm2-lines" tabIndex={0} aria-label="Journal de l’essai">
            {logs.map(({ at, label, tone }, index) => <li key={`${at}-${index}`} className={tone === "error" ? "adm2-error" : undefined}>{new Date(at).toLocaleTimeString("fr-CH")} : {label}</li>)}
          </ol>
        </details>
      ) : null}
    </section>
  );
}
