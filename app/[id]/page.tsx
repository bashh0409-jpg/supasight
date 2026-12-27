"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { RotateCcwSquare, RotateCwSquare } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { layoutCanvasItemsMasonry } from "../canvas/masonry";
import { CanvasRulers } from "../canvas/rulers";
import {
  areCanvasImagesVisuallySimilar,
  fingerprintCanvasMedia,
  normalizeCanvasSourceUrl,
  type CanvasMediaFingerprint,
} from "../canvas/duplicate-detection";
import CanvasTabWarning from "../canvas/CanvasTabWarning";
import {
  detectMediaPlatform,
  isDirectMediaUrl,
  isSupportedImportPlatform,
  refuseAppsMessage,
} from "../../lib/media/platforms";
import {
  CANVAS_IMAGE_MAX_SIZE,
  CANVAS_VIDEO_MAX_SIZE,
} from "../../lib/canvas-media";
import LogoGradient from "../components/LogoGradient";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import {
  getProjectRefFromPathname,
  resolveProjectUrlId,
} from "../projects/project-url";
import OpenedProject from "../components/OpenedProject";
import { useProjectTransition } from "../components/ProjectTransition";
import Sidebar from "../components/Sidebar";
import UserAvatar from "../components/UserAvatar";
import ProjectLastViewed from "../projects/ProjectLastViewed";
import { useSidebarPreference } from "./useSidebarPreference";
import { useCanvasAgent } from "./use-canvas-agent";
import { useCanvasHistory } from "./use-canvas-history";
import { useCanvasImport } from "./use-canvas-import";
import {
  useCanvasPersistence,
  useLoadCanvasState,
} from "./use-canvas-persistence";
import { useCanvasViewport } from "./use-canvas-viewport";
import CanvasItems from "./CanvasItems";
import CanvasModals from "./CanvasModals";
import CanvasContextMenuPanel from "./CanvasContextMenu";
import CanvasImportQueue from "./CanvasImportQueue";
import CanvasSettingsSidebar from "./CanvasSettingsSidebar";
import CanvasStatusBanner from "./CanvasStatusBanner";
import CanvasToolbar from "./CanvasToolbar";
import CanvasZoomPanel from "./CanvasZoomPanel";
import type {
  LayoutSettings,
  LayoutSettingsUpdate,
} from "../components/sidebar/types";

import {
  iconClass,
  type CanvasShapeKind,
  type CanvasShape,
  type CanvasImage,
  type CanvasSearchResult,
  type CanvasSnapshot,
  type CanvasHistoryEntry,
  type CanvasAgentPreview,
  type CanvasImageRow,
  type CanvasState,
  getCanvasItemKeys,
  getCanvasFrameBounds,
  getCanvasResizeBounds,
  normalizeCanvasItemOrder,
  CANVAS_IMAGE_COLUMNS,
  toCanvasImage,
  toCanvasImageRow,
  normalizeCanvasSearchText,
  type CanvasDrag,
  type CanvasAlignmentBounds,
  type CanvasGapMeasurement,
  type CanvasAlignmentGuides,
  type CanvasFrameBounds,
  isCanvasPointInsideFrame,
  isCanvasFrameInsideFrame,
  initializeCanvasFrameChildren,
  getCanvasFrameParentMap,
  getCanvasDescendantItemKeys,
  reparentCanvasItems,
} from "./canvas-model";
import {
  type CanvasContextMenu,
  isProjectId,
  isSupportedCanvasImageType,
  isCanvasImageUrl,
  isCanvasVideoType,
  getCanvasVideoDimensions,
  waitForVisibleCanvasMedia,
  getCanvasClipboardUrl,
  readCanvasClipboardUrl,
  parseCanvasHttpsUrl,
  getSafeCanvasLinkUrl,
  getCanvasDuplicateWarning,
  downloadCanvasImage,
  resolveCanvasMedia,
  type CanvasMediaUpload,
  CANVAS_MEDIA_PARALLEL_TRANSFERS,
  DEFAULT_CANVAS_FOLDER_NAME,
  CANVAS_LAYER_NAME_MAX_LENGTH,
  normalizeCanvasFolderName,
  isRecord,
  getCanvasMediaUploads,
  settleWithConcurrency,
  uploadCanvasMediaToR2,
  getCanvasMediaReadUrls,
  ensureCanvasImageSourceFile,
  type StoredCanvasMedia,
  removeCanvasMediaObjects,
  getCanvasErrorDetails,
  getMissingCanvasImageColumns,
  getCanvasImageErrorMessage,
  CANVAS_RESIZE_HANDLES,
  CANVAS_GRID_SIZE,
  CANVAS_ALIGNMENT_THRESHOLD,
  MIN_CANVAS_ZOOM,
  CANVAS_IMAGE_BUCKET,
  CANVAS_IMAGE_URL_TTL,
  CANVAS_IMAGE_SOURCES_MIGRATION,
  CANVAS_IMAGE_LAYOUT_MIGRATION,
} from "./canvas-media";
import {
  getCanvasVideoAutoplaySnapshot,
  subscribeToCanvasVideoAutoplay,
  saveCanvasVideoAutoplayPreference,
  getCanvasRulersVisibleSnapshot,
  subscribeToCanvasRulersVisible,
  saveCanvasRulersVisiblePreference,
  getCanvasRulerLabelsVisibleSnapshot,
  subscribeToCanvasRulerLabelsVisible,
  saveCanvasRulerLabelsVisiblePreference,
} from "./canvas-preferences";
import { buttonControls } from "./canvas-ui";

