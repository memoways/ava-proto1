import type { ReactNode } from "react";

/** Same look as `Fold`, whose note is a plain text: here the answer beside the name is a coloured tag. */
export function EnvironmentFold({ title, answer, children }: { title: string; answer: ReactNode; children: ReactNode }) {
  return (
    <details className="adm2-fold">
      <summary>
        <span className="adm2-fold-mark" aria-hidden>›</span>
        <span className="adm2-fold-name">{title}</span>
        <span className="adm2-fold-count adm2-with-tip">{answer}</span>
      </summary>
      {children}
    </details>
  );
}
