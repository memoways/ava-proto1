/**
 * Mission card shown right after the film question, one text per answer (texts by Romed, 22 December 2026,
 * docs/plan_cartons_film_vu_pas_vu.md). No timer: the player reads at their own pace.
 */
import { useEffect, useRef, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import type { FilmAnswer } from "@/types";
import type { UiTextKey } from "@/services/locale/catalog";
import { useUiText } from "@/services/locale/uiText";
import phoneImage from "@/assets/film-question-phone.jpg";
import grangeAsset from "@/assets/ou-est-ava-grange.jpg.asset.json";

export type FilmCardAnswer = Extract<FilmAnswer, "vu" | "pas_vu">;

/** Paragraphs, then the lines of each one, as the author broke them. */
const FILM_CARDS: Record<FilmCardAnswer, readonly (readonly UiTextKey[])[]> = {
  vu: [
    ["filmCard.world", "filmCard.overwhelmed", "filmCard.volunteer"],
    ["filmCard.confession", "filmCard.report", "filmCard.needToTalk", "filmCard.topicsSeen"],
  ],
  pas_vu: [
    ["filmCard.world", "filmCard.overwhelmed", "filmCard.volunteer"],
    ["filmCard.confession", "filmCard.needToTalk", "filmCard.askNotSeen", "filmCard.topicsNotSeen"],
  ],
};

interface Props {
  answer: FilmCardAnswer;
  onContinue: () => void;
  /** Back to the film question. Absent when the introduction is replayed: the answer is kept. */
  onBack?: () => void;
}

const FilmCardScreen = ({ answer, onContinue, onBack }: Props) => {
  const uiText = useUiText();
  const textRef = useRef<HTMLDivElement>(null);
  // The button just clicked is gone: the text takes the focus, so a screen reader reads it.
  useEffect(() => { textRef.current?.focus({ preventScroll: true }); }, []);
  // The second click of a double click on the answer must not skip the card.
  const once = (action: () => void) => (event: MouseEvent) => { if (event.detail < 2) action(); };

  return (
    <section className="relative min-h-[100svh] bg-background">
      <picture className="absolute inset-0" aria-hidden="true">
        <source media="(max-width: 639px)" srcSet={phoneImage} />
        <img src={grangeAsset.url} alt="" className="h-full w-full object-cover object-center max-sm:object-[44%_top]" />
      </picture>
      <div className="absolute inset-0 bg-background/85" />
      <div className="relative mx-auto flex min-h-[100svh] w-full max-w-2xl flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-10 sm:pb-20">
        <div ref={textRef} tabIndex={-1} role="group" id="film-card-text" aria-labelledby="film-card-text" data-testid="film-card" className="my-auto animate-fade-in space-y-6 outline-none">
          {FILM_CARDS[answer].map((lines) => (
            <p key={lines[0]} className="space-y-2 text-lg leading-relaxed text-foreground md:text-xl">
              {lines.map((key) => <span key={key} className="block">{uiText(key)}</span>)}
            </p>
          ))}
        </div>
        <div className="mt-10 flex flex-row-reverse justify-center gap-3">
          <Button size="lg" onClick={once(onContinue)} className="h-auto min-h-12 min-w-[45%] whitespace-normal px-6 py-3 sm:min-w-[200px]">
            {uiText("filmCard.continue")}
          </Button>
          {onBack ? (
            <Button variant="outline" size="lg" onClick={once(onBack)} className="h-auto min-h-12 whitespace-normal border-foreground/40 bg-background/80 px-6 py-3">
              {uiText("filmCard.back")}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default FilmCardScreen;
