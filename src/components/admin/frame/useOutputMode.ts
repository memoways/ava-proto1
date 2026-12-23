import { useEffect, useState } from "react";
import { toast } from "sonner";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  getOutputSettings,
  loadOutputSettingsFromDB,
  saveOutputSettingsToDB,
  type OutputMode,
} from "@/services/streamingAvatar";

/** The « voice only » switch of every character and device. */
export function useOutputMode() {
  const [outputMode, setOutputMode] = useState<OutputMode>(() => getOutputSettings().mode);

  useEffect(() => {
    void loadOutputSettingsFromDB().then((settings) => setOutputMode(settings.mode));
  }, []);

  const changeOutputMode = async (mode: OutputMode) => {
    const previous = outputMode;
    setOutputMode(mode);
    try {
      await saveOutputSettingsToDB({ mode });
      toast.success(mode === "tts" ? "Voix seule : vidéo coupée pour tous les personnages" : "Avatar vidéo activé");
    } catch (error) {
      setOutputMode(previous);
      toastSaveError(error);
    }
  };

  return { outputMode, changeOutputMode };
}
