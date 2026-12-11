import { HelpCircle } from "lucide-react";

/** Longer explanation of a setting, read on hover instead of taking a line on screen. */
export function InfoHint({ text }: { text: string }) {
  return (
    <span role="img" aria-label={text} title={text} className="inline-flex cursor-help align-middle text-muted-foreground">
      <HelpCircle aria-hidden className="h-3.5 w-3.5" />
    </span>
  );
}
