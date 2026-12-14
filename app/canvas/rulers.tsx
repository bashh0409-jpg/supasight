"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";

const RULER_FRAME_INSET = 0;
const RULER_FRAME_WIDTH = 10;
const RULER_FRAME_RADIUS = 10;
const RULER_TICK_MARGIN = RULER_FRAME_INSET + RULER_FRAME_RADIUS;
const RULER_LABEL_MARGIN = RULER_TICK_MARGIN + 8;
const RULER_LABEL_OFFSET =
  RULER_FRAME_INSET + RULER_FRAME_WIDTH - 2;
const RULER_BASE_INTERVAL = 2;
const RULER_SUBDIVISIONS = 8;
const RULER_MIN_TICK_SPACING = 60;
const RULER_HOVER_BAND = RULER_LABEL_OFFSET + 8;
const RULER_HOVER_RADIUS = 56;
const RULER_TOOLTIP_OFFSET = RULER_HOVER_BAND + 0;

type CanvasRulerTransform = {
  panX: number;
  panY: number;
  zoom: number;
};

type CanvasRulerTick = {
  position: number;
  value: number;
  isMajor: boolean;
  isMidpoint: boolean;
  hasLabel: boolean;
};

type HoveredCanvasRuler = {
  axis: "horizontal" | "vertical";
  edge: "start" | "end";
  position: number;
  coordinate: number;
};

const initialTransform: CanvasRulerTransform = {
  panX: 0,
  panY: 0,
  zoom: 1,
};
let canvasRulerTransform = initialTransform;
let canvasRulerTransformTarget = initialTransform;
let canvasRulerAnimationFrame: number | null = null;
const canvasRulerSubscribers = new Set<() => void>();

function getCanvasRulerTransformSnapshot() {
  return canvasRulerTransform;
}

function getCanvasRulerTransformServerSnapshot() {
  return initialTransform;
}

function subscribeToCanvasRulerTransform(listener: () => void) {
  canvasRulerSubscribers.add(listener);
  return () => {
    canvasRulerSubscribers.delete(listener);
  };
}

export function updateCanvasRulerTransform(
  panX: number,
  panY: number,
  zoom: number,
  animate = false,
) {
  const target = { panX, panY, zoom };
  if (
    canvasRulerTransformTarget.panX === panX &&
    canvasRulerTransformTarget.panY === panY &&
    canvasRulerTransformTarget.zoom === zoom
  ) {
    return;
  }

  if (canvasRulerAnimationFrame !== null) {
    window.cancelAnimationFrame(canvasRulerAnimationFrame);
    canvasRulerAnimationFrame = null;
  }

  canvasRulerTransformTarget = target;
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!animate || typeof window === "undefined" || prefersReducedMotion) {
    canvasRulerTransform = target;
    canvasRulerSubscribers.forEach((listener) => listener());
    return;
  }

  const start = canvasRulerTransform;
  const startTime = window.performance.now();
  const duration = 320;
  const animateFrame = (time: number) => {
    const progress = Math.min(1, (time - startTime) / duration);
    const easedProgress = 1 - (1 - progress) ** 3;
    canvasRulerTransform = {
      panX: start.panX + (target.panX - start.panX) * easedProgress,
      panY: start.panY + (target.panY - start.panY) * easedProgress,
      zoom: start.zoom + (target.zoom - start.zoom) * easedProgress,
    };
    canvasRulerSubscribers.forEach((listener) => listener());

    if (progress < 1) {
      canvasRulerAnimationFrame = window.requestAnimationFrame(animateFrame);
    } else {
      canvasRulerAnimationFrame = null;
    }
  };
  canvasRulerAnimationFrame = window.requestAnimationFrame(animateFrame);
}

function getCanvasRulerTicks(
  length: number,
  panOffset: number,
  zoom: number,
): CanvasRulerTick[] {
  if (length <= RULER_TICK_MARGIN * 2) return [];

  const scale = Math.max(zoom, 0.01);
  let interval = RULER_BASE_INTERVAL;
  while (interval * scale < RULER_MIN_TICK_SPACING) interval *= 2;

  const center = length / 2;
  const start = (-center - panOffset) / scale;
  const end = (center - panOffset) / scale;
  const firstMajorTick = Math.floor(start / interval) * interval;
  const ticks: CanvasRulerTick[] = [];

  for (
    let majorTick = firstMajorTick;
    majorTick <= end + interval;
    majorTick += interval
  ) {
    for (
      let subdivision = 0;
      subdivision < RULER_SUBDIVISIONS;
      subdivision += 1
    ) {
      const value =
        majorTick + (interval * subdivision) / RULER_SUBDIVISIONS;
      if (value < start || value > end) continue;

      const position = center + panOffset + value * scale;
      if (
        position < RULER_FRAME_INSET ||
        position > length - RULER_FRAME_INSET
      ) {
        continue;
      }

      ticks.push({
        position,
        value,
        isMajor: subdivision === 0,
        isMidpoint: subdivision === RULER_SUBDIVISIONS / 2,
        hasLabel:
          subdivision === 0 &&
          position >= RULER_LABEL_MARGIN &&
          position <= length - RULER_LABEL_MARGIN,
      });
    }
  }

  return ticks;
}

