"use client";

import {
  DEFAULT_CANVAS_SHAPE_FILL,
  EMPTY_CANVAS_CROP,
  getCanvasCornerRadii,
  getCanvasShadowExtent,
  hasCanvasAppearanceChanged,
  updateCanvasAppearance,
  withCanvasAppearance,
  type CanvasAppearanceUpdate,
} from "@/lib/canvas-appearance";
import {
  createCanvasDrawing,
  createCanvasPenDrawing,
  getCanvasDrawingHandles,
  getCanvasDrawingPoints,
  moveCanvasDrawingPoint,
  MAX_CANVAS_DRAWING_POINTS,
  snapCanvasPenPoint,
  type CanvasDrawingMode,
  DEFAULT_CANVAS_DRAWING_COLOR,
  DEFAULT_CANVAS_DRAWING_WIDTH,
  DEFAULT_CANVAS_NOTE_FILL,
  DEFAULT_CANVAS_NOTE_SIZE,
  getCanvasNoteTitle,
  type CanvasPoint,
} from "@/lib/canvas-drawing";
import { getCanvasNoteTypography, withCanvasNoteText } from "./canvas-note";
import { getCanvasLassoSelection, getCanvasMarqueeSelection, type CanvasLassoTarget } from "@/lib/canvas-lasso";
import { groupCanvasItems, ungroupCanvasItems } from "./canvas-group";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from "react";
import {
  alignCanvasLayers,
  canvasLocalToWorld,
  canvasWorldToLocal,
  flipCanvasLayers,
  getCanvasLayerClipPath,
  getCanvasLayerPosition,
  getCanvasLayerRotation,
  getTopLevelCanvasSelection,
  hasCanvasLayerTransformChanged,
  isCanvasLayerTransformed,
  normalizeCanvasLayerTransform,
  resizeCanvasFrame,
  rotateCanvasLayersBy,
  setCanvasLayerPosition,
  setCanvasLayerRotation,
  updateCanvasLayerConstraints,
  withCanvasLayerTransform,
  type CanvasLayoutLayer,
} from "@/lib/canvas-layout";
import {
  DEFAULT_CANVAS_AUTO_LAYOUT,
  getCanvasAutoLayoutIndex,
  hasCanvasAutoLayoutItemChanged,
  inferCanvasAutoLayoutDirection,
  normalizeCanvasAutoLayout,
  reorderCanvasChildren,
  withCanvasAutoLayoutItem,
  type CanvasAutoLayoutItem,
  type CanvasSizing,
} from "@/lib/canvas-auto-layout";
import {
  applyCanvasAutoLayout,
  canCanvasItemHug,
  canCanvasItemResize,
  getCanvasAutoLayoutFrame,
  getCanvasAutoLayoutSlots,
  getCanvasFlowChildren,
  getCanvasItemsByKey,
  getEffectiveCanvasSizing,
  isCanvasItemInFlow,
} from "./canvas-auto-layout-engine";
import {
  applyCanvasLayoutLayers,
  getChangedCanvasImages,
  toCanvasLayoutLayers,
  type CanvasItemSize,
} from "./canvas-layout-adapter";
import { RotateCcwSquare, RotateCwSquare } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { layoutCanvasItemsMasonry } from "../canvas/masonry";
import {
  applyCanvasTextTypographyUpdate,
  getCanvasTextSelectionTypography,
  getCanvasTextTypography,
  withCanvasTextRuns,
  type CanvasTextRange,
  type CanvasTextRun,
  type CanvasTextShape,
  type CanvasTextTypographyUpdate,
} from "./canvas-text";
import {
  isCanvasTextAutoHeight,
  loadCanvasTextFonts,
  measureCanvasTextHeight,
} from "./canvas-text-layout";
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
import { loadCanvasImageBlob } from "./canvas-agent-vision";
import { useCanvasHistory } from "./use-canvas-history";
import { useCanvasImport } from "./use-canvas-import";
import {
  useCanvasPersistence,
  useLoadCanvasState,
} from "./use-canvas-persistence";
import { useCanvasViewport } from "./use-canvas-viewport";
import CanvasItems from "./CanvasItems";
import CanvasModals from "./CanvasModals";
import CanvasContextMenuPanel, { type CanvasContextMenuItem } from "./CanvasContextMenu";
import CanvasImportQueue from "./CanvasImportQueue";
import CanvasSettingsSidebar from "./CanvasSettingsSidebar";
import CanvasStatusBanner from "./CanvasStatusBanner";
import CanvasToolbar from "./CanvasToolbar";
import CanvasVideoTimeline from "./CanvasVideoTimeline";
import CanvasZoomPanel from "./CanvasZoomPanel";
import type {
  LayoutSettings,
  LayoutSettingsUpdate,
  PositionAction,
  PositionSettings,
  AutoLayoutAction,
  AutoLayoutSettings,
  AppearanceSettings,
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
  getCanvasShapeBoxSize,
  getCanvasTextTitle,
  getCanvasFrameBounds,
  getCanvasResizeBounds,
  normalizeCanvasItemOrder,
  CANVAS_IMAGE_COLUMNS,
  toCanvasImage,
  toCanvasImageRow,
  normalizeCanvasSearchText,
  type CanvasDrag,
  type CanvasAlignmentBounds,
  type CanvasMoveAlignment,
  isCanvasResizableShape,
  isCanvasBasicShape,
  DEFAULT_CANVAS_SHAPE_SIZE,
  type CanvasGapMeasurement,
  type CanvasAlignmentGuides,
  type CanvasFrameBounds,
  DEFAULT_CANVAS_TEXT_FONT_SIZE,
  DEFAULT_CANVAS_TEXT_HEIGHT,
  DEFAULT_CANVAS_TEXT_WIDTH,
  MAX_CANVAS_TEXT_LENGTH,
  MIN_CANVAS_TEXT_HEIGHT,
  isCanvasPointInsideFrame,
  isCanvasFrameInsideFrame,
  initializeCanvasFrameChildren,
  getCanvasFrameParentMap,
  getCanvasDescendantItemKeys,
  reparentCanvasItems,
  getLockedCanvasItemKeys,
  getHiddenCanvasItemKeys,
  hasCanvasLayerLockChanged,
} from "./canvas-model";
import { getCanvasLayerSiblings, moveCanvasLayers, type CanvasLayerDrop } from "./canvas-layer-order";
import {
  createCanvasClipboard,
  getCanvasClipboard,
  getCanvasClipboardBounds,
  getCanvasClipboardMarker,
  getCanvasDuplicateOffset,
  pasteCanvasClipboard,
  setCanvasClipboard,
  type CanvasClipboard,
  type CanvasClipboardPlacement,
} from "./canvas-clipboard";
import {
  type CanvasContextMenu,
  isProjectId,
  isSupportedCanvasImageType,
  isCanvasImageUrl,
  isCanvasVideoType,
  sendCanvasImageSave,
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
  getCanvasMediaUploads,
  settleWithConcurrency,
  uploadCanvasMediaToR2,
  getCanvasMediaReadUrls,
  ensureCanvasImageSourceFile,
  retainCanvasCheckpointImageFiles,
  type StoredCanvasMedia,
  removeCanvasMediaObjects,
  getCanvasErrorDetails,
  getMissingCanvasImageColumns,
  getCanvasImageErrorMessage,
  CANVAS_RESIZE_HANDLES,
  CANVAS_GRID_SIZE,
  CANVAS_ALIGNMENT_THRESHOLD,
  MIN_CANVAS_ZOOM,
  MAX_CANVAS_ZOOM,
  CANVAS_IMAGE_BUCKET,
  CANVAS_IMAGE_URL_TTL,
  CANVAS_IMAGE_SOURCES_MIGRATION,
  CANVAS_IMAGE_LAYOUT_MIGRATION,
  CANVAS_IMAGE_TRANSFORM_MIGRATION,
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
  const [drawingPointHandles, setDrawingPointHandles] = useState<{ id: number; handles: number[] } | null>(null);
  const [lassoPreview, setLassoPreview] = useState<CanvasPoint[] | null>(null);
  const [marqueePreview, setMarqueePreview] = useState<CanvasFrameBounds | null>(null);
  const [isSpacePanning, setIsSpacePanning] = useState(false);
  const spacePanningRef = useRef(false);
  const [drawingMode, setDrawingMode] = useState<CanvasDrawingMode>("Brush");
  const [penPath, setPenPath] = useState<{
    points: CanvasPoint[];
    cursor: CanvasPoint | null;
    closing: boolean;
  } | null>(null);
  const penPathRef = useRef<typeof penPath>(null);
  const finishPenPathRef = useRef<(closed: boolean) => void>(() => undefined);
  const [drawingColor, setDrawingColor] = useState(DEFAULT_CANVAS_DRAWING_COLOR);
  const [drawingWidth, setDrawingWidth] = useState(DEFAULT_CANVAS_DRAWING_WIDTH);
  const [drawingPreview, setDrawingPreview] = useState<{
    points: CanvasPoint[];
    color: string;
    strokeWidth: number;
  } | null>(null);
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
  const [canvasSelection, setCanvasSelection] = useState<string[]>([]);
  const selectedCanvasItem = canvasSelection[0] ?? null;
  const setSelectedCanvasItem = useCallback(
    (update: SetStateAction<string | null>) => {
      setCanvasSelection((selection) => {
        if (typeof update === "function") {
          const current = selection[0] ?? null;
          const next = update(current);
          if (next === current) return selection;
          return next ? [next] : [];
        }
        if (!update) return selection.length === 0 ? selection : [];
        return selection.length === 1 && selection[0] === update
          ? selection
          : [update];
      });
    },
    [],
  );
  const selectedCanvasItems = useMemo(() => {
    if (canvasSelection.length === 0) return canvasSelection;
    const keys = new Set(getCanvasItemKeys(canvasShapes, canvasImages));
    return canvasSelection.filter((key) => keys.has(key));
  }, [canvasImages, canvasSelection, canvasShapes]);
  const lockedCanvasItems = useMemo(
    () => getLockedCanvasItemKeys(canvasShapes, canvasImages),
    [canvasImages, canvasShapes],
  );
  const hiddenCanvasItems = useMemo(
    () => getHiddenCanvasItemKeys(canvasShapes, canvasImages),
    [canvasImages, canvasShapes],
  );
  const isCanvasSelectionLocked = selectedCanvasItems.some((key) =>
    lockedCanvasItems.has(key),
  );
  const toggleCanvasSelection = useCallback((key: string) => {
    setCanvasSelection((selection) =>
      selection.includes(key)
        ? selection.filter((item) => item !== key)
        : [...selection, key],
    );
  }, []);
  const [measuredCanvasItemSizes, setMeasuredCanvasItemSizes] = useState<
    Record<string, CanvasItemSize>
  >({});
  const [editingCanvasTextId, setEditingCanvasTextId] = useState<number | null>(
    null,
  );
  const [editingCanvasTextDraft, setEditingCanvasTextDraft] = useState("");
  const editingCanvasTextDraftRef = useRef("");
  const [editingCanvasTextRuns, setEditingCanvasTextRuns] = useState<
    CanvasTextRun[]
  >([]);
  const editingCanvasTextRunsRef = useRef<CanvasTextRun[]>([]);
  const [canvasTextSelection, setCanvasTextSelection] =
    useState<CanvasTextRange | null>(null);
  const canvasTextSelectionRef = useRef<CanvasTextRange | null>(null);
  const canvasTextEditRef = useRef<{
    id: number;
    before: CanvasSnapshot;
    isNew: boolean;
    originalText: string;
  } | null>(null);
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
      } else if (shape.kind === "Text") {
        const originalTitle = getCanvasTextTitle(shape.text);
        const title = canvasItemNames[key] ?? originalTitle;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Text",
          title,
          detail: shape.text.trim() || "Canvas text",
          searchableText: `${title} ${originalTitle} ${shape.text} text`,
        });
      } else if (shape.kind === "Note") {
        const originalTitle = getCanvasNoteTitle(shape.text);
        const title = canvasItemNames[key] ?? originalTitle;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Note",
          title,
          detail: shape.text.trim() || "Canvas note",
          searchableText: `${title} ${originalTitle} ${shape.text} note`,
        });
      } else if (shape.kind === "Drawing") {
        const originalTitle = shape.path === "closed" ? "Shape" : "Drawing";
        const title = canvasItemNames[key] ?? originalTitle;
        results.push({
          key,
          itemId: String(shape.id),
          itemType: "shape",
          category: "Drawing",
          title,
          detail: "Canvas drawing",
          searchableText: `${title} ${originalTitle} drawing stroke`,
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
    const flowIndexes = new Map<string, number>();
    for (const shape of canvasShapes) {
      if (shape.kind !== "Frame" || !shape.autoLayout) continue;
      (shape.children ?? []).forEach((childKey, index) => {
        if (parentByKey.get(childKey) === `shape:${shape.id}`) flowIndexes.set(childKey, index);
      });
    }
    const ownLocks = new Set([
      ...canvasShapes.filter((shape) => shape.locked).map((shape) => `shape:${shape.id}`),
      ...canvasImages.filter((image) => image.locked).map((image) => `image:${image.id}`),
    ]);

    const ownHidden = new Set([
      ...canvasShapes.filter((shape) => shape.hidden).map((shape) => `shape:${shape.id}`),
      ...canvasImages.filter((image) => image.hidden).map((image) => `image:${image.id}`),
    ]);

    const orderIndex = new Map(
      canvasItemOrder.map((key, index) => [key, index] as const),
    );

    return results
      .map((result) => ({
        ...result,
        parentKey: parentByKey.get(result.key),
        locked: ownLocks.has(result.key),
        hidden: ownHidden.has(result.key),
        flowIndex: flowIndexes.get(result.key),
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
      const frame = canvasShapes.find((shape) => shape.id === shapeId);
      if (frame && isCanvasBasicShape(frame)) {
        return {
          kind: "shape",
          width: frame.width,
          height: frame.height,
          aspectLocked: frame.aspectLocked ?? false,
          fill: frame.fill ?? DEFAULT_CANVAS_SHAPE_FILL,
        };
      }
      if (frame?.kind === "Note" || frame?.kind === "Drawing") {
        return {
          kind: frame.kind === "Note" ? "note" : "drawing",
          width: frame.width,
          height: frame.height,
          aspectLocked: frame.aspectLocked ?? false,
          fill: frame.kind === "Note" ? frame.fill : frame.color,
          ...(frame.kind === "Drawing"
            ? {
                strokeWidth: frame.strokeWidth,
                strokeEnabled: !frame.noStroke,
                ...(frame.path === "closed"
                  ? { shapeFill: frame.fill ?? frame.color, fillEnabled: !frame.noFill }
                  : {}),
              }
            : {}),
        };
      }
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
  const selectedCanvasTypography = useMemo(() => {
    if (!selectedCanvasItem?.startsWith("shape:")) return null;
    const shapeId = Number(selectedCanvasItem.slice("shape:".length));
    const shape = canvasShapes.find((item) => item.id === shapeId);
    if (shape?.kind !== "Text" && shape?.kind !== "Note") return null;
    const base = shape.kind === "Note" ? getCanvasNoteTypography(shape) : getCanvasTextTypography(shape);
    if (editingCanvasTextId === shapeId) {
      const range =
        canvasTextSelection && canvasTextSelection.end > canvasTextSelection.start
          ? canvasTextSelection
          : null;
      return getCanvasTextSelectionTypography(
        base,
        editingCanvasTextDraft.length,
        editingCanvasTextRuns,
        range,
      );
    }
    return getCanvasTextSelectionTypography(base, shape.text.length, shape.runs);
  }, [
    canvasShapes,
    canvasTextSelection,
    editingCanvasTextDraft,
    editingCanvasTextId,
    editingCanvasTextRuns,
    selectedCanvasItem,
  ]);
  const [canvasTypographyPreview, setCanvasTypographyPreview] = useState<{
    shapeId: number;
    update: CanvasTextTypographyUpdate;
    range: CanvasTextRange | null;
  } | null>(null);
  const previewSelectedCanvasTypography = useCallback(
    (update: CanvasTextTypographyUpdate | null) => {
      if (
        !update ||
        !selectedCanvasItem?.startsWith("shape:") ||
        lockedCanvasItems.has(selectedCanvasItem)
      ) {
        setCanvasTypographyPreview(null);
        return;
      }
      const shapeId = Number(selectedCanvasItem.slice("shape:".length));
      const selection =
        canvasTextEditRef.current?.id === shapeId
          ? canvasTextSelectionRef.current
          : null;
      setCanvasTypographyPreview({
        shapeId,
        update,
        range: selection && selection.end > selection.start ? selection : null,
      });
    },
    [lockedCanvasItems, selectedCanvasItem],
  );
  const canvasTypographyEditRef = useRef<{
    shapeId: number;
    fields: string;
    entry: CanvasHistoryEntry;
    updatedAt: number;
  } | null>(null);
  const canvasColors = useMemo(() => {
    const colors = new Map<string, string>();
    for (const shape of canvasShapes) {
      if (shape.kind === "Text") {
        for (const color of [
          shape.color,
          ...(shape.runs ?? []).map((run) => run.style.color),
        ]) {
          if (color) colors.set(color.toLowerCase(), color);
        }
      }
      if (shape.kind === "Note") {
        for (const color of [
          shape.fill,
          shape.typography?.color,
          ...(shape.runs ?? []).map((run) => run.style.color),
        ]) {
          if (color) colors.set(color.toLowerCase(), color);
        }
      }
      if (shape.kind === "Drawing") {
        colors.set(shape.color.toLowerCase(), shape.color);
        if (shape.fill) colors.set(shape.fill.toLowerCase(), shape.fill);
      }
      if (isCanvasBasicShape(shape) && shape.fill) {
        colors.set(shape.fill.toLowerCase(), shape.fill);
      }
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
  const [hasCanvasClipboard, setHasCanvasClipboard] = useState(() => getCanvasClipboard() !== null);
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
  const finishingCanvasDragRef = useRef<CanvasDrag | null>(null);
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
    setCanvasView,
    zoomCanvasAtPoint,
    stopCanvasZoom,
    changeCanvasZoom,
    centerCanvasContent,
    fitCanvasContent,
    fitCanvasItems,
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

  const autoLayoutEditRef = useRef<{
    key: string;
    fields: string;
    entry: CanvasHistoryEntry;
    updatedAt: number;
  } | null>(null);
  const appearanceEditRef = useRef<{
    key: string;
    fields: string;
    entry: CanvasHistoryEntry;
    updatedAt: number;
  } | null>(null);
  const autoLayoutImageIdsRef = useRef(new Set<string>());
  const canvasImageSaveVersionRef = useRef(new Map<string, number>());
  const autoLayoutImageSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushAutoLayoutImagesRef = useRef<(keepalive?: boolean) => void>(() => undefined);

  function markCanvasImagesUnsaved(imageIds: Iterable<string>) {
    for (const id of imageIds) {
      canvasImageSaveVersionRef.current.set(id, (canvasImageSaveVersionRef.current.get(id) ?? 0) + 1);
      autoLayoutImageIdsRef.current.add(id);
    }
  }

  function clearSavedCanvasImages(versions: Map<string, number>) {
    for (const [id, version] of versions) {
      if ((canvasImageSaveVersionRef.current.get(id) ?? 0) === version) {
        autoLayoutImageIdsRef.current.delete(id);
      }
    }
  }

  const layoutCanvasContents = useCallback(
    (shapes: CanvasShape[], images: CanvasImage[]) => {
      if (
        applyingCanvasHistoryRef.current ||
        !canvasStateLoadedRef.current ||
        !canvasImagesLoadedRef.current
      ) {
        return { shapes, images };
      }
      const drag = canvasDragRef.current;
      const floating = new Set<string>();
      if (drag?.kind === "shape") floating.add(`shape:${drag.shapeId}`);
      if (drag?.kind === "image") floating.add(`image:${drag.imageId}`);
      if (drag?.kind === "group") drag.keys.forEach((key) => floating.add(key));
      const edit = canvasTextEditRef.current;
      const result = applyCanvasAutoLayout(shapes, images, {
        floating,
        textDraft: edit
          ? {
              id: edit.id,
              text: editingCanvasTextDraftRef.current,
              runs: editingCanvasTextRunsRef.current,
            }
          : null,
        measure: (key) => {
          const separator = key.indexOf(":");
          const element = canvasWorldRef.current?.querySelector<HTMLElement>(
            `[data-canvas-${key.slice(0, separator)}-id="${CSS.escape(key.slice(separator + 1))}"]`,
          );
          return element && element.offsetWidth > 0 && element.offsetHeight > 0
            ? { width: element.offsetWidth, height: element.offsetHeight }
            : null;
        },
      });
      if (result.images !== images) {
        result.images.forEach((image, index) => {
          if (image !== images[index]) markCanvasImagesUnsaved([image.id]);
        });
        if (autoLayoutImageIdsRef.current.size > 0) {
          if (autoLayoutImageSaveTimerRef.current) {
            clearTimeout(autoLayoutImageSaveTimerRef.current);
          }
          autoLayoutImageSaveTimerRef.current = setTimeout(
            () => flushAutoLayoutImagesRef.current(),
            400,
          );
        }
      }
      return result;
    },
    [],
  );

  const setCanvasImages = useCallback(
    (update: CanvasImage[] | ((images: CanvasImage[]) => CanvasImage[])) => {
      const updated =
        typeof update === "function" ? update(canvasImagesRef.current) : update;
      const previousShapes = canvasStateRef.current.shapes;
      const { shapes, images } = layoutCanvasContents(previousShapes, updated);
      if (shapes !== previousShapes) {
        canvasStateRef.current = { ...canvasStateRef.current, shapes };
        setCanvasShapes(shapes);
        scheduleCanvasStateSave();
      }
      canvasImagesRef.current = images;
      setCanvasImagesState(images);
      syncCanvasItemOrder(shapes, images);
    },
    [layoutCanvasContents, scheduleCanvasStateSave, syncCanvasItemOrder],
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
      const transformed = isCanvasLayerTransformed(image);
      const width = Math.max(
        1,
        Math.round(transformed ? element.offsetWidth : bounds.width / zoom),
      );
      const height = Math.max(
        1,
        Math.round(transformed ? element.offsetHeight : bounds.height / zoom),
      );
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

  const getCanvasItemElement = useCallback((key: string) => {
    const separator = key.indexOf(":");
    const kind = key.slice(0, separator);
    const id = CSS.escape(key.slice(separator + 1));
    return (
      canvasWorldRef.current?.querySelector<HTMLElement>(
        `[data-canvas-${kind}-id="${id}"]`,
      ) ?? null
    );
  }, [canvasWorldRef]);

  const measureCanvasItemSize = useCallback(
    (key: string): CanvasItemSize | null => {
      const element = getCanvasItemElement(key);
      if (!element || element.offsetWidth <= 0 || element.offsetHeight <= 0) {
        return null;
      }
      return { width: element.offsetWidth, height: element.offsetHeight };
    },
    [getCanvasItemElement],
  );

  const unmeasuredCanvasItemKeys = [
    ...canvasShapes
      .filter((shape) => shape.kind === "Link")
      .map((shape) => `shape:${shape.id}`),
    ...canvasImages
      .filter((image) => image.width === null || image.height === null)
      .map((image) => `image:${image.id}`),
  ].join("\n");

  useLayoutEffect(() => {
    if (!unmeasuredCanvasItemKeys) return;
    const keys = unmeasuredCanvasItemKeys.split("\n");
    const measure = () => {
      const next: Record<string, CanvasItemSize> = {};
      for (const key of keys) {
        const size = measureCanvasItemSize(key);
        if (size) next[key] = size;
      }
      setMeasuredCanvasItemSizes((current) => {
        const unchanged =
          Object.keys(current).length === Object.keys(next).length &&
          Object.entries(next).every(
            ([key, size]) =>
              current[key]?.width === size.width &&
              current[key]?.height === size.height,
          );
        return unchanged ? current : next;
      });
    };
    const observer = new ResizeObserver(measure);
    for (const key of keys) {
      const element = getCanvasItemElement(key);
      if (element) observer.observe(element);
    }
    measure();
    return () => observer.disconnect();
  }, [getCanvasItemElement, measureCanvasItemSize, unmeasuredCanvasItemKeys]);

  const selectedCanvasPosition = useMemo<PositionSettings | null>(() => {
    if (selectedCanvasItems.length === 0) return null;
    const layers = toCanvasLayoutLayers(
      canvasShapes,
      canvasImages,
      (key) => measuredCanvasItemSizes[key] ?? null,
    );
    const byKey = new Map(layers.map((layer) => [layer.key, layer]));
    const keys = getTopLevelCanvasSelection(layers, selectedCanvasItems);
    const selected = keys.map((key) => byKey.get(key)!);
    if (selected.length === 0) return null;
    const shared = <T,>(values: T[]) =>
      values.every((value) => value === values[0]) ? values[0] : null;
    const positions = keys.map((key) => getCanvasLayerPosition(layers, key));
    const constrained = selectedCanvasItems
      .map((key) => byKey.get(key)!)
      .filter((layer) => layer.parentKey && !layer.inFlow);
    const inAutoLayout = selected.some((layer) => layer.inFlow);
    return {
      x: shared(positions.map((position) => position.x)),
      y: shared(positions.map((position) => position.y)),
      rotation: shared(keys.map((key) => getCanvasLayerRotation(layers, key))),
      constraintX: constrained.length
        ? shared(constrained.map((layer) => layer.constraintX))
        : "start",
      constraintY: constrained.length
        ? shared(constrained.map((layer) => layer.constraintY))
        : "start",
      flipX: shared(selected.map((layer) => layer.flipX)),
      flipY: shared(selected.map((layer) => layer.flipY)),
      canAlign:
        !inAutoLayout && (selected.length > 1 || selected[0].parentKey !== null),
      canConstrain: constrained.length > 0,
      inAutoLayout,
    };
  }, [canvasImages, canvasShapes, measuredCanvasItemSizes, selectedCanvasItems]);

  function updateCanvasShapes(
    update: (shapes: CanvasShape[]) => CanvasShape[],
  ) {
    const previousImages = canvasImagesRef.current;
    const { shapes, images } = layoutCanvasContents(
      update(canvasStateRef.current.shapes),
      previousImages,
    );
    canvasStateRef.current = { ...canvasStateRef.current, shapes };
    setCanvasShapes(shapes);
    if (images !== previousImages) {
      canvasImagesRef.current = images;
      setCanvasImagesState(images);
    }
    syncCanvasItemOrder(shapes, images);
    scheduleCanvasStateSave();
  }

  const selectedCanvasAppearance = useMemo<AppearanceSettings | null>(() => {
    if (selectedCanvasItems.length === 0) return null;
    const items = getCanvasItemsByKey(canvasShapes, canvasImages);
    const selected = selectedCanvasItems.flatMap((key) => {
      const item = items.get(key);
      if (!item) return [];
      return "kind" in item && (item.kind === "Text" || item.kind === "Link") ? [] : [item];
    });
    if (selected.length !== selectedCanvasItems.length) return null;
    const shared = (values: number[]) => (values.every((value) => value === values[0]) ? values[0] : null);
    const first = selected[0].appearance;
    return {
      opacity: shared(selected.map((item) => item.appearance?.opacity ?? 100)),
      radius: shared(selected.flatMap((item) => getCanvasCornerRadii(item.appearance))),
      corners: [0, 1, 2, 3].map((index) =>
        shared(selected.map((item) => getCanvasCornerRadii(item.appearance)[index])),
      ),
      isTriangle: selected.every((item) => "kind" in item && item.kind === "Triangle"),
      canRound: selected.every(
        (item) => !("kind" in item) || (item.kind !== "Circle" && item.kind !== "Drawing"),
      ),
      canStroke: selected.every((item) => !("kind" in item) || item.kind !== "Drawing"),
      stroke: first?.stroke ?? null,
      shadow: first?.shadow ?? null,
      media: selected.every((item) => !("kind" in item))
        ? {
            fit: first?.fit ?? "stretch",
            crop: first?.crop ?? EMPTY_CANVAS_CROP,
            grade: first?.grade ?? {},
            ids: selectedCanvasItems.map((key) => key.slice("image:".length)),
          }
        : null,
    };
  }, [canvasImages, canvasShapes, selectedCanvasItems]);

  const selectedCanvasAutoLayout = useMemo<AutoLayoutSettings | null>(() => {
    if (selectedCanvasItems.length !== 1) return null;
    const key = selectedCanvasItems[0];
    const items = getCanvasItemsByKey(canvasShapes, canvasImages);
    const item = items.get(key);
    if (!item) return null;
    const parentKey = getCanvasFrameParentMap(canvasShapes).get(key);
    const parent = parentKey ? items.get(parentKey) : undefined;
    const isChild = Boolean(parent && "kind" in parent && getCanvasAutoLayoutFrame(parent));
    const frame = "kind" in item && item.kind === "Frame" ? item : null;
    if (!frame && !isChild) return null;
    const inFlow = isChild && !item.ignoreAutoLayout;
    const sizingOptions: CanvasSizing[] = ["fixed"];
    if (canCanvasItemHug(item) && (frame?.autoLayout || inFlow)) sizingOptions.push("hug");
    if (inFlow && canCanvasItemResize(item)) sizingOptions.push("fill");
    const effective = (axis: "X" | "Y") => {
      const sizing = getEffectiveCanvasSizing(item, axis, inFlow);
      return sizingOptions.includes(sizing) ? sizing : "fixed";
    };
    return {
      isFrame: frame !== null,
      layout: frame?.autoLayout ?? null,
      isChild,
      ignoreAutoLayout: Boolean(item.ignoreAutoLayout),
      sizingX: effective("X"),
      sizingY: effective("Y"),
      sizingOptions,
    };
  }, [canvasImages, canvasShapes, selectedCanvasItems]);

  useEffect(() => {
    flushAutoLayoutImagesRef.current = (keepalive = false) => {
      if (autoLayoutImageSaveTimerRef.current) {
        clearTimeout(autoLayoutImageSaveTimerRef.current);
        autoLayoutImageSaveTimerRef.current = null;
      }
      const ids = autoLayoutImageIdsRef.current;
      if (ids.size === 0) return;
      if (!isProjectId(projectId) || !canvasCanSaveRef.current) {
        ids.clear();
        return;
      }
      if (canvasDragRef.current || applyingCanvasHistoryRef.current) {
        autoLayoutImageSaveTimerRef.current = setTimeout(
          () => flushAutoLayoutImagesRef.current(keepalive),
          400,
        );
        return;
      }
      const pending = new Map(
        [...ids].map((id) => [id, canvasImageSaveVersionRef.current.get(id) ?? 0]),
      );
      const save = canvasImageLayoutSaveQueueRef.current.then(async () => {
        const images = canvasImagesRef.current.filter(
          (image) => pending.has(image.id) && !deletingCanvasImageIdsRef.current.has(image.id),
        );
        if (images.length === 0) {
          clearSavedCanvasImages(pending);
          return;
        }
        await sendCanvasImageSave(
          {
            target_project_id: projectId,
            upsert_images: images.map(toCanvasImageRow),
            delete_image_ids: [],
          },
          keepalive ? canvasAccessTokenRef.current : null,
        );
        clearSavedCanvasImages(pending);
      });
      canvasImageLayoutSaveQueueRef.current = save.catch((error) => {
        console.error("Could not save auto layout image positions:", error);
        setCanvasError(
          `Could not save image positions. ${getCanvasImageErrorMessage(error)}`,
        );
      });
    };
  });

  useEffect(() => {
    const flushPending = (keepalive: boolean) => {
      if (autoLayoutImageIdsRef.current.size === 0) return;
      flushAutoLayoutImagesRef.current(keepalive);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPending(true);
    };
    const onPageHide = () => flushPending(true);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onPageHide);
      flushPending(false);
      if (autoLayoutImageSaveTimerRef.current) {
        clearTimeout(autoLayoutImageSaveTimerRef.current);
        autoLayoutImageSaveTimerRef.current = null;
      }
    };
  }, []);

  const toggleAutoLayoutRef = useRef<() => void>(() => undefined);
  const relayoutCanvasRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    const relayout = () => relayoutCanvasRef.current();
    document.fonts?.addEventListener("loadingdone", relayout);
    return () => document.fonts?.removeEventListener("loadingdone", relayout);
  }, []);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        !event.shiftKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        event.key.toLowerCase() !== "a"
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
      event.preventDefault();
      toggleAutoLayoutRef.current();
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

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
  });
  const {
    getCanvasAgentContext,
    captureCanvasPreview,
    getSelectedCanvasMediaAttachment,
    getSelectedCanvasMediaPreviewAttachment,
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
    const hidden = getHiddenCanvasItemKeys(canvasStateRef.current.shapes, canvasImagesRef.current);
    const frames = canvasStateRef.current.shapes.filter(
      (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
        shape.kind === "Frame" && !hidden.has(`shape:${shape.id}`),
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
    excludedKeys?: ReadonlySet<string>,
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
    const hidden = getHiddenCanvasItemKeys(shapes, canvasImagesRef.current);
    const frames = shapes.filter(
      (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
        shape.kind === "Frame" &&
        !hidden.has(`shape:${shape.id}`) &&
        `shape:${shape.id}` !== frameKey &&
        !descendantKeys.has(`shape:${shape.id}`) &&
        !excludedKeys?.has(`shape:${shape.id}`),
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

    const items = getCanvasItemsByKey(shapes, canvasImagesRef.current);
    const item = items.get(key);
    if (parent?.autoLayout && item && !item.ignoreAutoLayout) {
      const parentKey = `shape:${parent.id}`;
      const currentParents = getCanvasFrameParentMap(shapes);
      const drag = canvasDragRef.current ?? finishingCanvasDragRef.current;
      const moving =
        drag?.kind === "shape" || drag?.kind === "image" || drag?.kind === "group";
      if (!moving && currentParents.get(key) === parentKey) return;
      const siblings = getCanvasFlowChildren(parent, items, currentParents).filter(
        (childKey) => childKey !== key,
      );
      const index = getCanvasAutoLayoutIndex(
        parent.autoLayout,
        getCanvasAutoLayoutSlots(parent, items, siblings, measureCanvasItemSize),
        canvasWorldToLocal(parent, position),
      );
      const children = reorderCanvasChildren(parent.children ?? [], key, siblings, index);
      const unchanged =
        currentParents.get(key) === parentKey &&
        children.length === (parent.children ?? []).length &&
        children.every((childKey, i) => childKey === parent.children?.[i]);
      if (unchanged) return;
      updateCanvasShapes((shapesOnCanvas) =>
        reparentCanvasItems(shapesOnCanvas, parent.id, [key]).map((shape) =>
          shape.id === parent.id && shape.kind === "Frame"
            ? { ...shape, children }
            : shape,
        ),
      );
      return;
    }

    updateCanvasShapes((shapesOnCanvas) =>
      reparentCanvasItems(shapesOnCanvas, parent?.id ?? null, [key]),
    );
  }

  const focusCanvasSearchResult = useCallback(
    (resultKey: string, additive = false) => {
      const result = canvasLayerItems.find(({ key }) => key === resultKey);
      if (!result) return;
      if (additive) {
        toggleCanvasSelection(result.key);
        return;
      }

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
      setMenuOpen(false);
      if (targetBounds.width <= 0 || targetBounds.height <= 0) return;

      // Read the rendered transform in case a previous view animation is running.
      const rendered = new DOMMatrixReadOnly(getComputedStyle(canvasWorld).transform);
      const renderedZoom = rendered.a || canvasZoomRef.current;
      const centerX = canvasBounds.left + canvasBounds.width / 2;
      const centerY = canvasBounds.top + canvasBounds.height / 2;
      const worldX =
        (targetBounds.left + targetBounds.width / 2 - centerX - rendered.e) / renderedZoom;
      const worldY =
        (targetBounds.top + targetBounds.height / 2 - centerY - rendered.f) / renderedZoom;

      const sidebar = document.getElementById("canvas-sidebar")?.getBoundingClientRect();
      const inset =
        sidebar && sidebar.width > 0
          ? Math.min(canvasBounds.width / 2, Math.max(0, sidebar.right - canvasBounds.left))
          : 0;
      const padding = 80;
      const availableWidth = Math.max(1, canvasBounds.width - inset - padding * 2);
      const availableHeight = Math.max(1, canvasBounds.height - padding * 2);
      const zoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(
          MIN_CANVAS_ZOOM,
          renderedZoom *
            Math.min(availableWidth / targetBounds.width, availableHeight / targetBounds.height),
        ),
      );
      setCanvasView(inset / 2 - worldX * zoom, -worldY * zoom, zoom, true);
    },
    [
      canvasLayerItems,
      canvasZoomRef,
      setCanvasView,
      setSelectedCanvasItem,
      toggleCanvasSelection,
    ],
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

  const isPenActive = activeTool === "Draw" && drawingMode === "Pen";
  useEffect(() => {
    if (!isPenActive && penPathRef.current) finishPenPathRef.current(false);
  }, [isPenActive]);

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

      if (
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "t"
      ) {
        event.preventDefault();
        setActiveTool("Text");
        setShapePickerOpen(false);
        setCommandMenuOpen(false);
        return;
      }

      if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
        const tool = { p: "Draw", n: "Note", l: "Lasso" }[event.key.toLowerCase()];
        if (tool) {
          event.preventDefault();
          setActiveTool(tool);
          setShapePickerOpen(false);
          setCommandMenuOpen(false);
          return;
        }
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

  const timelineVideo =
    selectedCanvasItems.length === 1 && !hiddenCanvasItems.has(selectedCanvasItems[0])
      ? canvasImages.find(
          (image) =>
            `image:${image.id}` === selectedCanvasItems[0] &&
            image.signedUrl &&
            image.mimeType &&
            isCanvasVideoType(image.mimeType),
        )
      : undefined;
  const isTimelineVideo = (video: HTMLVideoElement) =>
    timelineVideo !== undefined &&
    video.closest<HTMLElement>("[data-canvas-image-id]")?.dataset.canvasImageId === timelineVideo.id;

  function handleCanvasVideoMouseEnter(
    event: ReactMouseEvent<HTMLVideoElement>,
  ) {
    const video = event.currentTarget;
    if (isTimelineVideo(video)) return;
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
    if (isTimelineVideo(video)) return;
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

  function isCanvasItemLocked(key: string | null) {
    return (
      key !== null &&
      getLockedCanvasItemKeys(canvasStateRef.current.shapes, canvasImagesRef.current).has(key)
    );
  }

  function updateSelectedCanvasTypography(update: CanvasTextTypographyUpdate) {
    if (
      isCanvasItemLocked(selectedCanvasItem) ||
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      !selectedCanvasItem?.startsWith("shape:")
    ) {
      return;
    }
    const shapeId = Number(selectedCanvasItem.slice("shape:".length));
    const edit = canvasTextEditRef.current;
    const isNote = canvasStateRef.current.shapes.some((item) => item.id === shapeId && item.kind === "Note");
    if (edit && (edit.id !== shapeId || (!isNote && !editingCanvasTextDraftRef.current.trim()))) {
      commitCanvasTextEdit();
    }
    const activeEdit = canvasTextEditRef.current;
    if (activeEdit) {
      flushCanvasTextEdit();
      canvasTextEditRef.current = {
        id: shapeId,
        before: getCanvasSnapshot(),
        isNew: false,
        originalText: editingCanvasTextDraftRef.current,
      };
    }

    const shape = canvasStateRef.current.shapes.find(
      (item) => item.id === shapeId,
    );
    if (shape?.kind !== "Text" && shape?.kind !== "Note") return;

    const selection = activeEdit ? canvasTextSelectionRef.current : null;
    const range = selection && selection.end > selection.start ? selection : null;
    const current = shape.kind === "Note" ? getCanvasNoteTypography(shape) : getCanvasTextTypography(shape);
    const currentRuns = shape.runs ?? [];
    const { typography: next, runs } = applyCanvasTextTypographyUpdate(
      current,
      shape.text.length,
      currentRuns,
      update,
      range,
    );
    const changedFields = (
      Object.keys(next) as (keyof typeof next)[]
    ).filter((field) => next[field] !== current[field]);
    if (
      changedFields.length === 0 &&
      JSON.stringify(runs) === JSON.stringify(currentRuns)
    ) {
      return;
    }

    loadCanvasTextFonts(next, shape.text.length, runs);
    let autoHeight = false;
    let nextShape: CanvasShape;
    if (shape.kind === "Note") {
      nextShape = withCanvasNoteText(shape, shape.text, runs, next);
    } else {
      autoHeight =
        next.sizeUnit === "fit"
          ? (shape.autoHeight ?? isCanvasTextAutoHeight(shape))
          : current.sizeUnit === "fit"
            ? (shape.autoHeight ?? true)
            : isCanvasTextAutoHeight(shape);
      const textShape: CanvasTextShape = withCanvasTextRuns(
        { ...shape, ...next, autoHeight },
        runs,
      );
      if (autoHeight && next.sizeUnit !== "fit") {
        textShape.height = measureCanvasTextHeight(textShape);
      }
      nextShape = textShape;
    }

    const before = getCanvasSnapshot();
    updateCanvasShapes((shapesOnCanvas) =>
      shapesOnCanvas.map((item) => (item.id === shapeId ? nextShape : item)),
    );
    const after = getCanvasSnapshot();
    if (canvasTextEditRef.current) {
      canvasTextEditRef.current.before = after;
      editingCanvasTextRunsRef.current = runs;
      setEditingCanvasTextRuns(runs);
    }

    const updateFields = Object.keys(update).sort().join(",");
    const fields = `${updateFields}@${range ? `${range.start}-${range.end}` : "all"}`;
    const now = performance.now();
    const previous = canvasTypographyEditRef.current;
    const lastEntry = undoHistoryRef.current.at(-1);
    if (
      previous &&
      lastEntry === previous.entry &&
      previous.shapeId === shapeId &&
      previous.fields === fields &&
      now - previous.updatedAt < 1000 &&
      (updateFields === "color" ||
        updateFields === "opacity" ||
        updateFields === "fontSize" ||
        updateFields === "letterSpacing" ||
        updateFields === "lineHeight")
    ) {
      previous.entry.after = after;
      previous.updatedAt = now;
    } else {
      recordCanvasHistory(before, after);
      const entry = undoHistoryRef.current.at(-1);
      canvasTypographyEditRef.current = entry
        ? { shapeId, fields, entry, updatedAt: now }
        : null;
    }

    if (
      autoHeight &&
      next.sizeUnit !== "fit" &&
      (update.fontFamily !== undefined ||
        update.fontWeight !== undefined ||
        update.decoration !== undefined ||
        update.decorationToggle !== undefined)
    ) {
      const entry = canvasTypographyEditRef.current?.entry;
      const refit = () => {
        const latest = canvasStateRef.current.shapes.find(
          (item) => item.id === shapeId,
        );
        if (
          latest?.kind !== "Text" ||
          !latest.autoHeight ||
          latest.sizeUnit === "fit" ||
          applyingCanvasHistoryRef.current ||
          !entry ||
          undoHistoryRef.current.at(-1) !== entry
        ) {
          return;
        }
        const editing = canvasTextEditRef.current;
        if (
          editing &&
          (editing.id !== shapeId ||
            editingCanvasTextDraftRef.current !== latest.text)
        ) {
          return;
        }
        const height = measureCanvasTextHeight(latest);
        if (height !== latest.height) updateCanvasTextHeight(shapeId, height);
        entry.after = getCanvasSnapshot();
        if (editing) editing.before = entry.after;
      };
      document.fonts.addEventListener("loadingdone", refit);
      window.setTimeout(
        () => document.fonts.removeEventListener("loadingdone", refit),
        5000,
      );
    }
  }

  function applyCanvasLayout(
    base: CanvasSnapshot,
    before: readonly CanvasLayoutLayer[],
    after: readonly CanvasLayoutLayer[],
    override?: CanvasShape,
  ) {
    const next = applyCanvasLayoutLayers(base.shapes, base.images, before, after);
    const shapes = override
      ? next.shapes.map((shape) => (shape.id === override.id ? override : shape))
      : next.shapes;
    if (shapes.some((shape, index) => shape !== canvasStateRef.current.shapes[index])) {
      updateCanvasShapes(() => shapes);
    }
    const nextImages = new Map(next.images.map((image) => [image.id, image]));
    const images = canvasImagesRef.current.map((image) => {
      const updated = nextImages.get(image.id);
      if (
        !updated ||
        (updated.x === image.x &&
          updated.y === image.y &&
          updated.width === image.width &&
          updated.height === image.height &&
          !hasCanvasLayerTransformChanged(updated, image))
      ) {
        return image;
      }
      return withCanvasLayerTransform(
        {
          ...image,
          x: updated.x,
          y: updated.y,
          width: updated.width,
          height: updated.height,
        },
        updated,
      );
    });
    if (images.some((image, index) => image !== canvasImagesRef.current[index])) {
      setCanvasImages(images);
    }
  }

  async function commitCanvasLayoutChange(before: CanvasSnapshot) {
    const after = getCanvasSnapshot();
    const changedImages = getChangedCanvasImages(before.images, after.images);
    recordCanvasHistory(before, after);
    if (changedImages.length === 0 || !isProjectId(projectId)) return;
    const entry = undoHistoryRef.current.at(-1);
    markCanvasImagesUnsaved(changedImages.map((image) => image.id));
    const pending = new Map(
      changedImages.map((image) => [image.id, canvasImageSaveVersionRef.current.get(image.id) ?? 0]),
    );

    const save = canvasImageLayoutSaveQueueRef.current.then(async () => {
      const latest = new Map(
        canvasImagesRef.current.map((image) => [image.id, image]),
      );
      const images = changedImages.flatMap((image) => {
        const current = latest.get(image.id);
        return current ? [current] : [];
      });
      if (images.length === 0) {
        clearSavedCanvasImages(pending);
        return;
      }
      await sendCanvasImageSave(
        {
          target_project_id: projectId,
          upsert_images: images.map(toCanvasImageRow),
          delete_image_ids: [],
        },
        null,
      );
      clearSavedCanvasImages(pending);
    });
    canvasImageLayoutSaveQueueRef.current = save.catch(() => undefined);

    setIsSavingCanvasImagePosition(true);
    try {
      await save;
      const previous = new Map(before.images.map((image) => [image.id, image]));
      if (
        !canvasImageSelectColumnsRef.current.includes("layer_transform") &&
        changedImages.some((image) =>
          hasCanvasLayerTransformChanged(previous.get(image.id)!, image) ||
          hasCanvasAutoLayoutItemChanged(previous.get(image.id)!, image) || hasCanvasLayerLockChanged(previous.get(image.id)!, image) || hasCanvasAppearanceChanged(previous.get(image.id)!, image),
        )
      ) {
        setCanvasError(
          `Apply ${CANVAS_IMAGE_TRANSFORM_MIGRATION} in Supabase to save image rotation, flips, constraints, and auto layout settings.`,
        );
      }
    } catch (error) {
      console.error("Could not save canvas layer changes:", error);
      const index = entry ? undoHistoryRef.current.indexOf(entry) : -1;
      if (index >= 0) {
        undoHistoryRef.current = undoHistoryRef.current.slice(0, index);
        updateCanvasHistoryAvailability();
      }
      updateCanvasShapes(() => before.shapes);
      setCanvasImages(before.images);
      setCanvasError(
        `Could not save the layer changes. ${getCanvasImageErrorMessage(error)}`,
      );
    } finally {
      setIsSavingCanvasImagePosition(false);
    }
  }

  function moveCanvasLayerItems(keys: string[], drop: CanvasLayerDrop) {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      isSavingCanvasImagePosition ||
      canvasDragRef.current ||
      (isProjectId(projectId) && canvasEditableProjectId !== projectId)
    ) {
      return;
    }
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) void commitCanvasImageLayoutEdit();

    const before = getCanvasSnapshot();
    const next = moveCanvasLayers(
      {
        ...before,
        itemOrder: normalizeCanvasItemOrder(before.itemOrder, before.shapes, before.images, true),
      },
      keys,
      drop,
    );
    if (!next) return;
    updateCanvasItemOrder(next.itemOrder);
    if (next.images.some((image, index) => image !== before.images[index])) {
      canvasImagesRef.current = next.images;
      setCanvasImagesState(next.images);
    }
    updateCanvasShapes(() => next.shapes);
    void commitCanvasLayoutChange(before);
  }

  function toggleCanvasLayerLock(key: string) {
    setCanvasLayerFlag([key], "locked");
  }

  function toggleCanvasLayerVisibility(key: string) {
    setCanvasLayerFlag([key], "hidden");
  }

  function setCanvasLayerFlag(keys: string[], flag: "locked" | "hidden", value?: boolean) {
    if (
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      isSavingCanvasImagePosition ||
      canvasDragRef.current ||
      (isProjectId(projectId) && canvasEditableProjectId !== projectId)
    ) {
      return;
    }
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) void commitCanvasImageLayoutEdit();

    const before = getCanvasSnapshot();
    const items = getCanvasItemsByKey(before.shapes, before.images);
    const targets = new Set(keys.filter((key) => items.has(key)));
    if (targets.size === 0) return;
    const enabled = value ?? !items.get(keys.find((key) => items.has(key))!)![flag];
    const apply = <T extends CanvasShape | CanvasImage>(item: T): T => {
      const next = { ...item };
      if (enabled) next[flag] = true;
      else delete next[flag];
      return next;
    };
    if (before.images.some((image) => targets.has(`image:${image.id}`))) {
      setCanvasImages((images) => images.map((image) => (targets.has(`image:${image.id}`) ? apply(image) : image)));
    }
    if (before.shapes.some((shape) => targets.has(`shape:${shape.id}`))) {
      updateCanvasShapes((shapes) => shapes.map((shape) => (targets.has(`shape:${shape.id}`) ? apply(shape) : shape)));
    }
    void commitCanvasLayoutChange(before);
  }

  function groupSelectedCanvasItems() {
    if (selectedCanvasItems.length === 0 || !canChangeCanvasLayers()) return;
    flushPendingCanvasEdits();
    const before = getCanvasSnapshot();
    const result = groupCanvasItems(before, selectedCanvasItems, canvasShapeIdRef.current, measureCanvasItemSize);
    if (!result) return;
    canvasShapeIdRef.current++;
    updateCanvasItemOrder(result.snapshot.itemOrder);
    updateCanvasShapes(() => result.snapshot.shapes);
    void commitCanvasLayoutChange(before);
    setSelectedCanvasItem(result.key);
  }

  function ungroupSelectedCanvasFrame() {
    if (selectedCanvasItems.length !== 1 || !canChangeCanvasLayers()) return;
    flushPendingCanvasEdits();
    const before = getCanvasSnapshot();
    const result = ungroupCanvasItems(before, selectedCanvasItems[0]);
    if (!result) return;
    updateCanvasShapes(() => result.snapshot.shapes);
    updateCanvasItemOrder(result.snapshot.itemOrder);
    void commitCanvasLayoutChange(before);
    setCanvasSelection(result.keys);
  }

  function applySelectedCanvasPosition(action: PositionAction) {
    if (
      selectedCanvasItems.some(isCanvasItemLocked) ||
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      canvasDragRef.current ||
      selectedCanvasItems.length === 0
    ) {
      return;
    }
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) {
      void commitCanvasImageLayoutEdit();
    }

    const before = getCanvasSnapshot();
    const layers = toCanvasLayoutLayers(
      before.shapes,
      before.images,
      measureCanvasItemSize,
    );
    const keys = selectedCanvasItems;
    let next: CanvasLayoutLayer[];
    switch (action.type) {
      case "align":
        next = alignCanvasLayers(layers, keys, action.alignment);
        break;
      case "position":
        next = setCanvasLayerPosition(layers, keys, action.axis, action.value);
        break;
      case "rotation":
        next = setCanvasLayerRotation(layers, keys, action.value);
        break;
      case "rotateBy":
        next = rotateCanvasLayersBy(layers, keys, action.value);
        break;
      case "flip":
        next = flipCanvasLayers(layers, keys, action.axis);
        break;
      case "constraint":
        next = updateCanvasLayerConstraints(
          layers,
          keys,
          action.axis === "x"
            ? { constraintX: action.value }
            : { constraintY: action.value },
        );
        break;
    }
    const result = applyCanvasLayoutLayers(before.shapes, before.images, layers, next);
    const changed =
      result.shapes.some((shape, index) => shape !== before.shapes[index]) ||
      result.images.some((image, index) => image !== before.images[index]);
    if (!changed) return;
    applyCanvasLayout(before, layers, next);
    void commitCanvasLayoutChange(before);
  }

  function applySelectedCanvasAutoLayout(action: AutoLayoutAction) {
    if (
      selectedCanvasItems.some(isCanvasItemLocked) ||
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      canvasDragRef.current ||
      selectedCanvasItems.length !== 1
    ) {
      return;
    }
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) void commitCanvasImageLayoutEdit();

    const key = selectedCanvasItems[0];
    const before = getCanvasSnapshot();
    const items = getCanvasItemsByKey(before.shapes, before.images);
    const item = items.get(key);
    if (!item) return;
    const frame = "kind" in item && item.kind === "Frame" ? item : null;
    const parents = getCanvasFrameParentMap(before.shapes);
    const parentKey = parents.get(key);
    const parent = parentKey ? items.get(parentKey) : undefined;
    const isChild = Boolean(parent && "kind" in parent && getCanvasAutoLayoutFrame(parent));

    let shapes = before.shapes;
    let images = before.images;
    const replace = (next: CanvasShape | CanvasImage) => {
      if ("kind" in next) {
        shapes = shapes.map((shape) => (shape.id === next.id ? next : shape));
      } else {
        images = images.map((image) => (image.id === next.id ? next : image));
      }
    };

    switch (action.type) {
      case "toggle": {
        if (!frame) return;
        if (frame.autoLayout) {
          const clear = <T extends CanvasAutoLayoutItem>(target: T, isRoot: boolean): T => {
            const next = { ...target };
            if (isRoot) delete next.autoLayout;
            for (const field of ["sizingX", "sizingY"] as const) {
              if (isRoot ? next[field] === "hug" : next[field] === "fill") delete next[field];
            }
            if (!isRoot) delete next.ignoreAutoLayout;
            return next;
          };
          const children = new Set(
            (frame.children ?? []).filter((childKey) => parents.get(childKey) === key),
          );
          shapes = shapes.map((shape) => {
            const shapeKey = `shape:${shape.id}`;
            if (shapeKey === key) return clear(shape, true);
            if (!children.has(shapeKey)) return shape;
            const next = clear(shape, false);
            if (next.kind === "Text") {
              delete next.sizingX;
              delete next.sizingY;
            }
            return next;
          });
          images = images.map((image) =>
            children.has(`image:${image.id}`) ? clear(image, false) : image,
          );
        } else {
          const childKeys = (frame.children ?? []).filter(
            (childKey) => parents.get(childKey) === key && items.has(childKey),
          );
          const slots = getCanvasAutoLayoutSlots(frame, items, childKeys, measureCanvasItemSize);
          const direction = inferCanvasAutoLayoutDirection(slots);
          const ordered = [...slots]
            .sort((a, b) => (direction === "horizontal" ? a.x - b.x : a.y - b.y))
            .map((slot) => slot.key);
          const others = (frame.children ?? []).filter((childKey) => !ordered.includes(childKey));
          replace({
            ...frame,
            children: [...ordered, ...others],
            autoLayout: { ...DEFAULT_CANVAS_AUTO_LAYOUT, direction },
          });
        }
        break;
      }
      case "update": {
        if (!frame?.autoLayout) return;
        const autoLayout = normalizeCanvasAutoLayout({ ...frame.autoLayout, ...action.update });
        if (JSON.stringify(autoLayout) === JSON.stringify(frame.autoLayout)) return;
        replace({ ...frame, autoLayout });
        break;
      }
      case "sizing": {
        const field = action.axis === "x" ? "sizingX" : "sizingY";
        const settings = { ...item, [field]: action.value };
        if ("kind" in item) {
          const next = withCanvasAutoLayoutItem(item, settings, item.kind === "Frame");
          replace(
            next.kind === "Text" && action.axis === "y"
              ? { ...next, autoHeight: action.value === "hug" }
              : next,
          );
        } else {
          replace(withCanvasAutoLayoutItem(item, settings, false));
        }
        break;
      }
      case "ignore": {
        if (!isChild) return;
        const settings = { ...item, ignoreAutoLayout: action.value };
        if (action.value) {
          if (settings.sizingX === "fill") delete settings.sizingX;
          if (settings.sizingY === "fill") delete settings.sizingY;
        }
        if ("kind" in item) {
          replace(withCanvasAutoLayoutItem(item, settings, item.kind === "Frame"));
        } else {
          replace(withCanvasAutoLayoutItem(item, settings, false));
        }
        break;
      }
    }

    if (images !== before.images) {
      canvasImagesRef.current = images;
      setCanvasImagesState(images);
    }
    updateCanvasShapes(() => shapes);

    const fields = action.type === "update" ? Object.keys(action.update).join(",") : "";
    const coalesces = /^(gap|padding)/.test(fields);
    const previous = autoLayoutEditRef.current;
    const now = performance.now();
    if (
      coalesces &&
      previous &&
      previous.key === key &&
      previous.fields === fields &&
      now - previous.updatedAt < 1500 &&
      undoHistoryRef.current.at(-1) === previous.entry
    ) {
      previous.entry.after = getCanvasSnapshot();
      previous.updatedAt = now;
      return;
    }
    void commitCanvasLayoutChange(before);
    const entry = undoHistoryRef.current.at(-1);
    autoLayoutEditRef.current =
      coalesces && entry ? { key, fields, entry, updatedAt: now } : null;
  }

  useEffect(() => {
    toggleAutoLayoutRef.current = () => applySelectedCanvasAutoLayout({ type: "toggle" });
    relayoutCanvasRef.current = () => {
      const shapes = canvasStateRef.current.shapes;
      if (!shapes.some((shape) => shape.kind === "Text" && (shape.sizingX || shape.sizingY))) {
        return;
      }
      const next = applyCanvasAutoLayout(shapes, canvasImagesRef.current);
      if (next.shapes !== shapes && !canvasDragRef.current) {
        updateCanvasShapes((current) => current);
      }
    };
  });

  function recordCanvasAppearanceChange(before: CanvasSnapshot, key: string, fields: string) {
    const previous = appearanceEditRef.current;
    const now = performance.now();
    if (
      previous &&
      previous.key === key &&
      previous.fields === fields &&
      now - previous.updatedAt < 1500 &&
      undoHistoryRef.current.at(-1) === previous.entry
    ) {
      const after = getCanvasSnapshot();
      previous.entry.after = after;
      previous.updatedAt = now;
      const changed = getChangedCanvasImages(before.images, after.images);
      if (changed.length > 0) {
        markCanvasImagesUnsaved(changed.map((image) => image.id));
        if (autoLayoutImageSaveTimerRef.current) clearTimeout(autoLayoutImageSaveTimerRef.current);
        autoLayoutImageSaveTimerRef.current = setTimeout(() => flushAutoLayoutImagesRef.current(), 300);
      }
      return;
    }
    void commitCanvasLayoutChange(before);
    const entry = undoHistoryRef.current.at(-1);
    appearanceEditRef.current = entry ? { key, fields, entry, updatedAt: now } : null;
  }

  function updateSelectedCanvasAppearance(update: CanvasAppearanceUpdate) {
    if (
      selectedCanvasItems.some(isCanvasItemLocked) ||
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink ||
      canvasDragRef.current ||
      selectedCanvasItems.length === 0
    ) {
      return;
    }
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) void commitCanvasImageLayoutEdit();

    const keys = new Set(selectedCanvasItems);
    const before = getCanvasSnapshot();
    const apply = <T extends CanvasShape | CanvasImage>(item: T): T => {
      let appearance = updateCanvasAppearance(item.appearance, update);
      if ("kind" in item && item.kind === "Triangle" && update.corner) {
        const corners = getCanvasCornerRadii(appearance);
        appearance = updateCanvasAppearance(appearance, { corner: { index: 1, value: corners[0] } });
      }
      const next = withCanvasAppearance(item, appearance);
      return hasCanvasAppearanceChanged(item, next) ? next : item;
    };
    const shapes = before.shapes.map((shape) =>
      keys.has(`shape:${shape.id}`) && shape.kind !== "Text" && shape.kind !== "Link"
        ? apply(shape)
        : shape,
    );
    const images = before.images.map((image) => {
      if (!keys.has(`image:${image.id}`)) return image;
      const next = apply(image);
      if (next === image || (update.crop === undefined && update.fit === undefined)) return next;
      const measured = image.width === null || image.height === null ? measureCanvasItemSize(`image:${image.id}`) : null;
      const boxWidth = image.width ?? measured?.width;
      const boxHeight = image.height ?? measured?.height;
      if (!boxWidth || !boxHeight) return next;
      if (update.crop === undefined) return { ...next, width: boxWidth, height: boxHeight };
      // Keep the remaining pixels where they were while the box follows the crop.
      const from = image.appearance?.crop ?? EMPTY_CANVAS_CROP;
      const to = next.appearance?.crop ?? EMPTY_CANVAS_CROP;
      const fullWidth = boxWidth / ((100 - from.left - from.right) / 100);
      const fullHeight = boxHeight / ((100 - from.top - from.bottom) / 100);
      const width = Math.max(1, (fullWidth * (100 - to.left - to.right)) / 100);
      const height = Math.max(1, (fullHeight * (100 - to.top - to.bottom)) / 100);
      const center = canvasLocalToWorld(image, {
        x: (fullWidth * (to.left - from.left - (to.right - from.right))) / 200,
        y: (fullHeight * (to.top - from.top - (to.bottom - from.bottom))) / 200,
      });
      return { ...next, x: center.x, y: center.y, width, height };
    });
    const shapesChanged = shapes.some((shape, index) => shape !== before.shapes[index]);
    const imagesChanged = images.some((image, index) => image !== before.images[index]);
    if (!shapesChanged && !imagesChanged) return;
    if (imagesChanged) setCanvasImages(images);
    if (shapesChanged) updateCanvasShapes(() => shapes);

    const [field, value] = Object.entries(update)[0] ?? [];
    const detail =
      value === null ? "remove" : value && typeof value === "object" ? Object.keys(value).join(",") : "";
    const fields = update.corner ? `corner:${update.corner.index}` : `${field}:${detail}`;
    recordCanvasAppearanceChange(before, selectedCanvasItems.join(","), fields);
  }

  function updateSelectedCanvasLayout(update: LayoutSettingsUpdate) {
    if (
      isCanvasItemLocked(selectedCanvasItem) ||
      applyingCanvasHistoryRef.current ||
      isUploadingImages ||
      isImportingLink
    ) {
      return;
    }
    if (selectedCanvasItem?.startsWith("shape:")) {
      const shapeId = Number(selectedCanvasItem.slice("shape:".length));
      const basic = canvasStateRef.current.shapes.find((shape) => shape.id === shapeId);
      if (basic?.kind === "Note" || basic?.kind === "Drawing") {
        if (canvasDragRef.current) return;
        const { fill, strokeWidth, shapeFill, fillEnabled, strokeEnabled, ...size } = update;
        const locked = Boolean(basic.aspectLocked);
        const next = fixCanvasSizing(
          { ...basic, ...size },
          size.width !== undefined || (locked && size.height !== undefined),
          size.height !== undefined || (locked && size.width !== undefined),
        );
        if (locked && size.width !== undefined && size.height === undefined) {
          next.height = Math.max(1, (size.width * basic.height) / basic.width);
        } else if (locked && size.height !== undefined && size.width === undefined) {
          next.width = Math.max(1, (size.height * basic.width) / basic.height);
        }
        if (next.kind === "Note" && fill !== undefined) next.fill = fill;
        if (next.kind === "Drawing") {
          if (fill !== undefined) {
            if (next.path === "closed" && next.fill === undefined && fill !== next.color) next.fill = next.color;
            next.color = fill;
          }
          if (shapeFill !== undefined && next.path === "closed") next.fill = shapeFill;
          if (next.fill === next.color) delete next.fill;
          if (fillEnabled !== undefined && next.path === "closed") {
            if (fillEnabled) delete next.noFill;
            else next.noFill = true;
          }
          if (strokeEnabled !== undefined) {
            if (strokeEnabled) delete next.noStroke;
            else next.noStroke = true;
          }
          if (strokeWidth !== undefined) next.strokeWidth = Math.min(200, Math.max(0.5, strokeWidth));
        }
        if (JSON.stringify(next) === JSON.stringify(basic)) return;
        const before = getCanvasSnapshot();
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) => (shape.id === basic.id ? next : shape)),
        );
        recordCanvasAppearanceChange(before, selectedCanvasItem, `layout:${Object.keys(update).join(",")}`);
        return;
      }
      if (basic && isCanvasBasicShape(basic)) {
        if (canvasDragRef.current) return;
        const locked = Boolean(basic.aspectLocked);
        const next = fixCanvasSizing(
          { ...basic, ...update },
          update.width !== undefined || (locked && update.height !== undefined),
          update.height !== undefined || (locked && update.width !== undefined),
        );
        if (locked && update.width !== undefined && update.height === undefined) {
          next.height = Math.max(1, (update.width * basic.height) / basic.width);
        } else if (locked && update.height !== undefined && update.width === undefined) {
          next.width = Math.max(1, (update.height * basic.width) / basic.height);
        }
        if (
          next.width === basic.width &&
          next.height === basic.height &&
          next.aspectLocked === basic.aspectLocked &&
          next.fill === basic.fill &&
          !hasCanvasAutoLayoutItemChanged(next, basic)
        ) {
          return;
        }
        const before = getCanvasSnapshot();
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) => (shape.id === basic.id ? next : shape)),
        );
        recordCanvasAppearanceChange(before, selectedCanvasItem, `layout:${Object.keys(update).join(",")}`);
        return;
      }
      const selectedFrame = canvasStateRef.current.shapes.find(
        (shape) => shape.id === shapeId && shape.kind === "Frame",
      );
      if (!selectedFrame || selectedFrame.kind !== "Frame") return;

      const nextFrame = fixCanvasSizing(
        { ...selectedFrame, ...update },
        update.width !== undefined || (Boolean(selectedFrame.aspectLocked) && update.height !== undefined),
        update.height !== undefined || (Boolean(selectedFrame.aspectLocked) && update.width !== undefined),
      );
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
        !hasCanvasAutoLayoutItemChanged(nextFrame, selectedFrame) &&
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
      if (
        nextFrame.width !== selectedFrame.width ||
        nextFrame.height !== selectedFrame.height
      ) {
        const layers = toCanvasLayoutLayers(
          before.shapes,
          before.images,
          measureCanvasItemSize,
        );
        const resized = resizeCanvasFrame(layers, selectedCanvasItem, {
          x: nextFrame.x,
          y: nextFrame.y,
          width: nextFrame.width,
          height: nextFrame.height,
        });
        applyCanvasLayout(before, layers, resized, {
          ...nextFrame,
        });
      }
      void commitCanvasLayoutChange(before);
      return;
    }

    if (!selectedCanvasItem?.startsWith("image:")) return;
    const imageId = selectedCanvasItem.slice("image:".length);
    const image = canvasImagesRef.current.find(
      (canvasImage) => canvasImage.id === imageId,
    );
    if (!image || image.width === null || image.height === null) return;

    const nextImage = fixCanvasSizing(
      { ...image, ...update },
      update.width !== undefined || (image.aspectLocked && update.height !== undefined),
      update.height !== undefined || (image.aspectLocked && update.width !== undefined),
    );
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
      nextImage.aspectLocked === image.aspectLocked &&
      !hasCanvasAutoLayoutItemChanged(nextImage, image)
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
      image.aspectLocked === previousImage.aspectLocked &&
      !hasCanvasAutoLayoutItemChanged(image, previousImage)
    ) {
      return;
    }
    if (hasCanvasAutoLayoutItemChanged(image, previousImage)) {
      markCanvasImagesUnsaved([image.id]);
      flushAutoLayoutImagesRef.current();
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
    drag: Extract<CanvasDrag, { kind: "shape" | "image" | "group" }>,
    clientX: number,
    clientY: number,
  ) {
    const startX =
      drag.kind === "shape"
        ? drag.shapeX
        : drag.kind === "image"
          ? drag.imageX
          : drag.groupX;
    const startY =
      drag.kind === "shape"
        ? drag.shapeY
        : drag.kind === "image"
          ? drag.imageY
          : drag.groupY;
    return snapCanvasPosition(
      startX + (clientX - drag.startX) / canvasZoomRef.current,
      startY + (clientY - drag.startY) / canvasZoomRef.current,
    );
  }

  function getCanvasMoveAlignment(
    drag: Extract<CanvasDrag, { kind: "shape" | "image" | "group" }>,
    position: { x: number; y: number },
  ) {
    const canvas = canvasRef.current;
    const dragKey =
      drag.kind === "shape"
        ? `shape:${drag.shapeId}`
        : drag.kind === "image"
          ? `image:${drag.imageId}`
          : drag.clickedKey;
    const dragItem = drag.layoutBefore
      ? getCanvasItemsByKey(canvasStateRef.current.shapes, canvasImagesRef.current).get(dragKey)
      : undefined;
    if (
      !canvas ||
      (dragItem && isCanvasItemInFlow(dragKey, dragItem, canvasStateRef.current.shapes))
    ) {
      return {
        position,
        guides: { vertical: null, horizontal: null, gaps: [] },
      };
    }

    const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    const startX =
      drag.kind === "shape"
        ? drag.shapeX
        : drag.kind === "image"
          ? drag.imageX
          : drag.groupX;
    const startY =
      drag.kind === "shape"
        ? drag.shapeY
        : drag.kind === "image"
          ? drag.imageY
          : drag.groupY;
    const offsetX = (position.x - startX) * zoom;
    const offsetY = (position.y - startY) * zoom;
    const movingBounds = {
      left: drag.itemBounds.left + offsetX,
      right: drag.itemBounds.right + offsetX,
      top: drag.itemBounds.top + offsetY,
      bottom: drag.itemBounds.bottom + offsetY,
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
    if (!canvasBounds || (drag.transform && isCanvasLayerTransformed(drag.transform))) {
      return { bounds: proposed, guides: emptyGuides };
    }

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

  function getCanvasAlignmentTargets(
    itemKey: string,
    excludedKeys: ReadonlySet<string> = new Set(),
  ) {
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
      if (key === itemKey || (key && (excludedKeys.has(key) || hiddenCanvasItems.has(key)))) return [];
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

  function getCanvasMoveAlignmentStart(
    element: HTMLElement,
    itemKey: string,
    excludedKeys?: ReadonlySet<string>,
  ): CanvasMoveAlignment {
    const bounds = element.getBoundingClientRect();
    const parentKey = getCanvasFrameParentMap(canvasStateRef.current.shapes).get(
      itemKey,
    );
    return {
      itemBounds: {
        left: bounds.left,
        right: bounds.right,
        top: bounds.top,
        bottom: bounds.bottom,
      },
      alignmentTargets: getCanvasAlignmentTargets(itemKey, excludedKeys),
      initialParentId: parentKey
        ? Number(parentKey.slice("shape:".length))
        : null,
      layoutBefore: canvasStateRef.current.shapes.some((shape) => shape.autoLayout)
        ? getCanvasSnapshot()
        : undefined,
    };
  }

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (
      applyingCanvasHistoryRef.current ||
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
    const wantsPan = event.button === 1 || (event.button === 0 && spacePanningRef.current);
    if (event.isPrimary && wantsPan) {
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      setCanvasContextMenu(null);
      canvasDragRef.current = {
        kind: "pan",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        panX: canvasPanRef.current.x,
        panY: canvasPanRef.current.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsPanning(true);
      return;
    }
    if (!event.isPrimary || event.button !== 0) return;

    const eventTarget = event.target instanceof Element ? event.target : null;
    if (eventTarget?.closest("[data-canvas-context-menu]")) return;
    setCanvasContextMenu(null);
    if (
      canvasTextEditRef.current &&
      !eventTarget?.closest("[data-canvas-text-editing]")
    ) {
      commitCanvasTextEdit();
    }
    if (eventTarget?.closest("[data-canvas-text-editing]")) return;
    if (activeTool === "Shape" || activeTool === "Text" || activeTool === "Note") {
      return;
    }
    if (eventTarget?.closest("[data-canvas-text-editor]")) return;
    const linkAnchor = eventTarget?.closest<HTMLElement>(
      "[data-canvas-link-anchor]",
    );
    if (linkAnchor && activeTool !== "Erase" && activeTool !== "Lasso") {
      const shapeId = Number(
        linkAnchor.closest<HTMLElement>("[data-canvas-shape-id]")?.dataset
          .canvasShapeId,
      );
      if (Number.isInteger(shapeId)) {
        if (event.shiftKey && activeTool === "Select") {
          toggleCanvasSelection(`shape:${shapeId}`);
        } else {
          setSelectedCanvasItem(`shape:${shapeId}`);
        }
      }
      return;
    }

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });

    // The click that dismisses a drawing option menu shouldn't also edit the canvas.
    if (document.querySelector('[data-sidebar-flyout][aria-label="Drawing color"], [data-drawing-width-menu]')) return;

    if (activeTool === "Lasso") {
      const start = getCanvasDrawingPoint(event.clientX, event.clientY);
      if (!start) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const base = event.shiftKey ? selectedCanvasItems : [];
      canvasDragRef.current = {
        kind: "lasso",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        points: [start],
        targets: getCanvasLassoTargets(),
        base,
      };
      setCanvasSelection(base);
      setLassoPreview([start]);
      return;
    }

    if (activeTool === "Draw") {
      const start = getCanvasDrawingPoint(event.clientX, event.clientY);
      if (!start) return;
      if (drawingMode === "Pen") {
        addPenPoint(start, event.shiftKey);
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      const drag = {
        kind: "draw" as const,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        points: [start],
        color: drawingColor,
        strokeWidth: drawingWidth,
      };
      canvasDragRef.current = drag;
      setSelectedCanvasItem(null);
      setDrawingPreview({ points: [...drag.points], color: drag.color, strokeWidth: drag.strokeWidth });
      return;
    }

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

    const pointElement = eventTarget?.closest<HTMLElement>("[data-canvas-drawing-point]");
    if (activeTool === "Select" && pointElement) {
      const shapeId = Number(pointElement.closest<HTMLElement>("[data-canvas-shape-id]")?.dataset.canvasShapeId);
      const shape = canvasStateRef.current.shapes.find((item) => item.id === shapeId);
      if (shape?.kind !== "Drawing" || isCanvasItemLocked(`shape:${shapeId}`)) return;
      const handles = getCanvasDrawingHandles(shape);
      event.currentTarget.setPointerCapture(event.pointerId);
      canvasDragRef.current = {
        kind: "point",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        shape,
        index: Number(pointElement.dataset.canvasDrawingPoint),
        handles,
        startZoom: Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM),
        before: getCanvasSnapshot(),
      };
      setDrawingPointHandles({ id: shapeId, handles });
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
        (canvasShape) => canvasShape.id === shapeId,
      );
      if (shape && isCanvasResizableShape(shape)) {
        if (lockedCanvasItems.has(`shape:${shape.id}`)) return;
        const bounds = shapeElement?.getBoundingClientRect();
        if (!bounds) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setSelectedCanvasItem(`shape:${shape.id}`);
        const before =
          (shape.kind === "Frame" && (shape.children?.length ?? 0) > 0) ||
          canvasShapes.some((item) => item.autoLayout)
            ? getCanvasSnapshot()
            : undefined;
        canvasDragRef.current = {
          transform: normalizeCanvasLayerTransform(shape),
          before,
          layout: before
            ? toCanvasLayoutLayers(before.shapes, before.images, measureCanvasItemSize)
            : undefined,
          kind: "resize",
          itemType: "shape",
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
          alignmentTargets: getCanvasAlignmentTargets(
            `shape:${shape.id}`,
            shape.kind === "Frame"
              ? getCanvasDescendantItemKeys(canvasShapes, `shape:${shape.id}`)
              : undefined,
          ),
          width: shape.width,
          height: shape.height,
          initialWidth: shape.width,
          initialHeight: shape.height,
          aspectLocked:
            shape.kind === "Text" ? false : (shape.aspectLocked ?? false),
          initialAutoHeight:
            shape.kind === "Text" ? shape.autoHeight : undefined,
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
        if (lockedCanvasItems.has(`image:${image.id}`)) return;
        const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
        event.currentTarget.setPointerCapture(event.pointerId);
        setSelectedCanvasItem(`image:${image.id}`);
        const before = canvasShapes.some((item) => item.autoLayout)
          ? getCanvasSnapshot()
          : undefined;
        canvasDragRef.current = {
          transform: normalizeCanvasLayerTransform(image),
          before,
          layout: before
            ? toCanvasLayoutLayers(before.shapes, before.images, measureCanvasItemSize)
            : undefined,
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
          alignmentTargets: getCanvasAlignmentTargets(
            `image:${image.id}`,
          ),
          width:
            image.width ??
            (isCanvasLayerTransformed(image)
              ? imageElement.offsetWidth
              : bounds.width / zoom),
          height:
            image.height ??
            (isCanvasLayerTransformed(image)
              ? imageElement.offsetHeight
              : bounds.height / zoom),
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

    const pressedImageElement = target?.closest<HTMLElement>(
      "[data-canvas-image-id]",
    );
    const pressedImage = pressedImageElement
      ? canvasImages.find(
          (canvasImage) =>
            canvasImage.id === pressedImageElement.dataset.canvasImageId,
        )
      : undefined;
    const pressedElement = shape && shapeElement ? shapeElement : pressedImageElement;
    const pressedItem = shape && shapeElement ? shape : pressedImage;
    const pressedKey =
      shape && shapeElement
        ? `shape:${shape.id}`
        : pressedImage
          ? `image:${pressedImage.id}`
          : null;
    if (pressedKey && pressedElement && pressedItem) {
      if (event.shiftKey) {
        event.currentTarget.releasePointerCapture(event.pointerId);
        toggleCanvasSelection(pressedKey);
        return;
      }
      const inGroup = selectedCanvasItems.length > 1 && selectedCanvasItems.includes(pressedKey);
      if (inGroup ? isCanvasSelectionLocked : lockedCanvasItems.has(pressedKey)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
        if (!inGroup) setSelectedCanvasItem(pressedKey);
        return;
      }
      if (inGroup) {
        const before = getCanvasSnapshot();
        const layers = toCanvasLayoutLayers(before.shapes, before.images);
        const keys = getTopLevelCanvasSelection(layers, selectedCanvasItems);
        const movedKeys = new Set(keys);
        for (const key of keys) {
          for (const descendant of getCanvasDescendantItemKeys(before.shapes, key)) {
            movedKeys.add(descendant);
          }
        }
        const alignment = getCanvasMoveAlignmentStart(
          pressedElement,
          pressedKey,
          movedKeys,
        );
        const groupBounds = keys.flatMap((key) => {
          const bounds = getCanvasItemElement(key)?.getBoundingClientRect();
          return bounds ? [bounds] : [];
        });
        canvasDragRef.current = {
          kind: "group",
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          clickedKey: pressedKey,
          groupX: pressedItem.x,
          groupY: pressedItem.y,
          keys,
          movedKeys: [...movedKeys],
          before,
          ...alignment,
          duplicate: event.altKey,
          itemBounds: groupBounds.length
            ? {
                left: Math.min(...groupBounds.map((bounds) => bounds.left)),
                right: Math.max(...groupBounds.map((bounds) => bounds.right)),
                top: Math.min(...groupBounds.map((bounds) => bounds.top)),
                bottom: Math.max(...groupBounds.map((bounds) => bounds.bottom)),
              }
            : alignment.itemBounds,
        };
        setMovingCanvasItem(pressedKey);
        return;
      }
    }

    if (shape && shapeElement) {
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
        ...getCanvasMoveAlignmentStart(
          shapeElement,
          `shape:${shape.id}`,
          descendants,
        ),
        duplicate: event.altKey,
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
      setSelectedCanvasItem(`image:${image.id}`);
      canvasDragRef.current = {
        kind: "image",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        imageId: image.id,
        imageX: image.x,
        imageY: image.y,
        ...getCanvasMoveAlignmentStart(imageElement, `image:${image.id}`),
        duplicate: event.altKey,
      };
      setMovingCanvasItem(`image:${image.id}`);
      return;
    }

    if (activeTool === "Select" && !event.shiftKey) setSelectedCanvasItem(null);
    const marqueeStart = getCanvasDrawingPoint(event.clientX, event.clientY);
    if (activeTool === "Select" && event.pointerType !== "touch" && marqueeStart) {
      canvasDragRef.current = {
        kind: "marquee",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        start: marqueeStart,
        targets: getCanvasLassoTargets(true),
        base: event.shiftKey ? selectedCanvasItems : [],
      };
      return;
    }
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
    if (eventTarget?.closest("[data-canvas-text-editor], [data-canvas-text-editing]")) return;

    event.preventDefault();
    const position = getCanvasPosition(event.clientX, event.clientY);
    if (!position) return;
    if (canvasTextEditRef.current) commitCanvasTextEdit();

    const item = eventTarget?.closest<HTMLElement>("[data-canvas-image-id], [data-canvas-shape-id]");
    const layerKey = item
      ? item.dataset.canvasImageId
        ? `image:${item.dataset.canvasImageId}`
        : `shape:${item.dataset.canvasShapeId}`
      : undefined;
    if (layerKey && !selectedCanvasItems.includes(layerKey)) setSelectedCanvasItem(layerKey);
    setCanvasContextMenu({ left: event.clientX, top: event.clientY, position, layerKey });
  }

  function openCanvasLayerContextMenu(key: string, left: number, top: number) {
    const item = getCanvasItemsByKey(canvasShapes, canvasImages).get(key);
    if (!item) return;
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (!selectedCanvasItems.includes(key)) setSelectedCanvasItem(key);
    setCanvasContextMenu({ left, top, position: { x: item.x, y: item.y }, layerKey: key });
  }

  function startCanvasTextEdit(shapeId: number) {
    const shape = canvasStateRef.current.shapes.find(
      (canvasShape) =>
        canvasShape.id === shapeId && (canvasShape.kind === "Text" || canvasShape.kind === "Note"),
    );
    if (!shape || (shape.kind !== "Text" && shape.kind !== "Note")) return;
    if (isCanvasItemLocked(`shape:${shapeId}`)) return;
    if (canvasTextEditRef.current?.id === shapeId) return;
    if (canvasTextEditRef.current) commitCanvasTextEdit();

    canvasTextEditRef.current = {
      id: shapeId,
      before: getCanvasSnapshot(),
      isNew: false,
      originalText: shape.text,
    };
    updateCanvasTextDraft(shape.text, shape.runs ?? []);
    updateCanvasTextSelection(null);
    setEditingCanvasTextId(shapeId);
    setSelectedCanvasItem(`shape:${shapeId}`);
    setActiveTool("Select");
  }

  function updateCanvasTextDraft(value: string, runs: CanvasTextRun[]) {
    const nextValue = value.slice(0, MAX_CANVAS_TEXT_LENGTH);
    editingCanvasTextDraftRef.current = nextValue;
    editingCanvasTextRunsRef.current = runs;
    setEditingCanvasTextDraft(nextValue);
    setEditingCanvasTextRuns(runs);
    const edit = canvasTextEditRef.current;
    const shape = edit
      ? canvasStateRef.current.shapes.find((item) => item.id === edit.id)
      : undefined;
    if (shape && (shape.sizingX === "hug" || shape.sizingY === "hug")) {
      updateCanvasShapes((shapes) => shapes);
    }
  }

  function updateCanvasTextSelection(selection: CanvasTextRange | null) {
    canvasTextSelectionRef.current = selection;
    setCanvasTextSelection(selection);
  }

  function updateCanvasTextHeight(shapeId: number, height: number) {
    const nextHeight = Math.max(MIN_CANVAS_TEXT_HEIGHT, Math.round(height));
    const shape = canvasStateRef.current.shapes.find(
      (canvasShape) =>
        canvasShape.id === shapeId && canvasShape.kind === "Text",
    );
    if (!shape || shape.kind !== "Text" || shape.height === nextHeight) return;

    updateCanvasShapes((shapesOnCanvas) =>
      shapesOnCanvas.map((canvasShape) =>
        canvasShape.id === shapeId && canvasShape.kind === "Text"
          ? { ...canvasShape, height: nextHeight }
          : canvasShape,
      ),
    );
  }

  function commitCanvasTextEdit() {
    if (!canvasTextEditRef.current) return;
    const active = document.activeElement;
    const restoreFocus =
      active instanceof HTMLElement &&
      active.hasAttribute("data-canvas-text-editor") &&
      active.closest("[data-canvas-note]") !== null;
    flushCanvasTextEdit();
    canvasTextEditRef.current = null;
    if (restoreFocus) canvasRef.current?.focus({ preventScroll: true });
    setEditingCanvasTextId(null);
    updateCanvasTextSelection(null);
  }

  function flushCanvasTextEdit() {
    const edit = canvasTextEditRef.current;
    if (!edit) return;

    const nextText = editingCanvasTextDraftRef.current.slice(
      0,
      MAX_CANVAS_TEXT_LENGTH,
    );
    const nextRuns = editingCanvasTextRunsRef.current;
    const note = canvasStateRef.current.shapes.find((shape) => shape.id === edit.id);
    if (note?.kind === "Note") {
      const changed =
        note.text !== nextText || JSON.stringify(note.runs ?? []) !== JSON.stringify(nextRuns);
      if (changed) {
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) =>
            shape.id === edit.id && shape.kind === "Note"
              ? withCanvasNoteText(shape, nextText, nextRuns)
              : shape,
          ),
        );
      }
      if (edit.isNew || changed) recordCanvasHistory(edit.before, getCanvasSnapshot());
      return;
    }
    const currentShape = canvasStateRef.current.shapes.find(
      (shape) => shape.id === edit.id && shape.kind === "Text",
    );
    if (!currentShape || currentShape.kind !== "Text") return;

    if (!nextText.trim()) {
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas
          .filter((shape) => shape.id !== edit.id)
          .map((shape) =>
            shape.kind === "Frame"
              ? {
                  ...shape,
                  children: (shape.children ?? []).filter(
                    (childKey) => childKey !== `shape:${edit.id}`,
                  ),
                }
              : shape,
          ),
      );
      if (!edit.isNew) {
        recordCanvasHistory(edit.before, getCanvasSnapshot());
      }
      setSelectedCanvasItem((selected) =>
        selected === `shape:${edit.id}` ? null : selected,
      );
      return;
    }

    const runsChanged =
      JSON.stringify(currentShape.runs ?? []) !== JSON.stringify(nextRuns);
    if (currentShape.text !== nextText || runsChanged) {
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((shape) =>
          shape.id === edit.id && shape.kind === "Text"
            ? withCanvasTextRuns({ ...shape, text: nextText }, nextRuns)
            : shape,
        ),
      );
    }

    const after = getCanvasSnapshot();
    const createdOrChanged =
      edit.isNew ||
      currentShape.text !== nextText ||
      runsChanged ||
      after.shapes.some((shape) => {
        if (shape.id !== edit.id || shape.kind !== "Text") return false;
        const beforeShape = edit.before.shapes.find(
          (item) => item.id === edit.id && item.kind === "Text",
        );
        return (
          !beforeShape ||
          beforeShape.kind !== "Text" ||
          beforeShape.height !== shape.height ||
          beforeShape.width !== shape.width
        );
      });
    if (createdOrChanged) {
      recordCanvasHistory(edit.before, after);
    }
  }

  function placeCanvasText(position: { x: number; y: number }) {
    if (canvasTextEditRef.current) commitCanvasTextEdit();

    const before = getCanvasSnapshot();
    const id = canvasShapeIdRef.current++;
    const newShape: CanvasShape = {
      id,
      kind: "Text",
      x: position.x,
      y: position.y,
      text: "",
      width: DEFAULT_CANVAS_TEXT_WIDTH,
      height: DEFAULT_CANVAS_TEXT_HEIGHT,
      fontSize: DEFAULT_CANVAS_TEXT_FONT_SIZE,
      autoHeight: true,
    };
    updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, newShape]);
    attachCanvasItemsToContainingFrames([{ key: `shape:${id}`, position }]);
    canvasTextEditRef.current = {
      id,
      before,
      isNew: true,
      originalText: "",
    };
    updateCanvasTextDraft("", []);
    updateCanvasTextSelection(null);
    setEditingCanvasTextId(id);
    setSelectedCanvasItem(`shape:${id}`);
    setActiveTool("Select");
  }

  function getCanvasDrawingPoint(clientX: number, clientY: number) {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return null;
    const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    return {
      x: (clientX - bounds.left - bounds.width / 2 - canvasPanRef.current.x) / zoom,
      y: (clientY - bounds.top - bounds.height / 2 - canvasPanRef.current.y) / zoom,
    };
  }

  function updatePenPath(next: typeof penPath) {
    penPathRef.current = next;
    setPenPath(next);
  }

  function getPenTarget(points: CanvasPoint[], point: CanvasPoint, snap: boolean) {
    const radius = 10 / Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    const first = points[0];
    if (points.length >= 3 && Math.hypot(point.x - first.x, point.y - first.y) <= radius) {
      return { cursor: first, closing: true };
    }
    const last = points[points.length - 1];
    return { cursor: snap && last ? snapCanvasPenPoint(last, point) : point, closing: false };
  }

  function addPenPoint(point: CanvasPoint, snap: boolean) {
    const points = penPathRef.current?.points ?? [];
    setSelectedCanvasItem(null);
    const { cursor, closing } = getPenTarget(points, point, snap);
    if (closing) {
      finishPenPath(true);
      return;
    }
    const last = points[points.length - 1];
    const minimum = 2 / Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
    if (last && Math.hypot(cursor.x - last.x, cursor.y - last.y) < minimum) return;
    if (points.length >= MAX_CANVAS_DRAWING_POINTS) return;
    updatePenPath({ points: [...points, cursor], cursor, closing: false });
  }

  function finishPenPath(closed: boolean) {
    const path = penPathRef.current;
    if (!path) return;
    updatePenPath(null);
    if (path.points.length < (closed ? 3 : 2)) return;
    const id = canvasShapeIdRef.current++;
    const drawing = createCanvasPenDrawing(id, path.points, drawingColor, drawingWidth, closed);
    if (!drawing) return;
    const before = getCanvasSnapshot();
    updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, drawing]);
    attachCanvasItemsToContainingFrames([{ key: `shape:${id}`, position: drawing }]);
    recordCanvasHistory(before, getCanvasSnapshot());
  }

  useLayoutEffect(() => {
    finishPenPathRef.current = finishPenPath;
  });

  function placeCanvasNote(position: { x: number; y: number }) {
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    const before = getCanvasSnapshot();
    const id = canvasShapeIdRef.current++;
    const note: CanvasShape = {
      id,
      kind: "Note",
      x: position.x,
      y: position.y,
      width: DEFAULT_CANVAS_NOTE_SIZE,
      height: DEFAULT_CANVAS_NOTE_SIZE,
      text: "",
      fill: DEFAULT_CANVAS_NOTE_FILL,
      appearance: {
        radius: 4,
        shadow: { color: "rgba(0, 0, 0, 0.15)", x: 0, y: 4, blur: 12 },
      },
    };
    updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, note]);
    attachCanvasItemsToContainingFrames([{ key: `shape:${id}`, position }]);
    canvasTextEditRef.current = { id, before, isNew: true, originalText: "" };
    updateCanvasTextDraft("", []);
    updateCanvasTextSelection(null);
    setEditingCanvasTextId(id);
    setSelectedCanvasItem(`shape:${id}`);
    setActiveTool("Select");
  }

  function handleCanvasDoubleClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
      isUploadingImages ||
      (activeTool !== "Select" && activeTool !== "Text")
    ) {
      return;
    }
    // Pointer capture retargets dblclick to the canvas, so hit-test the point.
    const hitTarget = document.elementFromPoint(event.clientX, event.clientY);
    const eventTarget = event.target instanceof Element ? event.target : null;
    const noteElement =
      eventTarget?.closest<HTMLElement>("[data-canvas-note]") ??
      (hitTarget && event.currentTarget.contains(hitTarget)
        ? hitTarget.closest<HTMLElement>("[data-canvas-note]")
        : null);
    if (noteElement) {
      event.preventDefault();
      startCanvasTextEdit(Number(noteElement.dataset.canvasShapeId));
      return;
    }
    const shapeElement =
      eventTarget?.closest<HTMLElement>("[data-canvas-text]") ??
      (hitTarget && event.currentTarget.contains(hitTarget)
        ? hitTarget.closest<HTMLElement>("[data-canvas-text]")
        : null);
    const shapeId = Number(shapeElement?.dataset.canvasShapeId);
    if (!Number.isInteger(shapeId)) return;
    if (canvasTextEditRef.current?.id === shapeId) return;
    event.preventDefault();
    startCanvasTextEdit(shapeId);
  }

  function handleCanvasClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
      isUploadingImages ||
      spacePanningRef.current
    ) {
      return;
    }
    if (activeTool === "Note") {
      const position = getCanvasPosition(event.clientX, event.clientY);
      if (position) placeCanvasNote(position);
      return;
    }
    if (activeTool === "Text") {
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
      placeCanvasText(position);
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
      width: DEFAULT_CANVAS_SHAPE_SIZE,
      height: DEFAULT_CANVAS_SHAPE_SIZE,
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

  function applyCanvasFrameResize(
    drag: Extract<CanvasDrag, { kind: "resize" }>,
    bounds: { x: number; y: number; width: number; height: number },
  ) {
    if (!drag.before || !drag.layout) return false;
    const key = `${drag.itemType}:${drag.itemId}`;
    const resized = resizeCanvasFrame(drag.layout, key, bounds);
    const widthChanged = bounds.width !== drag.width;
    const heightChanged = bounds.height !== drag.height;
    const base: CanvasSnapshot = {
      ...drag.before,
      shapes: drag.before.shapes.map((shape) => {
        if (`shape:${shape.id}` !== key) return shape;
        const fixed = fixCanvasSizing(shape, widthChanged, heightChanged);
        return fixed.kind === "Text" ? { ...fixed, autoHeight: false } : fixed;
      }),
      images: drag.before.images.map((image) =>
        `image:${image.id}` === key
          ? fixCanvasSizing(image, widthChanged, heightChanged)
          : image,
      ),
    };
    const next = applyCanvasLayoutLayers(base.shapes, base.images, drag.layout, resized);
    const nextImages = new Map(next.images.map((image) => [image.id, image]));
    canvasImagesRef.current = canvasImagesRef.current.map((image) => {
      const updated = nextImages.get(image.id);
      if (!updated) return image;
      return withCanvasAutoLayoutItem(
        { ...image, x: updated.x, y: updated.y, width: updated.width, height: updated.height },
        updated,
        false,
      );
    });
    setCanvasImagesState(canvasImagesRef.current);
    updateCanvasShapes(() => next.shapes);
    return true;
  }

  function fixCanvasSizing<T extends CanvasAutoLayoutItem>(
    item: T,
    width: boolean,
    height: boolean,
  ): T {
    if (!(width && item.sizingX) && !(height && item.sizingY)) return item;
    const next = { ...item };
    if (width) delete next.sizingX;
    if (height) delete next.sizingY;
    return next;
  }

  function applyCanvasGroupMove(
    drag: Extract<CanvasDrag, { kind: "group" }>,
    position: { x: number; y: number },
  ) {
    const deltaX = position.x - drag.groupX;
    const deltaY = position.y - drag.groupY;
    const moved = new Set(drag.movedKeys);
    const startShapes = new Map(drag.before.shapes.map((shape) => [shape.id, shape]));
    const startImages = new Map(drag.before.images.map((image) => [image.id, image]));
    const positions = new Map<string, { x: number; y: number }>();
    const shapes = canvasStateRef.current.shapes.map((shape) => {
      const key = `shape:${shape.id}`;
      const start = startShapes.get(shape.id);
      if (!start || !moved.has(key)) return shape;
      const next = { x: start.x + deltaX, y: start.y + deltaY };
      positions.set(key, next);
      return { ...shape, ...next };
    });
    updateCanvasShapes(() => shapes);
    if (drag.movedKeys.some((key) => key.startsWith("image:"))) {
      setCanvasImages((images) =>
        images.map((image) => {
          const key = `image:${image.id}`;
          const start = startImages.get(image.id);
          if (!start || !moved.has(key)) return image;
          const next = { x: start.x + deltaX, y: start.y + deltaY };
          positions.set(key, next);
          return { ...image, ...next };
        }),
      );
    }
    for (const key of drag.keys) {
      const next = positions.get(key);
      if (next) reparentCanvasItemToContainingFrame(key, next, moved);
    }
  }

  function restoreCanvasDragSnapshot(before: CanvasSnapshot) {
    const images = new Map(before.images.map((image) => [image.id, image]));
    canvasImagesRef.current = canvasImagesRef.current.map((image) => {
      const start = images.get(image.id);
      return start
        ? withCanvasAutoLayoutItem(
            { ...image, x: start.x, y: start.y, width: start.width, height: start.height },
            start,
            false,
          )
        : image;
    });
    setCanvasImagesState(canvasImagesRef.current);
    updateCanvasShapes(() => before.shapes);
  }

  function startCanvasDuplicateDrag(
    drag: Extract<CanvasDrag, { kind: "shape" | "image" | "group" }>,
  ): Extract<CanvasDrag, { kind: "shape" | "image" | "group" }> {
    const plain = { ...drag, duplicate: false };
    if (isProjectId(projectId) && canvasEditableProjectId !== projectId) return plain;
    const before = getCanvasSnapshot();
    const selection =
      drag.kind === "group"
        ? drag.keys
        : [drag.kind === "shape" ? `shape:${drag.shapeId}` : `image:${drag.imageId}`];
    const value = createCanvasClipboard(
      before,
      selection,
      projectId,
      canvasStateRef.current.itemNames,
    );
    if (!value || getCanvasPasteProblem(value)) return plain;
    const copies = pasteCanvasClipboard(before, value, { offset: { x: 0, y: 0 } }, {
      projectId,
      nextShapeId: () => canvasShapeIdRef.current++,
    });
    const map = (key: string) => copies.keyMap.get(key) ?? key;
    const mapShape = (id: number) => Number(map(`shape:${id}`).slice("shape:".length));
    const mapImage = (id: string) => map(`image:${id}`).slice("image:".length);
    const shared = {
      duplicate: false,
      duplicateDrag: {
        before,
        selection,
        value,
        imageSources: copies.imageSources,
        names: copies.names,
      },
      alignmentTargets: getCanvasAlignmentTargets(""),
      layoutBefore: drag.layoutBefore ? copies.snapshot : undefined,
    };
    const next: Extract<CanvasDrag, { kind: "shape" | "image" | "group" }> =
      drag.kind === "group"
        ? {
            ...drag,
            ...shared,
            clickedKey: map(drag.clickedKey),
            keys: drag.keys.map(map),
            movedKeys: drag.movedKeys.map(map),
            before: copies.snapshot,
          }
        : drag.kind === "shape"
          ? {
              ...drag,
              ...shared,
              shapeId: mapShape(drag.shapeId),
              nestedShapePositions: drag.nestedShapePositions.map((item) => ({
                ...item,
                id: mapShape(item.id),
              })),
              nestedImagePositions: drag.nestedImagePositions.map((item) => ({
                ...item,
                id: mapImage(item.id),
              })),
            }
          : { ...drag, ...shared, imageId: mapImage(drag.imageId) };
    canvasDragRef.current = next;
    canvasImagesRef.current = copies.snapshot.images;
    setCanvasImagesState(copies.snapshot.images);
    updateCanvasItemOrder(copies.snapshot.itemOrder);
    updateCanvasShapes(() => copies.snapshot.shapes);
    setCanvasSelection(copies.roots);
    setMovingCanvasItem(next.kind === "group" ? next.clickedKey : copies.roots[0]);
    return next;
  }

  async function finishCanvasDuplicateDrag(
    drag: Extract<CanvasDrag, { kind: "shape" | "image" | "group" }>,
    duplicate: NonNullable<CanvasMoveAlignment["duplicateDrag"]>,
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    const start =
      drag.kind === "shape"
        ? { x: drag.shapeX, y: drag.shapeY }
        : drag.kind === "image"
          ? { x: drag.imageX, y: drag.imageY }
          : { x: drag.groupX, y: drag.groupY };
    const position =
      event.type === "pointercancel"
        ? start
        : getCanvasMoveAlignment(drag, getDraggedPosition(drag, event.clientX, event.clientY))
            .position;
    const restore = () => {
      canvasImagesRef.current = duplicate.before.images;
      setCanvasImagesState(duplicate.before.images);
      updateCanvasItemOrder(duplicate.before.itemOrder);
      updateCanvasShapes(() => duplicate.before.shapes);
      setCanvasSelection(duplicate.selection);
    };
    if (position.x === start.x && position.y === start.y) {
      finishingCanvasDragRef.current = null;
      restore();
      return;
    }

    canvasDragRef.current = drag;
    if (drag.kind === "group") {
      applyCanvasGroupMove(drag, position);
    } else {
      const key = drag.kind === "shape" ? `shape:${drag.shapeId}` : `image:${drag.imageId}`;
      const moved = new Set([key, ...getCanvasDescendantItemKeys(canvasStateRef.current.shapes, key)]);
      const current = getCanvasItemsByKey(canvasStateRef.current.shapes, canvasImagesRef.current).get(key);
      const dx = position.x - (current?.x ?? position.x);
      const dy = position.y - (current?.y ?? position.y);
      updateCanvasShapes((shapes) =>
        shapes.map((shape) =>
          moved.has(`shape:${shape.id}`) ? { ...shape, x: shape.x + dx, y: shape.y + dy } : shape,
        ),
      );
      setCanvasImages((images) =>
        images.map((image) =>
          moved.has(`image:${image.id}`) ? { ...image, x: image.x + dx, y: image.y + dy } : image,
        ),
      );
      reparentCanvasItemToContainingFrame(key, position);
    }
    canvasDragRef.current = null;
    finishingCanvasDragRef.current = null;
    updateCanvasShapes((shapes) => shapes);

    const after = getCanvasSnapshot();
    if (duplicate.imageSources.size === 0) {
      saveCanvasCopyNames(duplicate.names);
      await commitCanvasLayoutChange(duplicate.before);
      return;
    }
    // Persist the new images from the saved state before this drag.
    const selection = drag.kind === "group"
      ? drag.keys
      : [drag.kind === "shape" ? `shape:${drag.shapeId}` : `image:${drag.imageId}`];
    canvasImagesRef.current = duplicate.before.images;
    try {
      await commitCanvasCopies(duplicate.before, after, duplicate.value, duplicate.imageSources, duplicate.names);
      setCanvasSelection(selection);
    } catch {
      restore();
    }
  }

  function getCanvasLassoTargets(useBounds = false): CanvasLassoTarget[] {
    const shapes = canvasStateRef.current.shapes;
    const drawings = new Map(
      shapes.flatMap((shape) => (shape.kind === "Drawing" ? [[`shape:${shape.id}` as string, shape] as const] : [])),
    );
    return toCanvasLayoutLayers(shapes, canvasImagesRef.current, measureCanvasItemSize).flatMap((layer) => {
      if (lockedCanvasItems.has(layer.key) || hiddenCanvasItems.has(layer.key)) return [];
      const drawing = drawings.get(layer.key);
      let local: CanvasPoint[];
      if (drawing) {
        const points = getCanvasDrawingPoints(drawing);
        const step = Math.max(1, Math.floor(points.length / 24));
        local = points
          .filter((_, index) => index % step === 0)
          .map((point) => ({ x: point.x - drawing.width / 2, y: point.y - drawing.height / 2 }));
      } else if (layer.isFrame || useBounds) {
        const x = layer.width / 2;
        const y = layer.height / 2;
        local = [{ x: -x, y: -y }, { x, y: -y }, { x, y }, { x: -x, y }];
      } else {
        local = [{ x: 0, y: 0 }];
      }
      return [
        {
          key: layer.key,
          parentKey: layer.parentKey,
          enclose: layer.isFrame,
          points: local.map((point) => canvasLocalToWorld(layer, point)),
        },
      ];
    });
  }

  function applyCanvasLasso(drag: Extract<CanvasDrag, { kind: "lasso" }>) {
    const next = [...new Set([...drag.base, ...getCanvasLassoSelection(drag.points, drag.targets)])];
    setCanvasSelection((selection) =>
      selection.length === next.length && selection.every((key, index) => key === next[index]) ? selection : next,
    );
  }

  function applyCanvasMarquee(drag: Extract<CanvasDrag, { kind: "marquee" }>, clientX: number, clientY: number) {
    const point = getCanvasDrawingPoint(clientX, clientY);
    if (!point) return;
    setMarqueePreview(getCanvasFrameBounds(drag.start, point));
    const next = [...new Set([...drag.base, ...getCanvasMarqueeSelection(drag.start, point, drag.targets)])];
    setCanvasSelection((selection) =>
      selection.length === next.length && selection.every((key, index) => key === next[index]) ? selection : next,
    );
  }

  function applyCanvasDrawingPointDrag(
    drag: Extract<CanvasDrag, { kind: "point" }>,
    clientX: number,
    clientY: number,
  ) {
    const { shape } = drag;
    const delta = canvasWorldToLocal(
      { ...normalizeCanvasLayerTransform(shape), x: 0, y: 0 },
      { x: (clientX - drag.startX) / drag.startZoom, y: (clientY - drag.startY) / drag.startZoom },
    );
    const { offset, ...geometry } = moveCanvasDrawingPoint(shape, drag.handles, drag.index, delta);
    const center = canvasLocalToWorld(shape, offset);
    const next = fixCanvasSizing({ ...shape, ...geometry, x: center.x, y: center.y }, true, true);
    updateCanvasShapes((shapesOnCanvas) => shapesOnCanvas.map((item) => (item.id === shape.id ? next : item)));
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const pen = penPathRef.current;
    if (pen) {
      const point = getCanvasDrawingPoint(event.clientX, event.clientY);
      if (point) updatePenPath({ points: pen.points, ...getPenTarget(pen.points, point, event.shiftKey) });
      return;
    }
    const current = canvasDragRef.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (
      (current.kind === "shape" || current.kind === "image" || current.kind === "group") &&
      current.duplicate
    ) {
      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 3) return;
      canvasDragRef.current = startCanvasDuplicateDrag(current);
    }
    const drag = canvasDragRef.current ?? current;

    if (drag.kind === "point") {
      applyCanvasDrawingPointDrag(drag, event.clientX, event.clientY);
      return;
    }

    if (drag.kind === "marquee") {
      if (!marqueePreview && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 3) return;
      applyCanvasMarquee(drag, event.clientX, event.clientY);
      return;
    }

    if (drag.kind === "lasso") {
      const point = getCanvasDrawingPoint(event.clientX, event.clientY);
      const last = drag.points[drag.points.length - 1];
      const minimum = 3 / Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
      if (!point || Math.hypot(point.x - last.x, point.y - last.y) < minimum) return;
      drag.points.push(point);
      setLassoPreview([...drag.points]);
      applyCanvasLasso(drag);
      return;
    }

    if (drag.kind === "draw") {
      const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
      const samples = coalesced.length > 0 ? coalesced : [event.nativeEvent];
      const minimum = 1 / Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
      let added = false;
      for (const sample of samples) {
        const point = getCanvasDrawingPoint(sample.clientX, sample.clientY);
        const last = drag.points[drag.points.length - 1];
        if (point && Math.hypot(point.x - last.x, point.y - last.y) >= minimum) {
          drag.points.push(point);
          added = true;
        }
      }
      if (added) {
        setDrawingPreview({ points: [...drag.points], color: drag.color, strokeWidth: drag.strokeWidth });
      }
      return;
    }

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
      if (applyCanvasFrameResize(drag, bounds)) return;
      if (drag.itemType === "shape") {
        const shapeId = Number(drag.itemId);
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) =>
            shape.id === shapeId && isCanvasResizableShape(shape)
              ? shape.kind === "Text"
                ? { ...shape, ...bounds, autoHeight: false }
                : { ...shape, ...bounds }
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

    const aligned = getCanvasMoveAlignment(
      drag,
      getDraggedPosition(drag, event.clientX, event.clientY),
    );
    const position = aligned.position;
    setCanvasAlignmentGuides(aligned.guides);
    if (drag.kind === "group") {
      applyCanvasGroupMove(drag, position);
    } else if (drag.kind === "shape") {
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
      reparentCanvasItemToContainingFrame(`shape:${drag.shapeId}`, position);
    } else {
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
    try {
      await finishCanvasDrag(event);
    } finally {
      finishingCanvasDragRef.current = null;
    }
  }

  async function finishCanvasDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const canvasElement = event.currentTarget;
    const pointerId = event.pointerId;
    const drag = canvasDragRef.current;
    if (drag?.pointerId !== pointerId) return;
    canvasDragRef.current = null;
    finishingCanvasDragRef.current = drag;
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

    if (drag.kind === "marquee") {
      if (event.type === "pointercancel") setCanvasSelection(drag.base);
      else if (marqueePreview) applyCanvasMarquee(drag, event.clientX, event.clientY);
      setMarqueePreview(null);
    } else if (drag.kind === "lasso") {
      setLassoPreview(null);
      if (event.type === "pointercancel") {
        setCanvasSelection(drag.base);
        return;
      }
      const end = getCanvasDrawingPoint(event.clientX, event.clientY);
      if (end && drag.points.length > 1) drag.points.push(end);
      applyCanvasLasso(drag);
      if (drag.points.length > 2) setActiveTool("Select");
    } else if (drag.kind === "point") {
      setDrawingPointHandles(null);
      if (event.type === "pointercancel" || (event.clientX === drag.startX && event.clientY === drag.startY)) {
        restoreCanvasDragSnapshot(drag.before);
        return;
      }
      applyCanvasDrawingPointDrag(drag, event.clientX, event.clientY);
      await commitCanvasLayoutChange(drag.before);
    } else if (drag.kind === "draw") {
      setDrawingPreview(null);
      if (event.type === "pointercancel") return;
      const end = getCanvasDrawingPoint(event.clientX, event.clientY);
      const id = canvasShapeIdRef.current++;
      const last = drag.points[drag.points.length - 1];
      if (end && (end.x !== last.x || end.y !== last.y)) drag.points.push(end);
      const drawing = createCanvasDrawing(
        id,
        drag.points,
        drag.color,
        drag.strokeWidth,
        0.6 / Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM),
      );
      if (!drawing) return;
      const before = getCanvasSnapshot();
      updateCanvasShapes((shapesOnCanvas) => [...shapesOnCanvas, drawing]);
      attachCanvasItemsToContainingFrames([{ key: `shape:${id}`, position: drawing }]);
      recordCanvasHistory(before, getCanvasSnapshot());
    } else if (drag.kind === "frame") {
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

      if (drag.before) {
        if (
          event.type === "pointercancel" ||
          (bounds.x === drag.itemX &&
            bounds.y === drag.itemY &&
            bounds.width === drag.width &&
            bounds.height === drag.height)
        ) {
          restoreCanvasDragSnapshot(drag.before);
          return;
        }
        applyCanvasFrameResize(drag, bounds);
        if (drag.itemType === "shape") {
          const resizedShape = canvasStateRef.current.shapes.find(
            (shape) => String(shape.id) === drag.itemId,
          );
          reparentCanvasItemToContainingFrame(`shape:${drag.itemId}`, {
            x: resizedShape?.x ?? bounds.x,
            y: resizedShape?.y ?? bounds.y,
          });
        }
        await commitCanvasLayoutChange(drag.before);
      } else if (drag.itemType === "shape") {
        const shapeId = Number(drag.itemId);
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.map((shape) =>
            shape.id === shapeId && isCanvasResizableShape(shape)
              ? shape.kind === "Text"
                ? {
                    ...shape,
                    ...bounds,
                    autoHeight:
                      event.type === "pointercancel" ||
                      (bounds.width === drag.width &&
                        bounds.height === drag.height)
                        ? drag.initialAutoHeight
                        : false,
                  }
                : { ...shape, ...bounds }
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
            shape.id === shapeId && isCanvasResizableShape(shape)
              ? {
                  ...shape,
                  x: drag.itemX,
                  y: drag.itemY,
                  width: drag.width,
                  height: drag.height,
                  ...(shape.kind === "Text"
                    ? { autoHeight: drag.initialAutoHeight }
                    : {}),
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
    } else if (
      (drag.kind === "group" || drag.kind === "shape" || drag.kind === "image") &&
      drag.duplicateDrag
    ) {
      await finishCanvasDuplicateDrag(drag, drag.duplicateDrag, event);
    } else if (drag.kind === "group") {
      const position =
        event.type === "pointercancel"
          ? { x: drag.groupX, y: drag.groupY }
          : getCanvasMoveAlignment(
              drag,
              getDraggedPosition(drag, event.clientX, event.clientY),
            ).position;
      if (position.x === drag.groupX && position.y === drag.groupY) {
        finishingCanvasDragRef.current = null;
        restoreCanvasDragSnapshot(drag.before);
        if (event.type !== "pointercancel") {
          setSelectedCanvasItem(drag.clickedKey);
        }
        return;
      }
      applyCanvasGroupMove(drag, position);
      finishingCanvasDragRef.current = null;
      await commitCanvasLayoutChange(drag.before);
    } else if (
      (drag.kind === "shape" || drag.kind === "image") &&
      drag.layoutBefore
    ) {
      const start =
        drag.kind === "shape"
          ? { x: drag.shapeX, y: drag.shapeY }
          : { x: drag.imageX, y: drag.imageY };
      const key =
        drag.kind === "shape" ? `shape:${drag.shapeId}` : `image:${drag.imageId}`;
      const position =
        event.type === "pointercancel"
          ? start
          : getCanvasMoveAlignment(
              drag,
              getDraggedPosition(drag, event.clientX, event.clientY),
            ).position;
      if (position.x === start.x && position.y === start.y) {
        finishingCanvasDragRef.current = null;
        restoreCanvasDragSnapshot(drag.layoutBefore);
        return;
      }
      const before = drag.layoutBefore;
      const moved = new Set([key, ...getCanvasDescendantItemKeys(before.shapes, key)]);
      const dx = position.x - start.x;
      const dy = position.y - start.y;
      const shift = <T extends { x: number; y: number }>(item: T, itemKey: string) =>
        moved.has(itemKey) ? { ...item, x: item.x + dx, y: item.y + dy } : item;
      // Keep the current order while placing the dragged item under the pointer.
      const currentShapes = canvasStateRef.current.shapes;
      const startShapes = new Map(before.shapes.map((shape) => [shape.id, shape]));
      const startImages = new Map(before.images.map((image) => [image.id, image]));
      canvasDragRef.current = drag;
      updateCanvasShapes(() =>
        currentShapes.map((shape) => {
          const itemKey = `shape:${shape.id}`;
          const original = startShapes.get(shape.id);
          if (!original || !moved.has(itemKey)) return shape;
          const next = shift(original, itemKey);
          return { ...shape, x: next.x, y: next.y };
        }),
      );
      setCanvasImages((images) =>
        images.map((image) => {
          const itemKey = `image:${image.id}`;
          const original = startImages.get(image.id);
          if (!original || !moved.has(itemKey)) return image;
          const next = shift(original, itemKey);
          return { ...image, x: next.x, y: next.y };
        }),
      );
      reparentCanvasItemToContainingFrame(key, position);
      canvasDragRef.current = null;
      finishingCanvasDragRef.current = null;
      updateCanvasShapes((shapes) => shapes);
      await commitCanvasLayoutChange(before);
    } else if (drag.kind === "shape") {
      const position =
        event.type === "pointercancel"
          ? { x: drag.shapeX, y: drag.shapeY }
          : getCanvasMoveAlignment(
              drag,
              getDraggedPosition(drag, event.clientX, event.clientY),
            ).position;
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

      if (event.type === "pointercancel") {
        updateCanvasShapes((shapesOnCanvas) =>
          reparentCanvasItems(shapesOnCanvas, drag.initialParentId, [
            `shape:${drag.shapeId}`,
          ]),
        );
        return;
      }
      reparentCanvasItemToContainingFrame(
        `shape:${drag.shapeId}`,
        position,
      );

      if (position.x !== drag.shapeX || position.y !== drag.shapeY) {
        const after = getCanvasSnapshot();
        const before = {
          ...after,
          shapes: reparentCanvasItems(
            after.shapes.map((shape) => {
              if (shape.id === drag.shapeId) {
                return { ...shape, x: drag.shapeX, y: drag.shapeY };
              }
              const previous = drag.nestedShapePositions.find(
                (nested) => nested.id === shape.id,
              );
              return previous
                ? { ...shape, x: previous.x, y: previous.y }
                : shape;
            }),
            drag.initialParentId,
            [`shape:${drag.shapeId}`],
          ),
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
          : getCanvasMoveAlignment(drag, draggedPosition).position;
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
          shapes: reparentCanvasItems(after.shapes, drag.initialParentId, [
            `image:${drag.imageId}`,
          ]),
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
    if (!selectedCanvasItem || isCanvasItemLocked(selectedCanvasItem)) return false;

    const before = getCanvasSnapshot();
    const itemOrder = normalizeCanvasItemOrder(before.itemOrder, before.shapes, before.images, true);
    const parentKey = getCanvasFrameParentMap(before.shapes).get(selectedCanvasItem) ?? null;
    // Siblings are listed front to back.
    const siblings = getCanvasLayerSiblings(before.shapes, before.images, itemOrder, parentKey);
    const currentIndex = siblings.indexOf(selectedCanvasItem);
    if (currentIndex < 0) return false;
    const nextIndex = currentIndex - direction;
    if (nextIndex < 0 || nextIndex >= siblings.length) return true;
    const beforeKey = direction === 1 ? siblings[nextIndex] : (siblings[nextIndex + 1] ?? null);
    const next = moveCanvasLayers({ ...before, itemOrder }, [selectedCanvasItem], { parentKey, beforeKey });
    if (!next) return true;
    updateCanvasItemOrder(next.itemOrder);
    if (next.shapes.some((shape, index) => shape !== before.shapes[index])) updateCanvasShapes(() => next.shapes);
    void commitCanvasLayoutChange(before);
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
      const fallbackSize = shape ? getCanvasShapeBoxSize(shape) : null;
      const width =
        rect && rect.width > 0
          ? rect.width / zoom
          : fallbackSize?.width ?? image?.width ?? 256;
      const height =
        rect && rect.height > 0
          ? rect.height / zoom
          : fallbackSize?.height ?? image?.height ?? 192;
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
      isCanvasItemLocked(`image:${image.id}`) ||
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
        retainCanvasCheckpointImageFiles(agentCanvasCheckpointsRef.current, [
          imageForRollback,
        ]);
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
      retainCanvasCheckpointImageFiles(
        agentCanvasCheckpointsRef.current,
        imagesForUndo,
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
      isCanvasItemLocked(itemKey) ||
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
        const locked = getLockedCanvasItemKeys(
          canvasStateRef.current.shapes,
          canvasImagesRef.current,
        );
        if ([...removedKeys].some((key) => locked.has(key))) {
          setCanvasError("Unlock the layers inside this frame before deleting it.");
          return;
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
    if (selectedCanvasItems.length <= 1) {
      void deleteCanvasItem(selectedCanvasItem);
      return;
    }
    if (!canChangeCanvasLayers() || deletingCanvasFrameKeysRef.current.size > 0) return;
    flushPendingCanvasEdits();
    const shapes = canvasStateRef.current.shapes;
    const removedKeys = new Set(selectedCanvasItems);
    for (const key of selectedCanvasItems) {
      for (const descendant of getCanvasDescendantItemKeys(shapes, key)) removedKeys.add(descendant);
    }
    const locked = getLockedCanvasItemKeys(shapes, canvasImagesRef.current);
    if ([...removedKeys].some((key) => locked.has(key))) {
      setCanvasError("Unlock the selected layers before deleting them.");
      return;
    }
    void deleteCanvasFrame(selectedCanvasItems[0], removedKeys);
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
        file = await ensureCanvasImageSourceFile(
          image,
          projectId,
          "Could not read existing media.",
        );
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

  function canChangeCanvasLayers() {
    return (
      !applyingCanvasHistoryRef.current &&
      !isUploadingImages &&
      !isImportingLink &&
      !isSavingImageName &&
      !isSavingCanvasImagePosition &&
      pendingCanvasImageDeletes === 0 &&
      deletingCanvasImageIdsRef.current.size === 0 &&
      !canvasDragRef.current &&
      canvasStateLoadedRef.current &&
      canvasImagesLoadedRef.current &&
      (!isProjectId(projectId) || canvasEditableProjectId === projectId)
    );
  }

  function flushPendingCanvasEdits() {
    if (penPathRef.current) finishPenPath(false);
    if (canvasTextEditRef.current) commitCanvasTextEdit();
    if (pendingCanvasImageLayoutEditRef.current) void commitCanvasImageLayoutEdit();
  }

  function copySelectedCanvasItems() {
    if (selectedCanvasItems.length === 0) return false;
    flushPendingCanvasEdits();
    const next = createCanvasClipboard(
      getCanvasSnapshot(),
      selectedCanvasItems,
      projectId,
      canvasStateRef.current.itemNames,
    );
    if (!next) return false;
    setCanvasClipboard(next);
    setHasCanvasClipboard(true);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(getCanvasClipboardMarker(next)).then(
        () => {
          next.marked = true;
        },
        () => undefined,
      );
    }
    return true;
  }

  function getCanvasPasteProblem(value: CanvasClipboard) {
    if (isProjectId(projectId)) return null;
    if (value.images.length > 0) return "Open a saved project before pasting images.";
    if (value.shapes.some((shape) => shape.kind === "Link")) {
      return "Open a saved project before pasting links.";
    }
    return null;
  }

  async function loadCanvasCopyFiles(
    value: CanvasClipboard,
    imageSources: Map<string, CanvasImage>,
  ) {
    const files = new Map<string, File>();
    const entries = [...imageSources].filter(([, source]) => source.storagePath);
    if (entries.length === 0) return files;
    const sourceProjectId = value.projectId;
    if (!isProjectId(sourceProjectId)) {
      throw new Error("Open a saved project before copying images.");
    }
    const results = await settleWithConcurrency(
      entries,
      CANVAS_MEDIA_PARALLEL_TRANSFERS,
      async ([id, source]) => {
        let file = value.files.get(source.id) ?? source.sourceFile;
        if (!file) {
          const current = canvasImagesRef.current.find((image) => image.id === source.id);
          file = current?.sourceFile;
        }
        if (!file) {
          for (const entry of [...undoHistoryRef.current, ...redoHistoryRef.current]) {
            file = [...entry.before.images, ...entry.after.images].find(
              (image) => image.id === source.id && image.sourceFile,
            )?.sourceFile;
            if (file) break;
          }
        }
        file ??= await ensureCanvasImageSourceFile(
          source,
          sourceProjectId,
          "This image could not be copied.",
        );
        value.files.set(source.id, file);
        files.set(id, file);
      },
    );
    const failed = results.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") throw failed.reason;
    return files;
  }

  function saveCanvasCopyNames(names: Record<string, string>) {
    if (Object.keys(names).length === 0) return;
    const itemNames = { ...canvasStateRef.current.itemNames, ...names };
    canvasStateRef.current = { ...canvasStateRef.current, itemNames };
    setCanvasItemNames(itemNames);
    scheduleCanvasStateSave();
  }

  async function commitCanvasCopies(
    before: CanvasSnapshot,
    after: CanvasSnapshot,
    value: CanvasClipboard,
    imageSources: Map<string, CanvasImage>,
    names: Record<string, string>,
  ) {
    const layout = applyCanvasAutoLayout(after.shapes, after.images, {
      measure: measureCanvasItemSize,
    });
    let next: CanvasSnapshot = { ...after, shapes: layout.shapes, images: layout.images };
    if (imageSources.size === 0) {
      canvasImagesRef.current = next.images;
      setCanvasImagesState(next.images);
      updateCanvasItemOrder(next.itemOrder);
      updateCanvasShapes(() => next.shapes);
      saveCanvasCopyNames(names);
      await commitCanvasLayoutChange(before);
      return;
    }

    applyingCanvasHistoryRef.current = true;
    setIsApplyingCanvasHistory(true);
    setCanvasError(null);
    try {
      const files = await loadCanvasCopyFiles(value, imageSources);
      next = {
        ...next,
        images: next.images.map((image) => {
          const sourceFile = files.get(image.id);
          if (!sourceFile) return image;
          const mimeType = image.mimeType ?? sourceFile.type;
          return {
            ...image,
            sourceFile:
              sourceFile.type === mimeType
                ? sourceFile
                : new File([sourceFile], sourceFile.name, { type: mimeType }),
            mimeType,
            fileSize: sourceFile.size,
          };
        }),
      };
      await canvasImageLayoutSaveQueueRef.current;
      await restoreCanvasSnapshot(next);
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
      saveCanvasCopyNames(names);
      recordCanvasHistory(before, next);
    } catch (error) {
      console.error("Could not copy canvas layers:", error);
      setCanvasError(
        `Could not copy these layers. ${
          error instanceof Error ? error.message : getCanvasImageErrorMessage(error)
        }`,
      );
      throw error;
    } finally {
      applyingCanvasHistoryRef.current = false;
      setIsApplyingCanvasHistory(false);
    }
  }

  async function insertCanvasCopies(value: CanvasClipboard, placement: CanvasClipboardPlacement) {
    const problem = getCanvasPasteProblem(value);
    if (problem) {
      setCanvasError(problem);
      return null;
    }
    const before = getCanvasSnapshot();
    const copies = pasteCanvasClipboard(before, value, placement, {
      projectId,
      nextShapeId: () => canvasShapeIdRef.current++,
    });
    try {
      await commitCanvasCopies(before, copies.snapshot, value, copies.imageSources, copies.names);
    } catch {
      return null;
    }
    setCanvasSelection(copies.roots);
    setActiveTool("Select");
    return copies.roots;
  }

  function duplicateSelectedCanvasItems() {
    if (selectedCanvasItems.length === 0 || !canChangeCanvasLayers()) return;
    flushPendingCanvasEdits();
    const snapshot = getCanvasSnapshot();
    const value = createCanvasClipboard(
      snapshot,
      selectedCanvasItems,
      projectId,
      canvasStateRef.current.itemNames,
    );
    if (!value) return;
    void insertCanvasCopies(value, {
      offset: getCanvasDuplicateOffset(value, snapshot, measureCanvasItemSize),
    });
  }

  function getCanvasFrameAt(point: { x: number; y: number }) {
    const shapes = canvasStateRef.current.shapes;
    const locked = getLockedCanvasItemKeys(shapes, canvasImagesRef.current);
    const hidden = getHiddenCanvasItemKeys(shapes, canvasImagesRef.current);
    const frame = shapes
      .filter(
        (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
          shape.kind === "Frame" &&
          !locked.has(`shape:${shape.id}`) &&
          !hidden.has(`shape:${shape.id}`) &&
          isCanvasPointInsideFrame(point, shape),
      )
      .sort((left, right) => left.width * left.height - right.width * right.height)[0];
    return frame ? `shape:${frame.id}` : null;
  }

  async function pasteCanvasLayers(point?: { x: number; y: number }) {
    const value = getCanvasClipboard();
    if (!value || !canChangeCanvasLayers()) return;
    flushPendingCanvasEdits();
    const snapshot = getCanvasSnapshot();
    const bounds = getCanvasClipboardBounds(value);
    const centeredAt = (target: { x: number; y: number }) => ({
      x: target.x - bounds.x,
      y: target.y - bounds.y,
    });
    const sameProject = value.projectId === projectId;
    const selected =
      selectedCanvasItems.length === 1
        ? snapshot.shapes.find((shape) => `shape:${shape.id}` === selectedCanvasItems[0])
        : undefined;
    const selectedKey = selected ? `shape:${selected.id}` : null;
    const isCopyTarget =
      selectedKey !== null &&
      !value.lastPasted.includes(selectedKey) &&
      !(sameProject && value.itemOrder.includes(selectedKey));

    let placement: CanvasClipboardPlacement;
    if (point) {
      placement = { offset: centeredAt(point), parentKey: getCanvasFrameAt(point) };
    } else if (selected?.kind === "Frame" && selectedKey && isCopyTarget && !isCanvasItemLocked(selectedKey)) {
      placement = { offset: centeredAt(selected), parentKey: selectedKey };
    } else {
      const canvas = canvasRef.current?.getBoundingClientRect();
      const zoom = Math.max(canvasZoomRef.current, MIN_CANVAS_ZOOM);
      const center = getCanvasCenterPosition() ?? { x: 0, y: 0 };
      const visible =
        canvas !== undefined &&
        Math.abs(bounds.x - center.x) - bounds.width / 2 < canvas.width / 2 / zoom &&
        Math.abs(bounds.y - center.y) - bounds.height / 2 < canvas.height / 2 / zoom;
      if (sameProject && visible) {
        const step = getCanvasDuplicateOffset(value, snapshot);
        const count = value.pastes + 1;
        placement = { offset: { x: step.x * count, y: step.y * count } };
      } else {
        placement = { offset: centeredAt(center), parentKey: null };
      }
    }
    const roots = await insertCanvasCopies(value, placement);
    if (roots) {
      value.pastes += 1;
      value.lastPasted = roots;
    }
  }

  function shouldPasteCanvasLayers(data: DataTransfer | null) {
    const value = getCanvasClipboard();
    if (!value) return false;
    if (!data) return !value.marked;
    if (data.getData("text/plain") === getCanvasClipboardMarker(value)) return true;
    return !value.marked && !getCanvasClipboardUrl(data) && data.files.length === 0;
  }

  function handleCanvasPaste(event: ClipboardEvent) {
    if (shouldPasteCanvasLayers(event.clipboardData)) {
      event.preventDefault();
      void pasteCanvasLayers();
      return;
    }
    if (!event.clipboardData) return;
    const pastedUrl = getCanvasClipboardUrl(event.clipboardData);
    if (!pastedUrl) return;

    event.preventDefault();
    handleCanvasUrlPaste(pastedUrl);
  }

  async function handleCanvasContextPaste(fromCommand = false) {
    const position = fromCommand || canvasContextMenu?.layerKey ? undefined : canvasContextMenu?.position;
    setCanvasContextMenu(null);
    if (!fromCommand && !canvasContextMenu) return;

    setCanvasError(null);
    const layers = getCanvasClipboard();
    if (layers) {
      if (!layers.marked) {
        void pasteCanvasLayers(position);
        return;
      }
      try {
        const text = await navigator.clipboard.readText();
        if (text === getCanvasClipboardMarker(layers)) {
          void pasteCanvasLayers(position);
          return;
        }
      } catch {
        void pasteCanvasLayers(position);
        return;
      }
    }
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

  const canvasClipboardHandlersRef = useRef<{
    keyDown: (event: KeyboardEvent) => void;
    paste: (event: ClipboardEvent) => void;
  } | null>(null);
  const canvasPasteFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const isCanvasTarget = (target: EventTarget | null) => {
      if (showCanvasTabWarning || canvasTextEditRef.current) return false;
      if (document.querySelector('[aria-modal="true"]')) return false;
      if (target === document.body || target === document.documentElement || target === document) {
        return true;
      }
      if (!(target instanceof Element)) return false;
      if (target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')) {
        return false;
      }
      return Boolean(
        canvasRef.current?.contains(target) ||
          toolbarRef.current?.contains(target) ||
          target.closest("[data-layer-row], [data-canvas-video-timeline]"),
      );
    };
    const hasTextSelection = () => {
      const selection = window.getSelection();
      return Boolean(selection && !selection.isCollapsed && selection.toString());
    };
    canvasClipboardHandlersRef.current = {
      keyDown: (event) => {
        if (event.key === "Escape") {
          if (
            event.defaultPrevented ||
            !isCanvasTarget(event.target) ||
            document.querySelector(".modal-backdrop, [data-sidebar-flyout]") ||
            canvasDragRef.current
          ) {
            return;
          }
          if (commandMenuOpen) {
            event.preventDefault();
            setCommandMenuOpen(false);
          } else if (penPathRef.current) {
            event.preventDefault();
            finishPenPath(false);
          } else if (activeTool !== "Select") {
            event.preventDefault();
            setShapePickerOpen(false);
            setActiveTool("Select");
          }
          return;
        }
        if (event.code === "Space" && !event.metaKey && !event.ctrlKey && !event.altKey) {
          const target = event.target;
          if (
            isCanvasTarget(target) &&
            (target === document.body || target === document.documentElement || target === canvasRef.current)
          ) {
            event.preventDefault();
            spacePanningRef.current = true;
            setIsSpacePanning(true);
          }
          return;
        }
        if (
          !event.defaultPrevented &&
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          isCanvasTarget(event.target)
        ) {
          if (event.code === "KeyG") {
            event.preventDefault();
            if (event.shiftKey) ungroupSelectedCanvasFrame();
            else groupSelectedCanvasItems();
            return;
          }
          if (event.shiftKey && (event.code === "KeyH" || event.code === "KeyL") && selectedCanvasItems.length > 0) {
            event.preventDefault();
            const flag = event.code === "KeyH" ? "hidden" : "locked";
            const items = getCanvasItemsByKey(canvasShapes, canvasImages);
            setCanvasLayerFlag(selectedCanvasItems, flag, !selectedCanvasItems.every((key) => items.get(key)?.[flag]));
            return;
          }
        }
        if (
          !event.defaultPrevented &&
          event.target instanceof Element &&
          event.target.closest("[data-layer-row]") &&
          isCanvasTarget(event.target) &&
          (event.key === "Delete" || event.key === "Backspace")
        ) {
          event.preventDefault();
          deleteSelectedCanvasItem();
          return;
        }
        if (
          event.defaultPrevented ||
          !(event.metaKey || event.ctrlKey) ||
          event.altKey ||
          event.shiftKey ||
          !isCanvasTarget(event.target)
        ) {
          return;
        }
        const key = event.key.toLowerCase();
        if (key === "c") {
          if (hasTextSelection()) return;
          if (copySelectedCanvasItems()) event.preventDefault();
        } else if (key === "d") {
          event.preventDefault();
          duplicateSelectedCanvasItems();
        } else if (key === "v") {
          if (canvasPasteFallbackRef.current) clearTimeout(canvasPasteFallbackRef.current);
          // Some browsers skip the paste event outside editable fields.
          canvasPasteFallbackRef.current = setTimeout(() => {
            canvasPasteFallbackRef.current = null;
            if (getCanvasClipboard()) void pasteCanvasLayers();
          }, 100);
        }
      },
      paste: (event) => {
        if (canvasPasteFallbackRef.current) {
          clearTimeout(canvasPasteFallbackRef.current);
          canvasPasteFallbackRef.current = null;
        }
        if (event.defaultPrevented || !isCanvasTarget(event.target)) return;
        handleCanvasPaste(event);
      },
    };
  });
  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => canvasClipboardHandlersRef.current?.keyDown(event);
    const paste = (event: ClipboardEvent) => canvasClipboardHandlersRef.current?.paste(event);
    // Return focus to the canvas so Escape doesn't leave a focus outline on a clicked button.
    const releaseButtonFocus = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || canvasTextEditRef.current) return;
      const focused = document.activeElement;
      if (!(focused instanceof HTMLButtonElement) || focused.closest('.modal-backdrop, [aria-modal="true"]')) return;
      canvasRef.current?.focus({ preventScroll: true });
    };
    const stopSpacePan = () => {
      spacePanningRef.current = false;
      setIsSpacePanning(false);
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && spacePanningRef.current) stopSpacePan();
    };
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", stopSpacePan);
    window.addEventListener("keydown", releaseButtonFocus, true);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", stopSpacePan);
      window.removeEventListener("keydown", releaseButtonFocus, true);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("paste", paste);
      if (canvasPasteFallbackRef.current) clearTimeout(canvasPasteFallbackRef.current);
    };
  }, []);

  function getCanvasContextMenuItems(menu: CanvasContextMenu): CanvasContextMenuItem[] {
    const busy = isImportingLink || isUploadingImages;
    const paste: CanvasContextMenuItem = {
      label: "Paste",
      shortcut: "⌘V",
      disabled: busy,
      onSelect: () => void handleCanvasContextPaste(),
    };
    if (!menu.layerKey) return [paste];
    const items = getCanvasItemsByKey(canvasShapes, canvasImages);
    const keys = selectedCanvasItems.includes(menu.layerKey) ? selectedCanvasItems : [menu.layerKey];
    const locked = keys.every((key) => items.get(key)?.locked);
    const hidden = keys.every((key) => items.get(key)?.hidden);
    const frozen = busy || keys.some((key) => lockedCanvasItems.has(key));
    const single = keys.length === 1 ? items.get(keys[0]) : undefined;
    const menuItems: CanvasContextMenuItem[] = [
      { label: "Copy", shortcut: "⌘C", onSelect: () => void copySelectedCanvasItems() },
      paste,
      { label: "Duplicate", shortcut: "⌘D", disabled: busy, onSelect: duplicateSelectedCanvasItems },
      { label: "Bring forward", shortcut: "⇧F", divider: true, disabled: frozen || !single, onSelect: () => void moveSelectedCanvasItem(1) },
      { label: "Send backward", shortcut: "⇧B", disabled: frozen || !single, onSelect: () => void moveSelectedCanvasItem(-1) },
      { label: "Group", shortcut: "⌘G", divider: true, disabled: frozen, onSelect: groupSelectedCanvasItems },
    ];
    if (single && "kind" in single && single.kind === "Frame") {
      menuItems.push({ label: "Ungroup", shortcut: "⇧⌘G", disabled: frozen, onSelect: ungroupSelectedCanvasFrame });
    }
    menuItems.push(
      { label: locked ? "Unlock" : "Lock", shortcut: "⇧⌘L", divider: true, onSelect: () => setCanvasLayerFlag(keys, "locked", !locked) },
      { label: hidden ? "Show" : "Hide", shortcut: "⇧⌘H", onSelect: () => setCanvasLayerFlag(keys, "hidden", !hidden) },
    );
    if (single && !("kind" in single)) {
      menuItems.push({ label: "File details", divider: true, onSelect: () => setImageDetails(single) });
    }
    menuItems.push({ label: "Delete", shortcut: "⌫", divider: true, disabled: frozen, onSelect: deleteSelectedCanvasItem });
    return menuItems;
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
    const pen = penPathRef.current;
    if (pen) {
      if (key === "escape" || key === "enter") {
        event.preventDefault();
        finishPenPath(false);
        return;
      }
      const undo = (event.metaKey || event.ctrlKey) && key === "z" && !event.shiftKey;
      if (undo || key === "backspace" || key === "delete") {
        event.preventDefault();
        const points = pen.points.slice(0, -1);
        updatePenPath(points.length > 0 ? { points, cursor: pen.cursor, closing: false } : null);
        return;
      }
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
      stopCanvasZoom();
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
    const adjustCanvasZoom = (factor: number, clientX: number, clientY: number) => {
      if (!Number.isFinite(factor) || factor <= 0) return;

      zoomCanvasAtPoint(clientX, clientY, factor);
    };
    const handleWheel = (event: WheelEvent) => {
      if (showCanvasTabWarning) {
        event.preventDefault();
        return;
      }
      if (event.ctrlKey) {
        event.preventDefault();
        // Cap each step so a mouse wheel notch doesn't jump as far as a full pinch.
        const step = Math.max(-0.2, Math.min(0.2, -event.deltaY * 0.01));
        adjustCanvasZoom(Math.exp(step), event.clientX, event.clientY);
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

      if (!("clientX" in event) || typeof event.clientX !== "number") return;
      if (!("clientY" in event) || typeof event.clientY !== "number") return;

      adjustCanvasZoom(event.scale / previousGestureScale, event.clientX, event.clientY);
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
  }, [canvasPanRef, setCanvasPan, showCanvasTabWarning, stopCanvasZoom, zoomCanvasAtPoint]);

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
  if (movingCanvasItem) {
    const movingItem = getCanvasItemsByKey(canvasShapes, canvasImages).get(movingCanvasItem);
    if (movingItem && isCanvasItemInFlow(movingCanvasItem, movingItem, canvasShapes)) {
      const top = canvasItemKeys.length * canvasItemStride + canvasItemStride;
      canvasItemZIndex.set(movingCanvasItem, top);
      for (const key of getCanvasDescendantItemKeys(canvasShapes, movingCanvasItem)) {
        canvasItemZIndex.set(key, top + (canvasItemZIndex.get(key) ?? 0));
      }
    }
  }
  const canvasItemClipPaths = new Map<string, string>();
  const itemPositions = new Map<string, CanvasShape | CanvasImage>();
  for (const shape of canvasShapes) {
    itemPositions.set(`shape:${shape.id}`, shape);
  }
  for (const image of canvasImages) {
    itemPositions.set(`image:${image.id}`, image);
  }
  const framesByKey = new Map(
    canvasFrameShapes.map((frame) => [`shape:${frame.id}`, frame]),
  );
  for (const itemKey of canvasItemKeys) {
    const position = itemPositions.get(itemKey);
    if (!position) continue;

    const ancestors: Extract<CanvasShape, { kind: "Frame" }>[] = [];
    for (
      let ancestorKey = canvasItemParents.get(itemKey);
      ancestorKey && ancestors.length < canvasFrameShapes.length;
      ancestorKey = canvasItemParents.get(ancestorKey)
    ) {
      const ancestor = framesByKey.get(ancestorKey);
      if (!ancestor) break;
      ancestors.push(ancestor);
    }
    if (
      ancestors.length > 0 &&
      (isCanvasLayerTransformed(position) ||
        ancestors.some(isCanvasLayerTransformed))
    ) {
      const size =
        "kind" in position
          ? (measuredCanvasItemSizes[itemKey] ?? getCanvasShapeBoxSize(position))
          : position.width !== null && position.height !== null
            ? { width: position.width, height: position.height }
            : measuredCanvasItemSizes[itemKey];
      const extent = getCanvasShadowExtent(position.appearance);
      const clipPath = getCanvasLayerClipPath(
        position,
        ancestors,
        size && extent > 0
          ? { width: size.width + extent * 2, height: size.height + extent * 2 }
          : size,
      );
      if (clipPath) canvasItemClipPaths.set(itemKey, clipPath);
      continue;
    }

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
      const extent = getCanvasShadowExtent(position.appearance);
      const inset = (value: number) =>
        `max(${-extent}px, calc(50% ${value < 0 ? "-" : "+"} ${Math.abs(value)}px))`;
      canvasItemClipPaths.set(
        itemKey,
        `inset(${inset(top - position.y)} ${inset(position.x - right)} ${inset(position.y - bottom)} ${inset(left - position.x)})`,
      );
    }
  }
  const selectedCanvasItemOrderIndex = selectedCanvasItem
    ? canvasItemOrder.indexOf(selectedCanvasItem)
    : -1;
  const editingDrawing =
    activeTool === "Select" &&
    selectedCanvasLayout?.kind === "drawing" &&
    selectedCanvasItems.length <= 1 &&
    selectedCanvasItem &&
    !lockedCanvasItems.has(selectedCanvasItem)
      ? {
          color:
            (selectedCanvasLayout.fillEnabled ? selectedCanvasLayout.shapeFill : selectedCanvasLayout.fill) ??
            drawingColor,
          strokeWidth: selectedCanvasLayout.strokeWidth ?? drawingWidth,
          closed: selectedCanvasLayout.fillEnabled === true,
        }
      : null;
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
              : activeTool === "Text"
                ? "Canvas. Click to add text."
                : activeTool === "Draw"
                  ? "Canvas. Drag to draw."
                  : activeTool === "Lasso"
                    ? "Canvas. Drag a loop around items to select them."
                    : activeTool === "Note"
                      ? "Canvas. Click to add a note."
                    : "Canvas. Drop image files or drag pictures from Dribbble, Unsplash, ArtStation, and Are.na. Paste supported page URLs to import media. Drag empty space to pan."
        }
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishCanvasPan}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
        onContextMenu={handleCanvasContextMenu}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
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
          setDrawingPreview(null);
          setCanvasAlignmentGuides({
            vertical: null,
            horizontal: null,
            gaps: [],
          });
        }}
        onKeyDown={handleCanvasKeyDown}
        className={`absolute inset-0 z-0 touch-none select-none overflow-hidden outline-none ${
          isSpacePanning
            ? `${isPanning ? "cursor-grabbing" : "cursor-grab"} [&_*]:!cursor-[inherit]`
            : activeTool === "Shape" ||
          activeTool === "Frame" ||
          activeTool === "Text" ||
          activeTool === "Draw" ||
          activeTool === "Lasso" ||
          activeTool === "Note"
            ? "cursor-crosshair"
            : isPanning || movingCanvasItem !== null
              ? "cursor-grabbing"
              : activeTool === "Select"
                ? "cursor-default"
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
            drawingPreview={drawingPreview}
            drawingPointHandles={drawingPointHandles}
            lassoPreview={lassoPreview}
            penPreview={penPath ? { ...penPath, color: drawingColor, strokeWidth: drawingWidth } : null}
            movingCanvasItem={movingCanvasItem}
            playingCanvasVideoIds={playingCanvasVideoIds}
            selectedCanvasItem={selectedCanvasItem}
            selectedCanvasItems={selectedCanvasItems}
            editingCanvasTextId={editingCanvasTextId}
            editingCanvasTextDraft={editingCanvasTextDraft}
            editingCanvasTextRuns={editingCanvasTextRuns}
            canvasTypographyPreview={canvasTypographyPreview}
            marqueePreview={marqueePreview}
            loadCanvasMedia={(image) => loadCanvasImageBlob(image, projectId)}
            onCanvasTextEditStart={startCanvasTextEdit}
            onCanvasTextDraftChange={updateCanvasTextDraft}
            onCanvasTextSelectionChange={updateCanvasTextSelection}
            onCanvasTextHeightChange={updateCanvasTextHeight}
            onCanvasTextEditCommit={commitCanvasTextEdit}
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
      </div>

      {canvasContextMenu && (
        <CanvasContextMenuPanel
          menu={canvasContextMenu}
          menuRef={canvasContextMenuRef}
          getItems={getCanvasContextMenuItems}
          onClose={() => {
            setCanvasContextMenu(null);
            canvasRef.current?.focus({ preventScroll: true });
          }}
        />
      )}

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

      {timelineVideo?.signedUrl && (
        <CanvasVideoTimeline
          key={timelineVideo.id}
          id={timelineVideo.id}
          name={timelineVideo.fileName}
          src={timelineVideo.signedUrl}
          clip={timelineVideo.appearance?.video}
          worldRef={canvasWorldRef}
          canvasRef={canvasRef}
          rulersVisible={canvasRulersVisible}
          sidebarOpen={sidebarOpen}
          autoplay={canvasVideoAutoplay}
          disabled={isCanvasSelectionLocked || isApplyingCanvasHistory || isUploadingImages || isImportingLink}
          loadSource={() => loadCanvasImageBlob(timelineVideo, projectId)}
          onUpdate={updateSelectedCanvasAppearance}
          onError={setCanvasError}
        />
      )}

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
        drawingMode={drawingMode}
        onDrawingModeChange={(mode) => {
          setDrawingMode(mode);
          canvasRef.current?.focus({ preventScroll: true });
        }}
        editingDrawing={editingDrawing !== null}
        drawingColor={editingDrawing?.color ?? drawingColor}
        canvasColors={canvasColors}
        drawingWidth={editingDrawing?.strokeWidth ?? drawingWidth}
        onDrawingColorChange={(color) => {
          if (editingDrawing) {
            updateSelectedCanvasLayout(
              !editingDrawing.closed
                ? { fill: color, strokeEnabled: true }
                : selectedCanvasLayout?.fill === editingDrawing.color
                  ? { fill: color, shapeFill: color }
                  : { shapeFill: color },
            );
            return;
          }
          setDrawingColor(color);
          if (penPathRef.current && !document.querySelector("[data-sidebar-flyout]")) {
            canvasRef.current?.focus({ preventScroll: true });
          }
        }}
        onDrawingWidthChange={(width) => {
          if (editingDrawing) {
            updateSelectedCanvasLayout({ strokeWidth: width, strokeEnabled: true });
            return;
          }
          setDrawingWidth(width);
          if (penPathRef.current && !document.querySelector("[data-drawing-width-menu]")) {
            canvasRef.current?.focus({ preventScroll: true });
          }
        }}
        hasCanvasClipboard={hasCanvasClipboard}
        onCopy={copySelectedCanvasItems}
        onPaste={() => void handleCanvasContextPaste(true)}
        onDuplicate={duplicateSelectedCanvasItems}
      />

      <CanvasZoomPanel
        zoomPanelRef={zoomPanelRef}
        canvasRulersVisible={canvasRulersVisible}
        zoomMenuOpen={zoomMenuOpen}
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
        captureCanvasPreview={captureCanvasPreview}
        getSelectedCanvasMediaFile={getSelectedCanvasMediaAttachment}
        getSelectedCanvasMediaPreview={getSelectedCanvasMediaPreviewAttachment}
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
        selectedLayerKeys={selectedCanvasItems}
        selectedPosition={selectedCanvasPosition}
        onPositionAction={applySelectedCanvasPosition}
        selectedAppearance={selectedCanvasAppearance}
        onUpdateAppearance={updateSelectedCanvasAppearance}
        loadCanvasMedia={(id) => {
          const image = canvasImagesRef.current.find((item) => item.id === id);
          if (!image) return Promise.reject(new Error("Media is unavailable."));
          return loadCanvasImageBlob(image, projectId);
        }}
        selectedAutoLayout={selectedCanvasAutoLayout}
        onAutoLayoutAction={applySelectedCanvasAutoLayout}
        folderName={canvasFolderName}
        canRenameCanvasItems={canRenameCanvasItems}
        onSelectSearchResult={focusCanvasSearchResult}
        onRenameFolder={renameCanvasFolder}
        onRenameLayer={renameCanvasLayer}
        onToggleLayerLock={toggleCanvasLayerLock}
        onToggleLayerVisibility={toggleCanvasLayerVisibility}
        onLayerContextMenu={openCanvasLayerContextMenu}
        onMoveLayers={moveCanvasLayerItems}
        isSelectionLocked={isCanvasSelectionLocked}
        selectedLayout={selectedCanvasLayout}
        canvasColors={canvasColors}
        onUpdateLayout={updateSelectedCanvasLayout}
        onCommitLayout={() => void commitCanvasImageLayoutEdit()}
        selectedTypography={selectedCanvasTypography?.typography ?? null}
        mixedTypography={selectedCanvasTypography?.mixed}
        sharedDecorations={selectedCanvasTypography?.decorations}
        onUpdateTypography={updateSelectedCanvasTypography}
        onPreviewTypography={previewSelectedCanvasTypography}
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
          data-canvas-text-styles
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
