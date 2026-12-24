import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { FactRow } from "@/components/adminV2/SettingField";
import { Fold } from "@/components/adminV2/Levels";
import { useRead } from "@/components/adminV2/useRead";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { listCharacterRuntimeProfiles, normalizeDirectorConfig, registryActiveCharacterKeys } from "@/services/experienceOrchestration";
import { gmField, gmFieldName } from "./gmFields";
import { useSharedGmDraft } from "./useSharedGmDraft";
import { VersionCard, VersionsError } from "./VersionCard";

const { path } = gmField("gm-active-characters");
const FRESH_MS = 20_000;
const names = (keys: readonly string[]) => keys.map(displayNameForCharacter).join(", ");

/**
 * The list of characters kept in the version of the Game Master. The switch of each character, above on the
 * page, is the one to use: this list only shows itself when it hides somebody.
 */
export function ActiveCharacters() {
  const shared = useSharedGmDraft();
  const { gm, form, dialog, locked, published } = shared;
  const profiles = useRead(listCharacterRuntimeProfiles, FRESH_MS);
  const ready = registryActiveCharacterKeys();
  const online = published ? normalizeDirectorConfig(published.config).activeCharacters ?? [] : null;
  const hidden = online && profiles.value
    ? profiles.value.filter(({ enabled, character_key: key }) => enabled && (ready as readonly string[]).includes(key) && !(online as readonly string[]).includes(key)).map(({ character_key: key }) => key)
    : [];
  const chosen = (form.get(path) as string[] | undefined) ?? [];
  const toggle = (key: string) => form.set(path, ready.filter((item) => (item === key ? !chosen.includes(key) : chosen.includes(item))));

  return (
    <div data-testid="active-characters">
      {dialog}
      <ChangesInBar form={form} disabled={locked} />
      {hidden.length > 0 ? (
        <p role="status" className="adm2-notice">
          {names(hidden)} : actif sur cette page, mais absent de la liste de la version en ligne du Game Master. Le joueur ne peut pas l’appeler. À corriger dans « Liste de la version du Game Master ».
        </p>
      ) : null}
      <Fold title="Liste de la version du Game Master" note={`expert · ${gm.loadError ? "non lue" : online ? `en ligne : ${names(online)}` : gm.loading ? "lecture…" : "aucune version en ligne"}`} changed={form.count(path)}>
        <div className="adm2-stack">
          <p className="adm2-help">
            Un second filtre, gardé dans la version du Game Master. Un personnage actif sur cette page mais absent de cette liste n’est pas proposé au joueur. Liste vide : tous les personnages prêts sont proposés. En temps normal, elle n’est pas à changer.
          </p>
          {profiles.error ? <p role="alert" className="adm2-notice adm2-notice-bad">Personnages actifs non lus ({profiles.error}) : impossible de dire si la liste cache quelqu’un.</p> : null}
          <VersionsError shared={shared} />
          {gm.loading && gm.versions.length === 0 ? <p className="adm2-help" role="status">Chargement…</p> : <VersionCard shared={shared} />}
          {gm.selected ? (
            <section className="adm2-card" aria-label={gmFieldName(path)}>
              <FactRow id="gm-active-characters" group stacked={false} changed={form.changed(path)}>
                {() => (
                  <>
                    {ready.map((key) => (
                      <label key={key} className="adm2-check">
                        <input type="checkbox" checked={chosen.includes(key)} disabled={locked} onChange={() => toggle(key)} />{displayNameForCharacter(key)}
                      </label>
                    ))}
                    {chosen.length === 0 ? <span className="adm2-help">Aucun choisi : tous seront proposés.</span> : null}
                  </>
                )}
              </FactRow>
            </section>
          ) : null}
        </div>
      </Fold>
    </div>
  );
}
