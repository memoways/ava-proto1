/** PRD4 — Écran 1 : Accueil */
import { useRef, useState } from "react";
import HCaptcha from "@hcaptcha/react-hcaptcha";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { isPrivacyNoticeEnabled, type PrivacyPreferences } from "@/services/privacyConsent";
import { LOCALE_NATIVE_NAMES, type Locale } from "@/services/locale/locales";
import { useUiText } from "@/services/locale/uiText";
import { MicSetupPanel, useMicSetup } from "./MicSetupPanel";

interface Props {
  onStart: (captchaToken?: string) => Promise<boolean>;
  onStartIntent?: () => void;
  videoReady?: boolean;
  privacyPreferences: PrivacyPreferences | null;
  onPrivacyChange: (choice: Pick<PrivacyPreferences, "voiceAndStorageAcknowledged" | "analyticsAllowed">) => void;
  resumeAvailable?: boolean;
  resumeLoading?: boolean;
  onResume?: () => Promise<void>;
  /** Languages open in this environment; the selector shows only with two or more. */
  locales?: readonly Locale[];
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

const HCAPTCHA_SITE_KEY = import.meta.env.VITE_HCAPTCHA_SITE_KEY as string | undefined;
const HCAPTCHA_ENABLED = import.meta.env.VITE_GAME_SECURITY_ENABLED === "true" && Boolean(HCAPTCHA_SITE_KEY);

const WelcomeScreen = ({
  onStart,
  onStartIntent,
  videoReady = true,
  privacyPreferences,
  onPrivacyChange,
  resumeAvailable = false,
  resumeLoading = false,
  onResume,
  locales = [],
  locale,
  onLocaleChange,
}: Props) => {
  const [captchaToken, setCaptchaToken] = useState<string | undefined>();
  const [starting, setStarting] = useState(false);
  const captchaRef = useRef<HCaptcha>(null);
  const uiText = useUiText();
  const mic = useMicSetup();
  // The microphone first, then the video: until it is allowed, « Commencer » gives way to it.
  const askMic = mic.status === "ask" || mic.status === "waiting" || mic.status === "problem";
  const privacyNoticeEnabled = isPrivacyNoticeEnabled();
  const voiceAcknowledged = !privacyNoticeEnabled || privacyPreferences?.voiceAndStorageAcknowledged === true;
  const analyticsAllowed = privacyPreferences?.analyticsAllowed === true;

  const start = async () => {
    mic.release();
    setStarting(true);
    const started = await onStart(captchaToken);
    setStarting(false);
    if (!started) {
      captchaRef.current?.resetCaptcha();
      setCaptchaToken(undefined);
    }
  };
  // The video starts on the press itself: the microphone is closed just before, so that it does not change the
  // sound output of the first seconds. The layout only changes on the click, or the button would move away.
  const startIntent = () => { mic.close(); onStartIntent?.(); };
  const startDisabled = starting || resumeLoading || !videoReady || !voiceAcknowledged || Boolean(HCAPTCHA_ENABLED && !captchaToken);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-6 py-10 text-center tablet:px-10 max-sm:min-h-[100svh] max-sm:px-4 max-sm:pt-8 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[hsl(var(--fade-overlay))]" />
      <div className="relative z-10 w-full max-w-2xl tablet:max-w-3xl max-sm:flex max-sm:flex-1 max-sm:flex-col">

        <div className="space-y-8 max-sm:flex max-sm:flex-1 max-sm:flex-col max-sm:gap-6 max-sm:space-y-0">
          {/* Language first (lot M3b): a click switches every text of the screen at once. */}
          {locales.length > 1 && onLocaleChange ? (
            <div role="radiogroup" aria-label={uiText("welcome.languageLabel")} className="flex flex-wrap justify-center gap-2">
              {locales.map((option) => (
                <Button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={option === locale}
                  lang={option}
                  size="sm"
                  variant={option === locale ? "default" : "outline"}
                  onClick={() => onLocaleChange(option)}
                  className="min-w-[6.5rem] max-sm:min-h-11"
                >
                  {LOCALE_NATIVE_NAMES[option]}
                </Button>
              ))}
            </div>
          ) : null}
          <h1 className="font-serif text-5xl font-light tracking-tight text-foreground md:text-7xl max-sm:!mt-auto">
            {uiText("welcome.title")}
          </h1>
          <p className="text-lg text-muted-foreground md:text-xl">
            {uiText("welcome.tagline")}
          </p>
          <p className="mx-auto max-w-lg text-sm text-muted-foreground/80 md:text-base">
            {uiText("welcome.intro")}
          </p>
          {privacyNoticeEnabled ? (
            <div className="mx-auto max-w-xl space-y-3 rounded-lg border border-border/80 bg-card/70 p-4 text-left text-sm">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="voice-consent"
                  checked={voiceAcknowledged}
                  onCheckedChange={(checked) => onPrivacyChange({
                    voiceAndStorageAcknowledged: checked === true,
                    analyticsAllowed,
                  })}
                />
                <Label htmlFor="voice-consent" className="cursor-pointer font-normal leading-relaxed">
                  {uiText("welcome.voiceConsent")}
                </Label>
              </div>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="analytics-consent"
                  checked={analyticsAllowed}
                  onCheckedChange={(checked) => onPrivacyChange({
                    voiceAndStorageAcknowledged: voiceAcknowledged,
                    analyticsAllowed: checked === true,
                  })}
                />
                <Label htmlFor="analytics-consent" className="cursor-pointer font-normal leading-relaxed">
                  {uiText("welcome.analyticsConsent")}
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                {uiText("welcome.consentOptional")} <Link to="/confidentialite" className="underline underline-offset-2">{uiText("welcome.privacyLink")}</Link>
              </p>
            </div>
          ) : null}
          {HCAPTCHA_ENABLED && HCAPTCHA_SITE_KEY ? (
            <div className="flex justify-center">
              <HCaptcha
                ref={captchaRef}
                sitekey={HCAPTCHA_SITE_KEY}
                theme="dark"
                onVerify={setCaptchaToken}
                onExpire={() => setCaptchaToken(undefined)}
                onError={() => setCaptchaToken(undefined)}
              />
            </div>
          ) : null}
          <MicSetupPanel mic={mic} />
          {askMic ? (
            <div className="flex flex-col items-center gap-2 max-sm:!mt-auto">
              <Button
                size="lg"
                onClick={mic.start}
                disabled={!voiceAcknowledged || starting || mic.status === "waiting"}
                className="min-w-[200px] max-sm:min-h-12 max-sm:w-full"
              >
                {uiText("micSetup.allow")}
              </Button>
              <Button
                variant="link"
                onPointerDown={startIntent}
                onTouchStart={startIntent}
                onClick={start}
                disabled={startDisabled}
                className="min-h-11 text-muted-foreground"
              >
                {uiText("micSetup.skip")}
              </Button>
            </div>
          ) : (
          <Button
            size="lg"
            onPointerDown={startIntent}
            onTouchStart={startIntent}
            onClick={start}
            disabled={startDisabled}
            className="mt-6 min-w-[200px] bg-primary text-primary-foreground hover:bg-primary/90 max-sm:!mt-auto max-sm:min-h-12 max-sm:w-full"
          >
            {resumeLoading
              ? uiText("welcome.searchingCall")
              : !videoReady
              ? uiText("welcome.preparing")
              : starting
                ? uiText("welcome.starting")
                : HCAPTCHA_ENABLED && !captchaToken
                  ? uiText("welcome.verifying")
                : uiText("welcome.start")}
          </Button>
          )}
          {resumeAvailable && onResume ? (
            <Button
              size="lg"
              variant="outline"
              onClick={async () => {
                mic.release();
                setStarting(true);
                await onResume().finally(() => setStarting(false));
              }}
              disabled={starting || resumeLoading || !voiceAcknowledged}
              className="min-w-[200px] max-sm:min-h-12 max-sm:w-full"
            >
              {resumeLoading ? uiText("welcome.resumeSearching") : uiText("welcome.resume")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default WelcomeScreen;
