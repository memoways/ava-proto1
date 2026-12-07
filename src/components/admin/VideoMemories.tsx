import type { MemoryTexts } from "@/services/memoryTexts";

/** « max:J-1.11 » → « Max J-1.11 ». */
function refLabel(ref: string): string {
  const [name, id] = ref.split(":");
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${id ?? ""}`.trim();
}

function MemoryRef({ reference, texts }: { reference: string; texts: MemoryTexts }) {
  const fragments = texts.status === "ready" ? texts.byRef.get(reference) : undefined;
  if (!fragments?.length) {
    return (
      <li data-testid="video-memory">
        <span className="font-mono font-medium">{refLabel(reference)}</span>
        {texts.status === "loading" && <span className="text-muted-foreground"> · lecture du texte…</span>}
        {texts.status === "ready" && (
          <span className="text-destructive" data-testid="video-memory-missing">
            {" "}· aucun texte indexé pour cette référence : vérifier « Timeline » et la page du personnage, puis relancer « Sync RAG ».
          </span>
        )}
      </li>
    );
  }
  return (
    <li data-testid="video-memory">
      <details>
        <summary className="cursor-pointer">
          <span className="font-mono font-medium">{refLabel(reference)}</span>
          <span className="text-muted-foreground"> · {fragments[0].title}{fragments.length > 1 ? ` · ${fragments.length} fragments` : ""}</span>
        </summary>
        <div className="mt-1 max-h-72 space-y-2 overflow-y-auto border-l-2 pl-3" data-testid="video-memory-text">
          {fragments.map((fragment, index) => (
            <div key={index}>
              {fragments.length > 1 && <p className="font-medium">Fragment {index + 1}/{fragments.length} · {fragment.title}</p>}
              {fragment.period && <p className="italic text-muted-foreground">{fragment.period}</p>}
              <p className="whitespace-pre-line text-muted-foreground">{fragment.body || "Titre sans texte."}</p>
            </div>
          ))}
        </div>
      </details>
    </li>
  );
}

/** Souvenirs a video shows (Notion « Timeline »), each unfolding its indexed text. */
export function VideoMemories({ refs, texts }: { refs: readonly string[]; texts: MemoryTexts }) {
  return (
    <div className="space-y-1 border-t pt-3 text-xs" data-testid="video-memories">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Souvenirs</p>
      {refs.length === 0 ? (
        <p className="text-muted-foreground">Aucun souvenir relié : « Timeline » est vide ou illisible dans Notion.</p>
      ) : (
        <>
          {texts.status === "unreadable" && (
            <p className="text-destructive" data-testid="video-memories-unreadable">Lecture des textes impossible : {texts.message}</p>
          )}
          {texts.status === "empty" && (
            <p className="text-destructive" data-testid="video-memories-unreadable">
              Aucun texte de souvenir lisible : droits d'accès insuffisants ou index vide, l'écran ne peut pas les distinguer.
            </p>
          )}
          <ul className="space-y-1">
            {refs.map((reference) => <MemoryRef key={reference} reference={reference} texts={texts} />)}
          </ul>
        </>
      )}
    </div>
  );
}
