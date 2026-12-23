const APPLE = /Mac|iPhone|iPad/.test(navigator.platform);

export const SEARCH_SHORTCUT = APPLE ? "⌘K" : "Ctrl K";

/** Some autofill events have no key. On a Mac, Ctrl+K erases the end of a line in a text field: only ⌘K opens the search there. */
export function isSearchShortcut(event: KeyboardEvent): boolean {
  return event.key?.toLowerCase() === "k" && (APPLE ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) && !event.altKey && !event.shiftKey;
}
