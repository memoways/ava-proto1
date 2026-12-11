import { useSearchParams } from "react-router-dom";
import { UnsavedChangesProvider } from "@/components/admin/unsaved/UnsavedChanges";
import CharacterRuntimeSettingsTab from "@/components/CharacterRuntimeSettingsTab";
import SpeechIntentWorkshop from "@/components/SpeechIntentWorkshop";
import SpeechPacingPanel from "@/components/SpeechPacingPanel";
import TTSConfigTab from "@/components/TTSConfigTab";
import { setActiveEnvironment } from "@/services/environmentContext";

// A sandbox, so that the workshop (hidden in production) is shown.
setActiveEnvironment("sandbox-ulrich");

/**
 * Local look at Réglages personnages, Atelier de parole and Voix outside the admin session
 * (`?screen=characters|workshop|voice`). It reads whatever the network answers: the capture
 * script serves fixtures and records every write.
 */
export default function CharacterVoicePreview() {
  const [params] = useSearchParams();
  const screen = params.get("screen") ?? "characters";
  return (
    <main className="min-h-screen bg-background p-6 text-foreground lg:p-10">
      <div className="mx-auto max-w-[1800px]">
        <UnsavedChangesProvider>
          {screen === "voice" ? <TTSConfigTab />
            : screen === "workshop" ? <><SpeechPacingPanel /><SpeechIntentWorkshop /></>
            : <CharacterRuntimeSettingsTab />}
        </UnsavedChangesProvider>
      </div>
    </main>
  );
}
