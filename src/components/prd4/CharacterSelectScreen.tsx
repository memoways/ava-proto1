/** PRD4 — Choix du protagoniste. Ava et Léo ne s'ouvrent que si les données de l'environnement le disent. */
import { useEffect, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import maxImg from "@/assets/characters/max.jpg";
import emmaImg from "@/assets/characters/emma.jpg";
import avaImg from "@/assets/characters/ava.jpg";
import leoImg from "@/assets/characters/leo.jpg";
import { fetchPinnedDirectorRuntime, fetchPublishedActiveCharacters, getCharacterRuntimeReadiness, type CharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { needsExperienceProof, openInExperience } from "@/services/characterOpening";
import { CALLABLE_CHARACTERS } from "@/services/callShortcut";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { useUiText } from "@/services/locale/uiText";
import type { UiTextLookup } from "@/services/locale/translations";

type CharId = RuntimeCharacter;

interface Props {
  onSelect: (id: CharId, profile: CharacterRuntimeReadiness | null) => void;
  /** Open session, whose pinned Game Master version then rules; null before the first call. */
  sessionId?: string | null;
  onLockedClick?: (id: Exclude<CharId, "max">) => void;
  onReviewIntroduction?: () => void;
  /** Ends the experience and opens the questionnaire. */
  onEndExperience?: () => void;
  /** Touch device (tablet, smartphone): 44 px secondary link. Computed once by the caller. */
  touchFirst?: boolean;
}

const CHARACTER_IMAGES: Record<CharId, string> = { max: maxImg, emma: emmaImg, ava: avaImg, leo: leoImg };
const CHARACTERS = AVA_CHARACTER_REGISTRY.entries.map((entry) => ({
  id: entry.key as CharId,
  name: entry.displayName,
  img: CHARACTER_IMAGES[entry.key as CharId],
}));

function portraitAlt(uiText: UiTextLookup, name: string): string {
  return uiText(name === "Emma" || name === "Ava" ? "characters.portraitOfVowel" : "characters.portraitOf", { name });
}

const CharacterSelectScreen = ({ onSelect, sessionId = null, onLockedClick, onReviewIntroduction, onEndExperience, touchFirst = false }: Props) => {
  const uiText = useUiText();
  const [lockedDialog, setLockedDialog] = useState(false);
  const [emmaOn, setEmmaOn] = useState(true);
  const [runtimeProfiles, setRuntimeProfiles] = useState<Partial<Record<CharId, CharacterRuntimeReadiness | null>>>({});
  const [listed, setListed] = useState<readonly string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    for (const id of CALLABLE_CHARACTERS) {
      void getCharacterRuntimeReadiness(id)
        .then((profile) => {
          if (cancelled) return;
          if (id === "emma" && profile?.enabled === false) setEmmaOn(false);
          setRuntimeProfiles((current) => ({ ...current, [id]: profile }));
        })
        .catch(() => {
          // Keep bundled portraits and Emma available if runtime access is unavailable.
        });
    }
    if (CALLABLE_CHARACTERS.some(needsExperienceProof)) {
      const read = sessionId
        ? fetchPinnedDirectorRuntime(sessionId).then((runtime) => runtime.config?.activeCharacters ?? null)
        : fetchPublishedActiveCharacters();
      void read.catch(() => null).then((list) => { if (!cancelled) setListed(list); });
    }
    return () => { cancelled = true; };
  }, [sessionId]);

  const isActive = (id: CharId) => id === "max" || (id === "emma" && emmaOn)
    || (needsExperienceProof(id) && openInExperience(id, runtimeProfiles[id], listed));

  const handleLocked = (id: Exclude<CharId, "max">) => {
    setLockedDialog(true);
    onLockedClick?.(id);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-10 max-sm:min-h-[100svh] max-sm:px-4 max-sm:py-4">
      <div className="mx-auto w-full max-w-3xl space-y-8 text-center max-sm:space-y-4">
        <div className="space-y-4 max-sm:space-y-2">
          <p className="text-base leading-relaxed text-foreground md:text-lg">
            {uiText("characters.prompt")}
          </p>
          <h2 className="font-serif text-3xl font-light text-foreground md:text-4xl">
            {uiText("characters.question")}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-6 tablet-lg:grid-cols-4 max-sm:gap-3">
          {CHARACTERS.map((c) => {
            // A locked Ava or Léo keeps the bundled picture: nothing of an unopened profile is shown.
            const runtimePortrait = !needsExperienceProof(c.id) || isActive(c.id) ? runtimeProfiles[c.id]?.portraitUrl : null;
            const portrait = runtimePortrait || c.img;
            const cardBase =
              "group relative flex flex-col items-center gap-3 rounded-lg border bg-card/60 p-4 transition-all duration-200 max-sm:gap-2 max-sm:p-3";
            if (isActive(c.id)) {
              return (
                <Button
                  variant="ghost"
                  key={c.id}
                  onClick={() => onSelect(c.id, runtimeProfiles[c.id] ?? null)}
                  className={`${cardBase} h-auto whitespace-normal border-primary/50 hover:-translate-y-1 hover:border-primary hover:bg-card hover:shadow-lg hover:shadow-primary/10`}
                  aria-label={uiText("characters.call", { name: c.name })}
                >
                  <div className="relative">
                    <img src={portrait} alt={portraitAlt(uiText, c.name)} className="h-28 w-28 rounded-md object-cover max-sm:h-[min(7rem,13svh)] max-sm:w-[min(7rem,13svh)]" />
                    <span className="absolute -right-1 -top-1 flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-primary" />
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{c.name}</p>
                    <p className="text-xs text-primary">{uiText("characters.available")}</p>
                  </div>
                </Button>
              );
            }
            return (
              <Button
                variant="ghost"
                key={c.id}
                onClick={() => handleLocked(c.id as Exclude<CharId, "max">)}
                className={`${cardBase} h-auto whitespace-normal cursor-not-allowed border-border opacity-50 grayscale hover:opacity-70`}
                aria-label={uiText("characters.unavailableName", { name: c.name })}
              >
                <div className="relative">
                  <img src={portrait} alt={portraitAlt(uiText, c.name)} className="h-28 w-28 rounded-md object-cover max-sm:h-[min(7rem,13svh)] max-sm:w-[min(7rem,13svh)]" />
                  <div className="absolute inset-0 flex items-center justify-center rounded-md bg-background/50 backdrop-blur-[1px]">
                    <Lock className="h-6 w-6 text-muted-foreground" />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-muted-foreground">{c.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    {uiText("characters.soon")}
                  </p>
                </div>
              </Button>
            );
          })}

        </div>

        {onEndExperience || onReviewIntroduction ? (
          <div className="flex flex-col items-center gap-3 max-sm:gap-1">
            {onEndExperience ? (
              <Button
                size="lg"
                type="button"
                onClick={onEndExperience}
                className="h-auto min-h-14 whitespace-normal rounded-full px-8 py-3 text-base font-semibold shadow-lg shadow-primary/30 max-sm:w-full max-sm:px-4"
              >
                {uiText("characters.endExperience")}
                <ArrowRight aria-hidden="true" />
              </Button>
            ) : null}
            {onReviewIntroduction ? (
              <Button
                variant="link"
                type="button"
                onClick={onReviewIntroduction}
                className={cn("h-auto whitespace-normal text-sm text-muted-foreground hover:text-foreground max-sm:min-h-11", touchFirst && "min-h-11")}
              >
                {uiText("characters.reviewIntro")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>


      <Dialog open={lockedDialog} onOpenChange={setLockedDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{uiText("characters.unavailableTitle")}</DialogTitle>
            <DialogDescription className="pt-2 text-foreground/80">
              {uiText("characters.unavailableText")}
              <br />
              <br />
              {isActive("leo")
                ? uiText("characters.unavailableWithLeo", { names: CHARACTERS.filter((c) => c.id !== "leo" && isActive(c.id)).map((c) => c.name).join(", ") })
                : uiText(isActive("ava")
                  ? emmaOn ? "characters.unavailableMaxEmmaAva" : "characters.unavailableMaxAva"
                  : emmaOn ? "characters.unavailableMaxEmma" : "characters.unavailableMax")}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CharacterSelectScreen;
