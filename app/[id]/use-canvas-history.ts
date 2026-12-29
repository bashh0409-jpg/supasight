"use client";

import { hasCanvasAppearanceChanged } from "@/lib/canvas-appearance";

import { hasCanvasAutoLayoutItemChanged } from "@/lib/canvas-auto-layout";

import type { Dispatch, RefObject, SetStateAction } from "react";

import { hasCanvasLayerTransformChanged } from "@/lib/canvas-layout";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import {
  toCanvasImageRow,
  type CanvasAgentPreview,
  type CanvasHistoryEntry,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
  type CanvasState,
  hasCanvasLayerLockChanged,
} from "./canvas-model";
import {
  CANVAS_IMAGE_BUCKET,
  CANVAS_IMAGE_URL_TTL,
  CANVAS_MEDIA_PARALLEL_TRANSFERS,
  ensureCanvasImageSourceFile,
  getCanvasImageErrorMessage,
  getCanvasMediaUploads,
  isProjectId,
  retainCanvasCheckpointImageFiles,
  MAX_CANVAS_HISTORY,
  removeCanvasMediaObjects,
  settleWithConcurrency,
  uploadCanvasMediaToR2,
  type StoredCanvasMedia,
} from "./canvas-media";

type UseCanvasHistoryOptions = {
  projectId: string | null;
  canvasStateRef: RefObject<CanvasState>;
  canvasImagesRef: RefObject<CanvasImage[]>;
  canvasItemOrderRef: RefObject<string[]>;
  undoHistoryRef: RefObject<CanvasHistoryEntry[]>;
  redoHistoryRef: RefObject<CanvasHistoryEntry[]>;
  applyingCanvasHistoryRef: RefObject<boolean>;
  deletingCanvasImageIdsRef: RefObject<Set<string>>;
  agentCanvasPreviewRef: RefObject<CanvasAgentPreview | null>;
  agentCanvasCheckpointsRef: RefObject<
    Map<string, { projectId: string | null; snapshot: CanvasSnapshot }>
  >;
  isUploadingImages: boolean;
  isImportingLink: boolean;
  isSavingImageName: boolean;
  isSavingCanvasImagePosition: boolean;
  pendingCanvasImageDeletes: number;
  setCanvasShapes: Dispatch<SetStateAction<CanvasShape[]>>;
  setCanvasImagesState: Dispatch<SetStateAction<CanvasImage[]>>;
  setCanvasItemOrderState: Dispatch<SetStateAction<string[]>>;
  setImageDetails: Dispatch<SetStateAction<CanvasImage | null>>;
  setSelectedCanvasItem: Dispatch<SetStateAction<string | null>>;
  setCanUndoCanvasAction: Dispatch<SetStateAction<boolean>>;
  setCanRedoCanvasAction: Dispatch<SetStateAction<boolean>>;
  setIsApplyingCanvasHistory: Dispatch<SetStateAction<boolean>>;
  setCanvasError: Dispatch<SetStateAction<string | null>>;
  updateCanvasShapes: (update: (shapes: CanvasShape[]) => CanvasShape[]) => void;
  setCanvasImages: (
    update: CanvasImage[] | ((images: CanvasImage[]) => CanvasImage[]),
  ) => void;
  updateCanvasItemOrder: (itemOrder: string[]) => void;
  removeIncompleteCanvasMedia: (
    projectId: string,
    objects: StoredCanvasMedia[],
  ) => Promise<void>;
};

