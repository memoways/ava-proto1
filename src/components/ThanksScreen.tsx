import { useUiText } from "@/services/locale/uiText";

const ThanksScreen = ({
  onRestart,
  newsletterRequested = false,
}: {
  onRestart: () => void;
  newsletterRequested?: boolean;
}) => {
  const uiText = useUiText();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background animate-fade-in">
      <div className="cinema-gradient absolute inset-0 pointer-events-none" />

      <div className="relative z-10 max-w-md text-center space-y-6">
        <p className="text-xs font-mono uppercase tracking-[0.3em] text-primary">
          {uiText("thanks.eyebrow")}
        </p>
        <h2 className="text-3xl font-bold text-foreground">
          {uiText("thanks.title")}
        </h2>
        <p className="text-secondary-foreground leading-relaxed">
          {uiText("thanks.text")}
        </p>
        {newsletterRequested && (
          <p className="text-sm text-foreground" role="status" data-testid="newsletter-confirm-hint">
            {uiText("thanks.newsletterHint")}
          </p>
        )}
        <button
          onClick={onRestart}
          className="mt-4 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          {uiText("thanks.restart")}
        </button>
      </div>
    </div>
  );
};

export default ThanksScreen;
