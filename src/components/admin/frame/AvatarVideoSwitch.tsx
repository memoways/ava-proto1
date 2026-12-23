import { Switch } from "@/components/ui/switch";
import type { useOutputMode } from "./useOutputMode";

export function AvatarVideoSwitch({ outputMode, changeOutputMode }: ReturnType<typeof useOutputMode>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
    <div>
      <p className="text-sm font-semibold">Vidéo des avatars — tous les personnages</p>
      <p className="max-w-2xl text-xs text-muted-foreground">
        « Voix seule » coupe la vidéo de tous les personnages et de tous les appareils, y compris ceux réglés sur
        « avatar » (Diffusion › Appareils). Enregistré immédiatement, pris en compte à l’ouverture de chaque
        nouvelle session.
      </p>
    </div>
    <div className="flex items-center gap-3">
      <span className={outputMode === "tts" ? "text-sm font-medium" : "text-sm text-muted-foreground"}>Voix seule</span>
      <Switch
        checked={outputMode === "streaming_avatar"}
        onCheckedChange={(checked) => void changeOutputMode(checked ? "streaming_avatar" : "tts")}
        aria-label="Vidéo des avatars pour tous les personnages : voix seule ou avatar vidéo"
      />
      <span className={outputMode === "streaming_avatar" ? "text-sm font-medium" : "text-sm text-muted-foreground"}>Avatar vidéo</span>
    </div>
    </div>
  );
}
