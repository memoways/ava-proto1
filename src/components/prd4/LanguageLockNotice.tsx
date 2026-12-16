import { Button } from "@/components/ui/button";
import { languageLockTexts, type Locale } from "@/services/locale";

interface Props {
  sessionLocale: Locale;
  /** Language recognised, `null` when a voice was heard without any word. */
  heard: Locale | null;
  openLocales: readonly Locale[];
  characterName: string;
  onRestart: (locale: Locale) => void;
  onClose: () => void;
}

/** The player spoke another language: the game keeps its own; only a new game changes it. */
export function LanguageLockNotice({ sessionLocale, heard, openLocales, characterName, onRestart, onClose }: Props) {
  const { lines, restarts, close } = languageLockTexts(sessionLocale, heard, openLocales, characterName);
  return (
    <div
      role="status"
      data-testid="language-lock"
      className="fixed inset-x-4 bottom-40 z-50 mx-auto max-w-md space-y-3 rounded-2xl border bg-background/95 p-4 text-center text-sm shadow-lg"
    >
      {lines.map(({ locale, text }) => <p key={locale} lang={locale}>{text}</p>)}
      <div className="flex flex-wrap justify-center gap-2">
        {restarts.map(({ locale, label }) => (
          <Button key={locale} lang={locale} variant="outline" className="min-h-11" onClick={() => onRestart(locale)}>{label}</Button>
        ))}
        <Button className="min-h-11" onClick={onClose}>{close}</Button>
      </div>
    </div>
  );
}
