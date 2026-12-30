/** « Qui est qui ? »: the families of the film, opened and closed during the call without touching it. */
import { useEffect, useId, useRef, useState } from "react";
import { Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUiText } from "@/services/locale/uiText";
import agotha from "@/assets/family/agotha.jpg";
import anne from "@/assets/family/anne.jpg";
import ava from "@/assets/family/ava.jpg";
import emma from "@/assets/family/emma.jpg";
import karine from "@/assets/family/karine.jpg";
import leo from "@/assets/family/leo.jpg";
import lise from "@/assets/family/lise.jpg";
import louise from "@/assets/family/louise.jpg";
import max from "@/assets/family/max.jpg";
import peter from "@/assets/family/peter.jpg";
import philippe from "@/assets/family/philippe.jpg";

/** Mona has no portrait yet: her initial stands in. */
const FACES: Readonly<Record<string, string>> = {
  Agotha: agotha, Anne: anne, Ava: ava, Emma: emma, Karine: karine, "Léo": leo, Lise: lise, Louise: louise, Max: max, Peter: peter, Philippe: philippe,
};

/** The faces of the line above, in the same order. Decorative: the line already says the names. */
function Faces({ names }: { names: readonly string[] }) {
  return (
    <div aria-hidden="true" className="mt-2 flex flex-wrap gap-3">
      {names.map((name) => (
        <figure key={name} className="flex w-14 flex-col items-center gap-1">
          {FACES[name] ? (
            <img src={FACES[name]} alt="" className="h-14 w-14 rounded-full border border-border/60 object-cover" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border/60 bg-muted text-lg text-muted-foreground">
              {name.charAt(0)}
            </span>
          )}
          <figcaption className="text-xs text-muted-foreground">{name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

interface Family {
  parents: [string, string];
  children: string[];
  sister?: { of: string; name: string };
}

/**
 * Names and links as written in the Notion task « Ajouter un panneau « Qui est qui ? » » (Romed). Nothing is added here.
 */
const FAMILIES: readonly Family[] = [
  { parents: ["Emma", "Max"], children: ["Ava", "Léo", "Mona"] },
  { parents: ["Anne", "Peter"], children: ["Louise"], sister: { of: "Peter", name: "Lise" } },
  { parents: ["Agotha", "Philippe"], children: ["Karine"] },
];

/** Said next to the name, as in Romed's list (his decision, 27 December 2026). */
const PROTOGYNES: ReadonlySet<string> = new Set(["Mona", "Lise", "Karine"]);

interface Props {
  /** Touch screens: 44 px targets. */
  touchTargets?: boolean;
}

/**
 * The button, and the panel under the call header (its nearest positioned parent). Not a modal: no focus trap and no
 * veil, so the microphone, the voice and every control of the call go on.
 */
export default function WhoIsWhoPanel({ touchTargets = false }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const id = useId();
  const uiText = useUiText();
  const label = (name: string) => (PROTOGYNES.has(name) ? uiText("whoIsWho.protogyne", { name }) : name);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Only from inside the panel: never take the focus of a field typed in elsewhere.
      if (panel.current?.contains(document.activeElement)) button.current?.focus();
      setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(event) => {
          setOpen((shown) => !shown);
          // Mouse or finger (`detail` > 0): leave the button, or the space bar would open the panel again instead of
          // talking. The keyboard keeps its place.
          if (event.detail > 0) event.currentTarget.blur();
        }}
        className={cn(
          "flex items-center gap-2 rounded-full border border-border/40 bg-background/60 px-3 py-2 text-sm text-foreground/80 backdrop-blur-md transition-colors hover:bg-background/80 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          touchTargets && "min-h-11 px-4",
        )}
      >
        <Users aria-hidden="true" className="h-4 w-4" />
        {uiText("whoIsWho.title")}
      </button>
      {open ? (
        <section
          ref={panel}
          id={id}
          aria-label={uiText("whoIsWho.title")}
          className="absolute inset-x-4 top-full z-20 mt-2 max-h-[max(12rem,calc(100svh-20rem))] overflow-y-auto rounded-2xl border border-border/40 bg-background/90 p-4 text-left shadow-xl backdrop-blur-md sm:left-auto sm:w-72 md:right-6"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-serif text-lg text-foreground">{uiText("whoIsWho.title")}</h2>
            <button
              type="button"
              aria-label={uiText("whoIsWho.close")}
              onClick={(event) => {
                if (event.detail === 0) button.current?.focus();
                setOpen(false);
              }}
              className={cn(
                "-mr-2 -mt-2 flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",
                touchTargets ? "h-11 w-11" : "h-9 w-9",
              )}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <ul className="divide-y divide-border/40">
            {FAMILIES.map(({ parents: [first, second], children, sister }) => (
              <li key={first} className="py-3 last:pb-0">
                <p className="font-medium text-foreground">{uiText("whoIsWho.couple", { first, second })}</p>
                <Faces names={[first, second]} />
                <p className="mt-3 text-sm text-foreground/80">
                  {uiText(children.length > 1 ? "whoIsWho.children" : "whoIsWho.child", { names: children.map(label).join(", ") })}
                </p>
                <Faces names={children} />
                {sister ? (
                  <>
                    <p className="mt-3 text-sm text-foreground/80">{uiText("whoIsWho.sister", { of: sister.of, name: label(sister.name) })}</p>
                    <Faces names={[sister.name]} />
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
