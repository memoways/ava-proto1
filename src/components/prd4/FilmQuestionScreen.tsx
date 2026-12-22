/** PRD4 — Écran 2 : As-tu vu le film ? */
import type { MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import type { FilmAnswer } from "@/types";
import grangeAsset from "@/assets/ou-est-ava-grange.jpg.asset.json";
import phoneImage from "@/assets/film-question-phone.jpg";
import { useUiText } from "@/services/locale/uiText";

interface Props {
  onAnswer: (answer: FilmAnswer) => void;
}

const FilmQuestionScreen = ({ onAnswer }: Props) => {
  const uiText = useUiText();
  // The second click of a double click on the card's « Retour » must not change the answer.
  const answer = (value: FilmAnswer) => (event: MouseEvent) => { if (event.detail < 2) onAnswer(value); };
  return (
    <section className="relative min-h-screen bg-background max-sm:min-h-[100svh]" aria-label={uiText("film.question")}>
      {/* Phones get their own picture, cropped to fill the portrait screen with the characters centred.
          From 640 px: the wide picture. Both answers share one row over the bottom of the image,
          so they leave the characters visible. */}
      <picture className="absolute inset-0">
        <source media="(max-width: 639px)" srcSet={phoneImage} />
        <img
          src={grangeAsset.url}
          alt={uiText("film.imageAlt")}
          data-testid="film-question-image"
          className="h-full w-full object-cover object-center max-sm:object-[44%_top]"
        />
      </picture>
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background/95 to-transparent max-sm:h-1/4" />
      <div className="relative flex min-h-screen items-end justify-center px-6 pb-12 pt-10 sm:pb-20 max-sm:min-h-[100svh] max-sm:px-4 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="grid w-full max-w-xl grid-cols-2 gap-3">
          <Button size="lg" onClick={answer("vu")} className="h-auto min-h-12 whitespace-normal px-6 py-3 max-sm:px-2">
            {uiText("film.seen")}
          </Button>
          <Button variant="outline" size="lg" onClick={answer("pas_vu")} className="h-auto min-h-12 whitespace-normal border-foreground/40 bg-background/80 px-6 py-3 max-sm:px-2">
            {uiText("film.notSeen")}
          </Button>
        </div>
      </div>
    </section>
  );
};

export default FilmQuestionScreen;
