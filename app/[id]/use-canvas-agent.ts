"use client";

import type { RefObject } from "react";

import type {
  AgentCanvasChange,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentGeneratedImage,
} from "../../lib/ai/types";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import {
  getCanvasDescendantItemKeys,
  getCanvasFrameParentMap,
  isCanvasPointInsideFrame,
  normalizeCanvasItemOrder,
  reparentCanvasItems,
  toCanvasImageRow,
  type CanvasAgentPreview,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
} from "./canvas-model";
import {
  CANVAS_MEDIA_PARALLEL_TRANSFERS,
  ensureCanvasImageSourceFile,
  getCanvasImageErrorMessage,
  getCanvasMediaUploads,
  isCanvasVideoType,
  isProjectId,
  MIN_CANVAS_ZOOM,
  settleWithConcurrency,
  uploadCanvasMediaToR2,
  type CanvasMediaUpload,
  type StoredCanvasMedia,
} from "./canvas-media";
import {
  captureCanvasAgentPreview,
  getSelectedCanvasMediaFile,
  getSelectedCanvasMediaPreview,
} from "./canvas-agent-vision";

type UseCanvasAgentOptions = {
  projectId: string | null;
  selectedCanvasItem: string | null;
  canvasItemNames: Record<string, string>;
  canvasEditableProjectId: string | null;
  canvasWorldRef: RefObject<HTMLDivElement | null>;
  canvasZoomRef: RefObject<number>;
  canvasItemOrderRef: RefObject<string[]>;
  canvasImagesRef: RefObject<CanvasImage[]>;
  deletingCanvasImageIdsRef: RefObject<Set<string>>;
  applyingCanvasHistoryRef: RefObject<boolean>;
  canvasStateChangeRef: RefObject<number>;
  canvasStateSavedChangeRef: RefObject<number>;
  canvasStateSaveQueueRef: RefObject<Promise<void>>;
  agentCanvasPreviewRef: RefObject<CanvasAgentPreview | null>;
  agentCanvasCheckpointsRef: RefObject<
    Map<string, { projectId: string | null; snapshot: CanvasSnapshot }>
  >;
  isUploadingImages: boolean;
  isImportingLink: boolean;
  isSavingImageName: boolean;
  isSavingCanvasImagePosition: boolean;
  pendingCanvasImageDeletes: number;
  getCanvasSnapshot: () => CanvasSnapshot;
  applyCanvasSnapshotToMemory: (snapshot: CanvasSnapshot) => void;
  recordCanvasHistory: (before: CanvasSnapshot, after: CanvasSnapshot) => void;
  restoreCanvasSnapshot: (
    snapshot: CanvasSnapshot,
    transientImageIds?: ReadonlySet<string>,
  ) => Promise<void>;
  snapCanvasPosition: (x: number, y: number) => { x: number; y: number };
  scheduleCanvasStateSave: () => void;
  flushCanvasStateSave: (
    keepalive?: boolean,
    allowAgentPreview?: boolean,
  ) => void;
  removeIncompleteCanvasMedia: (
    projectId: string,
    objects: StoredCanvasMedia[],
  ) => Promise<void>;
  setIsApplyingCanvasHistory: (value: boolean) => void;
  setCanvasError: (error: string | null) => void;
};