export function useCanvasHistory({
  projectId,
  canvasStateRef,
  canvasImagesRef,
  canvasItemOrderRef,
  undoHistoryRef,
  redoHistoryRef,
  applyingCanvasHistoryRef,
  deletingCanvasImageIdsRef,
  agentCanvasPreviewRef,
  agentCanvasCheckpointsRef,
  isUploadingImages,
  isImportingLink,
  isSavingImageName,
  isSavingCanvasImagePosition,
  pendingCanvasImageDeletes,
  setCanvasShapes,
  setCanvasImagesState,
  setCanvasItemOrderState,
  setImageDetails,
  setSelectedCanvasItem,
  setCanUndoCanvasAction,
  setCanRedoCanvasAction,
  setIsApplyingCanvasHistory,
  setCanvasError,
  updateCanvasShapes,
  setCanvasImages,
  updateCanvasItemOrder,
  removeIncompleteCanvasMedia,
}: UseCanvasHistoryOptions) {
  function getCanvasSnapshot(): CanvasSnapshot {
    return {
      shapes: canvasStateRef.current.shapes.map((shape) => ({ ...shape })),
      images: canvasImagesRef.current.map((image) => ({ ...image })),
      itemOrder: [...canvasItemOrderRef.current],
    };
  }

  function applyCanvasSnapshotToMemory(snapshot: CanvasSnapshot) {
    canvasStateRef.current = {
      ...canvasStateRef.current,
      shapes: snapshot.shapes,
      itemOrder: snapshot.itemOrder,
    };
    setCanvasShapes(snapshot.shapes);
    canvasImagesRef.current = snapshot.images;
    setCanvasImagesState(snapshot.images);
    canvasItemOrderRef.current = snapshot.itemOrder;
    setCanvasItemOrderState(snapshot.itemOrder);
    setImageDetails((current) =>
      current
        ? (snapshot.images.find((image) => image.id === current.id) ?? null)
        : null,
    );
    setSelectedCanvasItem((selected) => {
      if (!selected) return selected;
      const [kind, id] = selected.split(":");
      const exists =
        kind === "shape"
          ? snapshot.shapes.some((shape) => String(shape.id) === id)
          : kind === "image" && snapshot.images.some((image) => image.id === id);
      return exists ? selected : null;
    });
  }

  function updateCanvasHistoryAvailability() {
    setCanUndoCanvasAction(undoHistoryRef.current.length > 0);
    setCanRedoCanvasAction(redoHistoryRef.current.length > 0);
  }

  function recordCanvasHistory(before: CanvasSnapshot, after: CanvasSnapshot) {
    if (applyingCanvasHistoryRef.current) return;

    undoHistoryRef.current.push({ before, after });
    if (undoHistoryRef.current.length > MAX_CANVAS_HISTORY) {
      undoHistoryRef.current.shift();
    }
    redoHistoryRef.current = [];
    updateCanvasHistoryAvailability();
  }

  function restoreImageInCanvasSnapshot(
    snapshot: CanvasSnapshot,
    image: CanvasImage,
    imageIndex: number,
  ) {
    if (snapshot.images.some((canvasImage) => canvasImage.id === image.id)) {
      return snapshot;
    }

    const images = [...snapshot.images];
    images.splice(Math.max(0, Math.min(imageIndex, images.length)), 0, image);
    return { ...snapshot, images };
  }

  async function restoreCanvasSnapshot(
    snapshot: CanvasSnapshot,
    transientImageIds: ReadonlySet<string> = new Set(),
  ) {
    const currentImages = canvasImagesRef.current;
    const targetImages = snapshot.images;
    const imagesChanged =
      currentImages.length !== targetImages.length ||
      currentImages.some((image) => {
        const target = targetImages.find(
          (targetImage) => targetImage.id === image.id,
        );
        return (
          !target ||
          target.fileName !== image.fileName ||
          target.x !== image.x ||
          target.y !== image.y ||
          target.width !== image.width ||
          target.height !== image.height ||
          target.aspectLocked !== image.aspectLocked ||
          (hasCanvasLayerTransformChanged(target, image) || hasCanvasAutoLayoutItemChanged(target, image) || hasCanvasLayerLockChanged(target, image) || hasCanvasAppearanceChanged(target, image))
        );
      });

    if (imagesChanged && !isProjectId(projectId)) {
      throw new Error("Open a saved project before changing image history.");
    }

    const currentById = new Map(currentImages.map((image) => [image.id, image]));
    const targetIds = new Set(targetImages.map((image) => image.id));
    const restoredTargets = targetImages.filter(
      (target) => !currentById.has(target.id),
    );
    const updatedTargets = targetImages.filter((target) => {
      const current = currentById.get(target.id);
      return (
        current &&
        (target.fileName !== current.fileName ||
          target.x !== current.x ||
          target.y !== current.y ||
          target.width !== current.width ||
          target.height !== current.height ||
          target.aspectLocked !== current.aspectLocked ||
          (hasCanvasLayerTransformChanged(target, current) || hasCanvasAutoLayoutItemChanged(target, current) || hasCanvasLayerLockChanged(target, current) || hasCanvasAppearanceChanged(target, current)))
      );
    });
    const removedImages = currentImages.filter(
      (image) => !targetIds.has(image.id),
    );
    const signedUrls = new Map<string, string>();

    if (
      imagesChanged &&
      isProjectId(projectId) &&
      agentCanvasCheckpointsRef.current.size > 0
    ) {
      const retainedImages = await Promise.all(
        removedImages.map(async (image) => {
          if (!image.storagePath) return image;
          try {
            return {
              ...image,
              sourceFile: await ensureCanvasImageSourceFile(
                image,
                projectId,
                "Could not keep a copy for checkpoint restore.",
              ),
            };
          } catch {
            return image;
          }
        }),
      );
      retainCanvasCheckpointImageFiles(
        agentCanvasCheckpointsRef.current,
        retainedImages,
      );
    }

    if (imagesChanged && isProjectId(projectId)) {
      const filesToRestore = restoredTargets.filter(
        (target) => target.storagePath,
      );
      for (const target of filesToRestore) {
        if (!target.sourceFile || !target.mimeType) {
          throw new Error(
            "The image file is unavailable for restoring this change.",
          );
        }
      }

      // Put the files back first, then apply every row change in one
      // transaction. If that fails, the restored files are deleted again.
      const uploadedObjects: StoredCanvasMedia[] = [];
      try {
        const r2Targets = filesToRestore.filter(
          (target) => target.storageProvider === "r2",
        );
        if (r2Targets.length > 0) {
          const uploads = await getCanvasMediaUploads(
            projectId,
            r2Targets.map((target) => ({
              file: target.sourceFile as File,
              storagePath: target.storagePath as string,
            })),
          );
          uploadedObjects.push(
            ...uploads.map((upload) => ({
              storagePath: upload.storagePath,
              storageProvider: "r2" as const,
            })),
          );
          const transfers = await settleWithConcurrency(
            uploads.map((upload, index) => ({ upload, target: r2Targets[index] })),
            CANVAS_MEDIA_PARALLEL_TRANSFERS,
            ({ upload, target }) =>
              uploadCanvasMediaToR2(target.sourceFile as File, upload.uploadUrl),
          );
          const failedTransfer = transfers.find(
            (result) => result.status === "rejected",
          );
          if (failedTransfer?.status === "rejected") throw failedTransfer.reason;
          for (const upload of uploads) {
            signedUrls.set(upload.storagePath, upload.signedUrl);
          }
        }

        const supabaseTargets = filesToRestore.filter(
          (target) => target.storageProvider === "supabase",
        );
        if (supabaseTargets.length > 0) {
          const bucket =
            createBrowserSupabaseClient().storage.from(CANVAS_IMAGE_BUCKET);
          for (const target of supabaseTargets) {
            const storagePath = target.storagePath as string;
            uploadedObjects.push({ storagePath, storageProvider: "supabase" });
            const { error: uploadError } = await bucket.upload(
              storagePath,
              target.sourceFile as File,
              { contentType: target.mimeType as string, upsert: true },
            );
            if (uploadError) throw uploadError;
          }
          const { data: signed, error: signedUrlError } =
            await bucket.createSignedUrls(
              supabaseTargets.map((target) => target.storagePath as string),
              CANVAS_IMAGE_URL_TTL,
            );
          if (signedUrlError) throw signedUrlError;
          for (const entry of signed ?? []) {
            if (entry.path && entry.signedUrl) {
              signedUrls.set(entry.path, entry.signedUrl);
            }
          }
        }

        const { error } = await createBrowserSupabaseClient().rpc(
          "apply_canvas_image_changes",
          {
            target_project_id: projectId,
            upsert_images: [...restoredTargets, ...updatedTargets].map(
              toCanvasImageRow,
            ),
            delete_image_ids: removedImages
              .filter((image) => !transientImageIds.has(image.id))
              .map((image) => image.id),
          },
        );
        if (error) throw error;
      } catch (error) {
        await removeIncompleteCanvasMedia(projectId, uploadedObjects);
        throw error;
      }

      const removedFiles = removedImages.flatMap((image) =>
        image.storagePath
          ? [
              {
                storagePath: image.storagePath,
                storageProvider: image.storageProvider,
              },
            ]
          : [],
      );
      if (removedFiles.length > 0) {
        try {
          await removeCanvasMediaObjects(projectId, removedFiles);
        } catch (storageError) {
          console.error(
            "Could not remove inspiration image during history change:",
            storageError,
          );
          setCanvasError(
            `The canvas change was applied, but a stored image could not be removed. ${getCanvasImageErrorMessage(storageError)}`,
          );
        }
      }
    }

    const restoredImages = targetImages.map((target) => ({
      ...target,
      signedUrl: currentById.get(target.id)?.signedUrl ??
        (target.storagePath
          ? (signedUrls.get(target.storagePath) ?? "")
          : (target.sourceUrl ?? "")),
      sourceFile: undefined,
    }));

    updateCanvasShapes(() => snapshot.shapes);
    setCanvasImages(restoredImages);
    updateCanvasItemOrder(snapshot.itemOrder);
    setImageDetails((current) =>
      current
        ? (restoredImages.find((image) => image.id === current.id) ?? null)
        : null,
    );
    setSelectedCanvasItem((selected) => {
      if (!selected) return selected;
      const [kind, id] = selected.split(":");
      const exists =
        kind === "shape"
          ? snapshot.shapes.some((shape) => String(shape.id) === id)
          : kind === "image" && restoredImages.some((image) => image.id === id);
      return exists ? selected : null;
    });
  }

  async function applyCanvasHistory(direction: "undo" | "redo") {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      isSavingImageName ||
      isSavingCanvasImagePosition ||
      pendingCanvasImageDeletes > 0 ||
      deletingCanvasImageIdsRef.current.size > 0
    ) {
      return;
    }
    const preview = agentCanvasPreviewRef.current;
    if (
      preview &&
      direction === "undo" &&
      undoHistoryRef.current.length <= preview.undoHistoryLength
    ) {
      return;
    }
    if (
      preview &&
      direction === "redo" &&
      redoHistoryRef.current.length <= preview.redoHistory.length
    ) {
      return;
    }
    const source =
      direction === "undo" ? undoHistoryRef.current : redoHistoryRef.current;
    const entry = source[source.length - 1];
    if (!entry) return;

    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    try {
      await restoreCanvasSnapshot(
        direction === "undo" ? entry.before : entry.after,
      );
      source.pop();
      const destination =
        direction === "undo" ? redoHistoryRef.current : undoHistoryRef.current;
      destination.push(entry);
      updateCanvasHistoryAvailability();
    } catch (error) {
      console.error(`Could not ${direction} canvas action:`, error);
      setCanvasError(
        `Could not ${direction} the last canvas action. ${
          error instanceof Error
            ? error.message
            : getCanvasImageErrorMessage(error)
        }`,
      );
    } finally {
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
    }
  }

  function undoCanvasAction() {
    void applyCanvasHistory("undo");
  }

  function redoCanvasAction() {
    void applyCanvasHistory("redo");
  }

  return {
    getCanvasSnapshot,
    applyCanvasSnapshotToMemory,
    updateCanvasHistoryAvailability,
    recordCanvasHistory,
    restoreImageInCanvasSnapshot,
    restoreCanvasSnapshot,
    undoCanvasAction,
    redoCanvasAction,
  };
}
