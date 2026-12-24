import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getTavusFaceStatus, listTavusFaces, trainTavusFace, type TavusFace } from "@/services/streamingAvatar/api";
import { TAVUS_FACE_POLL_MS, hasTavusFaceInProgress, mergeTavusFace } from "@/services/streamingAvatar/tavusFaceAdmin";
import {
  buildTavusTrainingObjectPath,
  checkTavusTrainingFile,
  checkTavusVideoUrl,
  defaultTavusFaceName,
  describeTavusUploadError,
  uploadTavusTrainingVideo,
  type TavusUploadHandle,
} from "@/services/streamingAvatar/tavusFaceUpload";

interface Options {
  /** Character keys that can receive a Face, with their label (Max, Emma). */
  characterLabels: Record<string, string>;
  /** Writes `tavus.characters.<key>.faceId`; the admin still presses « Enregistrer ». */
  onAssign: (characterKey: string, faceId: string) => void;
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Training video, training at Tavus and list of the Faces, shared by the two admins.
 * `startTraining` costs money and cannot be cancelled: each screen asks before it calls it.
 */
export function useTavusFaceTrainer({ characterLabels, onAssign }: Options) {
  const characterKeys = Object.keys(characterLabels);
  const [targetKey, setTargetKey] = useState(characterKeys[0] ?? "max");
  const targetLabel = characterLabels[targetKey] ?? targetKey;

  const [faceName, setFaceName] = useState(() => defaultTavusFaceName(targetLabel));
  const [nameEdited, setNameEdited] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // Direct (non-resumable) upload: it reports no progress, so the bar cannot follow it.
  const [directSince, setDirectSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [training, setTraining] = useState(false);
  const [trainError, setTrainError] = useState<string | null>(null);

  const [faces, setFaces] = useState<TavusFace[]>([]);
  const [loadingFaces, setLoadingFaces] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const uploadRef = useRef<TavusUploadHandle | null>(null);
  // Same file keeps the same object path, so a failed transfer resumes instead of restarting.
  const pendingPathRef = useRef<string | null>(null);
  const loadedRef = useRef(false);
  const facesRef = useRef<TavusFace[]>([]);
  facesRef.current = faces;

  useEffect(() => () => uploadRef.current?.abort(), []);

  // Elapsed-time tick while the direct upload runs, so the admin sees it is still alive.
  useEffect(() => {
    if (directSince === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [directSince]);

  // The suggested name follows the target character until the admin types their own.
  useEffect(() => {
    if (!nameEdited) setFaceName(defaultTavusFaceName(targetLabel));
  }, [nameEdited, targetLabel]);

  const refreshFaces = useCallback(async () => {
    setLoadingFaces(true);
    setListError(null);
    try {
      setFaces(await listTavusFaces());
    } catch (error) {
      setListError(errorText(error));
    } finally {
      setLoadingFaces(false);
    }
  }, []);

  useEffect(() => {
    if (!loadedRef.current) {
      loadedRef.current = true;
      void refreshFaces();
    }
  }, [refreshFaces]);

  // Polling every 30 s, only while a Face is still training.
  const polling = hasTavusFaceInProgress(faces);
  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      for (const face of facesRef.current.filter((entry) => entry.status === "started")) {
        void getTavusFaceStatus(face.faceId)
          .then((fresh) => setFaces((current) => mergeTavusFace(current, { ...face, ...fresh })))
          .catch(() => {});
      }
    }, TAVUS_FACE_POLL_MS);
    return () => window.clearInterval(timer);
  }, [polling]);

  const chooseFile = (selected: File | null) => {
    uploadRef.current?.abort();
    pendingPathRef.current = null;
    setUploadedPath(null);
    setUploadError(null);
    setProgress(0);
    setUploading(false);
    setDirectSince(null);
    if (!selected) {
      setFile(null);
      setFileError(null);
      return;
    }
    const check = checkTavusTrainingFile(selected);
    setFile(check.ok ? selected : null);
    setFileError(check.ok ? null : check.message ?? "Fichier refusé.");
  };

  const startUpload = async () => {
    if (!file) return;
    pendingPathRef.current ??= buildTavusTrainingObjectPath(targetKey, file);
    setUploading(true);
    setUploadError(null);
    setDirectSince(null);
    setProgress(0);
    const handle = uploadTavusTrainingVideo(file, pendingPathRef.current, {
      onProgress: setProgress,
      onFallback: () => {
        const started = Date.now();
        setNow(started);
        setDirectSince(started);
      },
    });
    uploadRef.current = handle;
    try {
      setUploadedPath(await handle.done);
      setProgress(100);
      toast.success("Vidéo téléversée. Aucun entraînement n'est lancé tant que vous ne le confirmez pas.");
    } catch (error) {
      setUploadError(describeTavusUploadError(error));
    } finally {
      setUploading(false);
      setDirectSince(null);
    }
  };

  const trimmedUrl = videoUrl.trim();
  const urlCheck = checkTavusVideoUrl(trimmedUrl);
  const urlInvalid = Boolean(urlCheck.error);
  const directUpload = uploading && directSince !== null;
  const bothSources = Boolean(uploadedPath) && trimmedUrl !== "";
  const name = faceName.trim();
  const canTrain = name !== "" && !training && !uploading && !bothSources && !urlInvalid && (Boolean(uploadedPath) || trimmedUrl !== "");

  const startTraining = async () => {
    setConfirming(false);
    setTraining(true);
    setTrainError(null);
    try {
      const face = await trainTavusFace(
        uploadedPath && !trimmedUrl
          ? { faceName: name, storagePath: uploadedPath }
          : { faceName: name, videoUrl: trimmedUrl },
      );
      setFaces((current) => mergeTavusFace(current, face));
      toast.success(`Entraînement lancé : « ${face.name || name} ». Aperçu en quelques minutes.`);
      setUploadedPath(null);
      setFile(null);
      setVideoUrl("");
      setProgress(0);
      pendingPathRef.current = null;
    } catch (error) {
      setTrainError(errorText(error));
    } finally {
      setTraining(false);
    }
  };

  const assign = (face: TavusFace) => {
    onAssign(targetKey, face.faceId);
    toast.success(`Face attribué à ${targetLabel} (Face ID ${face.faceId}). Cliquez sur « Enregistrer » pour le garder.`);
  };

  return {
    characterKeys, targetKey, setTargetKey, targetLabel, faceName, setFaceName, setNameEdited,
    file, fileError, uploading, progress, uploadError, directSince, now, uploadedPath, uploadRef, chooseFile, startUpload, directUpload,
    videoUrl, setVideoUrl, trimmedUrl, urlCheck, bothSources, name, canTrain, confirming, setConfirming, training, trainError, startTraining,
    faces, loadingFaces, listError, polling, refreshFaces, assign,
  };
}
