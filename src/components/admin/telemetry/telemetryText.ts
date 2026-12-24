export function fmtMs(value: number | null): string {
  if (value == null) return "non mesuré";
  return value < 1000 ? `${Math.round(value)} ms` : `${(value / 1000).toFixed(2)} s`;
}

export function fmtRate(value: number | null): string {
  return value == null ? "non mesuré" : `${(value * 100).toFixed(2)} %`;
}

export function shortId(value: string | null): string {
  if (!value) return "—";
  return value.length > 10 ? `${value.slice(0, 6)}…${value.slice(-4)}` : value;
}
