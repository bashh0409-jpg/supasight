"use client";

import {
  useCallback,
  useEffect,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import {
  normalizeCanvasItemOrder,
  normalizeCanvasShapes,
  type CanvasAgentPreview,
  type CanvasHistoryEntry,
  type CanvasImage,
  type CanvasShape,
  type CanvasSnapshot,
  type CanvasState,
  type CanvasStateRow,
} from "./canvas-model";
import {
  CANVAS_STATE_CONFLICT_CODE,
  DEFAULT_CANVAS_FOLDER_NAME,
  getCanvasErrorDetails,
  getCanvasStateErrorMessage,
  isProjectId,
  normalizeCanvasFolderName,
  normalizeCanvasItemNames,
  sendCanvasStateSave,
  sweepOrphanedCanvasMedia,
} from "./canvas-media";

type UseCanvasPersistenceOptions = {
  projectId: string | null;
  canvasStateRef: RefObject<CanvasState>;
  canvasStateLoadedRef: RefObject<boolean>;
  canvasCanSaveRef: RefObject<boolean>;
  canvasStateProjectRef: RefObject<string | null>;
  canvasStateRevisionRef: RefObject<number>;
  canvasStateChangeRef: RefObject<number>;
  canvasStateSavedChangeRef: RefObject<number>;
  canvasStateSavingRef: RefObject<boolean>;
  canvasStateRetryDelayRef: RefObject<number>;
  canvasAccessTokenRef: RefObject<string | null>;
  canvasStateSaveTimerRef: RefObject<ReturnType<typeof setTimeout> | null>;
  canvasStateSaveQueueRef: RefObject<Promise<void>>;
  agentCanvasPreviewRef: RefObject<CanvasAgentPreview | null>;
  agentCanvasCheckpointsRef: RefObject<
    Map<string, { projectId: string | null; snapshot: CanvasSnapshot }>
  >;
  undoHistoryRef: RefObject<CanvasHistoryEntry[]>;
  redoHistoryRef: RefObject<CanvasHistoryEntry[]>;
  setCanvasEditableProjectId: Dispatch<SetStateAction<string | null>>;
  setCanvasReloadKey: Dispatch<SetStateAction<number>>;
  setCanUndoCanvasAction: Dispatch<SetStateAction<boolean>>;
  setCanRedoCanvasAction: Dispatch<SetStateAction<boolean>>;
  setCanvasError: Dispatch<SetStateAction<string | null>>;
};

type UseLoadCanvasStateOptions = {
  projectId: string | null;
  canvasReloadKey: number;
  canvasImagesRef: RefObject<CanvasImage[]>;
  canvasImagesLoadedRef: RefObject<boolean>;
  canvasItemOrderRef: RefObject<string[]>;
  canvasShapeIdRef: RefObject<number>;
  canvasStateRef: RefObject<CanvasState>;
  canvasStateLoadedRef: RefObject<boolean>;
  canvasCanSaveRef: RefObject<boolean>;
  canvasStateProjectRef: RefObject<string | null>;
  canvasStateRevisionRef: RefObject<number>;
  canvasStateChangeRef: RefObject<number>;
  canvasStateSavedChangeRef: RefObject<number>;
  agentCanvasPreviewRef: RefObject<CanvasAgentPreview | null>;
  applyingCanvasHistoryRef: RefObject<boolean>;
  setCanvasPan: (x: number, y: number, animate?: boolean) => void;
  updateCanvasZoom: (zoom: number) => void;
  initializeLoadedFrameMembership: () => void;
  setCanvasFolderName: Dispatch<SetStateAction<string>>;
  setCanvasItemNames: Dispatch<SetStateAction<Record<string, string>>>;
  setCanvasItemOrderState: Dispatch<SetStateAction<string[]>>;
  setCanvasShapes: Dispatch<SetStateAction<CanvasShape[]>>;
  setCanvasGridVisible: Dispatch<SetStateAction<boolean>>;
  setCanvasGridOpacity: Dispatch<SetStateAction<number>>;
  setSnapToGrid: Dispatch<SetStateAction<boolean>>;
  setCanvasEditableProjectId: Dispatch<SetStateAction<string | null>>;
  setCanvasStateReadyKey: Dispatch<SetStateAction<string | null>>;
  setIsApplyingCanvasHistory: Dispatch<SetStateAction<boolean>>;
  setCanvasError: Dispatch<SetStateAction<string | null>>;
};

export function useCanvasPersistence({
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
}: UseCanvasPersistenceOptions) {
  // Saves pending canvas changes now. keepalive lets the request finish after
  // the tab closes. Failed saves retry with backoff; a save from a stale tab
  // reloads the latest canvas instead of overwriting it.
  const flushCanvasStateSave = useCallback(
    (keepalive = false, allowAgentPreview = false) => {
      const canvasProjectId = projectId;

      function flush(useKeepalive: boolean) {
        if (canvasStateSaveTimerRef.current) {
          clearTimeout(canvasStateSaveTimerRef.current);
          canvasStateSaveTimerRef.current = null;
        }
        if (agentCanvasPreviewRef.current && !allowAgentPreview) return;
        if (canvasStateSavedChangeRef.current >= canvasStateChangeRef.current) {
          return;
        }

        canvasStateSaveQueueRef.current = canvasStateSaveQueueRef.current.then(
          async () => {
            const change = canvasStateChangeRef.current;
            if (
              !isProjectId(canvasProjectId) ||
              !canvasCanSaveRef.current ||
              canvasStateProjectRef.current !== canvasProjectId ||
              (agentCanvasPreviewRef.current && !allowAgentPreview) ||
              canvasStateSavedChangeRef.current >= change
            ) {
              return;
            }

            const state = canvasStateRef.current;
            canvasStateSavingRef.current = true;
            try {
              canvasStateRevisionRef.current = await sendCanvasStateSave(
                {
                  target_project_id: canvasProjectId,
                  expected_revision: canvasStateRevisionRef.current,
                  next_shapes: state.shapes,
                  next_item_order: state.itemOrder,
                  next_folder_name: state.folderName,
                  next_item_names: state.itemNames,
                  next_pan_x: state.panX,
                  next_pan_y: state.panY,
                  next_zoom: state.zoom,
                  next_grid_visible: state.gridVisible,
                  next_grid_opacity: state.gridOpacity,
                  next_snap_to_grid: state.snapToGrid,
                },
                useKeepalive ? canvasAccessTokenRef.current : null,
              );
              canvasStateSavedChangeRef.current = change;
              canvasStateRetryDelayRef.current = 0;
            } catch (error) {
              console.error("Could not save project canvas state:", error);
              const { code } = getCanvasErrorDetails(error);
              if (code === CANVAS_STATE_CONFLICT_CODE) {
                canvasCanSaveRef.current = false;
                setCanvasEditableProjectId(null);
                canvasStateSavedChangeRef.current = canvasStateChangeRef.current;
                undoHistoryRef.current = [];
                redoHistoryRef.current = [];
                agentCanvasCheckpointsRef.current.clear();
                setCanUndoCanvasAction(false);
                setCanRedoCanvasAction(false);
                setCanvasError(
                  "This canvas was changed in another tab or window. Showing the latest version; your last change was not saved.",
                );
                setCanvasReloadKey((key) => key + 1);
                return;
              }
              if (code === "42501") {
                canvasCanSaveRef.current = false;
                setCanvasEditableProjectId(null);
                setCanvasError(getCanvasStateErrorMessage(error));
                return;
              }

              const delay = Math.min(
                30_000,
                Math.max(2_000, canvasStateRetryDelayRef.current * 2),
              );
              canvasStateRetryDelayRef.current = delay;
              setCanvasError(
                `${getCanvasStateErrorMessage(error)} Retrying in ${Math.round(delay / 1000)}s.`,
              );
              if (!canvasStateSaveTimerRef.current) {
                canvasStateSaveTimerRef.current = setTimeout(
                  () => flush(false),
                  delay,
                );
              }
            } finally {
              canvasStateSavingRef.current = false;
            }
          },
        );
      }

      flush(keepalive);
    },
    [
      agentCanvasCheckpointsRef,
      agentCanvasPreviewRef,
      canvasAccessTokenRef,
      canvasCanSaveRef,
      canvasStateChangeRef,
      canvasStateProjectRef,
      canvasStateRef,
      canvasStateRetryDelayRef,
      canvasStateRevisionRef,
      canvasStateSaveQueueRef,
      canvasStateSaveTimerRef,
      canvasStateSavedChangeRef,
      canvasStateSavingRef,
      projectId,
      redoHistoryRef,
      setCanRedoCanvasAction,
      setCanUndoCanvasAction,
      setCanvasEditableProjectId,
      setCanvasError,
      setCanvasReloadKey,
      undoHistoryRef,
    ],
  );

  const scheduleCanvasStateSave = useCallback(() => {
    if (
      !isProjectId(projectId) ||
      !canvasStateLoadedRef.current ||
      !canvasCanSaveRef.current
    ) {
      return;
    }
    canvasStateChangeRef.current += 1;
    if (canvasStateSaveTimerRef.current) {
      clearTimeout(canvasStateSaveTimerRef.current);
    }
    canvasStateSaveTimerRef.current = setTimeout(
      () => flushCanvasStateSave(),
      400,
    );
  }, [
    canvasCanSaveRef,
    canvasStateChangeRef,
    canvasStateLoadedRef,
    canvasStateSaveTimerRef,
    flushCanvasStateSave,
    projectId,
  ]);

  useEffect(() => {
    const { data } = createBrowserSupabaseClient().auth.onAuthStateChange(
      (_event, session) => {
        canvasAccessTokenRef.current = session?.access_token ?? null;
      },
    );
    return () => data.subscription.unsubscribe();
  }, [canvasAccessTokenRef]);

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flushCanvasStateSave(true);
    };
    const flushOnPageHide = () => flushCanvasStateSave(true);
    const warnAboutUnsavedCanvas = (event: BeforeUnloadEvent) => {
      if (
        canvasStateSavedChangeRef.current >= canvasStateChangeRef.current &&
        !canvasStateSavingRef.current
      ) {
        return;
      }
      flushCanvasStateSave(true);
      event.preventDefault();
    };

    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", flushOnPageHide);
    window.addEventListener("beforeunload", warnAboutUnsavedCanvas);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      window.removeEventListener("pagehide", flushOnPageHide);
      window.removeEventListener("beforeunload", warnAboutUnsavedCanvas);
      flushCanvasStateSave();
    };
  }, [
    canvasStateChangeRef,
    canvasStateSavedChangeRef,
    canvasStateSavingRef,
    flushCanvasStateSave,
  ]);

  return {
    flushCanvasStateSave,
    scheduleCanvasStateSave,
  };
}

