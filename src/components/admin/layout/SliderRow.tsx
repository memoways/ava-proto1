import { Slider } from "@/components/ui/slider";
import { InfoHint } from "@/components/admin/layout/InfoHint";

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Longer explanation, read on hover. */
  hint?: string;
  /** Value as shown on the right (two decimals by default). */
  format?: (value: number) => string;
  /** What the two ends of the track mean, under the slider. */
  minLabel?: string;
  maxLabel?: string;
  /** Accessible name of the slider when the label alone is ambiguous. */
  sliderLabel?: string;
}

/** One setting per line: label on the left, slider in the middle, value aligned on the right. */
export function SliderRow({ label, value, min, max, step, onChange, hint, format = (v) => v.toFixed(2), minLabel, maxLabel, sliderLabel }: Props) {
  return (
    <div className="grid min-h-10 grid-cols-[minmax(6rem,11rem)_minmax(0,1fr)_3.5rem] items-center gap-x-4">
      <span className="flex items-center gap-1.5 text-sm">
        {label}
        {hint ? <InfoHint text={hint} /> : null}
      </span>
      <Slider aria-label={sliderLabel ?? label} value={[value]} min={min} max={max} step={step} onValueChange={([next]) => onChange(next)} />
      <span className="text-right font-mono text-sm tabular-nums">{format(value)}</span>
      {minLabel || maxLabel ? (
        <span className="col-start-2 -mt-1.5 flex justify-between gap-2 text-[11px] text-muted-foreground">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </span>
      ) : null}
    </div>
  );
}
