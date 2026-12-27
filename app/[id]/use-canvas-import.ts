"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent as ReactChangeEvent,
  type RefObject,
} from "react";

import {
  detectMediaPlatform,
  refuseAppsMessage,
} from "../../lib/media/platforms";
import {
  getCanvasImageErrorMessage,
  isProjectId,
  parseCanvasHttpsUrl,
  type CanvasImportJob,
  type CanvasImportJobInput,
} from "./canvas-media";

type UseCanvasImportOptions = {
  projectId: string | null;
  canvasImagesLoadedRef: RefObject<boolean>;
  isSavingCanvasImagePosition: boolean;
  isSavingImageName: boolean;
  applyingCanvasHistoryRef: RefObject<boolean>;
  getCanvasCenterPosition: () => { x: number; y: number } | null;
  processCanvasFileUpload: (
    files: File[],
    basePosition: { x: number; y: number },
  ) => Promise<void>;
  processCanvasImageFromUrl: (
    value: string,
    basePosition: { x: number; y: number },
  ) => Promise<void>;
  setCanvasError: (error: string | null) => void;
  setCanvasDuplicateWarning: (warning: string | null) => void;
};

export function useCanvasImport({
  projectId,
  canvasImagesLoadedRef,
  isSavingCanvasImagePosition,
  isSavingImageName,
  applyingCanvasHistoryRef,
  getCanvasCenterPosition,
  processCanvasFileUpload,
  processCanvasImageFromUrl,
  setCanvasError,
  setCanvasDuplicateWarning,
}: UseCanvasImportOptions) {
  const [canvasImportJobs, setCanvasImportJobs] = useState<CanvasImportJob[]>(
    [],
  );
  const [activeCanvasImport, setActiveCanvasImport] =
    useState<CanvasImportJob | null>(null);
  const [isImportQueueOpen, setIsImportQueueOpen] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isImportingLink, setIsImportingLink] = useState(false);
  const canvasImportQueueRef = useRef<CanvasImportJob[]>([]);
  const canvasImportWorkerRef = useRef(false);
  const canvasImportJobIdRef = useRef(0);
  const canvasImportUnmountedRef = useRef(false);

  const importQueueCount =
    canvasImportJobs.filter((job) => job.status === "queued").length +
    Number(Boolean(activeCanvasImport));

  function updateCanvasImportJobs(
    update: (jobs: CanvasImportJob[]) => CanvasImportJob[],
  ) {
    setCanvasImportJobs(update);
  }

  async function processCanvasImportQueue() {
    if (canvasImportWorkerRef.current) return;
    canvasImportWorkerRef.current = true;

    try {
      while (
        !canvasImportUnmountedRef.current &&
        canvasImportQueueRef.current.length > 0
      ) {
        const [job, ...remaining] = canvasImportQueueRef.current;
        canvasImportQueueRef.current = remaining;
        updateCanvasImportJobs((current) =>
          current.filter((queuedJob) => queuedJob.id !== job.id),
        );
        setActiveCanvasImport(job);
        setCanvasError(null);
        setCanvasDuplicateWarning(null);
        if (job.kind === "files") {
          setIsUploadingImages(true);
        } else {
          setIsImportingLink(true);
        }

        try {
          if (job.kind === "files") {
            await processCanvasFileUpload(job.files, job.position);
          } else {
            await processCanvasImageFromUrl(job.url, job.position);
          }
        } catch (error) {
          const message = getCanvasImageErrorMessage(error);
          console.error(`Could not process canvas import "${job.label}":`, error);
          setCanvasError(message);
          updateCanvasImportJobs((current) => [
            ...current,
            { ...job, status: "failed", error: message },
          ]);
        } finally {
          setIsUploadingImages(false);
          setIsImportingLink(false);
          setActiveCanvasImport(null);
        }
      }
    } finally {
      canvasImportWorkerRef.current = false;
    }
  }

  function enqueueCanvasImport(job: CanvasImportJobInput) {
    const queuedJob: CanvasImportJob = {
      ...job,
      id: ++canvasImportJobIdRef.current,
      status: "queued",
    };
    canvasImportQueueRef.current = [
      ...canvasImportQueueRef.current,
      queuedJob,
    ];
    updateCanvasImportJobs((current) => [...current, queuedJob]);
    void processCanvasImportQueue();
  }

  function enqueueCanvasFiles(
    files: File[],
    dropPosition?: { x: number; y: number },
  ) {
    if (files.length === 0) return;
    if (!isProjectId(projectId)) {
      setCanvasError("Open a saved project before uploading images.");
      return;
    }
    if (!canvasImagesLoadedRef.current) {
      setCanvasError("Wait for the canvas media to finish loading.");
      return;
    }
    if (
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      applyingCanvasHistoryRef.current
    ) {
      setCanvasError("Wait for the current canvas change to finish.");
      return;
    }

    const position = dropPosition ??
      getCanvasCenterPosition() ?? { x: 0, y: 0 };
    const label =
      files.length === 1 ? files[0].name : `${files.length} files`;
    enqueueCanvasImport({
      kind: "files",
      label,
      files,
      position,
    });
  }

  function enqueueCanvasUrlImport(
    value: string,
    dropPosition?: { x: number; y: number },
  ) {
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before importing image links.");
    }
    if (!canvasImagesLoadedRef.current) {
      throw new Error("Wait for the canvas media to finish loading.");
    }
    if (
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      applyingCanvasHistoryRef.current
    ) {
      throw new Error("Wait for the current canvas change to finish.");
    }

    const url = parseCanvasHttpsUrl(value);
    const platform = detectMediaPlatform(url);
    if (platform.refusesApps) {
      throw new Error(refuseAppsMessage(platform));
    }

    const position = dropPosition ??
      getCanvasCenterPosition() ?? { x: 0, y: 0 };
    enqueueCanvasImport({
      kind: "url",
      label: new URL(url.href).hostname,
      url: url.href,
      position,
    });
  }

  function removeCanvasImport(jobId: number) {
    canvasImportQueueRef.current = canvasImportQueueRef.current.filter(
      (job) => job.id !== jobId,
    );
    updateCanvasImportJobs((current) =>
      current.filter((job) => job.id !== jobId),
    );
  }

  function retryCanvasImport(jobId: number) {
    const failedJob = canvasImportJobs.find(
      (job) => job.id === jobId && job.status === "failed",
    );
    if (!failedJob) return;

    const queuedJob: CanvasImportJob = {
      ...failedJob,
      status: "queued",
      error: undefined,
    };
    canvasImportQueueRef.current = [
      ...canvasImportQueueRef.current,
      queuedJob,
    ];
    updateCanvasImportJobs((current) =>
      current.map((job) => (job.id === jobId ? queuedJob : job)),
    );
    void processCanvasImportQueue();
  }

  useEffect(() => {
    canvasImportUnmountedRef.current = false;
    return () => {
      canvasImportUnmountedRef.current = true;
      canvasImportQueueRef.current = [];
    };
  }, []);

  function handleImageInputChange(event: ReactChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    enqueueCanvasFiles(files);
  }

  return {
    canvasImportJobs,
    activeCanvasImport,
    isImportQueueOpen,
    setIsImportQueueOpen,
    importQueueCount,
    isUploadingImages,
    isImportingLink,
    enqueueCanvasFiles,
    enqueueCanvasUrlImport,
    removeCanvasImport,
    retryCanvasImport,
    handleImageInputChange,
  };
}
