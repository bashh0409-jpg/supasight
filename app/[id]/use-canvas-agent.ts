"use client";

import { hasCanvasAppearanceChanged } from "@/lib/canvas-appearance";
import { getCanvasNoteTitle } from "@/lib/canvas-drawing";

import { hasCanvasAutoLayoutItemChanged } from "@/lib/canvas-auto-layout";

import type { RefObject } from "react";

import type {
  AgentCanvasChange,
  AgentCanvasContext,
  AgentCanvasItemContext,
  AgentGeneratedImage,
} from "../../lib/ai/types";
import {
  hasCanvasLayerTransformChanged,
  isCanvasLayerTransformed,
  resizeCanvasFrame,
} from "@/lib/canvas-layout";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import { MAX_AGENT_CONTEXT_TEXT_LENGTH, parseAgentGrade, validateAgentModelResult } from "../../lib/ai/validation";
import { applyCanvasAgentEdits, toAgentAutoLayout, toAgentTypography } from "./canvas-agent-edits";
import { applyCanvasAutoLayout } from "./canvas-auto-layout-engine";
import {
  applyCanvasLayoutLayers,
  toCanvasLayoutLayers,
} from "./canvas-layout-adapter";
import {
  getCanvasDescendantItemKeys,
  getCanvasFrameParentMap,
  isCanvasPointInsideFrame,
  getCanvasShapeBoxSize,
  getCanvasTextTitle,
  normalizeCanvasItemOrder,
  reparentCanvasItems,
  toCanvasImageRow,
  type CanvasAgentPreview,
  type CanvasHistoryEntry,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
  getLockedCanvasItemKeys,
  getHiddenCanvasItemKeys,
  hasCanvasLayerLockChanged,
  isCanvasResizableShape,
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
  canvasShapeIdRef: RefObject<number>;
  canvasImagesRef: RefObject<CanvasImage[]>;
  deletingCanvasImageIdsRef: RefObject<Set<string>>;
  applyingCanvasHistoryRef: RefObject<boolean>;
  undoHistoryRef: RefObject<CanvasHistoryEntry[]>;
  redoHistoryRef: RefObject<CanvasHistoryEntry[]>;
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
  updateCanvasHistoryAvailability: () => void;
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
  fitCanvasItems?: (keys: readonly string[]) => void;
};