export function useLoadCanvasState({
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
}: UseLoadCanvasStateOptions) {
  useEffect(() => {
    if (!isProjectId(projectId)) {
      canvasStateLoadedRef.current = true;
      return;
    }

    const canvasProjectId = projectId;
    let active = true;
    agentCanvasPreviewRef.current = null;
    applyingCanvasHistoryRef.current = false;
    canvasStateLoadedRef.current = false;
    canvasCanSaveRef.current = false;
    async function loadCanvasState() {
      let canSave = false;
      try {
        const client = createBrowserSupabaseClient();
        const [{ data: session }, { data: project, error }] = await Promise.all(
          [
            client.auth.getSession(),
            client
              .from("projects")
              .select(
                "user_id, project_canvas_states(shapes, item_order, folder_name, item_names, pan_x, pan_y, zoom, grid_visible, grid_opacity, snap_to_grid, revision)",
              )
              .eq("id", canvasProjectId)
              .maybeSingle()
              .returns<{
                user_id: string;
                project_canvas_states: CanvasStateRow | null;
              }>(),
          ],
        );

        if (error) throw error;
        if (!active) return;

        const savedState = project?.project_canvas_states ?? null;
        canvasStateProjectRef.current = canvasProjectId;
        canvasStateRevisionRef.current = savedState?.revision ?? 0;
        canvasStateSavedChangeRef.current = canvasStateChangeRef.current;
        canSave = Boolean(
          project && project.user_id === session.session?.user.id,
        );
        const folderName = savedState
          ? normalizeCanvasFolderName(savedState.folder_name)
          : DEFAULT_CANVAS_FOLDER_NAME;
        const itemNames = normalizeCanvasItemNames(savedState?.item_names);
        setCanvasFolderName(folderName);
        setCanvasItemNames(itemNames);
        canvasStateRef.current = {
          ...canvasStateRef.current,
          folderName,
          itemNames,
        };
        if (!savedState) return;

        const shapes = normalizeCanvasShapes(savedState.shapes);
        const state: CanvasState = {
          shapes,
          itemOrder: normalizeCanvasItemOrder(
            Array.isArray(savedState.item_order)
              ? savedState.item_order.filter(
                  (key): key is string => typeof key === "string",
                )
              : [],
            shapes,
            canvasImagesRef.current,
            !canvasImagesLoadedRef.current,
          ),
          folderName,
          itemNames,
          panX: savedState.pan_x,
          panY: savedState.pan_y,
          zoom: savedState.zoom,
          gridVisible: savedState.grid_visible,
          gridOpacity: savedState.grid_opacity,
          snapToGrid: savedState.snap_to_grid,
        };
        canvasStateRef.current = state;
        canvasItemOrderRef.current = state.itemOrder;
        setCanvasItemOrderState(state.itemOrder);
        canvasShapeIdRef.current = state.shapes.reduce(
          (nextId, shape) => Math.max(nextId, shape.id + 1),
          0,
        );
        setCanvasShapes(state.shapes);
        setCanvasGridVisible(state.gridVisible);
        setCanvasGridOpacity(state.gridOpacity);
        setSnapToGrid(state.snapToGrid);
        updateCanvasZoom(state.zoom);
        setCanvasPan(state.panX, state.panY);
      } catch (error) {
        console.error("Could not load project canvas state:", error);
        if (active) setCanvasError(getCanvasStateErrorMessage(error));
      } finally {
        if (active) {
          canvasStateLoadedRef.current = true;
          canvasCanSaveRef.current = canSave;
          setIsApplyingCanvasHistory(false);
          setCanvasEditableProjectId(canSave ? canvasProjectId : null);
          setCanvasStateReadyKey(`${canvasProjectId}:${canvasReloadKey}`);
          if (canSave) sweepOrphanedCanvasMedia(canvasProjectId);
          initializeLoadedFrameMembership();
        }
      }
    }

    void loadCanvasState();
    return () => {
      active = false;
    };
  }, [
    agentCanvasPreviewRef,
    applyingCanvasHistoryRef,
    canvasCanSaveRef,
    canvasImagesLoadedRef,
    canvasImagesRef,
    canvasItemOrderRef,
    canvasReloadKey,
    canvasShapeIdRef,
    canvasStateChangeRef,
    canvasStateLoadedRef,
    canvasStateProjectRef,
    canvasStateRef,
    canvasStateRevisionRef,
    canvasStateSavedChangeRef,
    initializeLoadedFrameMembership,
    projectId,
    setCanvasEditableProjectId,
    setCanvasError,
    setCanvasFolderName,
    setCanvasGridOpacity,
    setCanvasGridVisible,
    setCanvasItemNames,
    setCanvasItemOrderState,
    setCanvasPan,
    setCanvasShapes,
    setCanvasStateReadyKey,
    setIsApplyingCanvasHistory,
    setSnapToGrid,
    updateCanvasZoom,
  ]);
}
