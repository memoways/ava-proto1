interface Step { title: string; detail: string; open: boolean }

/** The four steps of a bench: where we are, what was chosen, and the way back. */
export function TrialSteps({ label, steps, step, onStep }: { label: string; steps: readonly Step[]; step: number; onStep: (step: number) => void }) {
  return (
    <div className="adm2-steps" role="group" aria-label={label}>
      {steps.map(({ title, detail, open }, index) => (
        <button key={title} type="button" className="adm2-block" aria-pressed={step === index + 1} disabled={!open && step !== index + 1} onClick={() => onStep(index + 1)}>
          <b>{index + 1}. {title}</b><small>{detail}</small>
        </button>
      ))}
    </div>
  );
}
