import { SPEECH_PACE_BOUNDS, normalizeSpeechPace, type SpeechPaceSettings } from "@/services/speechPace";

const FIELDS: { key: keyof SpeechPaceSettings; label: string }[] = [
  { key: "openingMaxSentences", label: "Début : phrases au plus" },
  { key: "openingWords", label: "Début : mots environ" },
  { key: "openFromExchange", label: "Ça s’ouvre dès l’échange" },
  { key: "openMaxSentences", label: "Ça s’ouvre : phrases au plus" },
  { key: "openWords", label: "Ça s’ouvre : mots environ" },
  { key: "trustFromExchange", label: "Confiance au plus tôt à l’échange" },
  { key: "accountMaxSentences", label: "Récit demandé : phrases au plus" },
  { key: "accountWords", label: "Récit demandé : mots environ" },
];

/** Speech crescendo settings, in Conversation › Déroulement global. Bounds are applied when saving. */
export function SpeechPaceFields({ value, onChange }: { value: SpeechPaceSettings; onChange: (next: SpeechPaceSettings) => void }) {
  return (
    <fieldset className="space-y-2 rounded-md bg-muted/40 p-3">
      <legend className="text-sm font-medium">Ouverture progressive de la parole</legend>
      <p className="text-xs text-muted-foreground">
        Échanges comptés par personnage dans la session ; un échange ne compte que si la réponse a été entendue (si elle est coupée : au moins 2 secondes de voix). Au début, le personnage parle peu et garde ce qu’on ne lui demande pas ;
        ensuite un fil à la fois. Quand le joueur demande de raconter, de détailler ou la suite, le récit s’ouvre dès le premier échange,
        sauf hostilité : un seul moment par réplique, raconté comme vécu la veille et qui lui coûte. La fin change d’un récit à l’autre dans l’appel : il cale, puis il reste pris par un détail, puis il pose une question, et le cycle reprend ; il ne demande jamais si c’est ce que le joueur voulait savoir.
        Si le Game Master juge que le joueur brusque (limite forcée, contradiction, hostilité), le personnage revient aux limites du début.
        La longueur annoncée est une visée : la coupe en fin de phrase laisse la moitié de mots et deux phrases de marge (six pour un récit). La façon de parler reste dans les fiches.
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {FIELDS.map(({ key, label }) => (
          <label key={key} className="flex flex-col gap-1 text-xs">
            {label}
            <input
              type="number"
              inputMode="numeric"
              min={SPEECH_PACE_BOUNDS[key].min}
              max={SPEECH_PACE_BOUNDS[key].max}
              step={1}
              value={value[key] || ""}
              onChange={(event) => onChange({ ...value, [key]: Number(event.target.value) })}
              onBlur={() => onChange(normalizeSpeechPace(value))}
              className="w-24 rounded-md border bg-background p-2 text-right text-sm"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
