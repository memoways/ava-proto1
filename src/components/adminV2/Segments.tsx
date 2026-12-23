interface Props<T extends string> {
  /** What is chosen: read before the choices. */
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

/** A few choices side by side, one of them chosen. */
export function Segments<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div className="adm2-segments" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
