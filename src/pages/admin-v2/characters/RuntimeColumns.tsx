import { ActiveField, CharacterFace, GreetingField, NextCall, PlayedVoice, StatusTags, VideoServiceField, VoiceNotice, VoiceServiceField, type CharacterProps } from "./RuntimeFields";
import { isLive } from "./RuntimeDraft";
import { checkName, ofName } from "./RuntimeText";

/** One character of four: state, first words, voice, video, and what is missing. */
export function RuntimeColumn(props: CharacterProps & { onOpen: () => void }) {
  const { name, entry: { profile, view }, activation, unread, onOpen } = props;
  const missing = view.blockers.map(({ label }) => checkName(label));
  return (
    <section className="adm2-card adm2-character" aria-label={name}>
      <div className="adm2-who">
        <CharacterFace name={name} url={profile.portrait_url} />
        <div>
          <h2>{name}</h2>
          <StatusTags {...props} />
        </div>
      </div>
      <div>
        <ActiveField {...props} />
        {missing.length > 0 && isLive(activation, profile) && !unread.content && !unread.settings ? <p className="adm2-error">Manque : {missing.join(", ")}.</p> : null}
      </div>
      <GreetingField {...props} />
      <div>
        <VoiceServiceField {...props} stacked />
        <VoiceNotice {...props} />
        <PlayedVoice {...props} short />
      </div>
      <div>
        <VideoServiceField {...props} stacked />
        <NextCall {...props} />
      </div>
      <button type="button" className="adm2-button adm2-button-wide" onClick={onOpen}>Tous les réglages {ofName(name)}</button>
    </section>
  );
}

/** The registry knows the character, this environment has no profile for it. */
export function EmptyColumn({ name }: { name: string }) {
  return (
    <section className="adm2-card" aria-label={name}>
      <div className="adm2-who"><CharacterFace name={name} url={null} /><h2>{name}</h2></div>
      <p className="adm2-help">Aucun profil dans cet environnement.</p>
    </section>
  );
}
