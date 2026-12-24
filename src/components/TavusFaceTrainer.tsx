import { Loader2, RefreshCw, Upload } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTavusFaceTrainer } from "@/components/admin/characters/identifiers/useTavusFaceTrainer";
import {
  canAssignTavusFace,
  charactersUsingTavusFace,
  isTavusFacePreview,
  tavusFaceStageLabel,
} from "@/services/streamingAvatar/tavusFaceAdmin";
import { formatTavusElapsed, formatTavusVideoSize } from "@/services/streamingAvatar/tavusFaceUpload";
import type { TavusCharacterOverride } from "@/services/streamingAvatar";

interface Props {
  /** Per-character overrides (to show who already uses a Face). */
  characters: Record<string, TavusCharacterOverride>;
  /** Character keys that can receive a Face, with their label (Max, Emma). */
  characterLabels: Record<string, string>;
  /** Writes `tavus.characters.<key>.faceId`; the admin still presses « Enregistrer ». */
  onAssign: (characterKey: string, faceId: string) => void;
}

/**
 * Admin block: store a training video, start the Phoenix-4.5 training on an explicit
 * confirmation (real cost and quota on the Tavus account), follow the Faces, attach one.
 */
export default function TavusFaceTrainer({ characters, characterLabels, onAssign }: Props) {
  const {
    characterKeys, targetKey, setTargetKey, targetLabel, faceName, setFaceName, setNameEdited,
    file, fileError, uploading, progress, uploadError, directSince, now, uploadedPath, uploadRef, chooseFile, startUpload, directUpload,
    videoUrl, setVideoUrl, trimmedUrl, urlCheck, bothSources, name, canTrain, confirming, setConfirming, training, trainError, startTraining,
    faces, loadingFaces, listError, polling, refreshFaces, assign,
  } = useTavusFaceTrainer({ characterLabels, onAssign });

  return (
    <section data-testid="tavus-face-trainer" className="space-y-4 rounded-md border-2 border-primary/30 p-4">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">🎬 Entraîner un nouveau personnage vidéo (Tavus)</h3>
        <p className="text-xs text-muted-foreground">
          Téléversez une vidéo du personnage : Tavus en fait un Face Phoenix-4.5 (aperçu en minutes, affinage en quelques heures), que vous attribuez ensuite à Max, Emma, Ava ou Léo.
        </p>
      </div>
      <div className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          <li>mp4 ou webm, 1080p minimum, 25 images/s minimum, 750 Mo au maximum.</li>
          <li>30 s en parlant, puis 30 s immobile, lèvres fermées, regard caméra ; visage sérieux, sans sourire.</li>
          <li>L'entraînement consomme le quota et le budget du compte Tavus : il ne part qu'après votre confirmation.</li>
        </ul>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="tavus-face-name">Nom du Face</Label>
            <Input
              id="tavus-face-name"
              value={faceName}
              maxLength={80}
              onChange={(event) => {
                setNameEdited(true);
                setFaceName(event.target.value);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>Personnage cible</Label>
            <Select value={targetKey} onValueChange={setTargetKey}>
              <SelectTrigger aria-label="Personnage cible"><SelectValue /></SelectTrigger>
              <SelectContent>
                {characterKeys.map((key) => (
                  <SelectItem key={key} value={key}>{characterLabels[key]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Le bouton « Attribuer » de la liste écrit le Face de ce personnage.</p>
          </div>
        </div>

        <div className="space-y-2 rounded-md border border-dashed p-3">
          <p className="text-sm font-medium">1. Téléverser la vidéo</p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center rounded border border-border bg-muted px-3 py-1.5 text-xs font-medium hover:bg-muted/80">
              {file ? "Changer de vidéo" : "Choisir une vidéo"}
              <input
                type="file"
                aria-label="Vidéo d'entraînement"
                accept="video/mp4,video/webm,.mp4,.webm"
                disabled={uploading}
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  event.target.value = "";
                  chooseFile(selected);
                }}
                className="hidden"
              />
            </label>
            {file && <span className="text-xs text-muted-foreground">{file.name} · {formatTavusVideoSize(file.size)}</span>}
            {file && !uploadedPath && (
              <Button size="sm" variant="outline" onClick={startUpload} disabled={uploading}>
                {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                {uploadError ? "Reprendre le téléversement" : "Téléverser"}
              </Button>
            )}
            {uploading && (
              <Button size="sm" variant="ghost" onClick={() => uploadRef.current?.abort()}>Annuler</Button>
            )}
          </div>
          {directUpload && file && (
            <div className="space-y-1" role="status">
              <div
                className="h-2 w-full animate-pulse rounded-full bg-primary/60"
                aria-label="Envoi direct en cours"
              />
              <p className="text-xs text-muted-foreground">
                Envoi direct en cours depuis {formatTavusElapsed((now - directSince!) / 1000)} : la barre ne peut pas suivre
                l'avancement ({formatTavusVideoSize(file.size)}, environ 2 minutes par 100 Mo selon la connexion). Ne fermez pas la page
                et ne relancez pas l'envoi. Le message « Vidéo téléversée » confirmera la fin.
              </p>
            </div>
          )}
          {!directUpload && (uploading || uploadedPath) && (
            <div className="space-y-1">
              <Progress value={progress} aria-label="Progression du téléversement" />
              <p className="text-xs text-muted-foreground">
                {uploadedPath ? "Vidéo stockée dans le bucket privé (aucun entraînement lancé)." : `${progress} %`}
              </p>
            </div>
          )}
          {fileError && <p className="text-xs text-destructive">{fileError}</p>}
          {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="tavus-face-url">… ou URL publique de la vidéo</Label>
          <Input
            id="tavus-face-url"
            value={videoUrl}
            placeholder="https://… (lien direct, valable au moins 24 h)"
            onChange={(event) => setVideoUrl(event.target.value)}
          />
          {urlCheck.error && <p className="text-xs text-destructive">{urlCheck.error}</p>}
          {urlCheck.warning && <p className="text-xs text-muted-foreground">{urlCheck.warning}</p>}
          {bothSources && (
            <p className="text-xs text-destructive">Une seule source : videz l'URL ou changez de vidéo.</p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">2. Lancer l'entraînement</p>
          <Button onClick={() => setConfirming(true)} disabled={!canTrain}>
            {training && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Lancer l'entraînement
          </Button>
          {trainError && <p className="text-xs text-destructive">{trainError}</p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Faces créés sur votre compte Tavus</p>
            <Button size="sm" variant="outline" onClick={refreshFaces} disabled={loadingFaces}>
              {loadingFaces ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Rafraîchir
            </Button>
          </div>
          {polling && <p className="text-xs text-muted-foreground">Suivi automatique toutes les 30 s tant qu'un entraînement est en cours.</p>}
          {listError && <p className="text-xs text-destructive">{listError}</p>}
          {!listError && !loadingFaces && faces.length === 0 && (
            <p className="text-xs text-muted-foreground">Aucun Face créé sur votre compte Tavus.</p>
          )}
          <ul className="space-y-2">
            {faces.map((face) => {
              const users = charactersUsingTavusFace(characters, face.faceId);
              return (
                <li key={face.faceId} className="space-y-2 rounded-md border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{face.name || "Sans nom"}</p>
                      <p className="break-all text-xs text-muted-foreground">
                        {face.faceId}{face.modelName ? ` · ${face.modelName}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {users.map((key) => (
                        <Badge key={key} variant="secondary">Attribué à {characterLabels[key] ?? key}</Badge>
                      ))}
                      <Button size="sm" disabled={!canAssignTavusFace(face)} onClick={() => assign(face)}>
                        Attribuer à {targetLabel}
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs">{tavusFaceStageLabel(face)}</p>
                  {face.stage === "training" && face.progressPercent !== null && (
                    <Progress value={face.progressPercent} aria-label={`Entraînement de ${face.name || face.faceId}`} />
                  )}
                  {isTavusFacePreview(face) && (
                    <p className="text-xs text-muted-foreground">
                      Aperçu filigrané : utilisable pour les essais ; le Face final remplace l'aperçu à la fin de l'affinage.
                    </p>
                  )}
                  {face.errorMessage && <p className="text-xs text-destructive">{face.errorMessage}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Lancer l'entraînement de « {name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cela crée un Face Phoenix-4.5 chez Tavus à partir de {uploadedPath && !trimmedUrl ? "la vidéo téléversée" : "l'URL indiquée"} ;
              le quota et le budget du compte Tavus sont consommés et il n'y a pas d'annulation depuis Ava.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => void startTraining()}>Lancer l'entraînement</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
