import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";

interface Props {
  /** What the help is about: « Aide : <subject> » is the name of the button. */
  subject: string;
  children: ReactNode;
}

/** « ? » button: its text opens on hover, on keyboard focus and on touch; Escape or a tap elsewhere closes it. */
export function HelpTip({ subject, children }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const closing = useRef<number>();
  const [open, setOpen] = useState(false);
  /** Opened by a click or a tap: moving the pointer away does not close it. */
  const pinned = useRef(false);

  const keep = () => window.clearTimeout(closing.current);
  const show = () => { keep(); setOpen(true); };
  const hide = () => { keep(); pinned.current = false; setOpen(false); };
  // Time to move the pointer from the button to the text.
  const leave = () => { keep(); if (!pinned.current) closing.current = window.setTimeout(hide, 150); };
  useEffect(() => () => window.clearTimeout(closing.current), []);

  return (
    <Popover.Root open={open} onOpenChange={(next) => { if (!next) hide(); }}>
      <Popover.Anchor asChild>
        <button
          ref={button}
          type="button"
          className="adm2-q"
          aria-label={`Aide : ${subject}`}
          aria-expanded={open}
          aria-describedby={open ? id : undefined}
          onPointerEnter={(event) => { if (event.pointerType === "mouse") show(); }}
          onPointerLeave={(event) => { if (event.pointerType === "mouse") leave(); }}
          onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) show(); }}
          onBlur={(event) => { if (!document.getElementById(id)?.contains(event.relatedTarget)) hide(); }}
          onClick={() => { if (pinned.current) hide(); else { show(); pinned.current = true; } }}
        >
          ?
        </button>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          id={id}
          role="tooltip"
          className="adm2-tip"
          side="top"
          sideOffset={8}
          collisionPadding={12}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => { if (button.current?.contains(event.target as Node)) event.preventDefault(); }}
          onPointerEnter={keep}
          onPointerLeave={leave}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
