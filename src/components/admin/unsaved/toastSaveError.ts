import { toast } from "sonner";

/** One wording for a failed save; the draft stays on screen. */
export function toastSaveError(error: unknown): false {
  const message = error instanceof Error
    ? error.message
    : (error as { message?: string } | null)?.message ?? String(error);
  // Sent and accepted, only not read back as sent: saying that nothing was saved would be false.
  const sent = (error as Error | null)?.name === "SavedNotReread" || message.startsWith("Relecture différente");
  toast.error(sent ? message : `Rien n’a été enregistré : ${message}`);
  return false;
}
