import { toast } from "sonner";

export async function copyDiagnostic(diagnostic: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(diagnostic);
    toast.success("Texte de diagnostic copié");
  } catch {
    toast.error("Copie impossible dans ce navigateur");
  }
}