function CanvasPage({ projectId }: { projectId: string | null }) {
  const router = useRouter();
  const {
    continueProjectTransition,
    showProjectTransition,
    updateProjectTransitionProgress,
  } = useProjectTransition();
  const { sidebarOpen, setSidebarOpen } = useSidebarPreference();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [shapePickerOpen, setShapePickerOpen] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState("Select");
  const [frameDrawPreview, setFrameDrawPreview] =
    useState<CanvasFrameBounds | null>(null);
  const [selectedShape, setSelectedShape] = useState<CanvasShapeKind>("Square");
  const [canvasShapes, setCanvasShapes] = useState<CanvasShape[]>([]);
  const [canvasImages, setCanvasImagesState] = useState<CanvasImage[]>([]);
  const canvasImagesRef = useRef<CanvasImage[]>([]);
  const canvasImageSelectColumnsRef = useRef(CANVAS_IMAGE_COLUMNS);
  const pendingCanvasImageLayoutEditRef = useRef<{
    imageId: string;
    projectId: string | null;
    before: CanvasSnapshot;
  } | null>(null);
  const canvasImageLayoutSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const canvasImagesLoadedRef = useRef(!isProjectId(projectId));
  const [canvasItemOrder, setCanvasItemOrderState] = useState<string[]>([]);
  const canvasItemOrderRef = useRef<string[]>([]);
  const undoHistoryRef = useRef<CanvasHistoryEntry[]>([]);
  const redoHistoryRef = useRef<CanvasHistoryEntry[]>([]);
  const agentCanvasPreviewRef = useRef<CanvasAgentPreview | null>(null);
  const agentCanvasCheckpointsRef = useRef(
    new Map<string, { projectId: string | null; snapshot: CanvasSnapshot }>(),
  );
  const [canUndoCanvasAction, setCanUndoCanvasAction] = useState(false);
  const [canRedoCanvasAction, setCanRedoCanvasAction] = useState(false);
  const [isApplyingCanvasHistory, setIsApplyingCanvasHistory] = useState(false);
  const applyingCanvasHistoryRef = useRef(false);
  const [isSavingCanvasImagePosition, setIsSavingCanvasImagePosition] =
    useState(false);
  const [pendingCanvasImageDeletes, setPendingCanvasImageDeletes] = useState(0);
  const [imageDetails, setImageDetails] = useState<CanvasImage | null>(null);
  const [isLinkImportOpen, setIsLinkImportOpen] = useState(false);
  const [linkImportUrl, setLinkImportUrl] = useState("");
  const [linkImportError, setLinkImportError] = useState<string | null>(null);
  const [isEditingImageName, setIsEditingImageName] = useState(false);
  const [imageNameDraft, setImageNameDraft] = useState("");
  const [isSavingImageName, setIsSavingImageName] = useState(false);
  const [imageNameError, setImageNameError] = useState<string | null>(null);
  const [selectedCanvasItem, setSelectedCanvasItem] = useState<string | null>(
    null,
  );
  const [canvasFolderName, setCanvasFolderName] = useState(
    DEFAULT_CANVAS_FOLDER_NAME,
  );
  const [canvasItemNames, setCanvasItemNames] = useState<
    Record<string, string>
  >({});
  const canvasLayerItems = useMemo(() => {
    const results: CanvasSearchResult[] = canvasImages.map((image) => {
      const category =
        image.mimeType && isCanvasVideoType(image.mimeType) ? "Video" : "Image";
      const detail = image.sourceUrl ?? image.mimeType ?? "Canvas media";
      const key = `image:${image.id}`;
      const originalTitle = image.fileName || "Untitled media";
      const title = canvasItemNames[key] ?? originalTitle;

      return {
        key,
        itemId: image.id,
        itemType: "image",
        category,
        title,
        detail,
        searchableText: `${title} ${originalTitle} ${image.sourceUrl ?? ""} ${image.mimeType ?? ""} ${category}`,
      };
    });

    for (const shape of canvasShapes) {
      const key = `shape:${shape.id}`;
      if (shape.kind === "Link") {
        const safeUrl = getSafeCanvasLinkUrl(shape.url);
        const originalTitle = safeUrl
          ? new URL(safeUrl).hostname
          : "Invalid saved link";
        const title = canvasItemNames[key] ?? originalTitle;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Link",
          title,
          detail: shape.url,
          searchableText: `${title} ${originalTitle} ${shape.url} link`,
        });
      } else if (shape.kind === "Frame") {
        const title = canvasItemNames[key] ?? shape.name;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Frame",
          title,
          detail: `${shape.width} × ${shape.height}`,
          searchableText: `${title} ${shape.width} ${shape.height} frame`,
        });
      } else {
        const title = canvasItemNames[key] ?? shape.kind;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Shape",
          title,
          detail: "Canvas shape",
          searchableText: `${title} ${shape.kind} canvas shape`,
        });
      }
    }

    const parentByKey = getCanvasFrameParentMap(canvasShapes);

    const orderIndex = new Map(
      canvasItemOrder.map((key, index) => [key, index] as const),
    );

    return results
      .map((result) => ({
        ...result,
        parentKey: parentByKey.get(result.key),
      }))
      .sort(
        (left, right) =>
          (orderIndex.get(left.key) ?? Number.MAX_SAFE_INTEGER) -
            (orderIndex.get(right.key) ?? Number.MAX_SAFE_INTEGER) ||
          left.title.localeCompare(right.title),
      );
  }, [canvasImages, canvasItemNames, canvasItemOrder, canvasShapes]);
  const selectedCanvasLayout = useMemo<LayoutSettings | null>(() => {
    if (selectedCanvasItem?.startsWith("shape:")) {
      const shapeId = Number(selectedCanvasItem.slice("shape:".length));
      const frame = canvasShapes.find(
        (shape) => shape.id === shapeId && shape.kind === "Frame",
      );
      if (!frame || frame.kind !== "Frame") return null;

      return {
        kind: "frame",
        width: frame.width,
        height: frame.height,
        aspectLocked: frame.aspectLocked ?? false,
        fill: frame.fill ?? "#ffffff",
      };
    }

    if (selectedCanvasItem?.startsWith("image:")) {
      const imageId = selectedCanvasItem.slice("image:".length);
      const image = canvasImages.find(
        (canvasImage) => canvasImage.id === imageId,
      );
      if (!image || image.width === null || image.height === null) return null;

      return {
        kind: "image",
        width: image.width,
        height: image.height,
        aspectLocked: image.aspectLocked,
      };
    }
    return null;
  }, [canvasImages, canvasShapes, selectedCanvasItem]);
  const canvasColors = useMemo(() => {
    const colors = new Map<string, string>();
    for (const shape of canvasShapes) {
      if (shape.kind !== "Frame") continue;
      const color = shape.fill ?? "#ffffff";
      colors.set(color.toLowerCase(), color);
    }
    return [...colors.values()];
  }, [canvasShapes]);
  const canvasSearchResults = useMemo(() => {
    const terms = normalizeCanvasSearchText(searchQuery)
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (terms.length === 0) return [];

    return canvasLayerItems.filter((result) => {
      const searchableText = normalizeCanvasSearchText(result.searchableText);
      return terms.every((term) => searchableText.includes(term));
    });
  }, [canvasLayerItems, searchQuery]);
  const [isCheckingCanvasDuplicates, setIsCheckingCanvasDuplicates] =
    useState(false);
  const [canvasDuplicateWarning, setCanvasDuplicateWarning] = useState<
    string | null
  >(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [canvasError, setCanvasError] = useState<string | null>(null);
  const [canvasContextMenu, setCanvasContextMenu] =
    useState<CanvasContextMenu | null>(null);
  const [canvasEditableProjectId, setCanvasEditableProjectId] = useState<
    string | null
  >(null);
  const canvasVideoAutoplay = useSyncExternalStore(
    subscribeToCanvasVideoAutoplay,
    getCanvasVideoAutoplaySnapshot,
    () => true,
  );
  const subscribeToCanvasRulers = useCallback(
    (listener: () => void) =>
      subscribeToCanvasRulersVisible(projectId, listener),
    [projectId],
  );
  const getCanvasRulersVisible = useCallback(
    () => getCanvasRulersVisibleSnapshot(projectId),
    [projectId],
  );
  const canvasRulersVisible = useSyncExternalStore(
    subscribeToCanvasRulers,
    getCanvasRulersVisible,
    () => true,
  );
  const subscribeToCanvasRulerLabels = useCallback(
    (listener: () => void) =>
      subscribeToCanvasRulerLabelsVisible(projectId, listener),
    [projectId],
  );
  const getCanvasRulerLabelsVisible = useCallback(
    () => getCanvasRulerLabelsVisibleSnapshot(projectId),
    [projectId],
  );
  const canvasRulerLabelsVisible = useSyncExternalStore(
    subscribeToCanvasRulerLabels,
    getCanvasRulerLabelsVisible,
    () => true,
  );
  const [playingCanvasVideoIds, setPlayingCanvasVideoIds] = useState(
    () => new Set<string>(),
  );
  const menuRef = useRef<HTMLDivElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const zoomPanelRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasWorldRef = useRef<HTMLDivElement>(null);
  const canvasShapeIdRef = useRef(0);
  const canvasStateRef = useRef<CanvasState>({
    shapes: [],
    itemOrder: [],
    folderName: DEFAULT_CANVAS_FOLDER_NAME,
    itemNames: {},
    panX: 0,
    panY: 0,
    zoom: 1,
    gridVisible: false,
    gridOpacity: 50,
    snapToGrid: false,
  });
  const canvasStateLoadedRef = useRef(!isProjectId(projectId));
  // Saving stays off until the load confirms the signed-in user owns the
  // project, so viewers and failed loads never overwrite the saved canvas.
  const canvasCanSaveRef = useRef(false);
  const canvasStateProjectRef = useRef<string | null>(null);
  const canvasStateRevisionRef = useRef(0);
  const canvasStateChangeRef = useRef(0);
  const canvasStateSavedChangeRef = useRef(0);
  const canvasStateSavingRef = useRef(false);
  const canvasStateRetryDelayRef = useRef(0);
  const canvasAccessTokenRef = useRef<string | null>(null);
  const [canvasReloadKey, setCanvasReloadKey] = useState(0);
  const canvasLoadKey = isProjectId(projectId)
    ? `${projectId}:${canvasReloadKey}`
    : null;
  const initializedFrameMembershipKeyRef = useRef<string | null>(null);
  const [canvasStateReadyKey, setCanvasStateReadyKey] = useState<string | null>(
    null,
  );
  const [canvasImagesReadyKey, setCanvasImagesReadyKey] = useState<
    string | null
  >(null);
  const canvasStateSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const canvasStateSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const canvasMediaFingerprintCacheRef = useRef(
    new Map<string, Promise<CanvasMediaFingerprint>>(),
  );
  const canvasMessageDismissRef = useRef<HTMLButtonElement>(null);
  const canvasContextMenuRef = useRef<HTMLDivElement>(null);
  const canvasDragRef = useRef<CanvasDrag | null>(null);
  const deletingCanvasImageIdsRef = useRef(new Set<string>());
  const deletingCanvasFrameKeysRef = useRef(new Set<string>());
  const [isPanning, setIsPanning] = useState(false);
  const [movingCanvasItem, setMovingCanvasItem] = useState<string | null>(null);
  const [canvasAlignmentGuides, setCanvasAlignmentGuides] =
    useState<CanvasAlignmentGuides>({
      vertical: null,
      horizontal: null,
      gaps: [],
    });
  const [canvasGridVisible, setCanvasGridVisible] = useState(false);
  const [canvasGridOpacity, setCanvasGridOpacity] = useState(50);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [hasOtherCanvasTabOpen, setHasOtherCanvasTabOpen] = useState(false);
  const [isCanvasTabWarningDismissed, setIsCanvasTabWarningDismissed] =
    useState(false);
  const [hasCanvasContent, setHasCanvasContent] = useState(false);
  const showCanvasTabWarning =
    hasOtherCanvasTabOpen && !isCanvasTabWarningDismissed;
  const handleCanvasTabDuplicateChange = useCallback(
    (hasOtherTabOpen: boolean) => {
      setHasOtherCanvasTabOpen(hasOtherTabOpen);
      if (!hasOtherTabOpen) setIsCanvasTabWarningDismissed(false);
    },
    [],
  );

  useEffect(() => {
    if (showCanvasTabWarning) canvasMessageDismissRef.current?.focus();
  }, [showCanvasTabWarning]);

  const [zoomCollapsedSize, setZoomCollapsedSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const { flushCanvasStateSave, scheduleCanvasStateSave } = useCanvasPersistence({
    projectId,
    canvasStateRef,
    canvasStateLoadedRef,
    canvasCanSaveRef,
    canvasStateProjectRef,
    canvasStateRevisionRef,
    canvasStateChangeRef,
    canvasStateSavedChangeRef,
    canvasStateSavingRef,
    canvasStateRetryDelayRef,
    canvasAccessTokenRef,
    canvasStateSaveTimerRef,
    canvasStateSaveQueueRef,
    agentCanvasPreviewRef,
    agentCanvasCheckpointsRef,
    undoHistoryRef,
    redoHistoryRef,
    setCanvasEditableProjectId,
    setCanvasReloadKey,
    setCanUndoCanvasAction,
    setCanRedoCanvasAction,
    setCanvasError,
  });

  const {
    canvasPanRef,
    canvasZoomRef,
    canvasZoom,
    setCanvasPan,
    updateCanvasZoom,
    changeCanvasZoom,
    centerCanvasContent,
    fitCanvasContent,
    snapCanvasPosition,
    getCanvasPosition,
    getCanvasCenterPosition,
  } = useCanvasViewport({
    projectId,
    canvasRef,
    canvasWorldRef,
    canvasStateRef,
    scheduleCanvasStateSave,
    snapToGrid,
  });
  const {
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
  } = useCanvasImport({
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
  });
  const canRenameCanvasItems =
    isProjectId(projectId) &&
    canvasEditableProjectId === projectId &&
    !isUploadingImages &&
    !isImportingLink;

  const renameCanvasFolder = useCallback(
    (name: string) => {
      if (!canvasCanSaveRef.current) return;

      const folderName = normalizeCanvasFolderName(name);
      if (folderName === canvasStateRef.current.folderName) return;

      setCanvasFolderName(folderName);
      canvasStateRef.current = {
        ...canvasStateRef.current,
        folderName,
      };
      scheduleCanvasStateSave();
    },
    [scheduleCanvasStateSave],
  );

  const renameCanvasLayer = useCallback(
    (itemKey: string, name: string) => {
      if (!canvasCanSaveRef.current) return;
      const currentItem = canvasLayerItems.find((item) => item.key === itemKey);
      if (!currentItem) {
        setCanvasError("This layer no longer exists in the canvas.");
        return;
      }

      const layerName = name.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH);
      if (!layerName || currentItem.title === layerName) return;

      const itemNames = {
        ...canvasStateRef.current.itemNames,
        [itemKey]: layerName,
      };
      setCanvasItemNames(itemNames);
      canvasStateRef.current = {
        ...canvasStateRef.current,
        itemNames,
      };
      scheduleCanvasStateSave();
    },
    [canvasLayerItems, scheduleCanvasStateSave],
  );

  const updateCanvasItemOrder = useCallback(
    (itemOrder: string[]) => {
      canvasItemOrderRef.current = itemOrder;
      canvasStateRef.current = { ...canvasStateRef.current, itemOrder };
      setCanvasItemOrderState(itemOrder);
      scheduleCanvasStateSave();
    },
    [scheduleCanvasStateSave],
  );

  const syncCanvasItemOrder = useCallback(
    (shapes: CanvasShape[], images: CanvasImage[]) => {
      const itemOrder = normalizeCanvasItemOrder(
        canvasItemOrderRef.current,
        shapes,
        images,
      );
      if (
        itemOrder.length === canvasItemOrderRef.current.length &&
        itemOrder.every(
          (key, index) => key === canvasItemOrderRef.current[index],
        )
      ) {
        return;
      }
      updateCanvasItemOrder(itemOrder);
    },
    [updateCanvasItemOrder],
  );

  const setCanvasImages = useCallback(
    (update: CanvasImage[] | ((images: CanvasImage[]) => CanvasImage[])) => {
      const images =
        typeof update === "function" ? update(canvasImagesRef.current) : update;
      canvasImagesRef.current = images;
      setCanvasImagesState(images);
      syncCanvasItemOrder(canvasStateRef.current.shapes, images);
    },
    [syncCanvasItemOrder],
  );

  useLayoutEffect(() => {
    if (!selectedCanvasItem?.startsWith("image:")) return;
    const imageId = selectedCanvasItem.slice("image:".length);
    const image = canvasImages.find(
      (canvasImage) => canvasImage.id === imageId,
    );
    if (
      !image ||
      !image.signedUrl ||
      (image.width !== null && image.height !== null)
    ) {
      return;
    }

    const element = canvasWorldRef.current?.querySelector<HTMLElement>(
      `[data-canvas-image-id="${imageId}"]`,
    );
    if (!element) return;

    const measure = () => {
      const bounds = element.getBoundingClientRect();
      const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const width = Math.max(1, Math.round(bounds.width / zoom));
      const height = Math.max(1, Math.round(bounds.height / zoom));
      setCanvasImages((images) =>
        images.map((current) =>
          current.id === imageId &&
          (current.width === null || current.height === null)
            ? { ...current, width, height }
            : current,
        ),
      );
    };

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [canvasImages, canvasZoomRef, selectedCanvasItem, setCanvasImages]);

  function updateCanvasShapes(
    update: (shapes: CanvasShape[]) => CanvasShape[],
  ) {
    const shapes = update(canvasStateRef.current.shapes);
    canvasStateRef.current = { ...canvasStateRef.current, shapes };
    setCanvasShapes(shapes);
    syncCanvasItemOrder(shapes, canvasImagesRef.current);
    scheduleCanvasStateSave();
  }

  const {
    getCanvasSnapshot,
    applyCanvasSnapshotToMemory,
    updateCanvasHistoryAvailability,
    recordCanvasHistory,
    restoreImageInCanvasSnapshot,
    restoreCanvasSnapshot,
    undoCanvasAction,
    redoCanvasAction,
  } = useCanvasHistory({
    projectId,
    canvasStateRef,
    canvasImagesRef,
    canvasItemOrderRef,
    undoHistoryRef,
    redoHistoryRef,
    applyingCanvasHistoryRef,
    deletingCanvasImageIdsRef,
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
  });
  const {
    getCanvasAgentContext,
    previewCanvasAgentChanges,
    keepCanvasAgentChanges,
    discardCanvasAgentChanges,
    restoreCanvasAgentCheckpoint,
  } = useCanvasAgent({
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
  });

  const initializeLoadedFrameMembership = useCallback(() => {
    if (!canvasStateLoadedRef.current || !canvasImagesLoadedRef.current) return;
    const membershipKey = canvasLoadKey ?? "local";
    if (initializedFrameMembershipKeyRef.current === membershipKey) return;
    initializedFrameMembershipKeyRef.current = membershipKey;

    const initializedShapes = initializeCanvasFrameChildren(
      canvasStateRef.current.shapes,
      canvasImagesRef.current,
    );
    if (
      initializedShapes.some(
        (shape, index) => shape !== canvasStateRef.current.shapes[index],
      )
    ) {
      canvasStateRef.current = {
        ...canvasStateRef.current,
        shapes: initializedShapes,
      };
      setCanvasShapes(initializedShapes);
      scheduleCanvasStateSave();
    }
  }, [canvasLoadKey, scheduleCanvasStateSave]);

  function attachCanvasItemsToContainingFrames(
    items: { key: string; position: { x: number; y: number } }[],
  ) {
    if (items.length === 0) return;
    const frames = canvasStateRef.current.shapes.filter(
      (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
        shape.kind === "Frame",
    );
    const childKeysByFrame = new Map<number, string[]>();
    for (const item of items) {
      const parent = frames
        .filter((frame) => isCanvasPointInsideFrame(item.position, frame))
        .sort(
          (left, right) =>
            left.width * left.height - right.width * right.height,
        )[0];
      if (!parent) continue;
      const childKeys = childKeysByFrame.get(parent.id) ?? [];
      childKeys.push(item.key);
      childKeysByFrame.set(parent.id, childKeys);
    }

    if (childKeysByFrame.size === 0) return;
    updateCanvasShapes((shapesOnCanvas) => {
      let nextShapes = shapesOnCanvas;
      for (const [frameId, childKeys] of childKeysByFrame) {
        nextShapes = reparentCanvasItems(nextShapes, frameId, childKeys);
      }
      return nextShapes;
    });
  }

  function reparentCanvasItemToContainingFrame(
    key: string,
    position: { x: number; y: number },
  ) {
    const shapes = canvasStateRef.current.shapes;
    const frameKey = key.startsWith("shape:")
      ? key
      : null;
    const draggedFrame = frameKey
      ? shapes.find(
          (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
            shape.kind === "Frame" && `shape:${shape.id}` === frameKey,
        )
      : null;

    const descendantKeys = frameKey
      ? getCanvasDescendantItemKeys(shapes, frameKey)
      : new Set<string>();
    const frames = shapes.filter(
      (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
        shape.kind === "Frame" &&
        `shape:${shape.id}` !== frameKey &&
        !descendantKeys.has(`shape:${shape.id}`),
    );
    const parent = frames
      .filter((frame) =>
        draggedFrame
          ? isCanvasFrameInsideFrame(
              { ...draggedFrame, x: position.x, y: position.y },
              frame,
            )
          : isCanvasPointInsideFrame(position, frame),
      )
      .sort(
        (left, right) =>
          left.width * left.height - right.width * right.height,
      )[0];

    updateCanvasShapes((shapesOnCanvas) =>
      reparentCanvasItems(shapesOnCanvas, parent?.id ?? null, [key]),
    );
  }

  const focusCanvasSearchResult = useCallback(
    (resultKey: string) => {
      const result = canvasLayerItems.find(({ key }) => key === resultKey);
      if (!result) return;

      const canvas = canvasRef.current;
      const canvasWorld = canvasWorldRef.current;
      if (!canvas || !canvasWorld) return;

      const target = Array.from(canvasWorld.children).find((element) => {
        if (!(element instanceof HTMLElement)) return false;
        return result.itemType === "image"
          ? element.dataset.canvasImageId === result.itemId
          : element.dataset.canvasShapeId === result.itemId;
      });
      if (!(target instanceof HTMLElement)) return;

      const canvasBounds = canvas.getBoundingClientRect();
      const targetBounds = target.getBoundingClientRect();
      setSelectedCanvasItem(result.key);
      setCanvasPan(
        canvasPanRef.current.x +
          canvasBounds.left +
          canvasBounds.width / 2 -
          (targetBounds.left + targetBounds.width / 2),
        canvasPanRef.current.y +
          canvasBounds.top +
          canvasBounds.height / 2 -
          (targetBounds.top + targetBounds.height / 2),
        true,
      );
      setMenuOpen(false);
    },
    [canvasLayerItems, canvasPanRef, setCanvasPan],
  );

  function updateCanvasGridVisible(gridVisible: boolean) {
    canvasStateRef.current = { ...canvasStateRef.current, gridVisible };
    setCanvasGridVisible(gridVisible);
    scheduleCanvasStateSave();
  }

  function updateCanvasGridOpacity(gridOpacity: number) {
    canvasStateRef.current = { ...canvasStateRef.current, gridOpacity };
    setCanvasGridOpacity(gridOpacity);
    scheduleCanvasStateSave();
  }

  function updateSnapToGrid(snapToGrid: boolean) {
    canvasStateRef.current = { ...canvasStateRef.current, snapToGrid };
    setSnapToGrid(snapToGrid);
    scheduleCanvasStateSave();
  }

  function updateCanvasRulersVisible(visible: boolean) {
    saveCanvasRulersVisiblePreference(projectId, visible);
  }

  function updateCanvasRulerLabelsVisible(visible: boolean) {
    saveCanvasRulerLabelsVisiblePreference(projectId, visible);
  }

  useEffect(() => {
    const handleZoomShortcuts = (event: KeyboardEvent) => {
      if (
        showCanvasTabWarning ||
        event.defaultPrevented ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }

      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        setActiveTool("Frame");
        setShapePickerOpen(false);
        setCommandMenuOpen(false);
        return;
      }

      if (!event.metaKey && !event.ctrlKey && event.shiftKey) {
        const key = event.key.toLowerCase();
        if (key === "c" || event.code === "KeyC") {
          event.preventDefault();
          centerCanvasContent();
        } else if (event.code === "Digit1" || event.key === "!") {
          event.preventDefault();
          fitCanvasContent();
        }
        return;
      }

      if (!event.metaKey && !event.ctrlKey) return;
      if (
        event.key === "+" ||
        event.key === "=" ||
        event.code === "NumpadAdd"
      ) {
        event.preventDefault();
        changeCanvasZoom(1);
      } else if (
        event.key === "-" ||
        event.key === "_" ||
        event.code === "NumpadSubtract"
      ) {
        event.preventDefault();
        changeCanvasZoom(-1);
      } else if (event.key === "0" || event.code === "Numpad0") {
        event.preventDefault();
        updateCanvasZoom(1, true);
      }
    };

    window.addEventListener("keydown", handleZoomShortcuts, true);
    return () => window.removeEventListener("keydown", handleZoomShortcuts, true);
  }, [
    centerCanvasContent,
    changeCanvasZoom,
    fitCanvasContent,
    showCanvasTabWarning,
    updateCanvasZoom,
  ]);

  function toggleCanvasVideoAutoplay() {
    const nextAutoplay = !canvasVideoAutoplay;
    saveCanvasVideoAutoplayPreference(nextAutoplay);

    const videos = canvasWorldRef.current?.querySelectorAll("video");
    videos?.forEach((video) => {
      if (!nextAutoplay) {
        video.pause();
        return;
      }

      void video.play().catch((error: unknown) => {
        console.error("Could not autoplay canvas video:", error);
        setCanvasError("Could not autoplay this video. Use its play button.");
      });
    });
  }

  function handleCanvasVideoMouseEnter(
    event: ReactMouseEvent<HTMLVideoElement>,
  ) {
    const video = event.currentTarget;
    if (!video.paused) {
      video.muted = false;
      return;
    }

    video.muted = true;
    void video
      .play()
      .then(() => {
        video.muted = !video.matches(":hover");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Could not autoplay canvas video on hover:", error);
        setCanvasError("Could not autoplay this video. Use its play button.");
      });
  }

  function handleCanvasVideoMouseLeave(
    event: ReactMouseEvent<HTMLVideoElement>,
  ) {
    const video = event.currentTarget;
    video.muted = true;
    if (!canvasVideoAutoplay) video.pause();
  }

  function toggleCanvasVideoPlayback(
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    event.stopPropagation();
    const video = event.currentTarget.parentElement?.querySelector("video");
    if (!video) return;

    if (video.paused) {
      void video.play().catch((error: unknown) => {
        console.error("Could not play canvas video:", error);
        setCanvasError("Could not play this video.");
      });
    } else {
      video.pause();
    }
  }

  function updateCanvasVideoPlayingState(videoId: string, isPlaying: boolean) {
    setPlayingCanvasVideoIds((current) => {
      const next = new Set(current);
      if (isPlaying) {
        next.add(videoId);
      } else {
        next.delete(videoId);
      }
      return next;
    });
  }

  function updateSelectedCanvasLayout(update: LayoutSettingsUpdate) {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink
    ) {
      return;
    }
    if (selectedCanvasItem?.startsWith("shape:")) {
      const shapeId = Number(selectedCanvasItem.slice("shape:".length));
      const selectedFrame = canvasStateRef.current.shapes.find(
        (shape) => shape.id === shapeId && shape.kind === "Frame",
      );
      if (!selectedFrame || selectedFrame.kind !== "Frame") return;

      const nextFrame = { ...selectedFrame, ...update };
      if (selectedFrame.aspectLocked && update.width !== undefined && update.height === undefined) {
        nextFrame.height =
          (update.width * selectedFrame.height) / selectedFrame.width;
      } else if (
        selectedFrame.aspectLocked &&
        update.height !== undefined &&
        update.width === undefined
      ) {
        nextFrame.width =
          (update.height * selectedFrame.width) / selectedFrame.height;
      }

      if (
        nextFrame.width === selectedFrame.width &&
        nextFrame.height === selectedFrame.height &&
        nextFrame.aspectLocked === selectedFrame.aspectLocked &&
        (nextFrame.fill ?? "#ffffff") === (selectedFrame.fill ?? "#ffffff")
      ) {
        return;
      }

      const before = getCanvasSnapshot();
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((shape) =>
          shape.id === selectedFrame.id && shape.kind === "Frame"
            ? nextFrame
            : shape,
        ),
      );
      recordCanvasHistory(before, getCanvasSnapshot());
      return;
    }

    if (!selectedCanvasItem?.startsWith("image:")) return;
    const imageId = selectedCanvasItem.slice("image:".length);
    const image = canvasImagesRef.current.find(
      (canvasImage) => canvasImage.id === imageId,
    );
    if (!image || image.width === null || image.height === null) return;

    const nextImage = { ...image, ...update };
    if (image.aspectLocked && update.width !== undefined && update.height === undefined) {
      nextImage.height = (update.width * image.height) / image.width;
    } else if (
      image.aspectLocked &&
      update.height !== undefined &&
      update.width === undefined
    ) {
      nextImage.width = (update.height * image.width) / image.height;
    }
    if (
      nextImage.width === image.width &&
      nextImage.height === image.height &&
      nextImage.aspectLocked === image.aspectLocked
    ) {
      return;
    }

    const pending = pendingCanvasImageLayoutEditRef.current;
    if (!pending || pending.imageId !== image.id) {
      pendingCanvasImageLayoutEditRef.current = {
        imageId: image.id,
        projectId: isProjectId(projectId) ? projectId : null,
        before: getCanvasSnapshot(),
      };
    }
    setCanvasImages((images) =>
      images.map((current) => (current.id === image.id ? nextImage : current)),
    );
    if (update.aspectLocked !== undefined) {
      void commitCanvasImageLayoutEdit();
    }
  }

  async function commitCanvasImageLayoutEdit() {
    const pending = pendingCanvasImageLayoutEditRef.current;
    if (!pending) return;
    pendingCanvasImageLayoutEditRef.current = null;

    const image = canvasImagesRef.current.find(
      (canvasImage) => canvasImage.id === pending.imageId,
    );
    const previousImage = pending.before.images.find(
      (canvasImage) => canvasImage.id === pending.imageId,
    );
    if (!image || !previousImage) return;
    const after = getCanvasSnapshot();
    if (
      image.width === previousImage.width &&
      image.height === previousImage.height &&
      image.aspectLocked === previousImage.aspectLocked
    ) {
      return;
    }

    if (!pending.projectId) {
      recordCanvasHistory(pending.before, after);
      return;
    }

    const save = canvasImageLayoutSaveQueueRef.current.then(async () => {
      const { data, error } = await createBrowserSupabaseClient()
        .from("project_canvas_images")
        .update({
          width: image.width,
          height: image.height,
          aspect_locked: image.aspectLocked,
        })
        .eq("id", image.id)
        .eq("project_id", pending.projectId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("You do not have permission to resize this image.");
      }
    });
    canvasImageLayoutSaveQueueRef.current = save.catch(() => undefined);

    setIsSavingCanvasImagePosition(true);
    try {
      await save;
      recordCanvasHistory(pending.before, after);
    } catch (error) {
      console.error("Could not save inspiration image dimensions:", error);
      setCanvasImages((images) =>
        images.map((current) =>
          current.id === image.id &&
          current.width === image.width &&
          current.height === image.height &&
          current.aspectLocked === image.aspectLocked
            ? {
                ...current,
                width: previousImage.width,
                height: previousImage.height,
                aspectLocked: previousImage.aspectLocked,
              }
            : current,
        ),
      );
      setCanvasError(
        `Could not save the image layout. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      setIsSavingCanvasImagePosition(false);
    }
  }

  function getDraggedPosition(
    drag: Extract<CanvasDrag, { kind: "shape" | "image" }>,
    clientX: number,
    clientY: number,
  ) {
    const startX = drag.kind === "shape" ? drag.shapeX : drag.imageX;
    const startY = drag.kind === "shape" ? drag.shapeY : drag.imageY;
    return snapCanvasPosition(
      startX + (clientX - drag.startX) / canvasZoom,
      startY + (clientY - drag.startY) / canvasZoom,
    );
  }

  function getCanvasImageAlignment(
    drag: Extract<CanvasDrag, { kind: "image" }>,
    position: { x: number; y: number },
  ) {
    const canvas = canvasRef.current;
    if (!canvas) {
      return {
        position,
        guides: { vertical: null, horizontal: null, gaps: [] },
      };
    }

    const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    const offsetX = (position.x - drag.imageX) * zoom;
    const offsetY = (position.y - drag.imageY) * zoom;
    const movingBounds = {
      left: drag.imageBounds.left + offsetX,
      right: drag.imageBounds.right + offsetX,
      top: drag.imageBounds.top + offsetY,
      bottom: drag.imageBounds.bottom + offsetY,
    };
    const movingX = [
      movingBounds.left,
      (movingBounds.left + movingBounds.right) / 2,
      movingBounds.right,
    ];
    const movingY = [
      movingBounds.top,
      (movingBounds.top + movingBounds.bottom) / 2,
      movingBounds.bottom,
    ];
    let verticalSnap: {
      offset: number;
      coordinate: number;
      anchorIndex: number;
    } | null = null;
    let horizontalSnap: {
      offset: number;
      coordinate: number;
      anchorIndex: number;
    } | null = null;

    for (const bounds of drag.alignmentTargets) {
      const targetX = [
        bounds.left,
        (bounds.left + bounds.right) / 2,
        bounds.right,
      ];
      const targetY = [
        bounds.top,
        (bounds.top + bounds.bottom) / 2,
        bounds.bottom,
      ];

      for (let index = 0; index < 3; index += 1) {
        const xOffset = targetX[index] - movingX[index];
        if (
          Math.abs(xOffset) <= CANVAS_ALIGNMENT_THRESHOLD &&
          (!verticalSnap || Math.abs(xOffset) < Math.abs(verticalSnap.offset))
        ) {
          verticalSnap = {
            offset: xOffset,
            coordinate: targetX[index],
            anchorIndex: index,
          };
        }

        const yOffset = targetY[index] - movingY[index];
        if (
          Math.abs(yOffset) <= CANVAS_ALIGNMENT_THRESHOLD &&
          (!horizontalSnap ||
            Math.abs(yOffset) < Math.abs(horizontalSnap.offset))
        ) {
          horizontalSnap = {
            offset: yOffset,
            coordinate: targetY[index],
            anchorIndex: index,
          };
        }
      }
    }

    const canvasBounds = canvas.getBoundingClientRect();
    const alignedPosition = {
      x: position.x + (verticalSnap?.offset ?? 0) / zoom,
      y: position.y + (horizontalSnap?.offset ?? 0) / zoom,
    };
    const alignedBounds = {
      left: movingBounds.left + (verticalSnap?.offset ?? 0),
      right: movingBounds.right + (verticalSnap?.offset ?? 0),
      top: movingBounds.top + (horizontalSnap?.offset ?? 0),
      bottom: movingBounds.bottom + (horizontalSnap?.offset ?? 0),
    };
    const getGapMeasurements = (
      direction: CanvasGapMeasurement["direction"],
      snap: typeof verticalSnap,
    ): CanvasGapMeasurement[] => {
      if (!snap) return [];

      const isHorizontal = direction === "horizontal";
      const inlineCoordinate = snap.coordinate;
      const movingInlineAnchors = isHorizontal
        ? [
            alignedBounds.top,
            (alignedBounds.top + alignedBounds.bottom) / 2,
            alignedBounds.bottom,
          ]
        : [
            alignedBounds.left,
            (alignedBounds.left + alignedBounds.right) / 2,
            alignedBounds.right,
          ];
      const inlineOrigin = isHorizontal ? canvasBounds.top : canvasBounds.left;
      const gapItems: {
        bounds: CanvasAlignmentBounds;
        isMoving: boolean;
      }[] = drag.alignmentTargets
        .filter((bounds) => {
          const anchors = isHorizontal
            ? [bounds.top, (bounds.top + bounds.bottom) / 2, bounds.bottom]
            : [
                bounds.left,
                (bounds.left + bounds.right) / 2,
                bounds.right,
              ];
          return (
            Math.abs(
              anchors[snap.anchorIndex] - movingInlineAnchors[snap.anchorIndex],
            ) <= CANVAS_ALIGNMENT_THRESHOLD
          );
        })
        .map((bounds) => ({ bounds, isMoving: false }));
      gapItems.push({ bounds: alignedBounds, isMoving: true });
      gapItems.sort((left, right) =>
        isHorizontal
          ? left.bounds.left - right.bounds.left
          : left.bounds.top - right.bounds.top,
      );

      const gaps: {
        measurement: CanvasGapMeasurement;
        touchesMoving: boolean;
      }[] = [];
      for (let index = 0; index < gapItems.length - 1; index += 1) {
        const first = gapItems[index];
        const next = gapItems[index + 1];
        const start = isHorizontal ? first.bounds.right : first.bounds.bottom;
        const end = isHorizontal ? next.bounds.left : next.bounds.top;
        if (end < start) continue;

        gaps.push({
          measurement: {
            direction,
            start: start - (isHorizontal ? canvasBounds.left : canvasBounds.top),
            end: end - (isHorizontal ? canvasBounds.left : canvasBounds.top),
            coordinate: inlineCoordinate - inlineOrigin,
            distance: Math.round((end - start) / zoom),
            isEqual: false,
          },
          touchesMoving: first.isMoving || next.isMoving,
        });
      }

      return gaps
        .filter(
          (gap) =>
            gap.touchesMoving ||
            gaps.some(
              (other) =>
                other.touchesMoving &&
                other.measurement.distance === gap.measurement.distance,
            ),
        )
        .map((gap) => ({
          ...gap.measurement,
          isEqual: gaps.some(
            (other) =>
              other !== gap &&
              other.measurement.distance === gap.measurement.distance,
          ),
        }));
    };

    return {
      position: alignedPosition,
      guides: {
        vertical: verticalSnap
          ? verticalSnap.coordinate - canvasBounds.left
          : null,
        horizontal: horizontalSnap
          ? horizontalSnap.coordinate - canvasBounds.top
          : null,
        gaps: [
          ...getGapMeasurements("horizontal", horizontalSnap),
          ...getGapMeasurements("vertical", verticalSnap),
        ],
      },
    };
  }

  function getCanvasResizeAlignment(
    drag: Extract<CanvasDrag, { kind: "resize" }>,
    proposed: { x: number; y: number; width: number; height: number },
  ) {
    const canvasBounds = canvasRef.current?.getBoundingClientRect();
    const emptyGuides = { vertical: null, horizontal: null, gaps: [] };
    if (!canvasBounds) return { bounds: proposed, guides: emptyGuides };

    const horizontalDirection = drag.handle.includes("w")
      ? -1
      : drag.handle.includes("e")
        ? 1
        : 0;
    const verticalDirection = drag.handle.includes("n")
      ? -1
      : drag.handle.includes("s")
        ? 1
        : 0;
    const zoom = drag.startZoom;
    const getScreenBounds = (bounds: typeof proposed): CanvasAlignmentBounds => {
      const left =
        drag.initialBounds.left +
        ((bounds.x - drag.itemX) -
          (bounds.width - drag.width) / 2) *
          zoom;
      const top =
        drag.initialBounds.top +
        ((bounds.y - drag.itemY) -
          (bounds.height - drag.height) / 2) *
          zoom;
      return {
        left,
        right: left + bounds.width * zoom,
        top,
        bottom: top + bounds.height * zoom,
      };
    };
    const getAnchors = (bounds: CanvasAlignmentBounds) => ({
      x: [bounds.left, (bounds.left + bounds.right) / 2, bounds.right],
      y: [bounds.top, (bounds.top + bounds.bottom) / 2, bounds.bottom],
    });
    const ratio = drag.width / drag.height;
    const getCandidate = (
      bounds: typeof proposed,
      axis: "x" | "y",
    ) => {
      const screen = getScreenBounds(bounds);
      const anchors = getAnchors(screen)[axis];
      const handleDirection = axis === "x" ? horizontalDirection : verticalDirection;
      const aspectDrivenDirection =
        axis === "x" ? verticalDirection : horizontalDirection;
      if (handleDirection === 0 && (!drag.aspectLocked || aspectDrivenDirection === 0)) {
        return null;
      }

      const dimension = axis === "x" ? bounds.width : bounds.height;
      const screenPerDimension = axis === "x" ? zoom : zoom;
      const coefficients =
        handleDirection !== 0
          ? handleDirection > 0
            ? [0, 0.5, 1]
            : [-1, -0.5, 0]
          : [-0.5, 0, 0.5];
      const targets = drag.alignmentTargets.flatMap((target) => {
        const targetAnchors = getAnchors(target)[axis];
        return targetAnchors.map((coordinate, anchorIndex) => {
          const offset = coordinate - anchors[anchorIndex];
          const coefficient = coefficients[anchorIndex];
          if (Math.abs(offset) > CANVAS_ALIGNMENT_THRESHOLD) return null;
          if (coefficient === 0 && Math.abs(offset) > 0.5) return null;

          const dimensionDelta =
            coefficient === 0
              ? 0
              : offset / (coefficient * screenPerDimension);
          if (dimension + dimensionDelta < 1) return null;

          return {
            offset,
            coordinate,
            dimensionDelta,
            anchorIndex,
          };
        }).filter((candidate) => candidate !== null);
      });

      return targets.reduce<(typeof targets)[number] | null>(
        (best, candidate) =>
          !best || Math.abs(candidate.offset) < Math.abs(best.offset)
            ? candidate
            : best,
        null,
      );
    };
    const applyAxisSnap = (
      bounds: typeof proposed,
      axis: "x" | "y",
      candidate: NonNullable<ReturnType<typeof getCandidate>>,
    ) => {
      const dimensionDelta = candidate.dimensionDelta;
      const widthDelta =
        axis === "x"
          ? dimensionDelta
          : drag.aspectLocked
            ? dimensionDelta * ratio
            : 0;
      const heightDelta =
        axis === "y"
          ? dimensionDelta
          : drag.aspectLocked
            ? dimensionDelta / ratio
            : 0;
      return {
        x:
          bounds.x +
          (horizontalDirection * widthDelta) / 2,
        y:
          bounds.y +
          (verticalDirection * heightDelta) / 2,
        width: bounds.width + widthDelta,
        height: bounds.height + heightDelta,
      };
    };

    let bounds = proposed;
    let vertical: number | null = null;
    let horizontal: number | null = null;
    const xCandidate = getCandidate(bounds, "x");
    const yCandidate = getCandidate(bounds, "y");

    if (drag.aspectLocked) {
      const candidate =
        xCandidate &&
        (!yCandidate ||
          Math.abs(xCandidate.offset) <= Math.abs(yCandidate.offset))
          ? xCandidate
          : yCandidate;
      if (candidate) {
        const axis = candidate === xCandidate ? "x" : "y";
        bounds = applyAxisSnap(bounds, axis, candidate);
        if (axis === "x") vertical = candidate.coordinate - canvasBounds.left;
        else horizontal = candidate.coordinate - canvasBounds.top;

        const aligned = getAnchors(getScreenBounds(bounds));
        if (axis !== "x") {
          const next = getCandidate(bounds, "x");
          if (next && Math.abs(aligned.x[next.anchorIndex] - next.coordinate) <= 0.5) {
            vertical = next.coordinate - canvasBounds.left;
          }
        }
        if (axis !== "y") {
          const next = getCandidate(bounds, "y");
          if (next && Math.abs(aligned.y[next.anchorIndex] - next.coordinate) <= 0.5) {
            horizontal = next.coordinate - canvasBounds.top;
          }
        }
      }
    } else {
      if (xCandidate) {
        bounds = applyAxisSnap(bounds, "x", xCandidate);
        vertical = xCandidate.coordinate - canvasBounds.left;
      }
      const nextYCandidate = getCandidate(bounds, "y");
      if (nextYCandidate) {
        bounds = applyAxisSnap(bounds, "y", nextYCandidate);
        horizontal = nextYCandidate.coordinate - canvasBounds.top;
      }
    }

    return {
      bounds,
      guides: { vertical, horizontal, gaps: [] },
    };
  }

  function getCanvasResizeAlignmentTargets(itemKey: string) {
    return Array.from(
      canvasWorldRef.current?.querySelectorAll<HTMLElement>(
        "[data-canvas-image-id], [data-canvas-shape-id]",
      ) ?? [],
    ).flatMap((element) => {
      const key = element.dataset.canvasImageId
        ? `image:${element.dataset.canvasImageId}`
        : element.dataset.canvasShapeId
          ? `shape:${element.dataset.canvasShapeId}`
          : null;
      if (key === itemKey) return [];
      const target = element.getBoundingClientRect();
      return target.width > 0 && target.height > 0
        ? [
            {
              left: target.left,
              right: target.right,
              top: target.top,
              bottom: target.bottom,
            },
          ]
        : [];
    });
  }

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      (applyingCanvasHistoryRef.current && !agentCanvasPreviewRef.current) ||
      isImportingLink ||
      isUploadingImages ||
      isSavingCanvasImagePosition
    ) {
      return;
    }
    setCanvasAlignmentGuides({
      vertical: null,
      horizontal: null,
      gaps: [],
    });
    if (!event.isPrimary || event.button !== 0) return;

    const eventTarget = event.target instanceof Element ? event.target : null;
    if (eventTarget?.closest("[data-canvas-context-menu]")) return;
    setCanvasContextMenu(null);
    if (
      agentCanvasPreviewRef.current &&
      (activeTool !== "Select" ||
        eventTarget?.closest(
          "[data-canvas-shape-id], [data-canvas-image-id]",
        ))
    ) {
      return;
    }
    if (activeTool === "Shape") return;
    if (eventTarget?.closest("[data-canvas-text-editor]")) return;
    const linkAnchor = eventTarget?.closest<HTMLElement>(
      "[data-canvas-link-anchor]",
    );
    if (linkAnchor && activeTool !== "Erase") {
      const shapeId = Number(
        linkAnchor.closest<HTMLElement>("[data-canvas-shape-id]")?.dataset
          .canvasShapeId,
      );
      if (Number.isInteger(shapeId)) {
        setSelectedCanvasItem(`shape:${shapeId}`);
      }
      return;
    }

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });

    if (activeTool === "Frame") {
      const startPosition = getCanvasPosition(event.clientX, event.clientY);
      if (!startPosition) return;

      event.currentTarget.setPointerCapture(event.pointerId);
      canvasDragRef.current = {
        kind: "frame",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startPosition,
      };
      setSelectedCanvasItem(null);
      setFrameDrawPreview({
        x: startPosition.x,
        y: startPosition.y,
        width: 0,
        height: 0,
      });
      return;
    }

    const resizeHandleElement = eventTarget?.closest<HTMLElement>(
      "[data-canvas-resize-handle]",
    );
    const resizeHandleId = resizeHandleElement?.dataset.canvasResizeHandle;
    const resizeHandleConfig = CANVAS_RESIZE_HANDLES.find(
      (handle) => handle.id === resizeHandleId,
    );
    if (
      activeTool === "Select" &&
      resizeHandleId &&
      resizeHandleConfig
    ) {
      const handle = resizeHandleConfig.id;
      const shapeElement = resizeHandleElement?.closest<HTMLElement>(
        "[data-canvas-shape-id]",
      );
      const shapeId = Number(shapeElement?.dataset.canvasShapeId);
      const shape = canvasShapes.find(
        (canvasShape) =>
          canvasShape.id === shapeId && canvasShape.kind === "Frame",
      );
      if (shape && shape.kind === "Frame") {
        const bounds = shapeElement?.getBoundingClientRect();
        if (!bounds) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setSelectedCanvasItem(`shape:${shape.id}`);
        canvasDragRef.current = {
          kind: "resize",
          itemType: "frame",
          itemId: String(shape.id),
          handle,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          itemX: shape.x,
          itemY: shape.y,
          startZoom: Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM),
          initialBounds: {
            left: bounds.left,
            right: bounds.right,
            top: bounds.top,
            bottom: bounds.bottom,
          },
          alignmentTargets: getCanvasResizeAlignmentTargets(
            `shape:${shape.id}`,
          ),
          width: shape.width,
          height: shape.height,
          initialWidth: shape.width,
          initialHeight: shape.height,
          aspectLocked: shape.aspectLocked ?? false,
        };
        setMovingCanvasItem(`shape:${shape.id}`);
        return;
      }

      const imageElement = resizeHandleElement?.closest<HTMLElement>(
        "[data-canvas-image-id]",
      );
      const imageId = imageElement?.dataset.canvasImageId;
      const image = canvasImages.find(
        (canvasImage) => canvasImage.id === imageId,
      );
      const bounds = imageElement?.getBoundingClientRect();
      if (image && imageElement && bounds && bounds.width > 0 && bounds.height > 0) {
        const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
        event.currentTarget.setPointerCapture(event.pointerId);
        setSelectedCanvasItem(`image:${image.id}`);
        canvasDragRef.current = {
          kind: "resize",
          itemType: "image",
          itemId: image.id,
          handle,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          itemX: image.x,
          itemY: image.y,
          startZoom: zoom,
          initialBounds: {
            left: bounds.left,
            right: bounds.right,
            top: bounds.top,
            bottom: bounds.bottom,
          },
          alignmentTargets: getCanvasResizeAlignmentTargets(
            `image:${image.id}`,
          ),
          width: image.width ?? bounds.width / zoom,
          height: image.height ?? bounds.height / zoom,
          initialWidth: image.width,
          initialHeight: image.height,
          aspectLocked: image.aspectLocked,
        };
        setMovingCanvasItem(`image:${image.id}`);
        return;
      }
    }

    if (activeTool === "Erase") {
      const shapeElement = eventTarget?.closest<HTMLElement>(
        "[data-canvas-shape-id]",
      );
      const shapeId = Number(shapeElement?.dataset.canvasShapeId);
      const shape = canvasShapes.find(
        (canvasShape) => canvasShape.id === shapeId,
      );
      if (shape) {
        void deleteCanvasItem(`shape:${shape.id}`);
        return;
      }

      const imageElement = eventTarget?.closest<HTMLElement>(
        "[data-canvas-image-id]",
      );
      const imageId = imageElement?.dataset.canvasImageId;
      const image = canvasImages.find(
        (canvasImage) => canvasImage.id === imageId,
      );
      if (image) {
        void deleteCanvasImage(image);
        return;
      }

      setSelectedCanvasItem(null);
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    const target = activeTool === "Select" ? eventTarget : null;
    const shapeElement = target?.closest<HTMLElement>("[data-canvas-shape-id]");
    const shapeId = Number(shapeElement?.dataset.canvasShapeId);
    const shape = canvasShapes.find(
      (canvasShape) => canvasShape.id === shapeId,
    );

    if (shape) {
      const descendants =
        shape.kind === "Frame"
          ? getCanvasDescendantItemKeys(
              canvasShapes,
              `shape:${shape.id}`,
            )
          : new Set<string>();
      const nestedShapePositions =
        shape.kind === "Frame"
          ? canvasShapes.flatMap((canvasShape) => {
              return descendants.has(`shape:${canvasShape.id}`)
                ? [{ id: canvasShape.id, x: canvasShape.x, y: canvasShape.y }]
                : [];
            })
          : [];
      const nestedImagePositions =
        shape.kind === "Frame"
          ? canvasImages.flatMap((image) =>
              descendants.has(`image:${image.id}`)
                ? [{ id: image.id, x: image.x, y: image.y }]
                : [],
            )
          : [];
      setSelectedCanvasItem(`shape:${shape.id}`);
      canvasDragRef.current = {
        kind: "shape",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        shapeId: shape.id,
        shapeX: shape.x,
        shapeY: shape.y,
        nestedShapePositions,
        nestedImagePositions,
      };
      setMovingCanvasItem(`shape:${shape.id}`);
      return;
    }

    const imageElement = target?.closest<HTMLElement>("[data-canvas-image-id]");
    const imageId = imageElement?.dataset.canvasImageId;
    const image = canvasImages.find(
      (canvasImage) => canvasImage.id === imageId,
    );
    if (image && imageElement) {
      const bounds = imageElement.getBoundingClientRect();
      const alignmentTargets = Array.from(
        canvasWorldRef.current?.querySelectorAll<HTMLElement>(
          "[data-canvas-image-id], [data-canvas-shape-id]",
        ) ?? [],
      ).flatMap((element) => {
        if (element.dataset.canvasImageId === image.id) return [];
        const target = element.getBoundingClientRect();
        return target.width > 0 && target.height > 0
          ? [
              {
                left: target.left,
                right: target.right,
                top: target.top,
                bottom: target.bottom,
              },
            ]
          : [];
      });
      setSelectedCanvasItem(`image:${image.id}`);
      canvasDragRef.current = {
        kind: "image",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        imageId: image.id,
        imageX: image.x,
        imageY: image.y,
        imageBounds: {
          left: bounds.left,
          right: bounds.right,
          top: bounds.top,
          bottom: bounds.bottom,
        },
        alignmentTargets,
      };
      setMovingCanvasItem(`image:${image.id}`);
      return;
    }

    if (activeTool === "Select") setSelectedCanvasItem(null);
    canvasDragRef.current = {
      kind: "pan",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: canvasPanRef.current.x,
      panY: canvasPanRef.current.y,
    };
    setIsPanning(true);
  }

  function handleCanvasContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    const eventTarget = event.target instanceof Element ? event.target : null;
    if (
      eventTarget?.closest(
        "[data-canvas-image-id], [data-canvas-shape-id], [data-canvas-text-editor]",
      )
    ) {
      return;
    }

    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = getCanvasPosition(event.clientX, event.clientY);
    if (!position) return;

    const menuWidth = 144;
    const menuHeight = 44;
    const gutter = 8;
    setCanvasContextMenu({
      left: Math.max(
        gutter,
        Math.min(event.clientX - bounds.left, bounds.width - menuWidth - gutter),
      ),
      top: Math.max(
        gutter,
        Math.min(event.clientY - bounds.top, bounds.height - menuHeight - gutter),
      ),
      position,
    });
  }

  function handleCanvasClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
      isUploadingImages
    ) {
      return;
    }
    if (activeTool !== "Shape") return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        "[data-canvas-image-id], [data-canvas-shape-id]:not([data-canvas-frame])",
      )
    ) {
      return;
    }
    const position = getCanvasPosition(event.clientX, event.clientY);
    if (!position) return;

    canvasRef.current?.focus({ preventScroll: true });
    const id = canvasShapeIdRef.current++;
    const before = getCanvasSnapshot();
    const newShape: CanvasShape = {
      id,
      kind: selectedShape,
      x: position.x,
      y: position.y,
    };
    updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, newShape]);
    attachCanvasItemsToContainingFrames([
      { key: `shape:${id}`, position },
    ]);
    recordCanvasHistory(before, getCanvasSnapshot());
    setSelectedCanvasItem(`shape:${id}`);
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = canvasDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.kind === "frame") {
      const endPosition = getCanvasPosition(event.clientX, event.clientY);
      if (!endPosition) return;
      setFrameDrawPreview(
        getCanvasFrameBounds(drag.startPosition, endPosition),
      );
      return;
    }

    if (drag.kind === "pan") {
      setCanvasPan(
        drag.panX + event.clientX - drag.startX,
        drag.panY + event.clientY - drag.startY,
      );
      return;
    }

    if (drag.kind === "resize") {
      const resizedBounds = getCanvasResizeBounds(
        drag,
        event.clientX,
        event.clientY,
      );
      const { bounds, guides } = getCanvasResizeAlignment(
        drag,
        resizedBounds,
      );
      setCanvasAlignmentGuides(guides);
      if (drag.itemType === "frame") {
        const shapeId = Number(drag.itemId);
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) =>
            shape.id === shapeId && shape.kind === "Frame"
              ? { ...shape, ...bounds }
              : shape,
          ),
        );
      } else {
        setCanvasImages((images) =>
          images.map((image) =>
            image.id === drag.itemId
              ? { ...image, ...bounds }
              : image,
          ),
        );
      }
      return;
    }

    let position = getDraggedPosition(drag, event.clientX, event.clientY);
    if (drag.kind === "shape") {
      const deltaX = position.x - drag.shapeX;
      const deltaY = position.y - drag.shapeY;
      const nestedPositions = new Map(
        drag.nestedShapePositions.map((nested) => [
          nested.id,
          { x: nested.x + deltaX, y: nested.y + deltaY },
        ]),
      );
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((canvasShape) => {
          if (canvasShape.id === drag.shapeId) {
            return { ...canvasShape, ...position };
          }
          const nestedPosition = nestedPositions.get(canvasShape.id);
          return nestedPosition
            ? { ...canvasShape, ...nestedPosition }
            : canvasShape;
        }),
      );
      if (drag.nestedImagePositions.length > 0) {
        setCanvasImages((images) =>
          images.map((image) => {
            const nested = drag.nestedImagePositions.find(
              (item) => item.id === image.id,
            );
            return nested
              ? { ...image, x: nested.x + deltaX, y: nested.y + deltaY }
              : image;
          }),
        );
      }
      const draggedShape = canvasStateRef.current.shapes.find(
        (shape) => shape.id === drag.shapeId,
      );
      if (draggedShape?.kind === "Frame") {
        reparentCanvasItemToContainingFrame(
          `shape:${draggedShape.id}`,
          position,
        );
      }
    } else {
      const aligned = getCanvasImageAlignment(drag, position);
      position = aligned.position;
      setCanvasAlignmentGuides(aligned.guides);
      setCanvasImages((images) =>
        images.map((image) =>
          image.id === drag.imageId ? { ...image, ...position } : image,
        ),
      );
      reparentCanvasItemToContainingFrame(
        `image:${drag.imageId}`,
        position,
      );
    }
  }

  async function finishCanvasPan(event: ReactPointerEvent<HTMLDivElement>) {
    const canvasElement = event.currentTarget;
    const pointerId = event.pointerId;
    const drag = canvasDragRef.current;
    if (drag?.pointerId !== pointerId) return;
    canvasDragRef.current = null;
    setIsPanning(false);
    setMovingCanvasItem(null);
    setCanvasAlignmentGuides({
      vertical: null,
      horizontal: null,
      gaps: [],
    });

    if (canvasElement.hasPointerCapture(pointerId)) {
      canvasElement.releasePointerCapture(pointerId);
    }

    if (drag.kind === "frame") {
      setFrameDrawPreview(null);
      if (event.type === "pointercancel") return;

      const endPosition = getCanvasPosition(event.clientX, event.clientY);
      if (!endPosition) return;
      const bounds = getCanvasFrameBounds(drag.startPosition, endPosition);
      if (bounds.width < 1 || bounds.height < 1) return;

      const before = getCanvasSnapshot();
      const id = canvasShapeIdRef.current++;
      const newFrameKey = `shape:${id}`;
      const frameProbe = {
        id,
        kind: "Frame" as const,
        name: "Frame",
        ...bounds,
      };
      const potentialChildren = new Set<string>();
      for (const shape of before.shapes) {
        if (
          shape.kind === "Frame"
            ? isCanvasFrameInsideFrame(shape, frameProbe)
            : isCanvasPointInsideFrame(shape, frameProbe)
        ) {
          potentialChildren.add(`shape:${shape.id}`);
        }
      }
      for (const image of before.images) {
        if (isCanvasPointInsideFrame(image, frameProbe)) {
          potentialChildren.add(`image:${image.id}`);
        }
      }

      const existingParents = getCanvasFrameParentMap(before.shapes);
      const childKeys = [...potentialChildren].filter((childKey) => {
        let parentKey = existingParents.get(childKey);
        while (parentKey) {
          if (potentialChildren.has(parentKey)) return false;
          parentKey = existingParents.get(parentKey);
        }
        return true;
      });
      const parentFrame = before.shapes
        .filter(
          (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
            shape.kind === "Frame" &&
            isCanvasFrameInsideFrame(frameProbe, shape),
        )
        .sort(
          (left, right) =>
            left.width * left.height - right.width * right.height,
        )[0];
      let updatedShapes = reparentCanvasItems(
        before.shapes,
        parentFrame?.id ?? null,
        [...childKeys, newFrameKey],
      );
      const newFrame: CanvasShape = {
        id,
        kind: "Frame",
        name: "Frame",
        fill: "#ffffff",
        children: childKeys,
        ...bounds,
      };
      updatedShapes = [...updatedShapes, newFrame];
      updateCanvasShapes(() => updatedShapes);
      recordCanvasHistory(before, getCanvasSnapshot());
      setSelectedCanvasItem(`shape:${id}`);
      setActiveTool("Select");
    } else if (drag.kind === "resize") {
      const resizedBounds =
        event.type === "pointercancel"
          ? {
              x: drag.itemX,
              y: drag.itemY,
              width: drag.width,
              height: drag.height,
            }
          : getCanvasResizeBounds(
              drag,
              event.clientX,
              event.clientY,
            );
      const { bounds } =
        event.type === "pointercancel"
          ? { bounds: resizedBounds }
          : getCanvasResizeAlignment(drag, resizedBounds);

      if (drag.itemType === "frame") {
        const shapeId = Number(drag.itemId);
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) =>
            shape.id === shapeId && shape.kind === "Frame"
              ? { ...shape, ...bounds }
              : shape,
          ),
        );
        reparentCanvasItemToContainingFrame(
          `shape:${shapeId}`,
          { x: bounds.x, y: bounds.y },
        );
        if (event.type === "pointercancel") return;

        const after = getCanvasSnapshot();
        const before = {
          ...after,
          shapes: after.shapes.map((shape) =>
            shape.id === shapeId && shape.kind === "Frame"
              ? {
                  ...shape,
                  x: drag.itemX,
                  y: drag.itemY,
                  width: drag.width,
                  height: drag.height,
                }
              : shape,
          ),
        };
        if (
          bounds.x !== drag.itemX ||
          bounds.y !== drag.itemY ||
          bounds.width !== drag.width ||
          bounds.height !== drag.height
        ) {
          recordCanvasHistory(before, after);
        }
      } else {
        if (event.type === "pointercancel") {
          setCanvasImages((images) =>
            images.map((image) =>
              image.id === drag.itemId
                ? {
                    ...image,
                    x: drag.itemX,
                    y: drag.itemY,
                    width: drag.initialWidth,
                    height: drag.initialHeight,
                  }
                : image,
            ),
          );
          return;
        }

        setCanvasImages((images) =>
          images.map((image) =>
            image.id === drag.itemId ? { ...image, ...bounds } : image,
          ),
        );

        const after = getCanvasSnapshot();
        const before = {
          ...after,
          images: after.images.map((image) =>
            image.id === drag.itemId
              ? {
                  ...image,
                  x: drag.itemX,
                  y: drag.itemY,
                  width: drag.initialWidth,
                  height: drag.initialHeight,
                }
              : image,
          ),
        };
        if (
          bounds.x !== drag.itemX ||
          bounds.y !== drag.itemY ||
          bounds.width !== drag.width ||
          bounds.height !== drag.height
        ) {
          await saveCanvasImageResize(drag, bounds, before, after);
        }
      }
    } else if (drag.kind === "shape") {
      const position =
        event.type === "pointercancel"
          ? { x: drag.shapeX, y: drag.shapeY }
          : getDraggedPosition(drag, event.clientX, event.clientY);
      const deltaX = position.x - drag.shapeX;
      const deltaY = position.y - drag.shapeY;
      const nestedShapePositions = new Map(
        drag.nestedShapePositions.map((nested) => [
          nested.id,
          { x: nested.x + deltaX, y: nested.y + deltaY },
        ]),
      );
      const nestedImagePositions = new Map(
        drag.nestedImagePositions.map((nested) => [
          nested.id,
          { x: nested.x + deltaX, y: nested.y + deltaY },
        ]),
      );
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((shape) => {
          if (shape.id === drag.shapeId) return { ...shape, ...position };
          const nestedPosition = nestedShapePositions.get(shape.id);
          return nestedPosition ? { ...shape, ...nestedPosition } : shape;
        }),
      );
      if (drag.nestedImagePositions.length > 0) {
        setCanvasImages((images) =>
          images.map((image) => {
            const nestedPosition = nestedImagePositions.get(image.id);
            return nestedPosition ? { ...image, ...nestedPosition } : image;
          }),
        );
      }

      reparentCanvasItemToContainingFrame(
        `shape:${drag.shapeId}`,
        position,
      );

      if (event.type === "pointercancel") return;
      if (position.x !== drag.shapeX || position.y !== drag.shapeY) {
        const after = getCanvasSnapshot();
        const before = {
          ...after,
          shapes: after.shapes.map((shape) => {
            if (shape.id === drag.shapeId) {
              return { ...shape, x: drag.shapeX, y: drag.shapeY };
            }
            const previous = drag.nestedShapePositions.find(
              (nested) => nested.id === shape.id,
            );
            return previous ? { ...shape, x: previous.x, y: previous.y } : shape;
          }),
          images: after.images.map((image) => {
            const previous = drag.nestedImagePositions.find(
              (nested) => nested.id === image.id,
            );
            return previous ? { ...image, x: previous.x, y: previous.y } : image;
          }),
        };
        const movedImages = after.images.filter((image) =>
          drag.nestedImagePositions.some((nested) => nested.id === image.id),
        );
        if (await saveCanvasImagePositions(movedImages)) {
          recordCanvasHistory(before, after);
        } else {
          updateCanvasShapes(() => before.shapes);
          setCanvasImages(before.images);
        }
      }
    } else if (drag.kind === "image" && isProjectId(projectId)) {
      const draggedPosition = getDraggedPosition(
        drag,
        event.clientX,
        event.clientY,
      );
      const position =
        event.type === "pointercancel"
          ? { x: drag.imageX, y: drag.imageY }
          : getCanvasImageAlignment(drag, draggedPosition).position;
      setCanvasImages((images) =>
        images.map((image) =>
          image.id === drag.imageId ? { ...image, ...position } : image,
        ),
      );
      reparentCanvasItemToContainingFrame(
        `image:${drag.imageId}`,
        position,
      );
      if (position.x !== drag.imageX || position.y !== drag.imageY) {
        const after = getCanvasSnapshot();
        after.images = after.images.map((image) =>
          image.id === drag.imageId ? { ...image, ...position } : image,
        );
        const before = {
          ...after,
          images: after.images.map((image) =>
            image.id === drag.imageId
              ? { ...image, x: drag.imageX, y: drag.imageY }
              : image,
          ),
        };
        if (await saveCanvasImagePosition(drag, position)) {
          recordCanvasHistory(before, after);
        }
      }
    }
  }

  async function saveCanvasImageResize(
    drag: Extract<CanvasDrag, { kind: "resize" }>,
    bounds: { x: number; y: number; width: number; height: number },
    before: CanvasSnapshot,
    after: CanvasSnapshot,
  ) {
    if (!isProjectId(projectId)) {
      recordCanvasHistory(before, after);
      return;
    }

    setIsSavingCanvasImagePosition(true);
    const save = canvasImageLayoutSaveQueueRef.current.then(async () => {
      const { data, error } = await createBrowserSupabaseClient()
        .from("project_canvas_images")
        .update({
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          aspect_locked: drag.aspectLocked,
        })
        .eq("id", drag.itemId)
        .eq("project_id", projectId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error("You do not have permission to resize this image.");
      }
    });
    canvasImageLayoutSaveQueueRef.current = save.catch(() => undefined);

    try {
      await save;
      recordCanvasHistory(before, after);
    } catch (error) {
      console.error("Could not save inspiration image resize:", error);
      setCanvasImages((images) =>
        images.map((image) =>
          image.id === drag.itemId &&
          image.x === bounds.x &&
          image.y === bounds.y &&
          image.width === bounds.width &&
          image.height === bounds.height
            ? {
                ...image,
                x: drag.itemX,
                y: drag.itemY,
                width: drag.initialWidth,
                height: drag.initialHeight,
              }
            : image,
        ),
      );
      setCanvasError(
        `Could not save the image resize. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      setIsSavingCanvasImagePosition(false);
    }
  }

  async function saveCanvasImagePosition(
    drag: Extract<CanvasDrag, { kind: "image" }>,
    position: { x: number; y: number },
  ): Promise<boolean> {
    if (!isProjectId(projectId)) return false;

    setIsSavingCanvasImagePosition(true);
    try {
      const { data, error } = await createBrowserSupabaseClient()
        .from("project_canvas_images")
        .update(position)
        .eq("id", drag.imageId)
        .eq("project_id", projectId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data)
        throw new Error("You do not have permission to move this image.");
      return true;
    } catch (error) {
      console.error("Could not save inspiration image position:", error);
      setCanvasImages((images) =>
        images.map((image) =>
          image.id === drag.imageId &&
          image.x === position.x &&
          image.y === position.y
            ? { ...image, x: drag.imageX, y: drag.imageY }
            : image,
        ),
      );
      setCanvasError(
        `Could not save the image position. ${getCanvasImageErrorMessage(error)}`,
      );
      return false;
    } finally {
      setIsSavingCanvasImagePosition(false);
    }
  }

  async function saveCanvasImagePositions(images: CanvasImage[]) {
    if (images.length === 0) return true;
    if (!isProjectId(projectId)) {
      setCanvasError("Open a saved project before moving images in a frame.");
      return false;
    }

    setIsSavingCanvasImagePosition(true);
    try {
      const { error } = await createBrowserSupabaseClient().rpc(
        "apply_canvas_image_changes",
        {
          target_project_id: projectId,
          upsert_images: images.map(toCanvasImageRow),
          delete_image_ids: [],
        },
      );
      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Could not save images moved with a frame:", error);
      setCanvasError(
        `Could not save images moved with a frame. ${getCanvasImageErrorMessage(error)}`,
      );
      return false;
    } finally {
      setIsSavingCanvasImagePosition(false);
    }
  }

  function moveSelectedCanvasItem(direction: -1 | 1) {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink
    ) {
      return false;
    }
    if (!selectedCanvasItem) return false;

    const order = canvasItemOrderRef.current;
    const currentIndex = order.indexOf(selectedCanvasItem);
    if (currentIndex < 0) return false;

    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= order.length) return true;

    const before = getCanvasSnapshot();
    const nextOrder = [...order];
    [nextOrder[currentIndex], nextOrder[nextIndex]] = [
      nextOrder[nextIndex],
      nextOrder[currentIndex],
    ];
    updateCanvasItemOrder(nextOrder);
    recordCanvasHistory(before, getCanvasSnapshot());
    return true;
  }

  async function autoArrangeCanvas() {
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

    const before = getCanvasSnapshot();
    if (isProjectId(projectId) && !canvasImagesLoadedRef.current) {
      setCanvasError("Wait for canvas images to finish loading.");
      return;
    }

    const canvas = canvasRef.current;
    const world = canvasWorldRef.current;
    const bounds = canvas?.getBoundingClientRect();
    if (!canvas || !world || !bounds) return;

    const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    const itemElements = new Map<string, HTMLElement>();
    world
      .querySelectorAll<HTMLElement>(
        "[data-canvas-shape-id], [data-canvas-image-id]",
      )
      .forEach((element) => {
        const key = element.dataset.canvasImageId
          ? `image:${element.dataset.canvasImageId}`
          : element.dataset.canvasShapeId
            ? `shape:${element.dataset.canvasShapeId}`
            : null;
        if (key) itemElements.set(key, element);
      });

    const shapesByKey = new Map(
      before.shapes.map((shape) => [`shape:${shape.id}`, shape]),
    );
    const imagesByKey = new Map(
      before.images.map((image) => [`image:${image.id}`, image]),
    );
    const orderedKeys = normalizeCanvasItemOrder(
      canvasItemOrderRef.current,
      before.shapes,
      before.images,
    );
    const parentByKey = getCanvasFrameParentMap(before.shapes);
    const selectedFrame =
      selectedCanvasItem?.startsWith("shape:")
        ? shapesByKey.get(selectedCanvasItem)
        : undefined;
    const frameToArrange =
      selectedFrame?.kind === "Frame" ? selectedFrame : null;
    const keysToArrange = frameToArrange
      ? (frameToArrange.children ?? []).filter((key) =>
          orderedKeys.includes(key),
        )
      : orderedKeys.filter((key) => !parentByKey.has(key));
    if (keysToArrange.length === 0) return;

    const layoutItems = keysToArrange.map((key) => {
      const rect = itemElements.get(key)?.getBoundingClientRect();
      const shape = shapesByKey.get(key);
      const image = imagesByKey.get(key);
      const width =
        rect && rect.width > 0
          ? rect.width / zoom
          : shape?.kind === "Link"
            ? 256
            : shape
              ? 120
              : image?.width ?? 256;
      const height =
        rect && rect.height > 0
          ? rect.height / zoom
          : shape?.kind === "Link"
            ? 64
            : shape
              ? 120
              : image?.height ?? 192;
      return { key, width, height };
    });

    const viewportCenterX = -canvasPanRef.current.x / zoom;
    const viewportCenterY = -canvasPanRef.current.y / zoom;
    const availableWidth = frameToArrange
      ? Math.max(1, frameToArrange.width - 48)
      : (bounds.width - 64) / zoom;
    const availableHeight = frameToArrange
      ? Math.max(1, frameToArrange.height - 48)
      : (bounds.height - 64) / zoom;
    const placements = layoutCanvasItemsMasonry(layoutItems, {
      centerX: frameToArrange?.x ?? viewportCenterX,
      centerY: frameToArrange?.y ?? viewportCenterY,
      availableWidth,
      availableHeight,
      gap: 20,
    });
    const positionByKey = new Map<string, { x: number; y: number }>();
    for (const placement of placements) {
      const shape = shapesByKey.get(placement.key);
      const original = shape ?? imagesByKey.get(placement.key);
      if (!original) continue;

      const deltaX = placement.x - original.x;
      const deltaY = placement.y - original.y;
      positionByKey.set(placement.key, { x: placement.x, y: placement.y });
      for (const childKey of getCanvasDescendantItemKeys(
        before.shapes,
        placement.key,
      )) {
        const childShape = shapesByKey.get(childKey);
        const childImage = imagesByKey.get(childKey);
        const child = childShape ?? childImage;
        if (child) {
          positionByKey.set(childKey, {
            x: child.x + deltaX,
            y: child.y + deltaY,
          });
        }
      }
    }
    const after: CanvasSnapshot = {
      ...before,
      shapes: before.shapes.map((shape) => {
        const position = positionByKey.get(`shape:${shape.id}`);
        return position ? { ...shape, x: position.x, y: position.y } : shape;
      }),
      images: before.images.map((image) => {
        const position = positionByKey.get(`image:${image.id}`);
        return position ? { ...image, x: position.x, y: position.y } : image;
      }),
    };
    const hasChanges =
      after.shapes.some((shape, index) => {
        const previous = before.shapes[index];
        return shape.x !== previous.x || shape.y !== previous.y;
      }) ||
      after.images.some((image, index) => {
        const previous = before.images[index];
        return image.x !== previous.x || image.y !== previous.y;
      });
    if (!hasChanges) return;

    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    try {
      await restoreCanvasSnapshot(after);
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
      recordCanvasHistory(before, after);
    } catch (error) {
      console.error("Could not arrange canvas items:", error);
      setCanvasError(
        `Could not arrange canvas items. ${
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

  function runAutoArrangeCommand() {
    setCommandMenuOpen(false);
    setShapePickerOpen(false);
    setActiveTool("Select");
    canvasRef.current?.focus({ preventScroll: true });
    void autoArrangeCanvas();
  }

  async function deleteCanvasImage(image: CanvasImage) {
    if (
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
      isUploadingImages ||
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      deletingCanvasImageIdsRef.current.size > 0
    ) {
      return;
    }
    if (!isProjectId(projectId)) {
      setCanvasError("Open a saved project before deleting images.");
      return;
    }
    if (
      deletingCanvasImageIdsRef.current.has(image.id) ||
      !canvasImagesRef.current.some(
        (canvasImage) => canvasImage.id === image.id,
      )
    ) {
      return;
    }

    deletingCanvasImageIdsRef.current.add(image.id);
    setPendingCanvasImageDeletes((count) => count + 1);
    setCanvasError(null);
    const imageIndex = canvasImagesRef.current.findIndex(
      (canvasImage) => canvasImage.id === image.id,
    );
    const previousSelectedItem = selectedCanvasItem;
    const previousImageDetails =
      imageDetails?.id === image.id ? imageDetails : null;
    const before = getCanvasSnapshot();
    const redoBeforeDelete = [...redoHistoryRef.current];
    setCanvasImages((images) =>
      images.filter((canvasImage) => canvasImage.id !== image.id),
    );
    setSelectedCanvasItem((selected) =>
      selected === `image:${image.id}` ? null : selected,
    );
    setImageDetails((details) => (details?.id === image.id ? null : details));
    recordCanvasHistory(before, getCanvasSnapshot());
    const deleteHistoryEntry = undoHistoryRef.current.at(-1);

    let imageForRollback = image;
    try {
      const client = createBrowserSupabaseClient();
      let sourceFile = image.sourceFile;
      if (image.storagePath && !sourceFile) {
        sourceFile = await ensureCanvasImageSourceFile(
          image,
          projectId,
          "Could not keep a copy for undo.",
        );
      }
      if (sourceFile) {
        imageForRollback = { ...image, sourceFile };
        before.images = before.images.map((canvasImage) =>
          canvasImage.id === image.id
            ? { ...canvasImage, sourceFile }
            : canvasImage,
        );
      }

      const { data, error } = await client
        .from("project_canvas_images")
        .delete()
        .eq("id", image.id)
        .eq("project_id", projectId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data)
        throw new Error("You do not have permission to delete this image.");
      const imageKey = `image:${image.id}`;
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((shape) =>
          shape.kind === "Frame"
            ? {
                ...shape,
                children: (shape.children ?? []).filter(
                  (childKey) => childKey !== imageKey,
                ),
              }
            : shape,
        ),
      );
      if (deleteHistoryEntry) {
        deleteHistoryEntry.after = getCanvasSnapshot();
      }
      try {
        if (image.storagePath) {
          await removeCanvasMediaObjects(projectId, [
            {
              storagePath: image.storagePath,
              storageProvider: image.storageProvider,
            },
          ]);
        }
      } catch (storageError) {
        console.error(
          "Could not remove deleted inspiration image storage:",
          storageError,
        );
        setCanvasError(
          `Image removed from the canvas, but its stored file could not be deleted. ${getCanvasImageErrorMessage(storageError)}`,
        );
      }
    } catch (error) {
      const deleteHistoryIndex = deleteHistoryEntry
        ? undoHistoryRef.current.indexOf(deleteHistoryEntry)
        : -1;
      const hasLaterHistoryActions =
        deleteHistoryIndex < 0 ||
        deleteHistoryIndex < undoHistoryRef.current.length - 1;
      undoHistoryRef.current = undoHistoryRef.current
        .filter((_, index) => index !== deleteHistoryIndex)
        .map((entry, index) => {
          if (deleteHistoryIndex >= 0 && index < deleteHistoryIndex) {
            return entry;
          }

          return {
            before: restoreImageInCanvasSnapshot(
              entry.before,
              imageForRollback,
              imageIndex,
            ),
            after: restoreImageInCanvasSnapshot(
              entry.after,
              imageForRollback,
              imageIndex,
            ),
          };
        });
      if (!hasLaterHistoryActions) {
        redoHistoryRef.current = redoBeforeDelete;
      }
      updateCanvasHistoryAvailability();

      setCanvasImages((images) => {
        if (images.some((canvasImage) => canvasImage.id === image.id)) {
          return images;
        }
        const restoredImages = [...images];
        restoredImages.splice(
          Math.max(0, Math.min(imageIndex, restoredImages.length)),
          0,
          imageForRollback,
        );
        return restoredImages;
      });
      setSelectedCanvasItem(
        (selected) =>
          selected ??
          (previousSelectedItem === `image:${image.id}`
            ? previousSelectedItem
            : null),
      );
      if (previousImageDetails) {
        setImageDetails((details) => details ?? previousImageDetails);
      }
      console.error("Could not delete inspiration image:", error);
      setCanvasError(
        `Could not delete the image. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      deletingCanvasImageIdsRef.current.delete(image.id);
      setPendingCanvasImageDeletes((count) => Math.max(0, count - 1));
    }
  }

  async function updateCanvasImageName(
    event: ReactFormEvent<HTMLFormElement>,
    image: CanvasImage,
  ) {
    event.preventDefault();
    if (
      isSavingImageName ||
      isImportingLink ||
      isUploadingImages ||
      applyingCanvasHistoryRef.current
    ) {
      return;
    }

    const fileName = imageNameDraft.trim();
    if (!fileName || fileName.length > 255) {
      setImageNameError("Enter a name between 1 and 255 characters.");
      return;
    }
    if (!isProjectId(projectId)) {
      setImageNameError("Open a saved project before renaming images.");
      return;
    }

    setImageNameError(null);
    setIsSavingImageName(true);
    const before = getCanvasSnapshot();
    try {
      const { data, error } = await createBrowserSupabaseClient()
        .from("project_canvas_images")
        .update({ file_name: fileName })
        .eq("id", image.id)
        .eq("project_id", projectId)
        .select("id")
        .maybeSingle();

      if (error) throw error;
      if (!data)
        throw new Error("You do not have permission to rename this image.");

      const renamedImage = { ...image, fileName };
      setCanvasImages((images) =>
        images.map((canvasImage) =>
          canvasImage.id === image.id ? renamedImage : canvasImage,
        ),
      );
      setImageDetails(renamedImage);
      setIsEditingImageName(false);
      recordCanvasHistory(before, getCanvasSnapshot());
    } catch (error) {
      console.error("Could not rename inspiration image:", error);
      setImageNameError(
        `Could not rename the image. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      setIsSavingImageName(false);
    }
  }

  async function deleteCanvasFrame(
    frameKey: string,
    removedKeys: Set<string>,
  ) {
    if (deletingCanvasFrameKeysRef.current.has(frameKey)) return;
    const images = canvasImagesRef.current.filter((image) =>
      removedKeys.has(`image:${image.id}`),
    );
    if (images.length > 0 && !isProjectId(projectId)) {
      setCanvasError("Open a saved project before deleting images in a frame.");
      return;
    }

    deletingCanvasFrameKeysRef.current.add(frameKey);
    for (const image of images) {
      deletingCanvasImageIdsRef.current.add(image.id);
    }
    setPendingCanvasImageDeletes((count) => count + images.length);
    setCanvasError(null);
    const before = getCanvasSnapshot();

    try {
      const client =
        images.length > 0 ? createBrowserSupabaseClient() : null;
      const imagesForUndo = await Promise.all(
        images.map(async (image) => {
          if (!image.storagePath || image.sourceFile) return image;

          return {
            ...image,
            sourceFile: await ensureCanvasImageSourceFile(
              image,
              projectId!,
              "Could not keep a copy for undo.",
            ),
          };
        }),
      );
      const imageForUndoById = new Map(
        imagesForUndo.map((image) => [image.id, image] as const),
      );
      before.images = before.images.map(
        (image) => imageForUndoById.get(image.id) ?? image,
      );

      if (images.length > 0) {
        if (!client) throw new Error("The project client is unavailable.");
        const { error } = await client.rpc("apply_canvas_image_changes", {
          target_project_id: projectId!,
          upsert_images: [],
          delete_image_ids: images.map((image) => image.id),
        });
        if (error) throw error;
      }

      setCanvasImages((current) =>
        current.filter((image) => !removedKeys.has(`image:${image.id}`)),
      );
      updateCanvasShapes((current) =>
        current
          .filter((shape) => !removedKeys.has(`shape:${shape.id}`))
          .map((shape) =>
            shape.kind === "Frame"
              ? {
                  ...shape,
                  children: (shape.children ?? []).filter(
                    (childKey) => !removedKeys.has(childKey),
                  ),
                }
              : shape,
          ),
      );
      setSelectedCanvasItem((selected) =>
        selected && removedKeys.has(selected) ? null : selected,
      );
      setImageDetails((current) =>
        current && removedKeys.has(`image:${current.id}`) ? null : current,
      );
      recordCanvasHistory(before, getCanvasSnapshot());

      const storedImages = images.filter(
        (image) => image.storagePath !== null,
      );
      if (storedImages.length > 0) {
        try {
          await removeCanvasMediaObjects(
            projectId!,
            storedImages.map((image) => ({
              storagePath: image.storagePath!,
              storageProvider: image.storageProvider,
            })),
          );
        } catch (error) {
          console.error("Could not remove deleted frame media:", error);
          setCanvasError(
            `Frame removed from the canvas, but some stored files could not be deleted. ${getCanvasImageErrorMessage(error)}`,
          );
        }
      }
    } catch (error) {
      console.error("Could not delete canvas frame:", error);
      setCanvasError(
        `Could not delete the frame. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      deletingCanvasFrameKeysRef.current.delete(frameKey);
      for (const image of images) {
        deletingCanvasImageIdsRef.current.delete(image.id);
      }
      setPendingCanvasImageDeletes((count) =>
        Math.max(0, count - images.length),
      );
    }
  }

  async function deleteCanvasItem(itemKey: string | null) {
    if (
      !itemKey ||
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
      isUploadingImages ||
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      deletingCanvasImageIdsRef.current.size > 0 ||
      deletingCanvasFrameKeysRef.current.size > 0
    ) {
      return;
    }

    if (itemKey.startsWith("shape:")) {
      const shapeId = Number(itemKey.slice("shape:".length));
      if (!Number.isInteger(shapeId)) return;

      const selectedShape = canvasStateRef.current.shapes.find(
        (shape) => shape.id === shapeId,
      );
      if (!selectedShape) return;
      const removedKeys = new Set([itemKey]);
      if (selectedShape.kind === "Frame") {
        for (const descendantKey of getCanvasDescendantItemKeys(
          canvasStateRef.current.shapes,
          itemKey,
        )) {
          removedKeys.add(descendantKey);
        }
        await deleteCanvasFrame(itemKey, removedKeys);
        return;
      }

      const before = getCanvasSnapshot();
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas
          .filter(
            (shape) => !removedKeys.has(`shape:${shape.id}`),
          )
          .map((shape) =>
            shape.kind === "Frame"
              ? {
                  ...shape,
                  children: (shape.children ?? []).filter(
                    (childKey) => !removedKeys.has(childKey),
                  ),
                }
              : shape,
          ),
      );
      recordCanvasHistory(before, getCanvasSnapshot());
      setSelectedCanvasItem((selected) =>
        selected && removedKeys.has(selected) ? null : selected,
      );
      return;
    }

    if (itemKey.startsWith("image:")) {
      const imageId = itemKey.slice("image:".length);
      const image = canvasImages.find(
        (canvasImage) => canvasImage.id === imageId,
      );
      if (image) await deleteCanvasImage(image);
    }
  }

  function deleteSelectedCanvasItem() {
    void deleteCanvasItem(selectedCanvasItem);
  }

  async function removeIncompleteCanvasMedia(
    projectId: string,
    objects: StoredCanvasMedia[],
  ) {
    if (objects.length === 0) return;
    try {
      await removeCanvasMediaObjects(projectId, objects);
    } catch (error) {
      // Left-over files are removed by the daily orphan sweep.
      console.error("Could not remove an incomplete image upload:", error);
    }
  }

  function getCanvasUploadProblem(file: File) {
    if (!isSupportedCanvasImageType(file.type)) {
      return "Choose a PNG, JPEG, WebP, GIF, AVIF image, or an MP4/WebM video.";
    }
    const maxSize = isCanvasVideoType(file.type)
      ? CANVAS_VIDEO_MAX_SIZE
      : CANVAS_IMAGE_MAX_SIZE;
    if (file.size === 0 || file.size > maxSize) {
      return isCanvasVideoType(file.type)
        ? "Videos must be 50 MB or smaller."
        : "Images must be 10 MB or smaller.";
    }
    if (!file.name.trim() || file.name.length > 255) {
      return "Image file names must be between 1 and 255 characters.";
    }
    return null;
  }

  function isCanvasImageMedia(image: CanvasImage) {
    if (image.mimeType) return image.mimeType.startsWith("image/");
    return /\.(?:avif|gif|jpe?g|png|webp)$/i.test(image.fileName);
  }

  async function getExistingCanvasMediaFingerprint(
    image: CanvasImage,
  ): Promise<CanvasMediaFingerprint> {
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before checking for duplicates.");
    }

    const cached = canvasMediaFingerprintCacheRef.current.get(image.id);
    if (cached) return cached;

    const fingerprint = (async () => {
      let file = image.sourceFile;
      if (!file && image.storagePath) {
        const response = await fetch("/api/canvas-media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "download",
            projectId,
            storagePath: image.storagePath,
          }),
        });
        if (!response.ok) {
          const body: unknown = await response.json().catch(() => null);
          const message =
            isRecord(body) && typeof body.error === "string"
              ? body.error
              : `Could not read existing media (HTTP ${response.status}).`;
          throw new Error(message);
        }

        const blob = await response.blob();
        file = new File([blob], image.fileName, {
          type: image.mimeType ?? blob.type,
        });
      } else if (!file) {
        const sourceUrl = image.sourceUrl ?? image.signedUrl;
        if (!sourceUrl) {
          throw new Error("The existing media has no readable source.");
        }
        file = await downloadCanvasImage(
          parseCanvasHttpsUrl(sourceUrl),
          projectId,
          image.fileName,
        );
      }

      return fingerprintCanvasMedia(file);
    })();

    canvasMediaFingerprintCacheRef.current.set(image.id, fingerprint);
    try {
      return await fingerprint;
    } catch (error) {
      canvasMediaFingerprintCacheRef.current.delete(image.id);
      throw error;
    }
  }

  async function detectCanvasMediaDuplicates(
    entries: {
      file: File;
      sourceUrl: string | null;
      position: { x: number; y: number };
    }[],
  ) {
    const incomingResults = await settleWithConcurrency(
      entries,
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      ({ file }) => fingerprintCanvasMedia(file),
    );
    const incomingFingerprints = incomingResults.map((result) =>
      result.status === "fulfilled" ? result.value : null,
    );
    const sourceUrls = entries.map(({ sourceUrl }) =>
      normalizeCanvasSourceUrl(sourceUrl),
    );
    const existingSourceUrls = new Set(
      canvasImages
        .map((image) => normalizeCanvasSourceUrl(image.sourceUrl))
        .filter((sourceUrl): sourceUrl is string => sourceUrl !== null),
    );

    let incompleteChecks = incomingResults.filter(
      (result) =>
        result.status === "rejected" ||
        (result.status === "fulfilled" &&
          (result.value.contentHashFailed || result.value.visualHashFailed)),
    ).length;

    const existingCandidates = canvasImages.filter((image) =>
      entries.some((entry, index) => {
        const sourceUrl = sourceUrls[index];
        if (
          sourceUrl &&
          sourceUrl === normalizeCanvasSourceUrl(image.sourceUrl)
        ) {
          return false;
        }

        const sameSize =
          image.fileSize === null || image.fileSize === entry.file.size;
        const visualComparison =
          entry.file.type.startsWith("image/") && isCanvasImageMedia(image);
        return sameSize || visualComparison;
      }),
    );
    const existingResults = await settleWithConcurrency(
      existingCandidates,
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      getExistingCanvasMediaFingerprint,
    );
    const existingFingerprints = new Map<
      string,
      CanvasMediaFingerprint | null
    >();
    existingResults.forEach((result, index) => {
      const image = existingCandidates[index];
      if (result.status === "rejected") {
        existingFingerprints.set(image.id, null);
        incompleteChecks += 1;
        return;
      }
      existingFingerprints.set(image.id, result.value);
      if (
        result.value.contentHashFailed ||
        result.value.visualHashFailed
      ) {
        incompleteChecks += 1;
      }
    });

    const duplicateIndexes = new Set<number>();
    for (let index = 0; index < entries.length; index += 1) {
      const sourceUrl = sourceUrls[index];
      const fingerprint = incomingFingerprints[index];
      if (sourceUrl && existingSourceUrls.has(sourceUrl)) {
        duplicateIndexes.add(index);
        continue;
      }

      for (let previousIndex = 0; previousIndex < index; previousIndex += 1) {
        const previousFingerprint = incomingFingerprints[previousIndex];
        if (
          fingerprint &&
          previousFingerprint &&
          ((fingerprint.contentHash &&
            fingerprint.contentHash === previousFingerprint.contentHash) ||
            areCanvasImagesVisuallySimilar(
              fingerprint.visualHash,
              previousFingerprint.visualHash,
            ))
        ) {
          duplicateIndexes.add(index);
          break;
        }
      }
      if (duplicateIndexes.has(index)) continue;

      for (const image of existingCandidates) {
        const existingFingerprint = existingFingerprints.get(image.id);
        if (
          fingerprint &&
          existingFingerprint &&
          ((fingerprint.contentHash &&
            fingerprint.contentHash === existingFingerprint.contentHash) ||
            areCanvasImagesVisuallySimilar(
              fingerprint.visualHash,
              existingFingerprint.visualHash,
            ))
        ) {
          duplicateIndexes.add(index);
          break;
        }
      }
    }

    return { duplicateIndexes, incompleteChecks, incomingFingerprints };
  }

  // Uploads files with one signing request, parallel transfers to R2, and one
  // insert for all rows. Files whose rows are not saved are deleted again.
  async function uploadCanvasFiles(
    projectId: string,
    entries: {
      file: File;
      position: { x: number; y: number };
      sourceUrl: string | null;
    }[],
  ) {
    type UploadEntry = (typeof entries)[number] & {
      dimensions: { width: number; height: number } | null;
    };
    const failures: string[] = [];
    const failAll = (items: typeof entries, error: unknown) => {
      const message = getCanvasImageErrorMessage(error);
      failures.push(...items.map(({ file }) => `${file.name}: ${message}`));
    };

    const validFiles = entries.filter(({ file }) => {
      const problem = getCanvasUploadProblem(file);
      if (problem) failures.push(`${file.name}: ${problem}`);
      return !problem;
    });
    if (validFiles.length === 0) {
      return {
        uploaded: [],
        failures,
        duplicateCount: 0,
        incompleteDuplicateCheckCount: 0,
      };
    }

    const dimensionsResults = await settleWithConcurrency(
      validFiles,
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      async (entry) => ({
        ...entry,
        dimensions: await getCanvasVideoDimensions(entry.file),
      }),
    );
    const valid: UploadEntry[] = [];
    dimensionsResults.forEach((result, index) => {
      if (result.status === "fulfilled") {
        valid.push(result.value);
        return;
      }
      const entry = validFiles[index];
      console.error(
        `Could not read "${entry.file.name}" dimensions:`,
        result.reason,
      );
      failures.push(
        `${entry.file.name}: ${getCanvasImageErrorMessage(result.reason)}`,
      );
    });
    if (valid.length === 0) {
      return {
        uploaded: [],
        failures,
        duplicateCount: 0,
        incompleteDuplicateCheckCount: 0,
      };
    }

    let uploads: CanvasMediaUpload[];
    try {
      uploads = await getCanvasMediaUploads(
        projectId,
        valid.map(({ file }) => ({ file })),
      );
    } catch (error) {
      failAll(valid, error);
      return {
        uploaded: [],
        failures,
        duplicateCount: 0,
        incompleteDuplicateCheckCount: 0,
      };
    }

    let duplicateIndexes = new Set<number>();
    let incomingFingerprints: (CanvasMediaFingerprint | null)[] = [];
    let incompleteDuplicateCheckCount = 0;
    setIsCheckingCanvasDuplicates(true);
    try {
      const duplicateScan = await detectCanvasMediaDuplicates(valid);
      duplicateIndexes = duplicateScan.duplicateIndexes;
      incompleteDuplicateCheckCount = duplicateScan.incompleteChecks;
      incomingFingerprints = duplicateScan.incomingFingerprints;
    } catch (error) {
      console.error("Could not check for duplicate canvas media:", error);
      incompleteDuplicateCheckCount = valid.length;
    } finally {
      setIsCheckingCanvasDuplicates(false);
    }

    const transfers = await settleWithConcurrency(
      valid.map((entry, index) => ({
        entry,
        upload: uploads[index],
        index,
      })),
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      ({ entry, upload }) =>
        uploadCanvasMediaToR2(entry.file, upload.uploadUrl),
    );
    const transferred: {
      entry: UploadEntry;
      upload: CanvasMediaUpload;
      index: number;
    }[] = [];
    const incomplete: StoredCanvasMedia[] = [];
    transfers.forEach((result, index) => {
      const entry = valid[index];
      const upload = uploads[index];
      if (result.status === "fulfilled") {
        transferred.push({ entry, upload, index });
        return;
      }
      console.error(`Could not upload "${entry.file.name}":`, result.reason);
      failAll([entry], result.reason);
      incomplete.push({ storagePath: upload.storagePath, storageProvider: "r2" });
    });
    void removeIncompleteCanvasMedia(projectId, incomplete);
    if (transferred.length === 0) {
      return {
        uploaded: [],
        failures,
        duplicateCount: 0,
        incompleteDuplicateCheckCount: 0,
      };
    }

    const { data: rows, error: insertError } = await createBrowserSupabaseClient()
      .from("project_canvas_images")
      .insert(
        transferred.map(({ entry, upload }) => ({
          project_id: projectId,
          storage_path: upload.storagePath,
          storage_provider: "r2",
          source_url: entry.sourceUrl,
          file_name: entry.file.name,
          mime_type: entry.file.type,
          file_size: entry.file.size,
          x: entry.position.x,
          y: entry.position.y,
          width: entry.dimensions?.width ?? null,
          height: entry.dimensions?.height ?? null,
        })),
      )
      .select(canvasImageSelectColumnsRef.current)
      .returns<CanvasImageRow[]>();

    if (insertError || !rows) {
      console.error("Could not save uploaded images:", insertError);
      void removeIncompleteCanvasMedia(
        projectId,
        transferred.map(({ upload }) => ({
          storagePath: upload.storagePath,
          storageProvider: "r2" as const,
        })),
      );
      failAll(
        transferred.map(({ entry }) => entry),
        insertError ?? new Error("Could not save the images to this project."),
      );
      return {
        uploaded: [],
        failures,
        duplicateCount: 0,
        incompleteDuplicateCheckCount: 0,
      };
    }

    const rowsByPath = new Map(rows.map((row) => [row.storage_path, row]));
    const uploaded = transferred.flatMap(({ entry, upload, index }) => {
      const row = rowsByPath.get(upload.storagePath);
      return row
        ? [
            {
              image: toCanvasImage(row, upload.signedUrl),
              file: entry.file,
              isDuplicate: duplicateIndexes.has(index),
              fingerprint: incomingFingerprints[index],
            },
          ]
        : [];
    });
    for (const { image, fingerprint } of uploaded) {
      if (fingerprint) {
        canvasMediaFingerprintCacheRef.current.set(
          image.id,
          Promise.resolve(fingerprint),
        );
      }
    }
    return {
      uploaded,
      failures,
      duplicateCount: uploaded.filter(({ isDuplicate }) => isDuplicate).length,
      incompleteDuplicateCheckCount:
        uploaded.length > 0 ? incompleteDuplicateCheckCount : 0,
    };
  }

  async function processCanvasImageFromUrl(
    value: string,
    basePosition: { x: number; y: number },
  ) {
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before importing image links.");
    }
    if (!canvasImagesLoadedRef.current) {
      throw new Error("Wait for the canvas media to finish loading.");
    }

    const url = parseCanvasHttpsUrl(value);
    const platform = detectMediaPlatform(url);
    if (platform.refusesApps) {
      throw new Error(refuseAppsMessage(platform));
    }

    const shouldResolve =
      isSupportedImportPlatform(platform) && !isDirectMediaUrl(url);
    const mediaItems = shouldResolve
      ? await resolveCanvasMedia(url.href, projectId)
      : [{ url: url.href, kind: "image" as const }];

    const before = getCanvasSnapshot();
    const failures: string[] = [];
    const downloads = await settleWithConcurrency(
      mediaItems,
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      (item) =>
        downloadCanvasImage(
          parseCanvasHttpsUrl(item.url),
          projectId,
          item.fileName,
        ),
    );
    const files = downloads.flatMap((result, index) => {
      if (result.status === "rejected") {
        console.error("Could not import resolved media item:", result.reason);
        failures.push(getCanvasImageErrorMessage(result.reason));
        return [];
      }
      return [
        {
          file: result.value,
          sourceUrl: url.href,
          position: snapCanvasPosition(
            basePosition.x + index * 32,
            basePosition.y + index * 32,
          ),
        },
      ];
    });
    const uploadResult =
      files.length > 0
        ? await uploadCanvasFiles(projectId, files)
        : {
            uploaded: [],
            failures: [],
            duplicateCount: 0,
            incompleteDuplicateCheckCount: 0,
          };
    const { uploaded, failures: uploadFailures } = uploadResult;
    failures.push(...uploadFailures);
    const importedCount = uploaded.length;

    if (importedCount > 0) {
      setCanvasImages((images) => [
        ...images,
        ...uploaded.map(({ image, file }) => ({ ...image, sourceFile: file })),
      ]);
      attachCanvasItemsToContainingFrames(
        uploaded.map(({ image }) => ({
          key: `image:${image.id}`,
          position: { x: image.x, y: image.y },
        })),
      );
      recordCanvasHistory(before, getCanvasSnapshot());
      setSelectedCanvasItem(`image:${uploaded[importedCount - 1].image.id}`);
    }

    if (failures.length > 0 && importedCount === 0) {
      throw new Error(failures[0]);
    }
    if (failures.length > 0) {
      setCanvasError(
        `Imported ${importedCount} of ${mediaItems.length}. ${failures[0]}`,
      );
    }
    const duplicateWarning = getCanvasDuplicateWarning(
      uploadResult.duplicateCount,
      uploadResult.incompleteDuplicateCheckCount,
    );
    if (duplicateWarning) setCanvasDuplicateWarning(duplicateWarning);
  }

  async function processCanvasFileUpload(
    files: File[],
    basePosition: { x: number; y: number },
  ) {
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before uploading images.");
    }
    if (!canvasImagesLoadedRef.current) {
      throw new Error("Wait for the canvas media to finish loading.");
    }

    const failures: string[] = [];
    let duplicateWarning: string | null = null;
    let uploadedCount = 0;

    try {
      const before = getCanvasSnapshot();
      const result = await uploadCanvasFiles(
        projectId,
        files.map((file, index) => ({
          file,
          sourceUrl: null,
          position: snapCanvasPosition(
            basePosition.x + index * 32,
            basePosition.y + index * 32,
          ),
        })),
      );
      failures.push(...result.failures);
      duplicateWarning = getCanvasDuplicateWarning(
        result.duplicateCount,
        result.incompleteDuplicateCheckCount,
      );
      uploadedCount = result.uploaded.length;

      if (result.uploaded.length > 0) {
        setCanvasImages((images) => [
          ...images,
          ...result.uploaded.map(({ image }) => image),
        ]);
        attachCanvasItemsToContainingFrames(
          result.uploaded.map(({ image }) => ({
            key: `image:${image.id}`,
            position: { x: image.x, y: image.y },
          })),
        );
        // One undo step removes the whole batch; it keeps the files for redo.
        const sourceFiles = new Map(
          result.uploaded.map(({ image, file }) => [image.id, file]),
        );
        const after = getCanvasSnapshot();
        after.images = after.images.map((image) =>
          sourceFiles.has(image.id)
            ? { ...image, sourceFile: sourceFiles.get(image.id) }
            : image,
        );
        recordCanvasHistory(before, after);
      }
    } catch (error) {
      console.error("Could not upload images:", error);
      failures.push(getCanvasImageErrorMessage(error));
    }

    if (failures.length > 0) {
      const visibleFailures = failures.slice(0, 3);
      if (failures.length > visibleFailures.length) {
        visibleFailures.push(
          `And ${failures.length - visibleFailures.length} more.`,
        );
      }
      setCanvasError(visibleFailures.join(" "));
    }
    if (duplicateWarning) setCanvasDuplicateWarning(duplicateWarning);
    if (failures.length > 0 && uploadedCount === 0) {
      throw new Error(failures[0]);
    }
  }

  function addCanvasLinkCard(
    value: string,
    position?: { x: number; y: number },
  ) {
    if (
      isUploadingImages ||
      isImportingLink ||
      applyingCanvasHistoryRef.current
    ) {
      throw new Error("Wait for the current canvas change to finish.");
    }
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before adding links.");
    }

    const url = parseCanvasHttpsUrl(value);
    const canvasCenter = getCanvasCenterPosition() ?? { x: 0, y: 0 };
    const cardPosition = snapCanvasPosition(
      position?.x ?? canvasCenter.x,
      position?.y ?? canvasCenter.y,
    );
    const id = canvasShapeIdRef.current++;
    const before = getCanvasSnapshot();
    const link: CanvasShape = {
      id,
      kind: "Link",
      x: cardPosition.x,
      y: cardPosition.y,
      url: url.href,
    };

    updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, link]);
    attachCanvasItemsToContainingFrames([
      { key: `shape:${id}`, position: cardPosition },
    ]);
    recordCanvasHistory(before, getCanvasSnapshot());
    setSelectedCanvasItem(`shape:${id}`);
    setActiveTool("Select");
  }

  function handleCanvasLinkSubmit(event: ReactFormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLinkImportError(null);
    try {
      addCanvasLinkCard(linkImportUrl);
      setLinkImportUrl("");
      setIsLinkImportOpen(false);
    } catch (error) {
      setLinkImportError(
        error instanceof Error ? error.message : "Could not add that link.",
      );
    }
  }

  function handleLinkImageImport() {
    setLinkImportError(null);
    try {
      enqueueCanvasUrlImport(linkImportUrl);
      setLinkImportUrl("");
      setIsLinkImportOpen(false);
    } catch (error) {
      console.error("Could not import inspiration image URL:", error);
      setLinkImportError(getCanvasImageErrorMessage(error));
    }
  }

  function handleCanvasDragOver(event: ReactDragEvent<HTMLDivElement>) {
    const types = Array.from(event.dataTransfer.types);
    if (
      types.includes("Files") ||
      types.includes("text/uri-list") ||
      types.includes("text/plain")
    ) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setIsDraggingFiles(true);
    }
  }

  function handleCanvasDragLeave(event: ReactDragEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget;
    if (
      !(nextTarget instanceof Node) ||
      !event.currentTarget.contains(nextTarget)
    ) {
      setIsDraggingFiles(false);
    }
  }

  function handleCanvasDrop(event: ReactDragEvent<HTMLDivElement>) {
    setIsDraggingFiles(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
      event.preventDefault();
      enqueueCanvasFiles(
        files,
        getCanvasPosition(event.clientX, event.clientY) ?? undefined,
      );
      return;
    }

    const uriList = event.dataTransfer
      .getData("text/uri-list")
      .split(/\r?\n/)
      .find((line) => line.trim() && !line.trim().startsWith("#"));
    const html = event.dataTransfer.getData("text/html");
    const htmlImageSrc = html
      ? new DOMParser()
          .parseFromString(html, "text/html")
          .querySelector("img[src]")
          ?.getAttribute("src")
      : null;
    const droppedText =
      uriList ||
      (htmlImageSrc && /^https?:\/\//i.test(htmlImageSrc)
        ? htmlImageSrc
        : null) ||
      event.dataTransfer.getData("text/plain");
    if (!droppedText || !/^https?:\/\//i.test(droppedText.trim())) return;

    event.preventDefault();
    handleCanvasUrlPaste(
      droppedText,
      getCanvasPosition(event.clientX, event.clientY) ?? undefined,
    );
  }

  function handleCanvasPaste(event: ReactClipboardEvent<HTMLDivElement>) {
    const pastedUrl = getCanvasClipboardUrl(event.clipboardData);
    if (!pastedUrl) return;

    event.preventDefault();
    handleCanvasUrlPaste(pastedUrl);
  }

  async function handleCanvasContextPaste() {
    const position = canvasContextMenu?.position;
    setCanvasContextMenu(null);
    if (!position) return;

    setCanvasError(null);
    try {
      const pastedUrl = await readCanvasClipboardUrl();
      if (!pastedUrl) {
        setCanvasError("Copy a supported media or page URL before pasting.");
        return;
      }

      handleCanvasUrlPaste(pastedUrl, position);
    } catch (error) {
      const detail =
        error instanceof Error
          ? error.message
          : "The clipboard could not be read.";
      setCanvasError(`Could not read the clipboard. ${detail}`);
    }
  }

  function handleCanvasUrlPaste(
    value: string,
    position?: { x: number; y: number },
  ) {
    let url: URL;
    try {
      url = parseCanvasHttpsUrl(value);
    } catch (error) {
      setCanvasError(getCanvasImageErrorMessage(error));
      return;
    }

    const platform = detectMediaPlatform(url);
    if (platform.refusesApps) {
      setCanvasError(refuseAppsMessage(platform));
      return;
    }

    if (isSupportedImportPlatform(platform) || isCanvasImageUrl(url)) {
      try {
        enqueueCanvasUrlImport(url.href, position);
      } catch (error) {
        setCanvasError(getCanvasImageErrorMessage(error));
      }
      return;
    }

    try {
      addCanvasLinkCard(url.href, position);
    } catch (error) {
      setCanvasError(
        error instanceof Error ? error.message : "Could not add that link.",
      );
    }
  }

  function handleCanvasKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink
    ) {
      return;
    }
    const key = event.key.toLowerCase();
    const target = event.target;
    const isEditingText =
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (isEditingText) return;

    if (key === "escape" && canvasContextMenu) {
      event.preventDefault();
      setCanvasContextMenu(null);
      return;
    }

    if (
      (event.metaKey || event.ctrlKey) &&
      event.shiftKey &&
      !event.altKey &&
      key === "k"
    ) {
      event.preventDefault();
      runAutoArrangeCommand();
      return;
    }

    if (
      event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      (key === "f" || key === "b")
    ) {
      if (moveSelectedCanvasItem(key === "f" ? 1 : -1)) {
        event.preventDefault();
      }
      return;
    }

    if ((event.metaKey || event.ctrlKey) && (key === "z" || key === "y")) {
      event.preventDefault();
      if (event.shiftKey || key === "y") {
        redoCanvasAction();
      } else {
        undoCanvasAction();
      }
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      deleteSelectedCanvasItem();
      return;
    }

    const step = 48;
    const offsets: Record<string, [number, number]> = {
      ArrowDown: [0, step],
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, -step],
    };
    const offset = offsets[event.key];
    if (!offset) return;

    event.preventDefault();
    setCanvasPan(
      canvasPanRef.current.x + offset[0],
      canvasPanRef.current.y + offset[1],
    );
  }

  useEffect(() => {
    const styles = [document.documentElement.style, document.body.style];
    const previous = styles.map(({ overflow, height }) => ({
      overflow,
      height,
    }));
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (
        canvasContextMenuRef.current &&
        !canvasContextMenuRef.current.contains(event.target)
      ) {
        setCanvasContextMenu(null);
      }

      const sidebar = document.getElementById("canvas-sidebar");
      const settingsSidebar = document.getElementById(
        "canvas-settings-sidebar",
      );
      if (
        !menuRef.current?.contains(event.target) &&
        !sidebar?.contains(event.target) &&
        !settingsSidebar?.contains(event.target) &&
        !sidebarToggleRef.current?.contains(event.target)
      ) {
        setMenuOpen(false);
      }
      if (!toolbarRef.current?.contains(event.target)) {
        setShapePickerOpen(false);
        setCommandMenuOpen(false);
      }
      if (!zoomPanelRef.current?.contains(event.target)) setZoomMenuOpen(false);
    };
    const adjustCanvasZoom = (factor: number) => {
      if (!Number.isFinite(factor) || factor <= 0) return;

      updateCanvasZoom(canvasZoomRef.current * factor);
    };
    const handleWheel = (event: WheelEvent) => {
      if (showCanvasTabWarning) {
        event.preventDefault();
        return;
      }
      if (event.ctrlKey) {
        event.preventDefault();
        adjustCanvasZoom(Math.exp(-event.deltaY * 0.002));
        return;
      }

      if (
        !(event.target instanceof Node) ||
        !canvasRef.current?.contains(event.target)
      ) {
        return;
      }
      event.preventDefault();
      const multiplier = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      let deltaX = event.deltaX * multiplier;
      let deltaY = event.deltaY * multiplier;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
        deltaX *= window.innerWidth;
        deltaY *= window.innerHeight;
      }
      if (event.shiftKey && deltaX === 0) {
        deltaX = deltaY;
        deltaY = 0;
      }
      setCanvasPan(
        canvasPanRef.current.x - deltaX,
        canvasPanRef.current.y - deltaY,
      );
    };
    let previousGestureScale = 1;
    const handleGestureStart = (event: Event) => {
      event.preventDefault();
      if (showCanvasTabWarning) return;
      previousGestureScale = 1;
    };
    const handleGestureChange = (event: Event) => {
      event.preventDefault();
      if (showCanvasTabWarning) return;
      if (!("scale" in event) || typeof event.scale !== "number") return;

      adjustCanvasZoom(event.scale / previousGestureScale);
      previousGestureScale = event.scale;
    };
    const handleGestureEnd = () => {
      previousGestureScale = 1;
    };

    styles.forEach((style) => {
      style.overflow = "hidden";
      style.height = "100dvh";
    });
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("wheel", handleWheel, { passive: false });
    document.addEventListener("gesturestart", handleGestureStart, {
      passive: false,
    });
    document.addEventListener("gesturechange", handleGestureChange, {
      passive: false,
    });
    document.addEventListener("gestureend", handleGestureEnd);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("wheel", handleWheel);
      document.removeEventListener("gesturestart", handleGestureStart);
      document.removeEventListener("gesturechange", handleGestureChange);
      document.removeEventListener("gestureend", handleGestureEnd);
      styles.forEach((style, index) => {
        style.overflow = previous[index].overflow;
        style.height = previous[index].height;
      });
    };
  }, [canvasPanRef, canvasZoomRef, setCanvasPan, showCanvasTabWarning, updateCanvasZoom]);

  useLayoutEffect(() => {
    const panel = zoomPanelRef.current;
    if (panel) {
      setZoomCollapsedSize({
        width: panel.offsetWidth,
        height: panel.offsetHeight,
      });
    }
  }, []);

  useLoadCanvasState({
    projectId,
    canvasReloadKey,
    canvasImagesRef,
    canvasImagesLoadedRef,
    canvasItemOrderRef,
    canvasShapeIdRef,
    canvasStateRef,
    canvasStateLoadedRef,
    canvasCanSaveRef,
    canvasStateProjectRef,
    canvasStateRevisionRef,
    canvasStateChangeRef,
    canvasStateSavedChangeRef,
    agentCanvasPreviewRef,
    applyingCanvasHistoryRef,
    setCanvasPan,
    updateCanvasZoom,
    initializeLoadedFrameMembership,
    setCanvasFolderName,
    setCanvasItemNames,
    setCanvasItemOrderState,
    setCanvasShapes,
    setCanvasGridVisible,
    setCanvasGridOpacity,
    setSnapToGrid,
    setCanvasEditableProjectId,
    setCanvasStateReadyKey,
    setIsApplyingCanvasHistory,
    setCanvasError,
  });

  useEffect(() => {
    if (!isProjectId(projectId)) return;
    const canvasProjectId = projectId;

    canvasImagesLoadedRef.current = false;
    let active = true;
    async function loadCanvasImages() {
      try {
        const client = createBrowserSupabaseClient();
        canvasImageSelectColumnsRef.current = CANVAS_IMAGE_COLUMNS;
        const { data: images, error } = await client
          .from("project_canvas_images")
          .select(CANVAS_IMAGE_COLUMNS)
          .eq("project_id", projectId)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .returns<CanvasImageRow[]>();

        let canvasImages = images;
        const missingColumns = new Set<string>();
        let columnError = error;
        while (columnError) {
          const newlyMissingColumns = getMissingCanvasImageColumns(
            columnError,
          ).filter((column) => !missingColumns.has(column));
          if (newlyMissingColumns.length === 0) throw columnError;
          newlyMissingColumns.forEach((column) => missingColumns.add(column));

          const compatibleColumns = CANVAS_IMAGE_COLUMNS.split(", ")
            .filter((column) => !missingColumns.has(column))
            .join(", ");
          canvasImageSelectColumnsRef.current = compatibleColumns;
          const { data: compatibleImages, error: compatibleError } =
            await client
              .from("project_canvas_images")
              .select(compatibleColumns)
              .eq("project_id", projectId)
              .order("created_at", { ascending: true })
              .order("id", { ascending: true })
              .returns<CanvasImageRow[]>();
          if (compatibleError) {
            columnError = compatibleError;
            continue;
          }
          canvasImages = compatibleImages;
          columnError = null;
        }
        if (!canvasImages) {
          throw new Error("Could not retrieve project inspiration images.");
        }
        canvasImages = canvasImages.map((image) => ({
          ...image,
          source_url: image.source_url ?? null,
          width: image.width ?? null,
          height: image.height ?? null,
          aspect_locked: image.aspect_locked ?? false,
        }));
        const missingMigrations = [
          missingColumns.has("source_url") && CANVAS_IMAGE_SOURCES_MIGRATION,
          ["width", "height", "aspect_locked"].some((column) =>
            missingColumns.has(column),
          ) && CANVAS_IMAGE_LAYOUT_MIGRATION,
        ].filter((migration): migration is string => Boolean(migration));
        if (active && missingMigrations.length > 0) {
          setCanvasError(
            `Existing images are shown, but apply ${missingMigrations.join(" and ")} in Supabase to enable all canvas features.`,
          );
        }

        // Sign every stored file with one request per provider. A failure only
        // leaves those images without a preview instead of failing the canvas.
        const storedPaths = (provider: CanvasImageRow["storage_provider"]) =>
          canvasImages.flatMap((image) =>
            image.storage_provider === provider && image.storage_path
              ? [image.storage_path]
              : [],
          );
        const r2StoragePaths = storedPaths("r2");
        const supabaseStoragePaths = storedPaths("supabase");
        const signingErrors: unknown[] = [];
        const [r2SignedUrls, supabaseSignedUrls] = await Promise.all([
          r2StoragePaths.length > 0
            ? getCanvasMediaReadUrls(canvasProjectId, r2StoragePaths).catch(
                (signingError: unknown) => {
                  signingErrors.push(signingError);
                  return new Map<string, string>();
                },
              )
            : new Map<string, string>(),
          supabaseStoragePaths.length > 0
            ? client.storage
                .from(CANVAS_IMAGE_BUCKET)
                .createSignedUrls(supabaseStoragePaths, CANVAS_IMAGE_URL_TTL)
                .then(({ data, error: signingError }) => {
                  if (signingError) throw signingError;
                  return new Map(
                    (data ?? []).flatMap((entry) =>
                      entry.path && entry.signedUrl && !entry.error
                        ? [[entry.path, entry.signedUrl] as const]
                        : [],
                    ),
                  );
                })
                .catch((signingError: unknown) => {
                  signingErrors.push(signingError);
                  return new Map<string, string>();
                })
            : new Map<string, string>(),
        ]);
        const hydratedImages = canvasImages.map((image) =>
          toCanvasImage(
            image,
            (image.storage_path
              ? (image.storage_provider === "r2"
                  ? r2SignedUrls
                  : supabaseSignedUrls
                ).get(image.storage_path)
              : image.source_url) ?? "",
          ),
        );
        const unavailableCount = hydratedImages.filter(
          (image) => !image.signedUrl,
        ).length;

        if (active) {
          setCanvasImages(hydratedImages);
          if (unavailableCount > 0) {
            console.error("Could not prepare some image previews:", signingErrors);
            setCanvasError(
              `${unavailableCount} of ${hydratedImages.length} images could not be loaded.${
                signingErrors[0]
                  ? ` ${getCanvasImageErrorMessage(signingErrors[0])}`
                  : ""
              }`,
            );
          }
        }
      } catch (error) {
        const { code, message } = getCanvasErrorDetails(error);
        console.error("Could not load inspiration images:", { code, message });
        if (active) {
          setCanvasError(getCanvasImageErrorMessage(error));
        }
      } finally {
        if (active) {
          canvasImagesLoadedRef.current = true;
          setCanvasImagesReadyKey(`${canvasProjectId}:${canvasReloadKey}`);
          initializeLoadedFrameMembership();
        }
      }
    }

    void loadCanvasImages();
    return () => {
      active = false;
    };
  }, [
    initializeLoadedFrameMembership,
    projectId,
    canvasReloadKey,
    setCanvasImages,
  ]);

  useEffect(() => {
    if (!canvasLoadKey) return;

    const stateProgress =
      canvasStateReadyKey === canvasLoadKey ? 33 : 0;
    const imagesProgress =
      canvasImagesReadyKey === canvasLoadKey ? 33 : 0;
    updateProjectTransitionProgress(stateProgress + imagesProgress);
  }, [
    canvasImagesReadyKey,
    canvasLoadKey,
    canvasStateReadyKey,
    updateProjectTransitionProgress,
  ]);

  useEffect(() => {
    if (
      !canvasLoadKey ||
      canvasStateReadyKey !== canvasLoadKey ||
      canvasImagesReadyKey !== canvasLoadKey
    ) {
      return;
    }

    let active = true;
    void waitForVisibleCanvasMedia(
      canvasWorldRef.current,
      canvasRef.current,
      () => {
        if (active) {
          setCanvasError("Some canvas media previews could not be loaded.");
        }
      },
      (completed, total) => {
        if (!active) return;
        const progress =
          total === 0 ? 100 : 66 + (completed / total) * 34;
        updateProjectTransitionProgress(progress);
      },
    )
      .then(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve()),
            );
          }),
      )
      .then(() => {
        if (active) continueProjectTransition();
      });

    return () => {
      active = false;
    };
  }, [
    canvasImagesReadyKey,
    canvasLoadKey,
    canvasStateReadyKey,
    continueProjectTransition,
    updateProjectTransitionProgress,
  ]);

  useEffect(() => {
    const canvasWorld = canvasWorldRef.current;
    if (!canvasWorld) return;

    const observer = new MutationObserver(() => {
      setHasCanvasContent(canvasWorld.childElementCount > 0);
    });
    observer.observe(canvasWorld, { childList: true });

    return () => observer.disconnect();
  }, []);

  const canvasItemParents = getCanvasFrameParentMap(canvasShapes);
  const canvasFrameShapes = canvasShapes.filter(
    (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
      shape.kind === "Frame",
  );
  const canvasItemKeys = getCanvasItemKeys(canvasShapes, canvasImages);

  const canvasItemChildren = new Map<string, string[]>();
  for (const [itemKey, parentKey] of canvasItemParents) {
    const children = canvasItemChildren.get(parentKey) ?? [];
    children.push(itemKey);
    canvasItemChildren.set(parentKey, children);
  }
  const orderIndex = new Map(
    canvasItemOrder.map((itemKey, index) => [itemKey, index] as const),
  );
  const sortByCanvasOrder = (left: string, right: string) =>
    (orderIndex.get(left) ?? Number.MAX_SAFE_INTEGER) -
      (orderIndex.get(right) ?? Number.MAX_SAFE_INTEGER);
  const canvasItemZIndex = new Map<string, number>();
  const canvasItemStride = canvasItemKeys.length + 1;
  const rootItems = canvasItemKeys
    .filter((itemKey) => !canvasItemParents.has(itemKey))
    .sort(sortByCanvasOrder);
  rootItems.forEach((rootKey, rootIndex) => {
    let childIndex = 0;
    const assignZIndex = (itemKey: string) => {
      canvasItemZIndex.set(
        itemKey,
        rootIndex * canvasItemStride + childIndex++ + 1,
      );
      (canvasItemChildren.get(itemKey) ?? [])
        .sort(sortByCanvasOrder)
        .forEach(assignZIndex);
    };
    assignZIndex(rootKey);
  });
  const canvasItemClipPaths = new Map<string, string>();
  const itemPositions = new Map<string, { x: number; y: number }>();
  for (const shape of canvasShapes) {
    itemPositions.set(`shape:${shape.id}`, { x: shape.x, y: shape.y });
  }
  for (const image of canvasImages) {
    itemPositions.set(`image:${image.id}`, { x: image.x, y: image.y });
  }
  for (const itemKey of canvasItemKeys) {
    const position = itemPositions.get(itemKey);
    if (!position) continue;

    let parentKey = canvasItemParents.get(itemKey);
    let left = Number.NEGATIVE_INFINITY;
    let right = Number.POSITIVE_INFINITY;
    let top = Number.NEGATIVE_INFINITY;
    let bottom = Number.POSITIVE_INFINITY;
    while (parentKey) {
      const parentId = Number(parentKey.slice("shape:".length));
      const parentFrame = canvasFrameShapes.find(
        (frame) => frame.id === parentId,
      );
      if (!parentFrame) break;
      left = Math.max(left, parentFrame.x - parentFrame.width / 2);
      right = Math.min(right, parentFrame.x + parentFrame.width / 2);
      top = Math.max(top, parentFrame.y - parentFrame.height / 2);
      bottom = Math.min(bottom, parentFrame.y + parentFrame.height / 2);
      parentKey = canvasItemParents.get(parentKey);
    }

    if (
      Number.isFinite(left) &&
      Number.isFinite(right) &&
      Number.isFinite(top) &&
      Number.isFinite(bottom)
    ) {
      const inset = (value: number) =>
        `max(0px, calc(50% ${value < 0 ? "-" : "+"} ${Math.abs(value)}px))`;
      canvasItemClipPaths.set(
        itemKey,
        `inset(${inset(top - position.y)} ${inset(position.x - right)} ${inset(position.y - bottom)} ${inset(left - position.x)})`,
      );
    }
  }
  const selectedCanvasItemOrderIndex = selectedCanvasItem
    ? canvasItemOrder.indexOf(selectedCanvasItem)
    : -1;
  return (
    <main
      inert={showCanvasTabWarning}
      className="fixed inset-0 h-dvh w-screen overflow-hidden overscroll-none bg-zinc-50 font-sans dark:bg-black"
    >
      <div
        ref={canvasRef}
        role="application"
        aria-label={
          activeTool === "Frame"
            ? "Canvas. Drag to draw a frame."
            : activeTool === "Shape"
              ? `Canvas. Click to place a ${selectedShape.toLowerCase()}.`
              : "Canvas. Drop image files or drag pictures from Dribbble, Unsplash, ArtStation, and Are.na. Paste supported page URLs to import media. Drag empty space to pan."
        }
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishCanvasPan}
        onClick={handleCanvasClick}
        onContextMenu={handleCanvasContextMenu}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
        onPaste={handleCanvasPaste}
        onPointerCancel={finishCanvasPan}
        onLostPointerCapture={(event) => {
          if (canvasDragRef.current?.pointerId === event.pointerId) {
            void finishCanvasPan(event);
            return;
          }
          canvasDragRef.current = null;
          setIsPanning(false);
          setMovingCanvasItem(null);
          setFrameDrawPreview(null);
          setCanvasAlignmentGuides({
            vertical: null,
            horizontal: null,
            gaps: [],
          });
        }}
        onKeyDown={handleCanvasKeyDown}
        className={`absolute inset-0 z-0 touch-none select-none overflow-hidden outline-none ${
          activeTool === "Shape" || activeTool === "Frame"
            ? "cursor-crosshair"
            : isPanning || movingCanvasItem !== null
              ? "cursor-grabbing"
              : "cursor-grab"
        }`}
        style={{
          backgroundImage: canvasGridVisible
            ? `radial-gradient(circle, rgba(127, 127, 127, ${canvasGridOpacity / 100}) 1px, transparent 1px)`
            : "none",
          backgroundPosition: "0px 0px",
          backgroundSize: `${CANVAS_GRID_SIZE * canvasZoom}px ${CANVAS_GRID_SIZE * canvasZoom}px`,
        }}
      >
        <div
          ref={canvasWorldRef}
          role="group"
          aria-label="Canvas objects"
          className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform"
          style={{ transformOrigin: "center center" }}
        >
          <CanvasItems
            activeTool={activeTool}
            canvasImages={canvasImages}
            canvasItemClipPaths={canvasItemClipPaths}
            canvasItemZIndex={canvasItemZIndex}
            canvasShapes={canvasShapes}
            canvasVideoAutoplay={canvasVideoAutoplay}
            canvasZoom={canvasZoom}
            frameDrawPreview={frameDrawPreview}
            movingCanvasItem={movingCanvasItem}
            playingCanvasVideoIds={playingCanvasVideoIds}
            selectedCanvasItem={selectedCanvasItem}
            onImageDetails={setImageDetails}
            onVideoMouseEnter={handleCanvasVideoMouseEnter}
            onVideoMouseLeave={handleCanvasVideoMouseLeave}
            onVideoPlaybackToggle={toggleCanvasVideoPlayback}
            onVideoPlayingStateChange={updateCanvasVideoPlayingState}
          />
        </div>
        {isDraggingFiles && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 z-30 rounded-2xl border-2 border-dashed border-sky-500 bg-sky-500/5"
          />
        )}
        <CanvasRulers
          visible={canvasRulersVisible}
          labelsVisible={canvasRulerLabelsVisible}
        />
        {canvasAlignmentGuides.vertical !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-px bg-red-500"
            style={{ left: canvasAlignmentGuides.vertical, zIndex: 35 }}
          />
        )}
        {canvasAlignmentGuides.horizontal !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 h-px bg-red-500"
            style={{ top: canvasAlignmentGuides.horizontal, zIndex: 35 }}
          />
        )}
        {canvasAlignmentGuides.gaps.map((gap, index) => {
          const isHorizontal = gap.direction === "horizontal";
          const distance = gap.end - gap.start;
          const label = gap.isEqual
            ? `Equal spacing: ${gap.distance} pixels`
            : `Gap: ${gap.distance} pixels`;

          return (
            <div
              key={`${gap.direction}-${gap.start}-${gap.end}-${index}`}
              aria-hidden="true"
              className="pointer-events-none absolute"
              style={{
                left: isHorizontal ? gap.start : gap.coordinate,
                top: isHorizontal ? gap.coordinate : gap.start,
                width: isHorizontal ? Math.max(distance, 1) : 1,
                height: isHorizontal ? 1 : Math.max(distance, 1),
                zIndex: 36,
              }}
              title={label}
            >
              <span
                className={`absolute bg-red-500 ${
                  isHorizontal
                    ? "left-0 top-1/2 h-px w-full -translate-y-1/2"
                    : "left-1/2 top-0 h-full w-px -translate-x-1/2"
                }`}
              />
              <span
                className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-semibold leading-none text-white ${
                  gap.isEqual ? "bg-red-600" : "bg-zinc-900/90"
                }`}
              >
                {gap.distance}px
              </span>
            </div>
          );
        })}
        {canvasContextMenu && (
          <CanvasContextMenuPanel
            menu={canvasContextMenu}
            menuRef={canvasContextMenuRef}
            onPaste={() => void handleCanvasContextPaste()}
          />
        )}
      </div>

      <CanvasStatusBanner
        canvasError={canvasError}
        isUploadingImages={isUploadingImages}
        isImportingLink={isImportingLink}
        isCheckingCanvasDuplicates={isCheckingCanvasDuplicates}
        canvasDuplicateWarning={canvasDuplicateWarning}
        showCanvasTabWarning={showCanvasTabWarning}
        dismissRef={canvasMessageDismissRef}
        onDismiss={() => {
          if (canvasError) {
            setCanvasError(null);
          }
          if (canvasDuplicateWarning) setCanvasDuplicateWarning(null);
          if (showCanvasTabWarning) {
            setIsCanvasTabWarningDismissed(true);
          }
        }}
      />
      <CanvasImportQueue
        activeCanvasImport={activeCanvasImport}
        canvasImportJobs={canvasImportJobs}
        importQueueCount={importQueueCount}
        isImportQueueOpen={isImportQueueOpen}
        onToggleOpen={() => setIsImportQueueOpen((open) => !open)}
        onRetry={retryCanvasImport}
        onRemove={removeCanvasImport}
      />
      {!hasCanvasContent && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
        >
          <div className="w-[min(70vw,704px)] opacity-50">
            <LogoGradient
              src="/sp.svg"
              colors={["#2a2c30", "#919191", "#8e949c", "#d7d7d7", "#444850"]}
              bands={8}
              amplitude={0.8}
              definition={6}
              size={0.06}
              variant="glass"
            />
          </div>
        </div>
      )}
      <CanvasSettingsSidebar
        menuRef={menuRef}
        menuOpen={menuOpen}
        canvasRulersVisible={canvasRulersVisible}
        canvasGridVisible={canvasGridVisible}
        canvasGridOpacity={canvasGridOpacity}
        snapToGrid={snapToGrid}
        canvasRulerLabelsVisible={canvasRulerLabelsVisible}
        canvasVideoAutoplay={canvasVideoAutoplay}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        onToggleGridVisible={() => updateCanvasGridVisible(!canvasGridVisible)}
        onGridOpacityChange={updateCanvasGridOpacity}
        onToggleSnapToGrid={() => updateSnapToGrid(!snapToGrid)}
        onToggleRulersVisible={() =>
          updateCanvasRulersVisible(!canvasRulersVisible)
        }
        onToggleRulerLabelsVisible={() =>
          updateCanvasRulerLabelsVisible(!canvasRulerLabelsVisible)
        }
        onToggleVideoAutoplay={toggleCanvasVideoAutoplay}
      />

      <CanvasToolbar
        toolbarRef={toolbarRef}
        imageInputRef={imageInputRef}
        canvasRef={canvasRef}
        canvasRulersVisible={canvasRulersVisible}
        shapePickerOpen={shapePickerOpen}
        commandMenuOpen={commandMenuOpen}
        activeTool={activeTool}
        selectedShape={selectedShape}
        projectId={projectId}
        selectedCanvasItem={selectedCanvasItem}
        selectedCanvasItemOrderIndex={selectedCanvasItemOrderIndex}
        canvasItemOrderLength={canvasItemOrder.length}
        canvasShapeCount={canvasShapes.length}
        canvasImageCount={canvasImages.length}
        isApplyingCanvasHistory={isApplyingCanvasHistory}
        isUploadingImages={isUploadingImages}
        isImportingLink={isImportingLink}
        isSavingImageName={isSavingImageName}
        isSavingCanvasImagePosition={isSavingCanvasImagePosition}
        pendingCanvasImageDeletes={pendingCanvasImageDeletes}
        onImageInputChange={handleImageInputChange}
        setActiveTool={setActiveTool}
        setShapePickerOpen={setShapePickerOpen}
        setCommandMenuOpen={setCommandMenuOpen}
        setSelectedShape={setSelectedShape}
        setLinkImportUrl={setLinkImportUrl}
        setLinkImportError={setLinkImportError}
        setIsLinkImportOpen={setIsLinkImportOpen}
        onDeleteSelected={deleteSelectedCanvasItem}
        onAutoArrange={runAutoArrangeCommand}
        onMoveSelected={moveSelectedCanvasItem}
      />

      <CanvasZoomPanel
        zoomPanelRef={zoomPanelRef}
        canvasRulersVisible={canvasRulersVisible}
        zoomMenuOpen={zoomMenuOpen}
        zoomCollapsedSize={zoomCollapsedSize}
        canvasZoom={canvasZoom}
        hasCanvasItems={canvasShapes.length > 0 || canvasImages.length > 0}
        onZoomOut={() => changeCanvasZoom(-1)}
        onZoomIn={() => changeCanvasZoom(1)}
        onToggleZoomMenu={() => setZoomMenuOpen((open) => !open)}
        onCenterCanvas={centerCanvasContent}
        onCenterOrigin={() => setCanvasPan(0, 0, true)}
        onZoomToHundred={() => updateCanvasZoom(1, true)}
        onZoomToFit={fitCanvasContent}
        setZoomMenuOpen={setZoomMenuOpen}
      />

      <Sidebar
        isOpen={sidebarOpen}
        projectId={projectId}
        getAgentCanvasContext={getCanvasAgentContext}
        onPreviewAgentChanges={previewCanvasAgentChanges}
        onKeepAgentChanges={keepCanvasAgentChanges}
        onDiscardAgentChanges={discardCanvasAgentChanges}
        onRestoreAgentCheckpoint={restoreCanvasAgentCheckpoint}
        rulersVisible={canvasRulersVisible}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchResults={canvasSearchResults}
        layerItems={canvasLayerItems}
        selectedLayerKey={selectedCanvasItem}
        folderName={canvasFolderName}
        canRenameCanvasItems={canRenameCanvasItems}
        onSelectSearchResult={focusCanvasSearchResult}
        onRenameFolder={renameCanvasFolder}
        onRenameLayer={renameCanvasLayer}
        selectedLayout={selectedCanvasLayout}
        canvasColors={canvasColors}
        onUpdateLayout={updateSelectedCanvasLayout}
        onCommitLayout={() => void commitCanvasImageLayoutEdit()}
      />

      <div
        className={`absolute ${
          canvasRulersVisible ? "left-3 top-3.5" : "left-2 top-2"
        } z-20 flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white transition-[top,left] duration-300 ease-out`}
      >
        <Link
          href="/projects"
          onNavigate={(event) => {
            event.preventDefault();
            showProjectTransition("Projects", {
              direction: "reverse",
              onCovered: () => router.push("/projects"),
            });
          }}
          aria-label="Go to projects"
          title="Projects"
          className={buttonControls}
        >
          <svg
            width="70%"
            height="70%"
            viewBox="0 0 24 24"
            fill="none"
            className={iconClass}
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8 17H16M11.0177 2.764L4.23539 8.03912C3.78202 8.39175 3.55534 8.56806 3.39203 8.78886C3.24737 8.98444 3.1396 9.20478 3.07403 9.43905C3 9.70352 3 9.9907 3 10.5651V17.8C3 18.9201 3 19.4801 3.21799 19.908C3.40973 20.2843 3.71569 20.5903 4.09202 20.782C4.51984 21 5.07989 21 6.2 21H17.8C18.9201 21 19.4802 21 19.908 20.782C20.2843 20.5903 20.5903 20.2843 20.782 19.908C21 19.4801 21 18.9201 21 17.8V10.5651C21 9.9907 21 9.70352 20.926 9.43905C20.8604 9.20478 20.7526 8.98444 20.608 8.78886C20.4447 8.56806 20.218 8.39175 19.7646 8.03913L12.9823 2.764C12.631 2.49075 12.4553 2.35412 12.2613 2.3016C12.0902 2.25526 11.9098 2.25526 11.7387 2.3016C11.5447 2.35412 11.369 2.49075 11.0177 2.764Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        <button
          ref={sidebarToggleRef}
          type="button"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
          aria-expanded={sidebarOpen}
          aria-controls="canvas-sidebar"
          className={buttonControls}
          onClick={() => setSidebarOpen((open) => !open)}
        >
          {sidebarOpen ? (
            <svg
              width="70%"
              height="70%"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M6.5 17.5L6.5 6.5M7.8 3H16.2C17.8802 3 18.7202 3 19.362 3.32698C19.9265 3.6146 20.3854 4.07354 20.673 4.63803C21 5.27976 21 6.11984 21 7.8V16.2C21 17.8802 21 18.7202 20.673 19.362C20.3854 19.9265 19.9265 20.3854 19.362 20.673C18.7202 21 17.8802 21 16.2 21H7.8C6.11984 21 5.27976 21 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3 18.7202 3 17.8802 3 16.2V7.8C3 6.11984 3 5.27976 3.32698 4.63803C3.6146 4.07354 4.07354 3.6146 4.63803 3.32698C5.27976 3 6.11984 3 7.8 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              width="70%"
              height="70%"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M17.5 17.5L17.5 6.5M7.8 3H16.2C17.8802 3 18.7202 3 19.362 3.32698C19.9265 3.6146 20.3854 4.07354 20.673 4.63803C21 5.27976 21 6.11984 21 7.8V16.2C21 17.8802 21 18.7202 20.673 19.362C20.3854 19.9265 19.9265 20.3854 19.362 20.673C18.7202 21 17.8802 21 16.2 21H7.8C6.11984 21 5.27976 21 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3 18.7202 3 17.8802 3 16.2V7.8C3 6.11984 3 5.27976 3.32698 4.63803C3.6146 4.07354 4.07354 3.6146 4.63803 3.32698C5.27976 3 6.11984 3 7.8 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
        <button
          type="button"
          aria-label="Signed-in user"
          title="Signed-in user"
          className="flex h-8 w-8 hidden font-sans font-semibold mute cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-white p-0 transition hover:bg-white/80"
        >
          <UserAvatar className="text-xs uppercase text-black/60" />
        </button>
      </div>
      <div
        className={`absolute ${
          canvasRulersVisible ? "bottom-4 left-4" : "bottom-2 left-2"
        } flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white transition-[bottom,left] duration-300 ease-out`}
      >
        <button
          type="button"
          aria-label="Undo"
          title="Undo"
          disabled={
            !canUndoCanvasAction ||
            isApplyingCanvasHistory ||
            isUploadingImages ||
            isImportingLink ||
            isSavingImageName ||
            isSavingCanvasImagePosition ||
            pendingCanvasImageDeletes > 0
          }
          onClick={undoCanvasAction}
          className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <RotateCcwSquare size={20} className={iconClass} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Redo"
          title="Redo"
          disabled={
            !canRedoCanvasAction ||
            isApplyingCanvasHistory ||
            isUploadingImages ||
            isImportingLink ||
            isSavingImageName ||
            isSavingCanvasImagePosition ||
            pendingCanvasImageDeletes > 0
          }
          onClick={redoCanvasAction}
          className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <RotateCwSquare size={20} className={iconClass} aria-hidden="true" />
        </button>
      </div>
      <Suspense fallback={null}>
        <ProjectLastViewed projectId={projectId} />
        <OpenedProject
          projectId={projectId}
          rulersVisible={canvasRulersVisible}
        />
      </Suspense>
      <CanvasModals
        isLinkImportOpen={isLinkImportOpen}
        linkImportUrl={linkImportUrl}
        linkImportError={linkImportError}
        isUploadingImages={isUploadingImages}
        isImportingLink={isImportingLink}
        isSavingImageName={isSavingImageName}
        isEditingImageName={isEditingImageName}
        imageNameDraft={imageNameDraft}
        imageNameError={imageNameError}
        imageDetails={imageDetails}
        onCloseLinkImport={() => {
          setIsLinkImportOpen(false);
          setLinkImportError(null);
        }}
        onLinkImportUrlChange={(value) => {
          setLinkImportUrl(value);
          setLinkImportError(null);
        }}
        onLinkSubmit={handleCanvasLinkSubmit}
        onQueueLinkImport={handleLinkImageImport}
        onCloseImageDetails={() => {
          setImageDetails(null);
          setIsEditingImageName(false);
          setImageNameError(null);
        }}
        onSubmitImageName={updateCanvasImageName}
        onImageNameDraftChange={(value) => {
          setImageNameDraft(value);
          setImageNameError(null);
        }}
        onCancelImageNameEdit={() => {
          setIsEditingImageName(false);
          setImageNameError(null);
        }}
        onBeginImageNameEdit={() => {
          if (!imageDetails) return;
          setImageNameDraft(imageDetails.fileName);
          setImageNameError(null);
          setIsEditingImageName(true);
        }}
      />
      <CanvasTabWarning
        projectId={projectId}
        onDuplicateChange={handleCanvasTabDuplicateChange}
      />
    </main>
  );
}

function subscribeToNothing() {
  return () => {};
}

function CanvasPageWithQuery() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clientPathname = useSyncExternalStore(
    subscribeToNothing,
    () => pathname,
    () => null,
  );
  const projectId = resolveProjectUrlId(
    searchParams.get("projectId"),
    searchParams.get("projectRef") ??
      getProjectRefFromPathname(clientPathname),
  );
  return <CanvasPage key={projectId ?? "no-project"} projectId={projectId} />;
}

export default function Page() {
  return (
    <Suspense
      fallback={<main className="fixed inset-0 bg-zinc-50 dark:bg-black" />}
    >
      <CanvasPageWithQuery />
    </Suspense>
  );
}
