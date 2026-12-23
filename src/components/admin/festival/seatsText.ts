/** Words of « Places simultanées », the same in the current admin and in the new one. */
export const SEAT_REASONS: Record<string, string> = {
  station: "vidéo sur station",
  not_station: "vidéo demandée hors station, passée en voix",
  video_full: "station sans place vidéo, passée en voix",
  voice: "voix",
  voice_everywhere: "voix partout, passée en voix",
  video_daily_cap: "plafond vidéo du jour, passée en voix",
  budget_reached: "enveloppe atteinte, passée en voix",
  voice_full: "refusés : complet",
};

export type SeatNumberKey = "videoMax" | "voiceMax" | "leaseSeconds" | "stationStartsPer10Min";

export const SEAT_FIELDS: Array<{ key: SeatNumberKey; label: string; help: string }> = [
  { key: "videoMax", label: "Places vidéo", help: "Conversations vidéo en même temps (stations)." },
  { key: "voiceMax", label: "Places voix", help: "Conversations voix en même temps (tous les autres)." },
  { key: "leaseSeconds", label: "Libération après (s)", help: "Onglet fermé ou réseau coupé : la place se libère après ce délai sans nouvelle." },
  { key: "stationStartsPer10Min", label: "Démarrages vidéo par station / 10 min", help: "Les autres navigateurs gardent 3." },
];
