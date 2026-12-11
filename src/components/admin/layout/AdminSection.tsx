import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  /** One line of help, also read while the section is folded. */
  description?: string;
  /** Number of settings of this section that differ from their default. */
  modified?: number;
  children: ReactNode;
  /** A folded section keeps its fields mounted. */
  collapsible?: boolean;
  /** Controlled fold state: the panel keeps it across its reloads. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  testId?: string;
  className?: string;
}

/** One group of settings of an admin panel: a title, one line, an optional fold, a modified counter. */
export function AdminSection({ title, description, modified = 0, children, collapsible, open = false, onOpenChange, testId, className }: Props) {
  const heading = (
    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-base font-semibold">{title}</span>
      {description ? <span className="text-xs text-muted-foreground">{description}</span> : null}
      {modified > 0 ? (
        <Badge variant="secondary" className="ml-auto font-normal" data-testid={testId ? `${testId}-modified` : undefined}>
          {modified} {modified > 1 ? "réglages modifiés" : "réglage modifié"} par rapport au défaut
        </Badge>
      ) : null}
    </span>
  );

  if (!collapsible) {
    return (
      <section className={cn("rounded-lg border", className)} data-testid={testId}>
        <div className="flex items-center gap-2 border-b px-4 py-2.5">{heading}</div>
        <div className="space-y-4 p-4">{children}</div>
      </section>
    );
  }

  return (
    <details
      className={cn("group rounded-lg border", className)}
      open={open}
      onToggle={(event) => {
        if (event.currentTarget.open !== open) onOpenChange?.(event.currentTarget.open);
      }}
      data-testid={testId}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-4 py-3 hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" />
        {heading}
      </summary>
      <div className="space-y-4 border-t p-4">{children}</div>
    </details>
  );
}
