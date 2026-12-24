import facts from "./settingFacts.json";

/** What the inventory says of a setting. Written by `src/test/adminSettingFacts.ts`. */
export interface SettingFact {
  label: string;
  help: string;
  /** Name in the current admin, when it differs. */
  old?: string;
  type: string;
  /** Absent: the environment shown at the top of the page. */
  scope?: string;
  immediate?: boolean;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
}

export type SettingId = keyof typeof facts;

export const settingFact = (id: SettingId): SettingFact => facts[id];
