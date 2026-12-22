import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  getPrivacyPreferences,
  isInternalAnalyticsMode,
  savePrivacyPreferences,
  type PrivacyPreferences,
} from "@/services/privacyConsent";
import { useUiText } from "@/services/locale/uiText";

export default function Privacy() {
  const [preferences, setPreferences] = useState<PrivacyPreferences | null>(() => getPrivacyPreferences());
  const internalAnalyticsMode = isInternalAnalyticsMode();
  const uiText = useUiText();

  const setAnalytics = (analyticsAllowed: boolean) => {
    setPreferences(savePrivacyPreferences({
      voiceAndStorageAcknowledged: preferences?.voiceAndStorageAcknowledged === true,
      analyticsAllowed,
    }));
  };

  return (
    <main className="min-h-screen bg-background px-6 py-12 text-foreground">
      <article className="mx-auto max-w-3xl space-y-8">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{uiText("privacy.eyebrow")}</p>
          <h1 className="font-serif text-4xl">{uiText("privacy.title")}</h1>
          <p className="text-sm text-muted-foreground">{uiText("privacy.version")}</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{uiText("privacy.necessaryTitle")}</h2>
          <p>{uiText("privacy.necessaryMicrophone")}</p>
          <p>{uiText("privacy.microphoneTest")}</p>
          <p>{uiText("privacy.necessaryStorage")}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">
            {internalAnalyticsMode ? uiText("privacy.analyticsTitleInternal") : uiText("privacy.analyticsTitleOptional")}
          </h2>
          <p>
            {internalAnalyticsMode ? uiText("privacy.analyticsTextInternal") : uiText("privacy.analyticsTextOptional")}
          </p>
          {!internalAnalyticsMode ? (
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setAnalytics(true)} disabled={preferences?.analyticsAllowed === true}>
                {uiText("privacy.allowAnalytics")}
              </Button>
              <Button variant="outline" onClick={() => setAnalytics(false)} disabled={preferences?.analyticsAllowed !== true}>
                {uiText("privacy.refuseAnalytics")}
              </Button>
            </div>
          ) : null}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{uiText("privacy.newsletterTitle")}</h2>
          <p>{uiText("privacy.newsletterText")}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{uiText("privacy.rightsTitle")}</h2>
          <p>{uiText("privacy.rightsText")}</p>
        </section>

        <p className="text-sm text-muted-foreground">
          {internalAnalyticsMode ? uiText("privacy.footerInternal") : uiText("privacy.footerOptional")}
        </p>

        <Button asChild variant="secondary">
          <Link to="/">{uiText("privacy.back")}</Link>
        </Button>
      </article>
    </main>
  );
}
