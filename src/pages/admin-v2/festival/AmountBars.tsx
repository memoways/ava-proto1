export interface AmountBar { key: string; label: string; value: number; /** The value in words, with its unit. */ text: string }

/** Quantities in their unit, one under the other; the longest bar is the greatest value. */
export function AmountBars({ title, items, empty, color = "var(--adm2-s1)" }: { title: string; items: readonly AmountBar[]; empty: string; color?: string }) {
  const longest = Math.max(...items.map(({ value }) => value), 0);
  return (
    <section className="adm2-fes-chart" aria-label={title}>
      <h3>{title}</h3>
      {longest === 0 ? <p className="adm2-help">{empty}</p> : (
        <ul className="adm2-bars">
          {items.map(({ key, label, value, text }) => (
            <li key={key}>
              <span>{label}</span>
              <span className="adm2-track" aria-hidden>{value > 0 ? <i style={{ width: `${(value / longest) * 100}%`, background: color }} /> : null}</span>
              <span className="adm2-bars-value">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
