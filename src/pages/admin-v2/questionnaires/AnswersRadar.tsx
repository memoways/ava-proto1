import { useId } from "react";
import { RADAR_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import { DIMENSION_LABELS } from "@/services/conversationalQuestionnaireFlow";
import type { ConversationalDimensionKey } from "@/types";

const SHORT: Partial<Record<ConversationalDimensionKey, string>> = {
  start_role: "Démarrage", interface: "Interface", characters: "Personnages", immersion: "Immersion", technical: "Technique",
};
const CENTER = 150;
const RADIUS = 96;
const at = (index: number, value: number) => {
  const angle = (index * (360 / RADAR_DIMENSIONS.length) - 90) * (Math.PI / 180);
  return { x: CENTER + (value / 5) * RADIUS * Math.cos(angle), y: CENTER + (value / 5) * RADIUS * Math.sin(angle) };
};
const line = (points: Array<{ x: number; y: number }>) => points.map(({ x, y }) => `${x},${y}`).join(" ");

interface Props {
  title: string;
  /** 1 to 5; null = not rated. */
  values: Partial<Record<ConversationalDimensionKey, number | null>>;
  notRated: string;
  /** Said after the note, when a point is pointed at. */
  detail?: (key: ConversationalDimensionKey) => string;
}

/**
 * The five notes, drawn as the game draws them: a theme without a note has a dotted axis and no point, never a zero,
 * and the shape is closed only when all five are rated.
 */
export function AnswersRadar({ title, values, notRated, detail }: Props) {
  const id = useId();
  const notes = RADAR_DIMENSIONS.map((key) => values[key] ?? null);
  const missing = RADAR_DIMENSIONS.filter((_, index) => notes[index] === null);
  const sides = notes.flatMap((note, index) => {
    const next = notes[(index + 1) % notes.length];
    return note === null || next === null ? [] : [[at(index, note), at((index + 1) % notes.length, next)]];
  });
  return (
    <figure className="adm2-quest-radar">
      <svg viewBox="-44 24 388 236" role="img" aria-labelledby={id}>
        <title id={id}>{`${title} : ${RADAR_DIMENSIONS.map((key, index) => `${DIMENSION_LABELS[key]} ${notes[index] === null ? notRated.toLowerCase() : `${String(notes[index]).replace(".", ",")} sur 5`}`).join(", ")}`}</title>
        {[1, 2, 3, 4, 5].map((ring) => <polygon key={ring} className="adm2-quest-ring" points={line(RADAR_DIMENSIONS.map((_, index) => at(index, ring)))} />)}
        {RADAR_DIMENSIONS.map((key, index) => {
          const end = at(index, 5);
          const label = at(index, 5.9);
          return (
            <g key={key}>
              <line className="adm2-quest-ring" x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} strokeDasharray={notes[index] === null ? "3 4" : undefined} />
              <text x={label.x} y={label.y} textAnchor={Math.abs(label.x - CENTER) < 4 ? "middle" : label.x > CENTER ? "start" : "end"} dominantBaseline="middle">{SHORT[key]}</text>
            </g>
          );
        })}
        {missing.length === 0 ? <polygon className="adm2-quest-shape" points={line(notes.map((note, index) => at(index, note ?? 0)))} /> : sides.map(([a, b], index) => <line key={index} className="adm2-quest-side" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />)}
        {RADAR_DIMENSIONS.map((key, index) => {
          const note = notes[index];
          if (note === null) return null;
          const { x, y } = at(index, note);
          return (
            <g key={key}>
              <circle className="adm2-quest-point" cx={x} cy={y} r={5} />
              <circle cx={x} cy={y} r={14} fill="transparent"><title>{`${DIMENSION_LABELS[key]} : ${String(note).replace(".", ",")}/5${detail ? ` ${detail(key)}` : ""}`}</title></circle>
            </g>
          );
        })}
      </svg>
      {missing.length > 0 ? <figcaption className="adm2-help">{notRated} : {missing.map((key) => DIMENSION_LABELS[key]).join(", ")}</figcaption> : null}
    </figure>
  );
}