export function useCanvasAgent({
  projectId,
  selectedCanvasItem,
  canvasItemNames,
  canvasEditableProjectId,
  canvasWorldRef,
  canvasZoomRef,
  canvasItemOrderRef,
  canvasShapeIdRef,
  canvasImagesRef,
  deletingCanvasImageIdsRef,
  applyingCanvasHistoryRef,
  undoHistoryRef,
  redoHistoryRef,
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
  updateCanvasHistoryAvailability,
  restoreCanvasSnapshot,
  snapCanvasPosition,
  scheduleCanvasStateSave,
  flushCanvasStateSave,
  removeIncompleteCanvasMedia,
  setIsApplyingCanvasHistory,
  setCanvasError,
  fitCanvasItems,
}: UseCanvasAgentOptions) {
  function videoDuration(world: HTMLDivElement | null, id: string | undefined) {
    if (!id) return {};
    const video = world?.querySelector<HTMLVideoElement>(`[data-canvas-image-id="${CSS.escape(id)}"] video`);
    const duration = video?.duration;
    return duration && Number.isFinite(duration) && duration > 0 ? { duration: Math.round(duration * 100) / 100 } : {};
  }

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
    const lockedKeys = getLockedCanvasItemKeys(snapshot.shapes, snapshot.images);
    const hiddenKeys = getHiddenCanvasItemKeys(snapshot.shapes, snapshot.images);
    const items = keys.flatMap((key): AgentCanvasItemContext[] => {
      if (hiddenKeys.has(key) && key !== selectedKey) return [];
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
      const transformed = isCanvasLayerTransformed(image ?? shape ?? {});
      const measuredWidth =
        rect && rect.width > 0
          ? transformed
            ? element?.offsetWidth
            : rect.width / zoom
          : undefined;
      const measuredHeight =
        rect && rect.height > 0
          ? transformed
            ? element?.offsetHeight
            : rect.height / zoom
          : undefined;
      const fallbackSize = shape ? getCanvasShapeBoxSize(shape) : null;
      const width =
        shape && isCanvasResizableShape(shape)
          ? shape.width
          : image?.width ?? measuredWidth ?? fallbackSize?.width ?? 120;
      const height =
        shape && isCanvasResizableShape(shape)
          ? shape.height
          : image?.height ?? measuredHeight ?? fallbackSize?.height ?? 120;
      const kind = image
        ? image.mimeType && isCanvasVideoType(image.mimeType)
          ? "video"
          : "image"
        : shape?.kind === "Frame"
          ? "frame"
          : shape?.kind === "Link"
            ? "link"
            : shape?.kind === "Text"
              ? "text"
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
                  : shape?.kind === "Text"
                    ? getCanvasTextTitle(shape.text)
                    : shape?.kind === "Note"
                      ? getCanvasNoteTitle(shape.text)
                      : shape?.kind === "Drawing"
                        ? (shape.path === "closed" ? "Shape" : "Drawing")
                        : (shape?.kind ?? "Canvas item")),
          kind,
          x: image?.x ?? shape?.x ?? 0,
          y: image?.y ?? shape?.y ?? 0,
          width,
          height,
          ...(shape?.kind === "Frame" && /^#[\da-f]{6}$/i.test(shape.fill ?? "#ffffff")
            ? { fill: shape.fill ?? "#ffffff" }
            : {}),
          editable:
            canEditProject &&
            !lockedKeys.has(key) &&
            !(selectedFrame && key === selectedKey),
          ...(selectedFrame && key === selectedKey && canEditProject && !lockedKeys.has(key)
            ? { styleEditable: true }
            : {}),
          ...(parentByKey.has(key) ? { parentKey: parentByKey.get(key)! } : {}),
          ...(shape?.kind === "Text"
            ? { text: shape.text.slice(0, MAX_AGENT_CONTEXT_TEXT_LENGTH), typography: toAgentTypography(shape) }
            : {}),
          ...(shape?.kind === "Frame" && shape.autoLayout ? { autoLayout: toAgentAutoLayout(shape.autoLayout) } : {}),
          ...(image?.appearance?.crop ? { crop: image.appearance.crop } : {}),
          ...(() => {
            const grade = image?.appearance?.grade
              ? parseAgentGrade(image.appearance.grade)
              : null;
            return grade ? { grade } : {};
          })(),
          ...(() => {
            const clip = image?.appearance?.video;
            if (!clip) return {};
            const video = {
              ...(clip.start !== undefined ? { start: clip.start } : {}),
              ...(clip.end !== undefined ? { end: clip.end } : {}),
              ...(clip.speed !== undefined ? { speed: clip.speed } : {}),
              ...(clip.volume !== undefined ? { volume: clip.volume } : {}),
            };
            return Object.keys(video).length > 0 ? { video } : {};
          })(),
          ...(kind === "video" ? videoDuration(canvasWorldRef.current, image?.id) : {}),
        },
      ];
    });

    return {
      scope: useWholeCanvas ? "canvas" : "selection",
      selectedKey,
      items,
      ...(canEditProject ? { canCreate: true } : {}),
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
      throw new Error("Keep or undo the current canvas preview first.");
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
        "The canvas context changed while the agent was working. Ask the agent again.",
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
        current.fill !== original.fill ||
        JSON.stringify(current.crop ?? null) !== JSON.stringify(original.crop ?? null) ||
        JSON.stringify(current.grade ?? null) !== JSON.stringify(original.grade ?? null) ||
        JSON.stringify(current.video ?? null) !== JSON.stringify(original.video ?? null)
      ) {
        throw new Error(
          "A canvas item changed while the agent was working. Ask the agent again.",
        );
      }
    }

    const allowedItems = new Map(
      originalContext.items
        .filter((item) => item.editable && currentByKey.get(item.key)?.editable)
        .map((item) => [item.key, item]),
    );
    const changeByKey = new Map<string, AgentCanvasChange>();
    if (changes.length > 0) {
      const validated = validateAgentModelResult(
        { message: "Proposal", changes: changes.map((change) => Object.fromEntries(Object.entries(change).filter(([key]) => key !== "targetName"))) },
        {
          ...currentContext,
          canCreate: Boolean(originalContext.canCreate && currentContext.canCreate),
          items: currentContext.items.map((item) => {
            const original = originalContext.items.find((candidate) => candidate.key === item.key);
            return {
              ...item,
              editable: item.editable && Boolean(original?.editable),
              styleEditable: Boolean(item.styleEditable && original?.styleEditable),
            };
          }),
        },
      );
      validated.changes.forEach((change, index) =>
        changeByKey.set(change.targetKey, { ...change, targetName: changes[index].targetName }),
      );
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
          current.fill !== original.fill ||
          JSON.stringify(current.crop ?? null) !== JSON.stringify(original.crop ?? null) ||
          JSON.stringify(current.grade ?? null) !== JSON.stringify(original.grade ?? null) ||
          JSON.stringify(current.video ?? null) !== JSON.stringify(original.video ?? null)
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
          (change.fill !== undefined ||
            (shape.kind !== "Text" && (change.width !== undefined || change.height !== undefined)))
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
          const source = before.images.find((candidate) => `image:${candidate.id}` === sourceKey);
          const sourceBox = currentContext.items.find((item) => item.key === sourceKey);
          return {
            ...image,
            x: change?.x ?? image.x,
            y: change?.y ?? image.y,
            width: change?.width ?? source?.width ?? sourceBox?.width ?? image.width,
            height: change?.height ?? source?.height ?? sourceBox?.height ?? image.height,
            ...(source?.appearance ? { appearance: source.appearance } : {}),
            sourceFile: file,
          };
        }),
      ],
      itemOrder: [...before.itemOrder],
    };

    for (const shape of before.shapes) {
      const key = `shape:${shape.id}`;
      const change = changeByKey.get(key);
      if (shape.kind !== "Frame" || !change) continue;
      const width = change.width ?? shape.width;
      const height = change.height ?? shape.height;
      if (width === shape.width && height === shape.height) continue;
      const layers = toCanvasLayoutLayers(after.shapes, after.images).map(
        (layer) =>
          layer.key === key
            ? { ...layer, width: shape.width, height: shape.height }
            : layer,
      );
      const frame = layers.find((layer) => layer.key === key);
      if (!frame) continue;
      const resized = resizeCanvasFrame(layers, key, {
        x: frame.x,
        y: frame.y,
        width,
        height,
      }).map((layer, index) =>
        layer.key !== key && changeByKey.has(layer.key) ? layers[index] : layer,
      );
      const next = applyCanvasLayoutLayers(
        after.shapes,
        after.images,
        layers,
        resized,
      );
      after.shapes = next.shapes;
      after.images = next.images;
    }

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

    const generatedKeys = new Map(
      uploadedGeneratedImages.map(({ image, sourceKey }) => [sourceKey, `image:${image.id}`]),
    );
    const edited = applyCanvasAgentEdits(
      after,
      [...changeByKey.values()].map((change) => {
        const generatedKey = generatedKeys.get(change.targetKey);
        return generatedKey ? { ...change, targetKey: generatedKey } : change;
      }),
      currentContext,
      () => canvasShapeIdRef.current++,
    );
    after.shapes = edited.shapes;
    after.images = edited.images;
    after.itemOrder = edited.itemOrder;

    const laidOut = applyCanvasAutoLayout(after.shapes, after.images);
    after.shapes = laidOut.shapes;
    after.images = laidOut.images;

    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    agentCanvasPreviewRef.current = {
      before,
      after,
      projectId,
      transientImageIds: uploadedGeneratedImages.map(({ image }) => image.id),
      undoHistory: [...undoHistoryRef.current],
      redoHistory: [...redoHistoryRef.current],
    };
    applyCanvasSnapshotToMemory(after);
    applyingCanvasHistoryRef.current = false;
    setIsApplyingCanvasHistory(false);
    const createdKeys = [
      ...after.shapes
        .filter((shape) => !before.shapes.some((candidate) => candidate.id === shape.id))
        .map((shape) => `shape:${shape.id}`),
      ...after.images
        .filter((image) => !before.images.some((candidate) => candidate.id === image.id))
        .map((image) => `image:${image.id}`),
    ];
    if (createdKeys.length > 0 && fitCanvasItems) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => fitCanvasItems(createdKeys));
      });
    }
  }

  async function persistCanvasAgentPreview(
    preview: CanvasAgentPreview,
    latest: CanvasSnapshot,
  ) {
    if (!isProjectId(preview.projectId)) return;
    if (preview.projectId !== projectId) {
      throw new Error("The project changed while applying this result.");
    }

    const latestImageIds = new Set(latest.images.map((image) => image.id));
    const changedImages = latest.images.filter((image) => {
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
        beforeImage.aspectLocked !== image.aspectLocked ||
        (hasCanvasLayerTransformChanged(beforeImage, image) || hasCanvasAutoLayoutItemChanged(beforeImage, image) || hasCanvasLayerLockChanged(beforeImage, image) || hasCanvasAppearanceChanged(beforeImage, image))
      );
    });
    const deleteImageIds = [
      ...preview.before.images
        .filter((image) => !latestImageIds.has(image.id))
        .map((image) => image.id),
      ...preview.transientImageIds.filter(
        (id) =>
          !latestImageIds.has(id) &&
          !preview.before.images.some((image) => image.id === id),
      ),
    ];
    if (changedImages.length > 0 || deleteImageIds.length > 0) {
      const { error } = await createBrowserSupabaseClient().rpc(
        "apply_canvas_image_changes",
        {
          target_project_id: projectId,
          upsert_images: changedImages.map(toCanvasImageRow),
          delete_image_ids: deleteImageIds,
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

  function restorePreviewHistory(preview: CanvasAgentPreview) {
    undoHistoryRef.current = [...preview.undoHistory];
    redoHistoryRef.current = [...preview.redoHistory];
    updateCanvasHistoryAvailability();
  }

  async function keepCanvasAgentChanges(): Promise<string> {
    const preview = agentCanvasPreviewRef.current;
    if (!preview) throw new Error("There are no canvas changes to apply.");

    const latest = getCanvasSnapshot();
    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    try {
      await persistCanvasAgentPreview(preview, latest);
      const checkpointId = crypto.randomUUID();
      agentCanvasCheckpointsRef.current.set(checkpointId, {
        projectId,
        snapshot: preview.before,
      });
      agentCanvasPreviewRef.current = null;
      restorePreviewHistory(preview);
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
      recordCanvasHistory(preview.before, latest);
      return checkpointId;
    } catch (error) {
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
      throw error;
    }
  }

  // Returns false if the user chose to keep the preview open.
  async function discardCanvasAgentChanges() {
    const preview = agentCanvasPreviewRef.current;
    if (!preview) throw new Error("There are no canvas changes to undo.");

    const hasUserEdits = undoHistoryRef.current.some(
      (entry) => !preview.undoHistory.includes(entry),
    );
    if (
      hasUserEdits &&
      !window.confirm(
        "Undo the AI changes? Edits you made since then, including images you added, will also be discarded.",
      )
    ) {
      return false;
    }

    const latest = getCanvasSnapshot();
    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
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
        applyCanvasSnapshotToMemory(latest);
        applyingCanvasHistoryRef.current = false;
        setIsApplyingCanvasHistory(false);
        throw error;
      }
    } else {
      applyCanvasSnapshotToMemory(preview.before);
    }

    agentCanvasPreviewRef.current = null;
    restorePreviewHistory(preview);
    applyingCanvasHistoryRef.current = false;
    setIsApplyingCanvasHistory(false);
    setCanvasError(null);
    return true;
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
