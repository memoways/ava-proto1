import { Link } from "react-router-dom";
import { characterVideoSummary, videoIdsStatus } from "@/components/admin/characters/runtime/characterVideo";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { adminTabPath } from "@/services/adminNavigation";
import { idsOf, VIDEO_ID_FIELD_LABELS, VIDEO_ID_FIELDS, type VideoIdService } from "@/services/streamingAvatar/characterIds";
import { NextCall, VideoServiceField, type CharacterProps } from "./RuntimeFields";
import { nuanceTexts, ofName, tavusFaces, tavusTones, tavusVoices } from "./RuntimeText";

export function RuntimeVideo(props: CharacterProps) {
  const { name, entry: { profile, view }, runtime: { avatarSettings }, form, unread } = props;
  const key = profile.character_key;
  const { link } = view.videoChoice;
  const service = link && link.provider !== "none" ? link.provider : null;
  const status = videoIdsStatus(avatarSettings, key, link);
  const path = (...steps: string[]) => [key, "video", ...steps];
  return (
    <section className="adm2-card" aria-label="Vidéo">
      <div className="adm2-card-head"><h2>Vidéo</h2><span className="adm2-help adm2-push">{characterVideoSummary(view.videoChoice)}</span></div>
      <VideoServiceField {...props} />
      {service === "nuance" ? <p className="adm2-notice">Nuance parle anglais avec la voix de la persona. En « Conversation Nuance », il répond avec son propre texte.</p> : null}
      {service && !unread.settings ? <VideoIds name={name} service={service} ids={idsOf(avatarSettings.characterIds, key, service)} problem={status.ok ? null : status.hint} /> : null}
      <div className="adm2-with-tip">
        <NextCall {...props} />
        <HelpTip subject="Prochain appel">
          Le choix général « Voix seule » coupe la vidéo pour tous. Quand il est sur « Avatar vidéo » : « Pas de vidéo » donne un appel en voix seule, un service ouvre ce service,
          « Suivre le réglage général » fait suivre l’appareil à Max et laisse les autres en voix. Un appareil réglé sur la voix reste en voix.
          La vidéo est celle du personnage qui ouvre l’appel. Après un passage à un autre personnage, l’appel continue en voix.
        </HelpTip>
      </div>
      {service === "nuance" ? (
        <Fold title="Réglages fins de la vidéo" count={2} changed={form.count(path("link", "expressiveness"), path("link", "drive"))}>
          <SettingField form={form} id="personnages-video-nuance-expressivite" path={path("link", "expressiveness")} of={name} nullable />
          <p className="adm2-help">Réglage général : {avatarSettings.nuance.expressiveness}</p>
          <SettingField form={form} id="personnages-video-nuance-mode" path={path("link", "drive")} of={name} options={nuanceTexts(avatarSettings)} />
        </Fold>
      ) : null}
      {service === "tavus" ? (
        <Fold title="Réglages fins de la vidéo" count={4} changed={form.count(path("tavus"))}>
          <SettingField form={form} id="personnages-video-tavus-source-voix" path={path("tavus", "voiceSource")} of={name} options={tavusVoices(avatarSettings)} />
          <SettingField form={form} id="personnages-video-tavus-echo" path={path("tavus", "echoEmotion")} of={name} options={tavusTones(avatarSettings)} />
          <SettingField form={form} id="personnages-video-tavus-emotion-parle" path={path("tavus", "emotion")} of={name} options={tavusFaces(avatarSettings.tavus.emotion)} />
          <SettingField form={form} id="personnages-video-tavus-emotion-ecoute" path={path("tavus", "listeningEmotion")} of={name} options={tavusFaces(avatarSettings.tavus.listeningEmotion)} />
        </Fold>
      ) : null}
      <p className="adm2-help">Accès, délais et qualité : <Link className="adm2-link" to={adminTabPath("streaming-avatar")}>Avatars vidéo</Link></p>
    </section>
  );
}

function VideoIds({ name, service, ids, problem }: { name: string; service: VideoIdService; ids: Record<string, string | undefined>; problem: string | null }) {
  return (
    <div role="group" aria-label={`Identifiants vidéo ${ofName(name)}`}>
      <p className="adm2-line"><strong>Identifiants</strong><span className="adm2-tag adm2-tag-shared">Partagé avec la production</span></p>
      <ul className="adm2-lines">
        {VIDEO_ID_FIELDS[service].map((field) => <li key={field}>{VIDEO_ID_FIELD_LABELS[field] ?? field} : <strong>{ids[field] || "non défini"}</strong></li>)}
      </ul>
      <p className={problem ? "adm2-error" : "adm2-help"} role={problem ? "alert" : undefined}>
        {problem ? `${problem}. ` : "Tous présents. "}<Link className="adm2-link" to={adminTabPath("character-ids")}>Changer dans Identifiants</Link>
      </p>
    </div>
  );
}
