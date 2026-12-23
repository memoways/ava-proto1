interface Bar {
  key: string;
  label: string;
  count: number;
  /** Colour of this bar, when it says something the others do not. */
  color?: string;
}

/** Quantities compared one under the other: number and share of the total are written, bars compare them with the greatest. */
export function Bars({ items, total, color = "var(--adm2-s1)" }: { items: readonly Bar[]; total: number; color?: string }) {
  const longest = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="adm2-bars">
      {items.map((item) => (
        <li key={item.key}>
          <span>{item.label}</span>
          <span className="adm2-track" aria-hidden><i style={{ width: `${(item.count / longest) * 100}%`, background: item.color ?? color }} /></span>
          <span className="adm2-bars-value">{item.count} · {total > 0 ? Math.round((item.count / total) * 100) : 0} %</span>
        </li>
      ))}
    </ul>
  );
}