export function useCanvasAgent({
  projectId,
  selectedCanvasItem,
  canvasItemNames,
  canvasEditableProjectId,
  canvasWorldRef,
  canvasZoomRef,
  canvasItemOrderRef,
  canvasImagesRef,
  deletingCanvasImageIdsRef,
  applyingCanvasHistoryRef,
  canvasStateChangeRef,
  canvasStateSavedChangeRef,
  canvasStateSaveQueueRef,
  agentCanvasPreviewRef,
  agentCanvasCheckpointsRef,
  isUploadingImages,
  isImportingLink,
  isSavingImageName,
  isSavingCanvasImagePosition,
  pendingCanvasImageDeletes,
  getCanvasSnapshot,
  applyCanvasSnapshotToMemory,
  recordCanvasHistory,
  restoreCanvasSnapshot,
  snapCanvasPosition,
  scheduleCanvasStateSave,
  flushCanvasStateSave,
  removeIncompleteCanvasMedia,
  setIsApplyingCanvasHistory,
  setCanvasError,
}: UseCanvasAgentOptions) {
  function getCanvasAgentContext(
    includeWholeCanvas = false,
  ): AgentCanvasContext {
    const useWholeCanvas = includeWholeCanvas || !selectedCanvasItem;
    const selectedKey = useWholeCanvas ? null : selectedCanvasItem;

    const snapshot = getCanvasSnapshot();
    const selectedShape = selectedKey?.startsWith("shape:")
      ? snapshot.shapes.find((shape) => `shape:${shape.id}` === selectedKey)
      : undefined;
    const selectedFrame =
      selectedShape?.kind === "Frame" ? selectedShape : undefined;
    const parentByKey = getCanvasFrameParentMap(snapshot.shapes);
    const keys = useWholeCanvas
      ? normalizeCanvasItemOrder(
          canvasItemOrderRef.current,
          snapshot.shapes,
          snapshot.images,
        ).filter((key) => !parentByKey.has(key))
      : selectedFrame && selectedKey
        ? [
            selectedKey,
            ...getCanvasDescendantItemKeys(snapshot.shapes, selectedKey),
          ]
        : selectedKey
          ? [selectedKey]
          : [];
    const canEditProject =
      !isProjectId(projectId) || canvasEditableProjectId === projectId;
    const items = keys.flatMap((key): AgentCanvasItemContext[] => {
      const image = snapshot.images.find((item) => `image:${item.id}` === key);
      const shape = snapshot.shapes.find((item) => `shape:${item.id}` === key);
      if (!image && !shape) return [];

      const [, id] = key.split(":");
      const selector = image
        ? `[data-canvas-image-id="${id}"]`
        : `[data-canvas-shape-id="${id}"]`;
      const element = canvasWorldRef.current?.querySelector<HTMLElement>(
        selector,
      );
      const rect = element?.getBoundingClientRect();
      const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
      const measuredWidth =
        rect && rect.width > 0 ? rect.width / zoom : undefined;
      const measuredHeight =
        rect && rect.height > 0 ? rect.height / zoom : undefined;
      const width =
        shape?.kind === "Frame"
          ? shape.width
          : image?.width ?? measuredWidth ??
            (shape?.kind === "Link" ? 256 : 120);
      const height =
        shape?.kind === "Frame"
          ? shape.height
          : image?.height ?? measuredHeight ??
            (shape?.kind === "Link" ? 64 : 120);
      const kind = image
        ? image.mimeType && isCanvasVideoType(image.mimeType)
          ? "video"
          : "image"
        : shape?.kind === "Frame"
          ? "frame"
          : shape?.kind === "Link"
            ? "link"
            : "shape";

      return [
        {
          key,
          name:
            canvasItemNames[key] ??
            (image
              ? image.fileName
              : shape?.kind === "Frame"
                ? shape.name
                : shape?.kind === "Link"
                  ? "Link"
                  : (shape?.kind ?? "Canvas item")),
          kind,
          x: image?.x ?? shape?.x ?? 0,
          y: image?.y ?? shape?.y ?? 0,
          width,
          height,
          ...(shape?.kind === "Frame"
            ? { fill: shape.fill ?? "#ffffff" }
            : {}),
          editable:
            canEditProject &&
            !(selectedFrame && key === selectedKey),
        },
      ];
    });

    return {
      scope: useWholeCanvas ? "canvas" : "selection",
      selectedKey,
      items,
    };
  }

  async function previewCanvasAgentChanges(
    changes: AgentCanvasChange[],
    originalContext: AgentCanvasContext,
    generatedImages: AgentGeneratedImage[] = [],
  ): Promise<void> {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      isSavingImageName ||
      isSavingCanvasImagePosition ||
      pendingCanvasImageDeletes > 0
    ) {
      throw new Error("Wait for the current canvas change to finish.");
    }
    if (agentCanvasPreviewRef.current) {
      throw new Error("Another canvas proposal is already being reviewed.");
    }

    const currentContext = getCanvasAgentContext(
      originalContext.scope === "canvas",
    );
    if (
      currentContext.scope !== originalContext.scope ||
      currentContext.selectedKey !== originalContext.selectedKey ||
      currentContext.items.length !== originalContext.items.length
    ) {
      throw new Error(
        "The canvas context changed while the proposal was being reviewed. Ask the agent again.",
      );
    }
    const currentByKey = new Map(
      currentContext.items.map((item) => [item.key, item]),
    );
    for (const original of originalContext.items) {
      const current = currentByKey.get(original.key);
      if (
        !current ||
        current.x !== original.x ||
        current.y !== original.y ||
        current.width !== original.width ||
        current.height !== original.height ||
        current.fill !== original.fill
      ) {
        throw new Error(
          "A canvas item changed while the proposal was being reviewed. Ask the agent again.",
        );
      }
    }

    const allowedItems = new Map(
      originalContext.items
        .filter((item) => item.editable)
        .map((item) => [item.key, item]),
    );
    const changeByKey = new Map<string, AgentCanvasChange>();
    for (const change of changes) {
      const target = allowedItems.get(change.targetKey);
      if (!target || changeByKey.has(change.targetKey)) {
        throw new Error("The agent proposed a change outside the supplied canvas context.");
      }
      if (
        (change.x !== undefined &&
          (!Number.isFinite(change.x) || Math.abs(change.x) > 1_000_000)) ||
        (change.y !== undefined &&
          (!Number.isFinite(change.y) || Math.abs(change.y) > 1_000_000))
      ) {
        throw new Error("The agent proposed an invalid canvas position.");
      }
      if (
        change.width !== undefined &&
        (change.width < 1 || change.width > 20_000)
      ) {
        throw new Error("The agent proposed an invalid canvas width.");
      }
      if (
        change.height !== undefined &&
        (change.height < 1 || change.height > 20_000)
      ) {
        throw new Error("The agent proposed an invalid canvas height.");
      }
      if (
        (change.width !== undefined || change.height !== undefined) &&
        target.kind !== "image" &&
        target.kind !== "video" &&
        target.kind !== "frame"
      ) {
        throw new Error("The agent cannot resize this canvas item.");
      }
      if (
        (target.kind === "image" || target.kind === "video") &&
        (change.width !== undefined || change.height !== undefined) &&
        (change.width === undefined ||
          change.height === undefined ||
          Math.abs(
            change.width / change.height - target.width / target.height,
          ) > 0.02)
      ) {
        throw new Error("The proposed media size would distort its aspect ratio.");
      }
      if (
        change.fill !== undefined &&
        (target.kind !== "frame" || !/^#[\da-f]{6}$/i.test(change.fill))
      ) {
        throw new Error("The agent proposed an invalid frame color.");
      }
      changeByKey.set(change.targetKey, change);
    }
    if (changeByKey.size === 0 && generatedImages.length === 0) {
      throw new Error("There are no proposed canvas changes to apply.");
    }

    const before = getCanvasSnapshot();
    const uploadedGeneratedImages: {
      image: CanvasImage;
      file: File;
      sourceKey: string;
    }[] = [];
    if (generatedImages.length > 0) {
      if (!isProjectId(projectId)) {
        throw new Error("Save this project before adding generated images.");
      }

      const entries = generatedImages.map((generated) => {
        const source = allowedItems.get(generated.sourceKey);
        if (!source || source.kind !== "image") {
          throw new Error("The generated image does not match the selected image.");
        }
        if (generated.mediaType !== "image/png") {
          throw new Error("The generated image has an unsupported format.");
        }
        const bytes = Uint8Array.from(
          atob(generated.data),
          (character) => character.charCodeAt(0),
        );
        const file = new File([bytes], generated.fileName, {
          type: generated.mediaType,
        });
        return {
          generated,
          file,
          position: snapCanvasPosition(
            source.x + source.width + 24,
            source.y,
          ),
        };
      });
      let uploads: CanvasMediaUpload[] = [];
      try {
        uploads = await getCanvasMediaUploads(
          projectId,
          entries.map(({ file }) => ({ file })),
        );
        const transfers = await settleWithConcurrency(
          entries.map((entry, index) => ({ entry, upload: uploads[index] })),
          CANVAS_MEDIA_PARALLEL_TRANSFERS,
          ({ entry, upload }) =>
            uploadCanvasMediaToR2(entry.file, upload.uploadUrl),
        );
        const failedTransfer = transfers.find(
          (result) => result.status === "rejected",
        );
        if (failedTransfer?.status === "rejected") {
          throw failedTransfer.reason;
        }
      } catch (error) {
        await removeIncompleteCanvasMedia(
          projectId,
          (uploads ?? []).map((upload) => ({
            storagePath: upload.storagePath,
            storageProvider: "r2" as const,
          })),
        );
        throw new Error(
          `Could not save the generated image to project storage. ${getCanvasImageErrorMessage(error)}`,
        );
      }
      uploadedGeneratedImages.push(
        ...entries.map(({ generated, file, position }, index) => ({
          image: {
            id: crypto.randomUUID(),
            storageProvider: "r2" as const,
            storagePath: uploads[index].storagePath,
            sourceUrl: null,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
            createdAt: new Date().toISOString(),
            x: position.x,
            y: position.y,
            width: null,
            height: null,
            aspectLocked: false,
            signedUrl: uploads[index].signedUrl,
          },
          file,
          sourceKey: generated.sourceKey,
        })),
      );
    }

    const contextAfterUpload = getCanvasAgentContext(
      originalContext.scope === "canvas",
    );
    if (
      contextAfterUpload.scope !== originalContext.scope ||
      contextAfterUpload.selectedKey !== originalContext.selectedKey ||
      contextAfterUpload.items.length !== originalContext.items.length ||
      originalContext.items.some((original) => {
        const current = contextAfterUpload.items.find(
          (item) => item.key === original.key,
        );
        return (
          !current ||
          current.x !== original.x ||
          current.y !== original.y ||
          current.width !== original.width ||
          current.height !== original.height ||
          current.fill !== original.fill
        );
      })
    ) {
      if (isProjectId(projectId) && uploadedGeneratedImages.length > 0) {
        await removeIncompleteCanvasMedia(
          projectId,
          uploadedGeneratedImages.flatMap(({ image }) =>
            image.storagePath
              ? [
                  {
                    storagePath: image.storagePath,
                    storageProvider: "r2" as const,
                  },
                ]
              : [],
          ),
        );
      }
      throw new Error(
        "The canvas changed while the generated image was being saved. Ask the agent again.",
      );
    }

    const shapesByKey = new Map(
      before.shapes.map((shape) => [`shape:${shape.id}`, shape]),
    );
    const imagesByKey = new Map(
      before.images.map((image) => [`image:${image.id}`, image]),
    );
    const descendantPositionDeltas = new Map<
      string,
      { x: number; y: number }
    >();
    for (const shape of before.shapes) {
      if (shape.kind !== "Frame") continue;
      const change = changeByKey.get(`shape:${shape.id}`);
      if (!change || (change.x === undefined && change.y === undefined)) {
        continue;
      }

      const deltaX = (change.x ?? shape.x) - shape.x;
      const deltaY = (change.y ?? shape.y) - shape.y;
      if (deltaX === 0 && deltaY === 0) continue;

      for (const childKey of getCanvasDescendantItemKeys(
        before.shapes,
        `shape:${shape.id}`,
      )) {
        const childShape = shapesByKey.get(childKey);
        const childImage = imagesByKey.get(childKey);
        const child = childShape ?? childImage;
        if (!child) continue;
        const previousDelta = descendantPositionDeltas.get(childKey);
        descendantPositionDeltas.set(childKey, {
          x: (previousDelta?.x ?? 0) + deltaX,
          y: (previousDelta?.y ?? 0) + deltaY,
        });
      }
    }

    const after: CanvasSnapshot = {
      ...before,
      shapes: before.shapes.map((shape) => {
        const change = changeByKey.get(`shape:${shape.id}`);
        const descendantDelta = descendantPositionDeltas.get(
          `shape:${shape.id}`,
        );
        if (!change && !descendantDelta) return shape;
        if (
          change &&
          shape.kind !== "Frame" &&
          (change.width !== undefined ||
            change.height !== undefined ||
            change.fill !== undefined)
        ) {
          throw new Error("The agent proposed an unsupported shape change.");
        }
        return {
          ...shape,
          x: change?.x ?? shape.x + (descendantDelta?.x ?? 0),
          y: change?.y ?? shape.y + (descendantDelta?.y ?? 0),
          ...(shape.kind === "Frame"
            ? {
                width: change?.width ?? shape.width,
                height: change?.height ?? shape.height,
                fill: change?.fill ?? shape.fill,
              }
            : {}),
        };
      }),
      images: [
        ...before.images.map((image) => {
          const sourceKey = `image:${image.id}`;
          const redirected = uploadedGeneratedImages.some(
            (generated) => generated.sourceKey === sourceKey,
          );
          const change = redirected ? undefined : changeByKey.get(sourceKey);
          const descendantDelta = descendantPositionDeltas.get(sourceKey);
          if (!change && !descendantDelta) return image;
          return {
            ...image,
            x: change?.x ?? image.x + (descendantDelta?.x ?? 0),
            y: change?.y ?? image.y + (descendantDelta?.y ?? 0),
            width: change?.width ?? image.width,
            height: change?.height ?? image.height,
          };
        }),
        ...uploadedGeneratedImages.map(({ image, file, sourceKey }) => {
          const change = changeByKey.get(sourceKey);
          return {
            ...image,
            x: change?.x ?? image.x,
            y: change?.y ?? image.y,
            width: change?.width ?? image.width,
            height: change?.height ?? image.height,
            sourceFile: file,
          };
        }),
      ],
      itemOrder: [...before.itemOrder],
    };

    for (const { image, sourceKey } of uploadedGeneratedImages) {
      const imageKey = `image:${image.id}`;
      const sourceIndex = after.itemOrder.indexOf(sourceKey);
      after.itemOrder.splice(
        sourceIndex >= 0 ? sourceIndex + 1 : after.itemOrder.length,
        0,
        imageKey,
      );
      const frames = after.shapes.filter(
        (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
          shape.kind === "Frame",
      );
      const positionedImage =
        after.images.find((candidate) => candidate.id === image.id) ?? image;
      const parent = frames
        .filter((frame) =>
          isCanvasPointInsideFrame(
            { x: positionedImage.x, y: positionedImage.y },
            frame,
          ),
        )
        .sort(
          (left, right) =>
            left.width * left.height - right.width * right.height,
        )[0];
      if (parent) {
        after.shapes = reparentCanvasItems(after.shapes, parent.id, [imageKey]);
      }
    }

    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    agentCanvasPreviewRef.current = {
      before,
      after,
      projectId,
      transientImageIds: uploadedGeneratedImages.map(({ image }) => image.id),
    };
    applyCanvasSnapshotToMemory(after);
  }

  async function persistCanvasAgentPreview(preview: CanvasAgentPreview) {
    if (!isProjectId(preview.projectId)) return;
    if (preview.projectId !== projectId) {
      throw new Error("The project changed while reviewing this proposal.");
    }

    const changedImages = preview.after.images.filter((image) => {
      const beforeImage = preview.before.images.find(
        (candidate) => candidate.id === image.id,
      );
      return (
        !beforeImage ||
        beforeImage.fileName !== image.fileName ||
        beforeImage.x !== image.x ||
        beforeImage.y !== image.y ||
        beforeImage.width !== image.width ||
        beforeImage.height !== image.height ||
        beforeImage.aspectLocked !== image.aspectLocked
      );
    });
    if (changedImages.length > 0) {
      const { error } = await createBrowserSupabaseClient().rpc(
        "apply_canvas_image_changes",
        {
          target_project_id: projectId,
          upsert_images: changedImages.map(toCanvasImageRow),
          delete_image_ids: [],
        },
      );
      if (error) throw error;
    }

    scheduleCanvasStateSave();
    const saveChange = canvasStateChangeRef.current;
    flushCanvasStateSave(false, true);
    await canvasStateSaveQueueRef.current;
    if (canvasStateSavedChangeRef.current < saveChange) {
      throw new Error("Could not save the approved canvas changes. Try again.");
    }
  }

  async function keepCanvasAgentChanges(): Promise<string> {
    const preview = agentCanvasPreviewRef.current;
    if (!preview) throw new Error("There is no canvas proposal to keep.");

    await persistCanvasAgentPreview(preview);
    const checkpointId = crypto.randomUUID();
    agentCanvasCheckpointsRef.current.set(checkpointId, {
      projectId,
      snapshot: preview.before,
    });
    agentCanvasPreviewRef.current = null;
    applyingCanvasHistoryRef.current = false;
    setIsApplyingCanvasHistory(false);
    recordCanvasHistory(preview.before, preview.after);
    return checkpointId;
  }

  async function discardCanvasAgentChanges() {
    const preview = agentCanvasPreviewRef.current;
    if (!preview) throw new Error("There is no canvas proposal to decline.");

    if (isProjectId(preview.projectId)) {
      try {
        await restoreCanvasSnapshot(
          preview.before,
          new Set(preview.transientImageIds),
        );
        flushCanvasStateSave(false, true);
        await canvasStateSaveQueueRef.current;
        if (
          canvasStateSavedChangeRef.current < canvasStateChangeRef.current
        ) {
          throw new Error("Could not save the declined canvas changes. Try again.");
        }
      } catch (error) {
        applyCanvasSnapshotToMemory(preview.after);
        throw error;
      }
    } else {
      applyCanvasSnapshotToMemory(preview.before);
    }

    agentCanvasPreviewRef.current = null;
    applyingCanvasHistoryRef.current = false;
    setIsApplyingCanvasHistory(false);
    setCanvasError(null);
  }

  async function restoreCanvasAgentCheckpoint(checkpointId: string) {
    const checkpoint = agentCanvasCheckpointsRef.current.get(checkpointId);
    if (!checkpoint || checkpoint.projectId !== projectId) {
      throw new Error(
        "This canvas checkpoint is no longer available for the current project.",
      );
    }
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      isSavingImageName ||
      isSavingCanvasImagePosition ||
      pendingCanvasImageDeletes > 0 ||
      deletingCanvasImageIdsRef.current.size > 0
    ) {
      throw new Error("Wait for the current canvas change to finish.");
    }

    const before = getCanvasSnapshot();
    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    try {
      const savedProjectId = isProjectId(projectId) ? projectId : null;
      const currentImageIds = new Set(
        canvasImagesRef.current.map((image) => image.id),
      );
      const checkpointSnapshot: CanvasSnapshot = {
        ...checkpoint.snapshot,
        images: await Promise.all(
          checkpoint.snapshot.images.map(async (image) => {
            if (
              !image.storagePath ||
              image.sourceFile ||
              currentImageIds.has(image.id) ||
              !savedProjectId
            ) {
              return image;
            }

            return {
              ...image,
              sourceFile: await ensureCanvasImageSourceFile(
                image,
                savedProjectId,
                "Could not retrieve a canvas image for this checkpoint.",
              ),
            };
          }),
        ),
      };
      await restoreCanvasSnapshot(checkpointSnapshot);
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
      recordCanvasHistory(before, checkpointSnapshot);
    } finally {
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
    }
  }

  async function captureCanvasPreview() {
    return captureCanvasAgentPreview({
      snapshot: getCanvasSnapshot(),
      projectId,
      canvasWorld: canvasWorldRef.current,
      canvasZoom: canvasZoomRef.current,
    });
  }

  async function getSelectedCanvasMediaAttachment() {
    return getSelectedCanvasMediaFile({
      selectedCanvasItem,
      images: canvasImagesRef.current,
      projectId,
      canvasWorld: canvasWorldRef.current,
    });
  }

  function getSelectedCanvasMediaPreviewAttachment() {
    return getSelectedCanvasMediaPreview({
      selectedCanvasItem,
      images: canvasImagesRef.current,
    });
  }

  return {
    getCanvasAgentContext,
    captureCanvasPreview,
    getSelectedCanvasMediaAttachment,
    getSelectedCanvasMediaPreviewAttachment,
    previewCanvasAgentChanges,
    keepCanvasAgentChanges,
    discardCanvasAgentChanges,
    restoreCanvasAgentCheckpoint,
  };
}
