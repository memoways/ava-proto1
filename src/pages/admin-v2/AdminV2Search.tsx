import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { PAGE_ENTRIES, searchEntries, settingEntries, type SearchEntry, type SearchSetting } from "./search";
import { isSearchShortcut } from "./searchShortcut";

const SHOWN = 30;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (tabId: string) => void;
  /** Takes the focus once a page is chosen. */
  pageTitle: RefObject<HTMLElement>;
}

/** Finds a page or a setting by its name, its old name or the old name of its tab, and opens the page. */
export function AdminV2Search({ open, onOpenChange, onChoose, pageTitle }: Props) {
  const [query, setQuery] = useState("");
  const [settings, setSettings] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const chosen = useRef(false);
  /** Where the focus was: the dialog has no single button of its own to give it back to. */
  const before = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (!isSearchShortcut(event)) return;
      // A question is on screen (unsaved changes, confirmation): answer it first.
      if (!open && document.querySelector('[role="alertdialog"], [role="dialog"]')) return;
      event.preventDefault();
      onOpenChange(!open);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, [open, onOpenChange]);

  // The names of the settings are downloaded at the first search, not at start.
  useEffect(() => {
    if (!open || settings) return;
    setFailed(false);
    let left = false;
    import("./searchSettings.json")
      .then((module) => { if (!left) setSettings(settingEntries(module.default as unknown as SearchSetting[])); })
      .catch(() => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [open, settings]);

  useLayoutEffect(() => {
    if (!open) return;
    setQuery("");
    chosen.current = false;
  }, [open]);

  const entries = useMemo(() => [...PAGE_ENTRIES, ...(settings ?? [])], [settings]);
  const found = useMemo(() => (query.trim() ? searchEntries(entries, query) : PAGE_ENTRIES), [entries, query]);
  const shown = query.trim() ? found.slice(0, SHOWN) : found;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="adm2-search-back" />
        <Dialog.Content
          className="adm2-search"
          aria-describedby={undefined}
          onOpenAutoFocus={() => { before.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (chosen.current ? pageTitle.current : before.current)?.focus();
          }}
        >
          <Dialog.Title className="adm2-only-read">Rechercher une page ou un réglage</Dialog.Title>
          <Command shouldFilter={false} label="Rechercher une page ou un réglage">
            <Command.Input value={query} onValueChange={setQuery} placeholder="Nom, ancien nom ou ancien onglet" />
            <Command.List>
              {shown.length === 0 ? <p className="adm2-search-note">{settings || failed ? "Rien trouvé." : "Chargement des réglages…"}</p> : null}
              {shown.map((item) => (
                <Command.Item key={item.key} value={item.key} onSelect={() => { chosen.current = true; onChoose(item.tab); }}>
                  <b>{item.label}</b>
                  {item.old ? <span>Avant : {item.old}</span> : null}
                  <small>{item.place}</small>
                </Command.Item>
              ))}
            </Command.List>
          </Command>
          <p className="adm2-search-note" role="status">
            {failed ? "Les réglages n’ont pas pu être chargés : seules les pages sont cherchées. " : ""}
            {query.trim() && found.length > SHOWN ? `${found.length} résultats, les ${SHOWN} premiers sont montrés.` : query.trim() ? `${found.length} résultat${found.length > 1 ? "s" : ""}` : "Entrée ouvre la page. Échap ferme."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
