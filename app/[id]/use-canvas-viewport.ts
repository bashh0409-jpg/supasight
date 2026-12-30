"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

import { updateCanvasRulerTransform } from "../canvas/rulers";
import type { CanvasState } from "./canvas-model";
import {
  CANVAS_GRID_SIZE,
  CANVAS_ZOOM_STEP,
  MAX_CANVAS_ZOOM,
  MIN_CANVAS_ZOOM,
} from "./canvas-media";

const ZOOM_EASE_MS = 60;

type UseCanvasViewportOptions = {
  projectId: string | null;
  canvasRef: RefObject<HTMLDivElement | null>;
  canvasWorldRef: RefObject<HTMLDivElement | null>;
  canvasStateRef: RefObject<CanvasState>;
  scheduleCanvasStateSave: () => void;
  snapToGrid: boolean;
};

export function useCanvasViewport({
  projectId,
  canvasRef,
  canvasWorldRef,
  canvasStateRef,
  scheduleCanvasStateSave,
  snapToGrid,
}: UseCanvasViewportOptions) {
  const canvasTransformTransitionTimeoutRef = useRef<number | null>(null);
  const canvasPanRef = useRef({ x: 0, y: 0 });
  const canvasZoomRef = useRef(1);
  const [canvasZoom, setCanvasZoom] = useState(1);
  const canvasZoomMotionRef = useRef<{
    frame: number;
    time: number;
    target: number;
    x: number;
    y: number;
  } | null>(null);

  const setCanvasTransformAnimation = useCallback((animate: boolean) => {
    const canvas = canvasRef.current;
    const canvasWorld = canvasWorldRef.current;
    const previousTimeout = canvasTransformTransitionTimeoutRef.current;
    if (previousTimeout !== null) {
      window.clearTimeout(previousTimeout);
      canvasTransformTransitionTimeoutRef.current = null;
      if (canvasWorld) canvasWorld.style.transition = "";
      if (canvas) canvas.style.transition = "";
    }

    if (
      !animate ||
      !canvasWorld ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const transition = "320ms cubic-bezier(0.2, 0, 0, 1)";
    canvasWorld.style.transition = `transform ${transition}`;
    if (canvas) {
      canvas.style.transition = `background-position ${transition}, background-size ${transition}`;
    }
    canvasTransformTransitionTimeoutRef.current = window.setTimeout(() => {
      if (canvasWorldRef.current === canvasWorld) {
        canvasWorld.style.transition = "";
      }
      if (canvas && canvasRef.current === canvas) {
        canvas.style.transition = "";
      }
      canvasTransformTransitionTimeoutRef.current = null;
    }, 360);
  }, [canvasRef, canvasWorldRef]);

  const setCanvasPan = useCallback(
    (x: number, y: number, animate = false) => {
      setCanvasTransformAnimation(animate);
      canvasPanRef.current = { x, y };
      updateCanvasRulerTransform(x, y, canvasZoomRef.current, animate);
      canvasStateRef.current = {
        ...canvasStateRef.current,
        panX: x,
        panY: y,
      };
      if (canvasWorldRef.current) {
        canvasWorldRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${canvasZoomRef.current})`;
      }
      if (canvasRef.current) {
        canvasRef.current.style.backgroundPosition = `${x}px ${y}px`;
      }
      scheduleCanvasStateSave();
    },
    [
      canvasRef,
      canvasStateRef,
      canvasWorldRef,
      scheduleCanvasStateSave,
      setCanvasTransformAnimation,
    ],
  );

  const applyCanvasView = useCallback(
    (panX: number, panY: number, zoom: number, animate = false) => {
      canvasPanRef.current = { x: panX, y: panY };
      canvasZoomRef.current = zoom;
      updateCanvasRulerTransform(panX, panY, zoom, animate);
      canvasStateRef.current = {
        ...canvasStateRef.current,
        panX,
        panY,
        zoom,
      };
      if (canvasWorldRef.current) {
        canvasWorldRef.current.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`;
      }
      if (canvasRef.current) {
        const gridSize = CANVAS_GRID_SIZE * zoom;
        canvasRef.current.style.backgroundPosition = `${panX}px ${panY}px`;
        canvasRef.current.style.backgroundSize = `${gridSize}px ${gridSize}px`;
      }
      scheduleCanvasStateSave();
    },
    [canvasRef, canvasStateRef, canvasWorldRef, scheduleCanvasStateSave],
  );

  const stopCanvasZoom = useCallback(() => {
    if (!canvasZoomMotionRef.current) return;
    window.cancelAnimationFrame(canvasZoomMotionRef.current.frame);
    canvasZoomMotionRef.current = null;
    setCanvasZoom(canvasZoomRef.current);
  }, []);

  const setCanvasView = useCallback(
    (panX: number, panY: number, nextZoom: number, animate = false) => {
      stopCanvasZoom();
      setCanvasTransformAnimation(animate);
      const zoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(MIN_CANVAS_ZOOM, nextZoom),
      );
      applyCanvasView(panX, panY, zoom, animate);
      setCanvasZoom(zoom);
    },
    [applyCanvasView, setCanvasTransformAnimation, stopCanvasZoom],
  );

  const updateCanvasZoom = useCallback(
    (nextZoom: number, animate = false) => {
      setCanvasView(
        canvasPanRef.current.x,
        canvasPanRef.current.y,
        nextZoom,
        animate,
      );
    },
    [setCanvasView],
  );

  // Eases toward the target zoom. Each frame moves the DOM directly, because
  // re-rendering the canvas page on every frame makes pinching stutter.
  const zoomCanvasAtPoint = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const bounds = canvasRef.current?.getBoundingClientRect();
      if (!bounds) return;

      const x = clientX - bounds.left - bounds.width / 2;
      const y = clientY - bounds.top - bounds.height / 2;
      const target = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(
          MIN_CANVAS_ZOOM,
          (canvasZoomMotionRef.current?.target ?? canvasZoomRef.current) * factor,
        ),
      );
      if (canvasZoomMotionRef.current) {
        Object.assign(canvasZoomMotionRef.current, { target, x, y });
        return;
      }

      setCanvasTransformAnimation(false);
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const step = (time: number) => {
        const motion = canvasZoomMotionRef.current;
        if (!motion) return;

        const elapsed = Math.min(64, Math.max(0, time - motion.time));
        motion.time = time;
        const current = canvasZoomRef.current;
        const remaining = Math.log(motion.target / current);
        const done = reduceMotion || Math.abs(remaining) < 0.001;
        const zoom = done
          ? motion.target
          : current * Math.exp(remaining * (1 - Math.exp(-elapsed / ZOOM_EASE_MS)));
        const ratio = zoom / current;
        applyCanvasView(
          motion.x - (motion.x - canvasPanRef.current.x) * ratio,
          motion.y - (motion.y - canvasPanRef.current.y) * ratio,
          zoom,
        );
        if (done) {
          canvasZoomMotionRef.current = null;
          setCanvasZoom(zoom);
          return;
        }
        startTransition(() => setCanvasZoom(zoom));
        motion.frame = window.requestAnimationFrame(step);
      };
      canvasZoomMotionRef.current = {
        frame: window.requestAnimationFrame(step),
        time: performance.now() - 16,
        target,
        x,
        y,
      };
    },
    [applyCanvasView, canvasRef, setCanvasTransformAnimation],
  );

  const changeCanvasZoom = useCallback(
    (direction: -1 | 1) => {
      updateCanvasZoom(
        Math.round(
          (canvasZoomRef.current + direction * CANVAS_ZOOM_STEP) * 100,
        ) / 100,
      );
    },
    [updateCanvasZoom],
  );

  const getCanvasContentBounds = useCallback(() => {
    const canvasWorld = canvasWorldRef.current;
    if (!canvasWorld) return null;

    const itemElements = canvasWorld.querySelectorAll<HTMLElement>(
      "[data-canvas-shape-id], [data-canvas-image-id]",
    );
    const itemBounds = Array.from(itemElements, (element) =>
      element.getBoundingClientRect(),
    ).filter((bounds) => bounds.width > 0 && bounds.height > 0);
    if (itemBounds.length === 0) return null;

    const left = Math.min(...itemBounds.map((bounds) => bounds.left));
    const top = Math.min(...itemBounds.map((bounds) => bounds.top));
    const right = Math.max(...itemBounds.map((bounds) => bounds.right));
    const bottom = Math.max(...itemBounds.map((bounds) => bounds.bottom));
    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
    };
  }, [canvasWorldRef]);

  const centerCanvasContent = useCallback(() => {
    const canvas = canvasRef.current;
    const bounds = getCanvasContentBounds();
    if (!canvas || !bounds) return;

    const canvasBounds = canvas.getBoundingClientRect();
    const canvasCenterX = canvasBounds.left + canvasBounds.width / 2;
    const canvasCenterY = canvasBounds.top + canvasBounds.height / 2;
    const contentCenterX = (bounds.left + bounds.right) / 2;
    const contentCenterY = (bounds.top + bounds.bottom) / 2;

    setCanvasPan(
      canvasPanRef.current.x + canvasCenterX - contentCenterX,
      canvasPanRef.current.y + canvasCenterY - contentCenterY,
      true,
    );
  }, [canvasRef, getCanvasContentBounds, setCanvasPan]);

  const fitCanvasBounds = useCallback(
    (bounds: { left: number; top: number; right: number; bottom: number; width: number; height: number }) => {
      const canvas = canvasRef.current;
      if (!canvas || bounds.width <= 0 || bounds.height <= 0) return;

      const canvasBounds = canvas.getBoundingClientRect();
      const padding = 64;
      const availableWidth = Math.max(1, canvasBounds.width - padding * 2);
      const availableHeight = Math.max(1, canvasBounds.height - padding * 2);
      const currentZoom = canvasZoomRef.current;
      const zoomFactor = Math.min(
        availableWidth / bounds.width,
        availableHeight / bounds.height,
      );
      const nextZoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(MIN_CANVAS_ZOOM, currentZoom * zoomFactor),
      );
      const canvasCenterX = canvasBounds.left + canvasBounds.width / 2;
      const canvasCenterY = canvasBounds.top + canvasBounds.height / 2;
      const contentCenterX = (bounds.left + bounds.right) / 2;
      const contentCenterY = (bounds.top + bounds.bottom) / 2;
      const contentWorldCenterX =
        (contentCenterX - canvasCenterX - canvasPanRef.current.x) / currentZoom;
      const contentWorldCenterY =
        (contentCenterY - canvasCenterY - canvasPanRef.current.y) / currentZoom;

      setCanvasView(
        -contentWorldCenterX * nextZoom,
        -contentWorldCenterY * nextZoom,
        nextZoom,
        true,
      );
    },
    [canvasPanRef, canvasRef, canvasZoomRef, setCanvasView],
  );

  const fitCanvasContent = useCallback(() => {
    const bounds = getCanvasContentBounds();
    if (!bounds) return;
    fitCanvasBounds(bounds);
  }, [fitCanvasBounds, getCanvasContentBounds]);

  const fitCanvasItems = useCallback(
    (keys: readonly string[]) => {
      const canvasWorld = canvasWorldRef.current;
      if (!canvasWorld || keys.length === 0) return;
      const itemBounds = keys.flatMap((key) => {
        const separator = key.indexOf(":");
        if (separator < 0) return [];
        const kind = key.slice(0, separator);
        const id = key.slice(separator + 1);
        const selector =
          kind === "image"
            ? `[data-canvas-image-id="${CSS.escape(id)}"]`
            : `[data-canvas-shape-id="${CSS.escape(id)}"]`;
        const element = canvasWorld.querySelector<HTMLElement>(selector);
        if (!element) return [];
        const bounds = element.getBoundingClientRect();
        return bounds.width > 0 && bounds.height > 0 ? [bounds] : [];
      });
      if (itemBounds.length === 0) return;
      const left = Math.min(...itemBounds.map((bounds) => bounds.left));
      const top = Math.min(...itemBounds.map((bounds) => bounds.top));
      const right = Math.max(...itemBounds.map((bounds) => bounds.right));
      const bottom = Math.max(...itemBounds.map((bounds) => bounds.bottom));
      fitCanvasBounds({
        left,
        top,
        right,
        bottom,
        width: right - left,
        height: bottom - top,
      });
    },
    [canvasWorldRef, fitCanvasBounds],
  );

  function snapCanvasPosition(x: number, y: number) {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!snapToGrid || !bounds) return { x, y };

    const gridOffsetX = bounds.width / (2 * canvasZoomRef.current);
    const gridOffsetY = bounds.height / (2 * canvasZoomRef.current);
    return {
      x:
        Math.round((x + gridOffsetX) / CANVAS_GRID_SIZE) * CANVAS_GRID_SIZE -
        gridOffsetX,
      y:
        Math.round((y + gridOffsetY) / CANVAS_GRID_SIZE) * CANVAS_GRID_SIZE -
        gridOffsetY,
    };
  }

  function getCanvasPosition(clientX: number, clientY: number) {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return null;

    return snapCanvasPosition(
      (clientX - bounds.left - bounds.width / 2 - canvasPanRef.current.x) /
        canvasZoomRef.current,
      (clientY - bounds.top - bounds.height / 2 - canvasPanRef.current.y) /
        canvasZoomRef.current,
    );
  }

  function getCanvasCenterPosition() {
    if (!canvasRef.current) return null;

    return snapCanvasPosition(
      -canvasPanRef.current.x / canvasZoomRef.current,
      -canvasPanRef.current.y / canvasZoomRef.current,
    );
  }

  useLayoutEffect(() => {
    const canvasWorld = canvasWorldRef.current;
    // The ref can be ahead of the rendered zoom while a pinch is easing.
    const zoom = canvasZoomRef.current;
    updateCanvasRulerTransform(
      canvasPanRef.current.x,
      canvasPanRef.current.y,
      zoom,
    );
    if (!canvasWorld) return;

    canvasWorld.style.transform = `translate3d(${canvasPanRef.current.x}px, ${canvasPanRef.current.y}px, 0) scale(${zoom})`;
  }, [canvasWorldRef, canvasZoom]);

  useEffect(
    () => () => {
      if (!canvasZoomMotionRef.current) return;
      window.cancelAnimationFrame(canvasZoomMotionRef.current.frame);
      canvasZoomMotionRef.current = null;
    },
    [],
  );

  useEffect(() => {
    updateCanvasRulerTransform(
      canvasPanRef.current.x,
      canvasPanRef.current.y,
      canvasZoomRef.current,
    );
  }, [projectId]);

  return {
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
  };
}
