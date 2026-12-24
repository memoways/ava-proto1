import { useState } from "react";
import { Link } from "react-router-dom";
import { inRegistryOrder, type OrderedCharacter } from "@/components/admin/characters/characterOrder";
import { useCharacterList } from "@/components/admin/characters/sheets/useCharacterList";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { adminTabPath } from "@/services/adminNavigation";
import type { CharacterListEntry } from "@/services/characterPromptService";
import { SheetsEditor } from "./SheetsEditor";
import { checkSheetsReadable, count } from "./SheetsGuards";

type Entry = OrderedCharacter<CharacterListEntry>;
const idOf = ({ key, item }: Entry) => item?.character_id ?? `sans-fiche-${key}`;

/** « Fiches » of the new admin: the texts of Notion each character receives. Same logic as the current panels. */
export default function SheetsPage() {
  const { confirm, dialog } = useConfirm();
  const { list, activeId, setActiveId, refreshList, loading, error } = useCharacterList({ check: checkSheetsReadable });
  const [opened, setOpened] = useState<string[]>([]);
  const entries = inRegistryOrder(list, (entry) => entry.name);
  const active = entries.find((entry) => idOf(entry) === activeId);
  const choose = (id: string) => {
    setOpened((current) => [...new Set([...current, ...(activeId ? [activeId] : []), id])]);
    setActiveId(id);
  };
  const received = list.filter((entry) => entry.has_prompt).length;

  return (
    <div className="adm2-stack" data-testid="sheets-page">
      {dialog}
      {error ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Fiches non lues.</strong> {error}{list.length > 0 ? ". La liste affichée date de la lecture précédente." : ""}</p> : null}
      <div className="adm2-line">
        <p className="adm2-help">{loading ? "Chargement…" : error && list.length === 0 ? "Liste inconnue." : `${received} ${received > 1 ? "fiches reçues" : "fiche reçue"} de Notion.`}</p>
        <button type="button" className="adm2-button" onClick={() => void refreshList()}>Relire la liste</button>
      </div>
      {!loading && !error && list.length === 0 ? (
        <p className="adm2-notice"><strong>Aucun personnage.</strong> Lancez une synchronisation. <Link className="adm2-link" to={adminTabPath("sync")}>Ouvrir Synchro Notion</Link></p>
      ) : null}
      {list.length === 0 ? null : (
        <div className="adm2-stats" role="group" aria-label="Personnages">
          {entries.map((entry) => <Choice key={idOf(entry)} entry={entry} chosen={entry === active} onChoose={() => choose(idOf(entry))} />)}
        </div>
      )}
      {/* A sheet once opened stays mounted: its texts being typed survive a change of character. */}
      {entries.filter((entry) => entry.item && (entry === active || opened.includes(idOf(entry)))).map((entry) => (
        <div key={idOf(entry)} hidden={entry !== active}>
          <SheetsEditor characterId={idOf(entry)} name={entry.name} confirm={confirm} onReloaded={refreshList} />
        </div>
      ))}
      {active && !active.item ? (
        <p className="adm2-notice adm2-notice-plain">
          <strong>{active.name} n’a pas encore de fiche.</strong> Créez-la dans Notion, à l’état « En cours », puis lancez « Tout mettre à jour ». <Link className="adm2-link" to={adminTabPath("sync")}>Ouvrir Synchro Notion</Link>
        </p>
      ) : null}
    </div>
  );
}

function Choice({ entry: { name, item }, chosen, onChoose }: { entry: Entry; chosen: boolean; onChoose: () => void }) {
  return (
    <button type="button" className="adm2-stat adm2-pick" aria-pressed={chosen} onClick={onChoose}>
      <span className="adm2-item-name">
        <span className="adm2-initial" aria-hidden>{name.charAt(0)}</span>
        <strong>{name}</strong>
        <span className={`adm2-tag${item?.has_prompt ? " adm2-tag-ok" : ""}`}>{item?.has_prompt ? "Fiche reçue" : "Pas de fiche"}</span>
      </span>
      <span className="adm2-help">{count(item?.prompt_chars ?? 0)} caractères</span>
    </button>
  );
}
