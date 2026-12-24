/** Small line of a figure over time. A missing measure cuts the line: it is never drawn as zero. */
export function Spark({ values, label }: { values: ReadonlyArray<number | null>; label: string }) {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return null;
  const max = Math.max(...known);
  const min = Math.min(...known);
  const x = (index: number) => (index / (values.length - 1)) * 120;
  const y = (value: number) => (max === min ? 14 : 26 - ((value - min) / (max - min)) * 24);
  let pen = "M";
  const path = values.map((value, index) => {
    if (value === null) { pen = "M"; return ""; }
    const step = `${pen}${x(index).toFixed(1)} ${y(value).toFixed(1)}`;
    pen = "L";
    return step;
  }).join("");
  return (
    <svg className="adm2-spark" viewBox="0 0 120 28" role="img" aria-label={label} preserveAspectRatio="none">
      <path d={path} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
