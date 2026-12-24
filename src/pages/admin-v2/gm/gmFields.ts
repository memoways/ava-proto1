import type { SettingId } from "@/components/adminV2/facts";
import { settingFact } from "@/components/adminV2/facts";
import type { FieldOption } from "@/components/adminV2/SettingField";
import { showValue, valueAt, type ShownChange } from "@/components/adminV2/settingForm";
import { gmDraftChanges, type GmDraft } from "@/components/admin/gm/gmVersions";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { GM_GUIDANCE_OPTIONS, GM_TONE_OPTIONS } from "@/services/gameMasterPromptBuilder";
import { PRIORITY_LEVEL_NAMES } from "@/services/gmPriorities";
import type { GmMode, PriorityKey, PriorityLevel } from "@/types";

export const GM_MODES: ReadonlyArray<{ value: GmMode; label: string }> = [{ value: "off", label: "Off" }, { value: "light", label: "Léger" }, { value: "full", label: "Fort" }];

interface GmField { path: readonly string[]; options?: readonly FieldOption[]; show?: (value: unknown) => string }

const editor = (...path: string[]) => ["config", "editor", ...path];
const guardrail = (name: string) => editor("guardrails", name);
const priority = (name: PriorityKey): GmField => ({ path: editor("priorityLevels", name), show: levelName });
export const levelName = (level: unknown) => `${level} · ${PRIORITY_LEVEL_NAMES[level as PriorityLevel]}`;
const frame = (name: string) => ["config", "frame", name];

/** Where each setting of the inventory lives in a version of the Game Master. */
export const GM_FIELDS = {
  "gm-version-name": { path: ["name"] },
  "gm-mode": { path: editor("gmMode"), options: GM_MODES },
  "gm-allow-cinematics": { path: editor("allowCinematics") },
  "gm-derail-tolerance": { path: guardrail("derailTolerance"), options: [{ value: "low", label: "Faible" }, { value: "medium", label: "Moyenne" }, { value: "high", label: "Élevée" }] },
  "gm-false-status": { path: guardrail("falseStatusGuidance") },
  "gm-project-context": { path: editor("projectContext") },
  "gm-open-questions": { path: editor("openQuestions") },
  "gm-custom-instructions": { path: editor("customInstructions") },
  "gm-tone": { path: editor("tone"), options: GM_TONE_OPTIONS },
  "gm-guidance-length": { path: editor("guidanceLength"), options: GM_GUIDANCE_OPTIONS },
  "gm-director-timeout": { path: ["config", "directorTimeoutMs"] },
  "gm-priority-narrative-continuity": priority("narrative_continuity"),
  "gm-priority-player-engagement": priority("player_engagement"),
  "gm-priority-safety": priority("safety"),
  "gm-priority-pace": priority("pace"),
  "gm-frame-enabled": { path: frame("enabled") },
  "gm-frame-posture": { path: frame("posture"), options: [{ value: "reserved", label: "Demandeur d’aide mais pudique" }, { value: "open", label: "Ouvert dès le départ" }] },
  "gm-openness-pace": { path: guardrail("opennessPace"), options: [{ value: "slow", label: "Lente" }, { value: "balanced", label: "Équilibrée" }, { value: "fast", label: "Rapide" }] },
  "gm-time-cues": { path: editor("characterTimeCues") },
  "gm-exposure-seen": { path: frame("exposureSeen") },
  "gm-exposure-unseen": { path: frame("exposureUnseen") },
  "gm-posture-notes": { path: frame("postureNotes") },
  "gm-frame-text": { path: frame("frameText") },
  "gm-call-present-text": { path: frame("callPresentText") },
  "gm-active-characters": { path: ["config", "activeCharacters"], show: (value) => (value as string[] | undefined ?? []).map(displayNameForCharacter).join(", ") || "tous" },
} satisfies Partial<Record<SettingId, GmField>>;

export type GmFieldId = keyof typeof GM_FIELDS;
export const gmField = (id: GmFieldId): GmField => GM_FIELDS[id];
const IDS = Object.keys(GM_FIELDS) as GmFieldId[];

const fieldAt = (path: readonly string[]): GmFieldId | undefined => IDS.find((id) => gmField(id).path.every((step, index) => path[index] === step));

export const gmFieldName = (path: readonly string[]): string => {
  const id = fieldAt(path);
  return id ? settingFact(id).label : path.join(" › ");
};

const shorten = (text: string) => (text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text);

/** Settings that differ between two versions, in words. The name of a version is not a setting. */
export function gmDifferences(from: GmDraft, to: GmDraft): ShownChange[] {
  const found = new Map<string, ShownChange>();
  for (const { path } of gmDraftChanges(from, to)) {
    const id = fieldAt(path);
    if (id === "gm-version-name") continue;
    const at = id ? gmField(id).path : path;
    const { options, show } = id ? gmField(id) : { options: undefined, show: undefined };
    const read = (draft: GmDraft) => {
      const value = valueAt(draft, at);
      return shorten(options?.find((option) => option.value === value)?.label ?? (show ?? showValue)(value));
    };
    found.set(at.join("\u0000"), { path: at, label: gmFieldName(path), before: read(from), after: read(to) });
  }
  return [...found.values()];
}
