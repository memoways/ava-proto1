import { useSearchParams } from "react-router-dom";
import VideoTriggersEditor from "@/components/VideoTriggersEditor";

/**
 * Local look at Cinématiques / Extraits outside the admin session (`?scope=extracts`).
 * It reads whatever the network answers: the capture script serves fixtures and records every write.
 */
export default function VideoTriggersPreview() {
  const [params] = useSearchParams();
  return (
    <main className="min-h-screen bg-background p-6 text-foreground lg:p-10">
      <div className="mx-auto max-w-[1800px]">
        <VideoTriggersEditor scope={params.get("scope") === "extracts" ? "extracts" : "cinematics"} />
      </div>
    </main>
  );
}
