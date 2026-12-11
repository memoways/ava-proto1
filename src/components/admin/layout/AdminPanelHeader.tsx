import type { ReactNode } from "react";

interface Props {
  title: string;
  /** One sentence of use, no more. */
  description?: string;
  /** State pills next to the title (« En ligne : v4 », « Actif »). */
  status?: ReactNode;
  /** Secondary actions of the panel, grouped on the right. */
  actions?: ReactNode;
}

/** The one header of an admin panel. */
export function AdminPanelHeader({ title, description, status, actions }: Props) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          {status}
        </div>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
