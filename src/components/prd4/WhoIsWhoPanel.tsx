/** « Qui est qui ? »: the families of the film, opened and closed during the call without touching it. */
import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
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

/** A face and what is written under it, one third of the drawing wide. */
function Person({ name, caption = name, className }: { name: string; caption?: string; className?: string }) {
  return (
    <figure className={cn("flex w-1/3 flex-col items-center gap-1 px-0.5 text-center", className)}>
      {FACES[name] ? (
        <img src={FACES[name]} alt="" className="h-12 w-12 rounded-full border border-border/60 object-cover" />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-muted text-lg text-muted-foreground">
          {name.charAt(0)}
        </span>
      )}
      <figcaption className="text-xs leading-tight text-foreground/80">{caption}</figcaption>
    </figure>
  );
}

/** One stroke of the tree, placed in percent of the drawing so that it meets the faces at any width. */
function Line({ className, style }: { className: string; style?: CSSProperties }) {
  return <span className={cn("absolute border-foreground/40", className)} style={style} />;
}

/** Half a face: where the line between two parents starts and stops. */
const HALF_FACE = "1.5rem";

interface Family {
  parents: [string, string];
  children: string[];
  sister?: { of: string; name: string };
}

/**
 * Names and links as written in the Notion task « Ajouter un panneau « Qui est qui ? » » (Romed). Nothing is added here.
 * The drawing below follows Ulrich's sketch of 30 December 2026: one tree per family.
 */
const FAMILIES: readonly Family[] = [
  { parents: ["Emma", "Max"], children: ["Ava", "Léo", "Mona"] },
  { parents: ["Anne", "Peter"], children: ["Louise"], sister: { of: "Peter", name: "Lise" } },
  { parents: ["Agotha", "Philippe"], children: ["Karine"] },
];

/** Said next to the name, as in Romed's list (his decision, 27 December 2026). */
const PROTOGYNES: ReadonlySet<string> = new Set(["Mona", "Lise", "Karine"]);

type Label = (name: string) => string;

/** Two parents in the middle, their children under one bar. */
function Tree({ family: { parents, children }, label }: { family: Family; label: Label }) {
  const several = children.length > 1;
  return (
    <>
      <div className="relative flex justify-center">
        <Line className="top-6 border-t" style={{ left: `calc(33.333% + ${HALF_FACE})`, right: `calc(33.333% + ${HALF_FACE})` }} />
        <Line className="bottom-0 left-1/2 top-6 border-l" />
        {parents.map((name) => <Person key={name} name={name} />)}
      </div>
      <div className="relative h-5">
        <Line className={cn("left-1/2 top-0 border-l", several ? "h-1/2" : "h-full")} />
        {several ? (
          <>
            <Line className="left-[16.667%] right-[16.667%] top-1/2 border-t" />
            {["16.667%", "50%", "83.333%"].map((left) => <Line key={left} className="bottom-0 top-1/2 border-l" style={{ left }} />)}
          </>
        ) : null}
      </div>
      <div className="flex justify-center">
        {children.map((name) => <Person key={name} name={name} caption={label(name)} />)}
      </div>
    </>
  );
}

/** A couple and, beside it, the sister of the second parent: she shares a bar with him, the child hangs from the couple. */
function TreeWithSister({ family: { parents, children, sister }, label, sisterLine }: { family: Family; label: Label; sisterLine: string }) {
  return (
    <>
      <div className="relative h-4">
        <Line className="left-1/2 right-[16.667%] top-1/2 border-t" />
        <Line className="left-[66.667%] top-0 h-1/2 border-l" />
        <Line className="bottom-0 left-1/2 top-1/2 border-l" />
        <Line className="bottom-0 left-[83.333%] top-1/2 border-l" />
      </div>
      <div className="relative flex items-start">
        <Line className="top-6 border-t" style={{ left: `calc(16.667% + ${HALF_FACE})`, right: `calc(50% + ${HALF_FACE})` }} />
        <Line className="bottom-0 left-[33.333%] top-6 border-l" />
        {parents.map((name) => <Person key={name} name={name} />)}
        <Person name={sister!.name} caption={sisterLine} />
      </div>
      {/* The sister's longer caption sets the height of the row above: the couple's line goes on below it. */}
      <div className="relative h-5 w-2/3">
        <Line className="left-1/2 top-0 h-full border-l" />
      </div>
      <div className="ml-[16.667%] flex w-1/3 flex-col">
        {children.map((name) => <Person key={name} name={name} caption={label(name)} className="w-full" />)}
      </div>
    </>
  );
}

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
          className="absolute inset-x-4 top-full z-20 mt-2 max-h-[max(12rem,calc(100svh-20rem))] overflow-y-auto rounded-2xl border border-border/40 bg-background/90 p-4 text-left shadow-xl backdrop-blur-md sm:left-auto sm:w-80 md:right-6 lg:max-h-[max(12rem,calc(100svh-15rem))]"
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
          {/* The drawing says the links to the eye; the sentences say them to screen readers. */}
          <ul className="-mx-4 -mb-4 mt-2">
            {FAMILIES.map((family, index) => {
              const { parents: [first, second], children, sister } = family;
              const sisterLine = sister ? uiText("whoIsWho.sister", { of: sister.of, name: label(sister.name) }) : "";
              return (
                <li
                  key={first}
                  className={cn("px-4 py-2.5", index > 0 && "border-t border-dashed border-foreground/30", index === 1 && "bg-foreground/10")}
                >
                  <div className="sr-only">
                    <p>{uiText("whoIsWho.couple", { first, second })}</p>
                    <p>{uiText(children.length > 1 ? "whoIsWho.children" : "whoIsWho.child", { names: children.map(label).join(", ") })}</p>
                    {sister ? <p>{sisterLine}</p> : null}
                  </div>
                  <div aria-hidden="true">
                    {sister ? <TreeWithSister family={family} label={label} sisterLine={sisterLine} /> : <Tree family={family} label={label} />}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}
