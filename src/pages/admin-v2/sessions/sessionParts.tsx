import type { ReactNode } from "react";
import type { TurnAlert } from "@/services/turnDetailReading";

const ALERT_TAGS: Record<TurnAlert["tone"], string> = { error: "adm2-tag adm2-tag-bad", warning: "adm2-tag adm2-tag-watch", info: "adm2-tag" };
export const AlertTag = ({ alert }: { alert: TurnAlert }) => <span className={ALERT_TAGS[alert.tone]}>{alert.text}</span>;
export function AlertTags({ alerts }: { alerts: readonly TurnAlert[] }) {
  return alerts.length ? <ul className="adm2-party-tags" aria-label="Alertes du tour">{alerts.map((alert, index) => <li key={index}><AlertTag alert={alert} /></li>)}</ul> : null;
}

export type Row = [label: string, value: ReactNode];
/** Names and values; an empty value is left out. */
export function Rows({ rows }: { rows: readonly Row[] }) {
  const shown = rows.filter(([, value]) => value !== null && value !== undefined && value !== false && value !== "");
  return shown.length ? <dl className="adm2-party-rows">{shown.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : null;
}