function RulerMark({
  tick,
  axis,
  edge,
  width,
  height,
  hoverPosition,
  labelsVisible,
}: {
  tick: CanvasRulerTick;
  axis: "horizontal" | "vertical";
  edge: "start" | "end";
  width: number;
  height: number;
  hoverPosition: number | null;
  labelsVisible: boolean;
}) {
  const baseTickLength = tick.isMajor ? 8 : tick.isMidpoint ? 6 : 4;
  const hoverDistance =
    typeof hoverPosition === "number" && Number.isFinite(hoverPosition)
      ? Math.abs(tick.position - hoverPosition)
      : Infinity;
  const hoverProgress = Math.max(
    0,
    1 - hoverDistance / RULER_HOVER_RADIUS,
  );
const hoverGrowth =
  ((1 + Math.cos(Math.PI * (1 - hoverProgress))) / 2) *
  (tick.isMajor ? 12 : tick.isMidpoint ? 10 : 8);
  const tickLength = baseTickLength + hoverGrowth;
  let x1: number;
  let x2: number;
  let y1: number;
  let y2: number;
  let labelX: number;
  let labelY: number;
  let labelTransform: string | undefined;
  let tickPath: string;

  if (axis === "horizontal") {
    labelX = tick.position;
    const isLeftCorner = tick.position < RULER_TICK_MARGIN;
    const isRightCorner =
      tick.position > width - RULER_TICK_MARGIN;
    if (isLeftCorner || isRightCorner) {
      const directionX = isLeftCorner ? -1 : 1;
      const directionY = edge === "start" ? -1 : 1;
      const centerX = isLeftCorner
        ? RULER_TICK_MARGIN
        : width - RULER_TICK_MARGIN;
      const centerY =
        edge === "start"
          ? RULER_TICK_MARGIN
          : height - RULER_TICK_MARGIN;
      const distance = isLeftCorner
        ? centerX - tick.position
        : tick.position - centerX;
      const angle = Math.asin(
        Math.min(1, Math.max(0, distance / RULER_FRAME_RADIUS)),
      );
      x1 =
        centerX +
        directionX * RULER_FRAME_RADIUS * Math.sin(angle);
      y1 =
        centerY +
        directionY * RULER_FRAME_RADIUS * Math.cos(angle);
      x2 = x1 - directionX * tickLength * Math.sin(angle);
      y2 = y1 - directionY * tickLength * Math.cos(angle);
      labelY =
        edge === "start"
          ? RULER_LABEL_OFFSET
          : height - RULER_LABEL_OFFSET;
    } else {
      x1 = tick.position;
      x2 = tick.position;
      if (edge === "start") {
        y1 = RULER_FRAME_INSET;
        y2 = y1 + tickLength;
        labelY = RULER_LABEL_OFFSET;
      } else {
        y1 = height - RULER_FRAME_INSET;
        y2 = y1 - tickLength;
        labelY = height - RULER_LABEL_OFFSET;
      }
    }
    tickPath = `M ${x1} ${y1} L ${x2} ${y2}`;
  } else {
    y1 = tick.position;
    y2 = tick.position;
    labelY = tick.position;
    if (edge === "start") {
      x1 = RULER_FRAME_INSET;
      x2 = x1 + tickLength;
      labelX = RULER_LABEL_OFFSET;
    } else {
      x1 = width - RULER_FRAME_INSET;
      x2 = x1 - tickLength;
      labelX = width - RULER_LABEL_OFFSET;
    }
    labelTransform = `rotate(-90 ${labelX} ${labelY})`;
    tickPath = `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  return (
    <g>
      <path
        d={tickPath}
        fill="none"
        strokeLinecap="round"
        className="stroke-zinc-400/50 dark:stroke-zinc-600"
        strokeWidth={
          (tick.isMajor ? 1.2 : tick.isMidpoint ? 1.2 : 1.2) + hoverProgress * 0.8
        }
      />
      {labelsVisible && tick.hasLabel && (
        <text
          x={labelX}
          y={labelY}
          transform={labelTransform}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={8}
          className="fill-zinc-500 mute font-bold dark:fill-zinc-400"
        >
          {Math.round(tick.value)}
        </text>
      )}
    </g>
  );
}

export function CanvasRulers({
  visible = true,
  labelsVisible = true,
}: {
  visible?: boolean;
  labelsVisible?: boolean;
}) {
  const rulerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hoveredRuler, setHoveredRuler] =
    useState<HoveredCanvasRuler | null>(null);
  const subscribe = useCallback(
    (listener: () => void) =>
      visible ? subscribeToCanvasRulerTransform(listener) : () => {},
    [visible],
  );
  const transform = useSyncExternalStore(
    subscribe,
    getCanvasRulerTransformSnapshot,
    getCanvasRulerTransformServerSnapshot,
  );

  function handleRulerPointerMove(
    event: ReactPointerEvent<SVGSVGElement>,
  ) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const candidates: Array<
      Omit<HoveredCanvasRuler, "coordinate"> & { distance: number }
    > = [
      { axis: "horizontal", edge: "start", distance: y, position: x },
      {
        axis: "horizontal",
        edge: "end",
        distance: size.height - y,
        position: x,
      },
      { axis: "vertical", edge: "start", distance: x, position: y },
      {
        axis: "vertical",
        edge: "end",
        distance: size.width - x,
        position: y,
      },
    ];
    const nearest = candidates.reduce((closest, candidate) =>
      candidate.distance < closest.distance ? candidate : closest,
    );
    if (nearest.distance > RULER_HOVER_BAND) {
      setHoveredRuler(null);
      return;
    }

    const axisLength =
      nearest.axis === "horizontal" ? size.width : size.height;
    const panOffset =
      nearest.axis === "horizontal" ? transform.panX : transform.panY;
    const coordinate =
      (nearest.position - axisLength / 2 - panOffset) /
      Math.max(transform.zoom, 0.01);
    setHoveredRuler({ ...nearest, coordinate });
  }

  useEffect(() => {
    const ruler = rulerRef.current;
    if (!ruler) return;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    });
    observer.observe(ruler);
    return () => observer.disconnect();
  }, []);

  const horizontalTicks = getCanvasRulerTicks(
    size.width,
    transform.panX,
    transform.zoom,
  );
  const verticalTicks = getCanvasRulerTicks(
    size.height,
    transform.panY,
    transform.zoom,
  ).filter(
    (tick) =>
      tick.position >= RULER_TICK_MARGIN &&
      tick.position <= size.height - RULER_TICK_MARGIN,
  );
  const framePath =
    size.width > RULER_TICK_MARGIN * 2 &&
    size.height > RULER_TICK_MARGIN * 2
      ? `M ${RULER_TICK_MARGIN} ${RULER_FRAME_INSET} H ${size.width - RULER_TICK_MARGIN} A ${RULER_FRAME_RADIUS} ${RULER_FRAME_RADIUS} 0 0 1 ${size.width - RULER_FRAME_INSET} ${RULER_TICK_MARGIN} V ${size.height - RULER_TICK_MARGIN} A ${RULER_FRAME_RADIUS} ${RULER_FRAME_RADIUS} 0 0 1 ${size.width - RULER_TICK_MARGIN} ${size.height - RULER_FRAME_INSET} H ${RULER_TICK_MARGIN} A ${RULER_FRAME_RADIUS} ${RULER_FRAME_RADIUS} 0 0 1 ${RULER_FRAME_INSET} ${size.height - RULER_TICK_MARGIN} V ${RULER_TICK_MARGIN} A ${RULER_FRAME_RADIUS} ${RULER_FRAME_RADIUS} 0 0 1 ${RULER_TICK_MARGIN} ${RULER_FRAME_INSET}`
      : null;
  const tooltipAxisLength = hoveredRuler
    ? hoveredRuler.axis === "horizontal"
      ? size.width
      : size.height
    : 0;
  const tooltipEdgeMargin = Math.min(32, tooltipAxisLength / 2);
  const tooltipPosition = hoveredRuler
    ? Math.min(
        Math.max(hoveredRuler.position, tooltipEdgeMargin),
        tooltipAxisLength - tooltipEdgeMargin,
      )
    : 0;
  const tooltipStyle: CSSProperties | null = hoveredRuler
    ? hoveredRuler.axis === "horizontal"
      ? {
          left: tooltipPosition,
          top:
            hoveredRuler.edge === "start"
              ? RULER_TOOLTIP_OFFSET
              : size.height - RULER_TOOLTIP_OFFSET,
          transform:
            hoveredRuler.edge === "start"
              ? "translate(-50%, 0)"
              : "translate(-50%, -100%)",
        }
      : {
          left:
            hoveredRuler.edge === "start"
              ? RULER_TOOLTIP_OFFSET
              : size.width - RULER_TOOLTIP_OFFSET,
          top: tooltipPosition,
          transform:
            hoveredRuler.edge === "start"
              ? "translate(0, -50%)"
              : "translate(-100%, -50%)",
        }
    : null;
  const tooltipLeaderPath: string | null = hoveredRuler
    ? hoveredRuler.axis === "horizontal"
      ? hoveredRuler.edge === "start"
        ? `M ${tooltipPosition} ${RULER_FRAME_INSET} L ${tooltipPosition} ${RULER_TOOLTIP_OFFSET}`
        : `M ${tooltipPosition} ${size.height - RULER_FRAME_INSET} L ${tooltipPosition} ${size.height - RULER_TOOLTIP_OFFSET}`
      : hoveredRuler.edge === "start"
        ? `M ${RULER_FRAME_INSET} ${tooltipPosition} L ${RULER_TOOLTIP_OFFSET} ${tooltipPosition}`
        : `M ${size.width - RULER_FRAME_INSET} ${tooltipPosition} L ${size.width - RULER_TOOLTIP_OFFSET} ${tooltipPosition}`
    : null;
  const getHoverPosition = (
    axis: HoveredCanvasRuler["axis"],
    edge: HoveredCanvasRuler["edge"],
  ) =>
    visible && hoveredRuler?.axis === axis && hoveredRuler.edge === edge
      ? hoveredRuler.position
      : null;
  return (
    <div
      ref={rulerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-30 origin-center select-none transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none ${
        visible ? "scale-100 opacity-100" : "scale-[0.985] opacity-0"
      }`}
    >

      {size.width > 0 && size.height > 0 && (
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full cursor-pointer"
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          onPointerMove={handleRulerPointerMove}
          onPointerLeave={() => setHoveredRuler(null)}
        >
          <g aria-hidden="true">
            <rect
              x={0}
              y={0}
              width={size.width}
              height={RULER_HOVER_BAND}
              fill="transparent"
              pointerEvents={visible ? "all" : "none"}
              className="cursor-pointer"
            />
            <rect
              x={0}
              y={size.height - RULER_HOVER_BAND}
              width={size.width}
              height={RULER_HOVER_BAND}
              fill="transparent"
              pointerEvents={visible ? "all" : "none"}
              className="cursor-pointer"
            />
            <rect
              x={0}
              y={0}
              width={RULER_HOVER_BAND}
              height={size.height}
              fill="transparent"
              pointerEvents={visible ? "all" : "none"}
              className="cursor-pointer"
            />
            <rect
              x={size.width - RULER_HOVER_BAND}
              y={0}
              width={RULER_HOVER_BAND}
              height={size.height}
              fill="transparent"
              pointerEvents={visible ? "all" : "none"}
              className="cursor-pointer"
            />
          </g>
          {framePath && (
            <path
              d={framePath}
              fill="none"
              className="stroke-zinc-300/60 dark:stroke-zinc-700/60"
              strokeWidth={0}
            />
          )}
          {horizontalTicks.map((tick) => (
            <RulerMark
              key={`top-${tick.value}`}
              tick={tick}
              axis="horizontal"
              edge="start"
              width={size.width}
              height={size.height}
              hoverPosition={getHoverPosition("horizontal", "start")}
              labelsVisible={labelsVisible}
            />
          ))}
          {horizontalTicks.map((tick) => (
            <RulerMark
              key={`bottom-${tick.value}`}
              tick={tick}
              axis="horizontal"
              edge="end"
              width={size.width}
              height={size.height}
              hoverPosition={getHoverPosition("horizontal", "end")}
              labelsVisible={labelsVisible}
            />
          ))}
          {verticalTicks.map((tick) => (
            <RulerMark
              key={`left-${tick.value}`}
              tick={tick}
              axis="vertical"
              edge="start"
              width={size.width}
              height={size.height}
              hoverPosition={getHoverPosition("vertical", "start")}
              labelsVisible={labelsVisible}
            />
          ))}
          {verticalTicks.map((tick) => (
            <RulerMark
              key={`right-${tick.value}`}
              tick={tick}
              axis="vertical"
              edge="end"
              width={size.width}
              height={size.height}
              hoverPosition={getHoverPosition("vertical", "end")}
              labelsVisible={labelsVisible}
            />
          ))}
          {labelsVisible && tooltipLeaderPath && (
            <path
              d={tooltipLeaderPath}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-zinc-950 dark:stroke-white"
              strokeWidth={2}
            />
          )}
        </svg>
      )}
      {labelsVisible && hoveredRuler && tooltipStyle && (
        <div
          className="pointer-events-none absolute z-10 rounded-full bg-zinc-950 px-2 min-w-[40px] flex items-center justify-center py-1 text-[10px] font-bold leading-none text-white shadow-lg"
          style={tooltipStyle}
        >
          <span className="relative">
            {hoveredRuler.axis === "horizontal" ? "" : ""}
            {Math.round(hoveredRuler.coordinate)}
          </span>
        </div>
      )}
    </div>
  );
}
