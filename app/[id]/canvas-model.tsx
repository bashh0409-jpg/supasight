"use client";

import { Lasso } from "lucide-react";
import type { CanvasLassoTarget } from "@/lib/canvas-lasso";

import {
  canvasLocalToWorld,
  canvasWorldToLocal,
  normalizeCanvasLayerTransform,
  withCanvasLayerTransform,
  type CanvasLayerTransform,
  type CanvasLayoutLayer,
} from "@/lib/canvas-layout";
import {
  normalizeCanvasAutoLayoutItem,
  withCanvasAutoLayoutItem,
  type CanvasAutoLayoutItem,
} from "@/lib/canvas-auto-layout";
import {
  normalizeCanvasShapeRecords,
  type CanvasTextShape,
} from "./canvas-text";
import type { CanvasClipboard } from "./canvas-clipboard";
import {
  getCanvasAppearanceItem,
  normalizeCanvasColor,
  withCanvasAppearance,
  type CanvasAppearanceItem,
} from "@/lib/canvas-appearance";
import {
  normalizeCanvasDrawing,
  normalizeCanvasNote,
  type CanvasDrawingShape,
  type CanvasNoteShape,
  type CanvasPoint,
} from "@/lib/canvas-drawing";
import { normalizeCanvasNoteTypography } from "./canvas-note";

export {
  DEFAULT_CANVAS_TEXT_FONT_SIZE,
  DEFAULT_CANVAS_TEXT_HEIGHT,
  DEFAULT_CANVAS_TEXT_WIDTH,
  MAX_CANVAS_TEXT_LENGTH,
  MIN_CANVAS_TEXT_HEIGHT,
  getCanvasTextTitle,
  normalizeCanvasTextShape,
  type CanvasTextShape,
} from "./canvas-text";

export const iconClass = "stroke-[1.5]  text-white";

export const tools = [
  {
    label: "Select",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M9 3.5V2M5.06066 5.06066L4 4M5.06066 13L4 14.0607M13 5.06066L14.0607 4M3.5 9H2M15.8645 16.1896L13.3727 20.817C13.0881 21.3457 12.9457 21.61 12.7745 21.6769C12.6259 21.7349 12.4585 21.7185 12.324 21.6328C12.1689 21.534 12.0806 21.2471 11.9038 20.6733L8.44519 9.44525C8.3008 8.97651 8.2286 8.74213 8.28669 8.58383C8.33729 8.44595 8.44595 8.33729 8.58383 8.2867C8.74213 8.22861 8.9765 8.3008 9.44525 8.44519L20.6732 11.9038C21.247 12.0806 21.5339 12.169 21.6327 12.324C21.7185 12.4586 21.7348 12.6259 21.6768 12.7745C21.61 12.9458 21.3456 13.0881 20.817 13.3728L16.1896 15.8645C16.111 15.9068 16.0717 15.9279 16.0374 15.9551C16.0068 15.9792 15.9792 16.0068 15.9551 16.0374C15.9279 16.0717 15.9068 16.111 15.8645 16.1896Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Lasso",
    icon: <Lasso width="70%" height="70%" strokeWidth={2} />,
  },
  {
    label: "Image",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4.27209 20.7279L10.8686 14.1314C11.2646 13.7354 11.4627 13.5373 11.691 13.4632C11.8918 13.3979 12.1082 13.3979 12.309 13.4632C12.5373 13.5373 12.7354 13.7354 13.1314 14.1314L19.6839 20.6839M14 15L16.8686 12.1314C17.2646 11.7354 17.4627 11.5373 17.691 11.4632C17.8918 11.3979 18.1082 11.3979 18.309 11.4632C18.5373 11.5373 18.7354 11.7354 19.1314 12.1314L22 15M10 9C10 10.1046 9.10457 11 8 11C6.89543 11 6 10.1046 6 9C6 7.89543 6.89543 7 8 7C9.10457 7 10 7.89543 10 9ZM6.8 21H17.2C18.8802 21 19.7202 21 20.362 20.673C20.9265 20.3854 21.3854 19.9265 21.673 19.362C22 18.7202 22 17.8802 22 16.2V7.8C22 6.11984 22 5.27976 21.673 4.63803C21.3854 4.07354 20.9265 3.6146 20.362 3.32698C19.7202 3 18.8802 3 17.2 3H6.8C5.11984 3 4.27976 3 3.63803 3.32698C3.07354 3.6146 2.6146 4.07354 2.32698 4.63803C2 5.27976 2 6.11984 2 7.8V16.2C2 17.8802 2 18.7202 2.32698 19.362C2.6146 19.9265 3.07354 20.3854 3.63803 20.673C4.27976 21 5.11984 21 6.8 21Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Link",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
        <path d="M2 12h20" />
      </svg>
    ),
  },
  {
    label: "Text",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4 7C4 6.06812 4 5.60218 4.15224 5.23463C4.35523 4.74458 4.74458 4.35523 5.23463 4.15224C5.60218 4 6.06812 4 7 4H17C17.9319 4 18.3978 4 18.7654 4.15224C19.2554 4.35523 19.6448 4.74458 19.8478 5.23463C20 5.60218 20 6.06812 20 7M9 20H15M12 4V20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Draw",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M18 2L22 6M2 22L3.2764 17.3199C3.35968 17.0145 3.40131 16.8619 3.46523 16.7195C3.52199 16.5931 3.59172 16.4729 3.67332 16.3609C3.76521 16.2348 3.87711 16.1229 4.1009 15.8991L14.4343 5.56569C14.6323 5.36768 14.7313 5.26867 14.8455 5.23158C14.9459 5.19895 15.0541 5.19895 15.1545 5.23158C15.2687 5.26867 15.3677 5.36768 15.5657 5.56569L18.4343 8.43431C18.6323 8.63232 18.7313 8.73133 18.7684 8.84549C18.8011 8.94591 18.8011 9.05409 18.7684 9.15451C18.7313 9.26867 18.6323 9.36768 18.4343 9.56569L8.1009 19.8991C7.87711 20.1229 7.76521 20.2348 7.63908 20.3267C7.52709 20.4083 7.40692 20.478 7.28052 20.5348C7.13815 20.5987 6.98548 20.6403 6.68014 20.7236L2 22Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Erase",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M17.9995 13L10.9995 6.00004M20.9995 21H7.99955M10.9368 20.0628L19.6054 11.3941C20.7935 10.2061 21.3875 9.61207 21.6101 8.92709C21.8058 8.32456 21.8058 7.67551 21.6101 7.07298C21.3875 6.388 20.7935 5.79397 19.6054 4.60592L19.3937 4.39415C18.2056 3.2061 17.6116 2.61207 16.9266 2.38951C16.3241 2.19373 15.675 2.19373 15.0725 2.38951C14.3875 2.61207 13.7935 3.2061 12.6054 4.39415L4.39366 12.6059C3.20561 13.794 2.61158 14.388 2.38902 15.073C2.19324 15.6755 2.19324 16.3246 2.38902 16.9271C2.61158 17.6121 3.20561 18.2061 4.39366 19.3941L5.06229 20.0628C5.40819 20.4087 5.58114 20.5816 5.78298 20.7053C5.96192 20.815 6.15701 20.8958 6.36108 20.9448C6.59126 21 6.83585 21 7.32503 21H8.67406C9.16324 21 9.40784 21 9.63801 20.9448C9.84208 20.8958 10.0372 20.815 10.2161 20.7053C10.418 20.5816 10.5909 20.4087 10.9368 20.0628Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Shape",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3 7.8C3 6.11984 3 5.27976 3.32698 4.63803C3.6146 4.07354 4.07354 3.6146 4.63803 3.32698C5.27976 3 6.11984 3 7.8 3H16.2C17.8802 3 18.7202 3 19.362 3.32698C19.9265 3.6146 20.3854 4.07354 20.673 4.63803C21 5.27976 21 6.11984 21 7.8V16.2C21 17.8802 21 18.7202 20.673 19.362C20.3854 19.9265 19.9265 20.3854 19.362 20.673C18.7202 21 17.8802 21 16.2 21H7.8C6.11984 21 5.27976 21 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3 18.7202 3 17.8802 3 16.2V7.8Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Note",
    icon: (
      <svg
        width="70%"
        height="70%"
        className="rotate-90"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M13 3.5V6.2C13 7.88016 13 8.72024 13.327 9.36197C13.6146 9.92646 14.0735 10.3854 14.638 10.673C15.2798 11 16.1198 11 17.8 11H20.5M21 12.9882V16.2C21 17.8802 21 18.7202 20.673 19.362C20.3854 19.9265 19.9265 20.3854 19.362 20.673C18.7202 21 17.8802 21 16.2 21H7.8C6.11984 21 5.27976 21 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3 18.7202 3 17.8802 3 16.2V7.8C3 6.11984 3 5.27976 3.32698 4.63803C3.6146 4.07354 4.07354 3.6146 4.63803 3.32698C5.27976 3 6.11984 3 7.8 3H11.0118C11.7455 3 12.1124 3 12.4577 3.08289C12.7638 3.15638 13.0564 3.27759 13.3249 3.44208C13.6276 3.6276 13.887 3.88703 14.4059 4.40589L19.5941 9.59411C20.113 10.113 20.3724 10.3724 20.5579 10.6751C20.7224 10.9436 20.8436 11.2362 20.9171 11.5423C21 11.8876 21 12.2545 21 12.9882Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },

  {
    label: "Command",
    icon: (
      <svg
        width="70%"
        height="70%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M9 9V6C9 4.34315 7.65685 3 6 3C4.34315 3 3 4.34315 3 6C3 7.65685 4.34315 9 6 9H9ZM9 9V15M9 9H15M9 15V18C9 19.6569 7.65685 21 6 21C4.34315 21 3 19.6569 3 18C3 16.3431 4.34315 15 6 15H9ZM9 15H15M15 15H18C19.6569 15 21 16.3431 21 18C21 19.6569 19.6569 21 18 21C16.3431 21 15 19.6569 15 18V15ZM15 15V9M15 9V6C15 4.34315 16.3431 3 18 3C19.6569 3 21 4.34315 21 6C21 7.65685 19.6569 9 18 9H15Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

export const shapes = [
  {
    label: "Triangle",
    shortcut: "T",
    icon: (
      <svg
        width="80%"
        height="80%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M2.39019 18.0983L10.6151 3.89171C11.0696 3.10655 11.2969 2.71396 11.5935 2.58211C11.8521 2.4671 12.1474 2.4671 12.4061 2.58211C12.7026 2.71396 12.9299 3.10654 13.3844 3.89171L21.6093 18.0983C22.0655 18.8863 22.2936 19.2803 22.2599 19.6037C22.2305 19.8857 22.0827 20.142 21.8534 20.3088C21.5904 20.5 21.1352 20.5 20.2246 20.5H3.77487C2.86435 20.5 2.40908 20.5 2.14613 20.3088C1.91677 20.142 1.769 19.8857 1.73959 19.6037C1.70588 19.2803 1.93398 18.8863 2.39019 18.0983Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Square",
    shortcut: "R",
    icon: (
      <svg
        width="80%"
        height="80%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M3 7.8C3 6.11984 3 5.27976 3.32698 4.63803C3.6146 4.07354 4.07354 3.6146 4.63803 3.32698C5.27976 3 6.11984 3 7.8 3H16.2C17.8802 3 18.7202 3 19.362 3.32698C19.9265 3.6146 20.3854 4.07354 20.673 4.63803C21 5.27976 21 6.11984 21 7.8V16.2C21 17.8802 21 18.7202 20.673 19.362C20.3854 19.9265 19.9265 20.3854 19.362 20.673C18.7202 21 17.8802 21 16.2 21H7.8C6.11984 21 5.27976 21 4.63803 20.673C4.07354 20.3854 3.6146 19.9265 3.32698 19.362C3 18.7202 3 17.8802 3 16.2V7.8Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },

  {
    label: "Circle",
    shortcut: "O",
    icon: (
      <svg
        width="80%"
        height="80%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    label: "Line",
    shortcut: "L",
    icon: (
      <svg
        width="100%"
        height="90%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M5 12H19"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
] as const;

export type CanvasShapeKind = (typeof shapes)[number]["label"];

export type CanvasLayerLock = { locked?: boolean; hidden?: boolean };

export function normalizeCanvasLayerLock(value: unknown): CanvasLayerLock {
  if (typeof value !== "object" || value === null) return {};
  const source = value as CanvasLayerLock;
  return {
    ...(source.locked === true ? { locked: true } : {}),
    ...(source.hidden === true ? { hidden: true } : {}),
  };
}

export function hasCanvasLayerLockChanged(left: CanvasLayerLock, right: CanvasLayerLock) {
  return Boolean(left.locked) !== Boolean(right.locked) || Boolean(left.hidden) !== Boolean(right.hidden);
}

export const DEFAULT_CANVAS_SHAPE_SIZE = 120;

export type CanvasShape = CanvasLayerTransform & CanvasAutoLayoutItem & CanvasLayerLock & CanvasAppearanceItem & (
  | {
      id: number;
      kind: CanvasShapeKind;
      width: number;
      height: number;
      fill?: string;
      aspectLocked?: boolean;
      x: number;
      y: number;
    }
  | {
      id: number;
      kind: "Frame";
      name: string;
      width: number;
      height: number;
      fill?: string;
      aspectLocked?: boolean;
      children?: string[];
      x: number;
      y: number;
    }
  | {
      id: number;
      kind: "Link";
      x: number;
      y: number;
      url: string;
    }
  | CanvasTextShape
  | CanvasDrawingShape
  | CanvasNoteShape
);

export type CanvasBasicShape = Extract<CanvasShape, { kind: CanvasShapeKind }>;

export function isCanvasBasicShape(shape: CanvasShape): shape is CanvasBasicShape {
  return shapes.some(({ label }) => label === shape.kind);
}

export type CanvasImage = CanvasLayerTransform & CanvasAutoLayoutItem & CanvasLayerLock & CanvasAppearanceItem & {
  id: string;
  storageProvider: "supabase" | "r2";
  storagePath: string | null;
  sourceUrl: string | null;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  createdAt: string;
  x: number;
  y: number;
  width: number | null;
  height: number | null;
  aspectLocked: boolean;
  signedUrl: string;
  sourceFile?: File;
};

export type CanvasSearchResult = {
  key: string;
  parentKey?: string;
  locked?: boolean;
  hidden?: boolean;
  flowIndex?: number;
  itemId: string;
  itemType: "image" | "shape";
  category: "Image" | "Video" | "Link" | "Shape" | "Frame" | "Text" | "Drawing" | "Note";
  title: string;
  detail: string;
  searchableText: string;
};

export type CanvasSnapshot = {
  shapes: CanvasShape[];
  images: CanvasImage[];
  itemOrder: string[];
};

export type CanvasHistoryEntry = {
  before: CanvasSnapshot;
  after: CanvasSnapshot;
};

export type CanvasAgentPreview = {
  before: CanvasSnapshot;
  after: CanvasSnapshot;
  projectId: string | null;
  transientImageIds: string[];
  undoHistory: CanvasHistoryEntry[];
  redoHistory: CanvasHistoryEntry[];
};

export type CanvasImageRow = {
  id: string;
  storage_provider: "supabase" | "r2";
  storage_path: string | null;
  source_url: string | null;
  file_name: string;
  mime_type: string | null;
  file_size: number | null;
  x: number;
  y: number;
  width?: number | null;
  height?: number | null;
  aspect_locked?: boolean;
  layer_transform?: unknown;
  created_at: string;
};

export type CanvasState = {
  shapes: CanvasShape[];
  itemOrder: string[];
  folderName: string;
  itemNames: Record<string, string>;
  panX: number;
  panY: number;
  zoom: number;
  gridVisible: boolean;
  gridOpacity: number;
  snapToGrid: boolean;
};

export type CanvasStateRow = {
  shapes: CanvasShape[];
  item_order: string[];
  folder_name: string;
  item_names: Record<string, string>;
  pan_x: number;
  pan_y: number;
  zoom: number;
  grid_visible: boolean;
  grid_opacity: number;
  snap_to_grid: boolean;
  revision: number;
};

export function getCanvasItemKeys(
  shapes: CanvasShape[],
  images: CanvasImage[],
): string[] {
  return [
    ...shapes.map((shape) => `shape:${shape.id}`),
    ...images.map((image) => `image:${image.id}`),
  ];
}

export function getCanvasFrameBounds(
  start: { x: number; y: number },
  end: { x: number; y: number },
): CanvasFrameBounds {
  return {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2,
    width: Math.round(Math.abs(end.x - start.x)),
    height: Math.round(Math.abs(end.y - start.y)),
  };
}

export function getCanvasResizeBounds(
  drag: Extract<CanvasDrag, { kind: "resize" }>,
  clientX: number,
  clientY: number,
) {
  const transform = { x: 0, y: 0, ...drag.transform };
  const localDelta = canvasWorldToLocal(transform, {
    x: (clientX - drag.startX) / drag.startZoom,
    y: (clientY - drag.startY) / drag.startZoom,
  });
  const deltaX = localDelta.x;
  const deltaY = localDelta.y;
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
  let width = drag.width;
  let height = drag.height;
  let roundDimensions = true;

  if (drag.aspectLocked) {
    if (horizontalDirection !== 0 && verticalDirection !== 0) {
      const widthScale =
        1 + (horizontalDirection * deltaX) / drag.width;
      const heightScale = 1 + (verticalDirection * deltaY) / drag.height;
      const requestedScale =
        Math.abs(widthScale - 1) >= Math.abs(heightScale - 1)
          ? widthScale
          : heightScale;
      const minScale = Math.max(1 / drag.width, 1 / drag.height);
      const scale = Math.max(minScale, requestedScale);
      if (Math.abs(widthScale - 1) >= Math.abs(heightScale - 1)) {
        width = Math.max(1, Math.round(drag.width * scale));
        height = (width * drag.height) / drag.width;
      } else {
        height = Math.max(1, Math.round(drag.height * scale));
        width = (height * drag.width) / drag.height;
      }
      roundDimensions = false;
    } else if (horizontalDirection !== 0) {
      const requestedScale =
        (drag.width + horizontalDirection * deltaX) / drag.width;
      const minScale = Math.max(1 / drag.width, 1 / drag.height);
      width = Math.max(1, Math.round(drag.width * Math.max(minScale, requestedScale)));
      height = (width * drag.height) / drag.width;
      roundDimensions = false;
    } else {
      const requestedScale =
        (drag.height + verticalDirection * deltaY) / drag.height;
      const minScale = Math.max(1 / drag.width, 1 / drag.height);
      height = Math.max(1, Math.round(drag.height * Math.max(minScale, requestedScale)));
      width = (height * drag.width) / drag.height;
      roundDimensions = false;
    }
  } else {
    if (horizontalDirection !== 0) {
      width = Math.max(1, drag.width + horizontalDirection * deltaX);
    }
    if (verticalDirection !== 0) {
      height = Math.max(1, drag.height + verticalDirection * deltaY);
    }
  }

  if (roundDimensions) {
    width = Math.max(1, Math.round(width));
    height = Math.max(1, Math.round(height));
  }

  const offset = canvasLocalToWorld(transform, {
    x: (horizontalDirection * (width - drag.width)) / 2,
    y: (verticalDirection * (height - drag.height)) / 2,
  });
  return {
    x: drag.itemX + offset.x,
    y: drag.itemY + offset.y,
    width,
    height,
  };
}

export function normalizeCanvasItemOrder(
  order: string[],
  shapes: CanvasShape[],
  images: CanvasImage[],
  preserveUnloadedImages = false,
): string[] {
  const allKeys = getCanvasItemKeys(shapes, images);
  const validKeys = new Set(allKeys);
  const seen = new Set<string>();
  const normalized = order.filter((key) => {
    const isUnloadedImage =
      preserveUnloadedImages && key.startsWith("image:");
    if ((!validKeys.has(key) && !isUnloadedImage) || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  for (const key of allKeys) {
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(key);
  }

  return normalized;
}

export const CANVAS_IMAGE_COLUMNS =
  "id, storage_path, storage_provider, source_url, file_name, mime_type, file_size, x, y, width, height, aspect_locked, layer_transform, created_at";

export function toCanvasImage(row: CanvasImageRow, signedUrl: string): CanvasImage {
  return {
    ...normalizeCanvasLayerTransform(row.layer_transform),
    ...normalizeCanvasAutoLayoutItem(row.layer_transform, false),
    ...normalizeCanvasLayerLock(row.layer_transform),
    ...getCanvasAppearanceItem(row.layer_transform),
    id: row.id,
    storageProvider: row.storage_provider,
    storagePath: row.storage_path,
    sourceUrl: row.source_url ?? null,
    fileName: row.file_name,
    fileSize: row.file_size,
    mimeType: row.mime_type,
    createdAt: row.created_at,
    x: row.x,
    y: row.y,
    width: row.width ?? null,
    height: row.height ?? null,
    aspectLocked: row.aspect_locked ?? false,
    signedUrl,
  };
}

export function toCanvasImageRow(image: CanvasImage) {
  return {
    id: image.id,
    storage_path: image.storagePath,
    storage_provider: image.storageProvider,
    source_url: image.sourceUrl,
    file_name: image.fileName,
    mime_type: image.mimeType,
    file_size: image.fileSize,
    x: image.x,
    y: image.y,
    width: image.width,
    height: image.height,
    aspect_locked: image.aspectLocked,
    layer_transform: {
      ...normalizeCanvasLayerTransform(image),
      ...normalizeCanvasAutoLayoutItem(image, false),
      ...normalizeCanvasLayerLock(image),
      ...getCanvasAppearanceItem(image),
    },
    created_at: image.createdAt,
  };
}

export function getCanvasImageLastModified(createdAt: string) {
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp) ? timestamp : Date.now();
}

export function normalizeCanvasSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function getCanvasShapeBoxSize(shape: CanvasShape) {
  if (isCanvasResizableShape(shape)) {
    return { width: shape.width, height: shape.height };
  }
  if (shape.kind === "Link") return { width: 256, height: 64 };
  return { width: 120, height: 120 };
}

export function normalizeCanvasShapes(value: unknown): CanvasShape[] {
  const records = normalizeCanvasShapeRecords(value);
  const sources = new Map<unknown, unknown>();
  if (Array.isArray(value)) {
    for (const candidate of value) {
      if (candidate && typeof candidate === "object" && !sources.has(candidate.id)) {
        sources.set(candidate.id, candidate);
      }
    }
  }
  return records.flatMap((record): CanvasShape[] => {
    const source = sources.get(record.id);
    const base =
      record.kind === "Drawing"
        ? normalizeCanvasDrawing(record as Record<string, unknown>)
        : record.kind === "Note"
          ? normalizeCanvasNoteTypography(
              normalizeCanvasNote(record as Record<string, unknown>),
              record as Record<string, unknown>,
            )
          : record;
    if (!base) return [];
    const shape = withCanvasLayerTransform(
      base as CanvasShape,
      normalizeCanvasLayerTransform(source),
    );
    const isFrame = shape.kind === "Frame";
    const normalized: CanvasShape = {
      ...withCanvasAutoLayoutItem(
        shape,
        normalizeCanvasAutoLayoutItem(source, isFrame),
        isFrame,
      ),
      ...normalizeCanvasLayerLock(source),
    };
    if (isCanvasBasicShape(normalized)) {
      const size = (value: unknown) =>
        typeof value === "number" && Number.isFinite(value) && value >= 1
          ? value
          : DEFAULT_CANVAS_SHAPE_SIZE;
      const basic = withCanvasAppearance(
        { ...normalized, width: size(normalized.width), height: size(normalized.height) },
        normalized.appearance,
      );
      const fill = normalizeCanvasColor(basic.fill);
      if (fill) basic.fill = fill;
      else delete basic.fill;
      return [basic];
    }
    if (normalized.kind === "Drawing" || normalized.kind === "Note") {
      return [withCanvasAppearance(normalized, (source as CanvasAppearanceItem | undefined)?.appearance)];
    }
    return [isFrame ? withCanvasAppearance(normalized, normalized.appearance) : normalized];
  });
}

export type CanvasResizableShape = Extract<
  CanvasShape,
  { width: number; height: number }
>;

export function isCanvasResizableShape(
  shape: CanvasShape,
): shape is CanvasResizableShape {
  return (
    "width" in shape &&
    "height" in shape &&
    typeof shape.width === "number" &&
    typeof shape.height === "number"
  );
}

// Every movable canvas item carries this so it gets alignment guides and spacing.
export type CanvasMoveAlignment = {
  itemBounds: CanvasAlignmentBounds;
  alignmentTargets: CanvasAlignmentBounds[];
  initialParentId: number | null;
  layoutBefore?: CanvasSnapshot;
  duplicate?: boolean;
  duplicateDrag?: {
    before: CanvasSnapshot;
    selection: string[];
    value: CanvasClipboard;
    imageSources: Map<string, CanvasImage>;
    names: Record<string, string>;
  };
};

export type CanvasDrag = {
  pointerId: number;
  startX: number;
  startY: number;
} & (
  | { kind: "pan"; panX: number; panY: number }
  | (CanvasMoveAlignment & {
      kind: "shape";
      shapeId: number;
      shapeX: number;
      shapeY: number;
      nestedShapePositions: { id: number; x: number; y: number }[];
      nestedImagePositions: { id: string; x: number; y: number }[];
    })
  | (CanvasMoveAlignment & {
      kind: "image";
      imageId: string;
      imageX: number;
      imageY: number;
    })
  | {
      kind: "resize";
      itemType: "shape" | "image";
      itemId: string;
      handle: CanvasResizeHandle;
      itemX: number;
      itemY: number;
      startZoom: number;
      initialBounds: CanvasAlignmentBounds;
      alignmentTargets: CanvasAlignmentBounds[];
      width: number;
      height: number;
      initialWidth: number | null;
      initialHeight: number | null;
      aspectLocked: boolean;
      initialAutoHeight?: boolean;
      transform?: CanvasLayerTransform;
      before?: CanvasSnapshot;
      layout?: CanvasLayoutLayer[];
    }
  | (CanvasMoveAlignment & {
      kind: "group";
      clickedKey: string;
      groupX: number;
      groupY: number;
      movedKeys: string[];
      keys: string[];
      before: CanvasSnapshot;
    })
  | { kind: "frame"; startPosition: { x: number; y: number } }
  | { kind: "draw"; points: CanvasPoint[]; color: string; strokeWidth: number }
  | { kind: "lasso"; points: CanvasPoint[]; targets: CanvasLassoTarget[]; base: string[] }
  | { kind: "marquee"; start: CanvasPoint; targets: CanvasLassoTarget[]; base: string[] }
  | {
      kind: "point";
      shape: CanvasShape & CanvasDrawingShape;
      index: number;
      handles: number[];
      startZoom: number;
      before: CanvasSnapshot;
    }
);

export type CanvasResizeHandle =
  | "nw"
  | "ne"
  | "se"
  | "sw";

export type CanvasAlignmentBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type CanvasGapMeasurement = {
  direction: "horizontal" | "vertical";
  start: number;
  end: number;
  coordinate: number;
  distance: number;
  isEqual: boolean;
};

export type CanvasAlignmentGuides = {
  vertical: number | null;
  horizontal: number | null;
  gaps: CanvasGapMeasurement[];
};

export type CanvasFrameBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function isCanvasPointInsideFrame(
  point: { x: number; y: number },
  frame: Extract<CanvasShape, { kind: "Frame" }>,
) {
  const local = canvasWorldToLocal(frame, point);
  return (
    Math.abs(local.x) <= frame.width / 2 &&
    Math.abs(local.y) <= frame.height / 2
  );
}

export function isCanvasFrameInsideFrame(
  child: Extract<CanvasShape, { kind: "Frame" }>,
  parent: Extract<CanvasShape, { kind: "Frame" }>,
) {
  if (
    parent.id === child.id ||
    parent.width * parent.height <= child.width * child.height
  ) {
    return false;
  }
  const w = child.width / 2;
  const h = child.height / 2;
  return [
    { x: -w, y: -h },
    { x: w, y: -h },
    { x: w, y: h },
    { x: -w, y: h },
  ].every((corner) => {
    const local = canvasWorldToLocal(parent, canvasLocalToWorld(child, corner));
    return (
      Math.abs(local.x) <= parent.width / 2 + 0.01 &&
      Math.abs(local.y) <= parent.height / 2 + 0.01
    );
  });
}

export function initializeCanvasFrameChildren(
  shapes: CanvasShape[],
  images: CanvasImage[],
): CanvasShape[] {
  const frames = shapes.filter(
    (shape): shape is Extract<CanvasShape, { kind: "Frame" }> =>
      shape.kind === "Frame",
  );
  const parentByKey = new Map<string, string>();
  const validKeys = new Set(getCanvasItemKeys(shapes, images));
  for (const frame of frames) {
    for (const childKey of frame.children ?? []) {
      if (validKeys.has(childKey) && !parentByKey.has(childKey)) {
        parentByKey.set(childKey, `shape:${frame.id}`);
      }
    }
  }

  const legacyFrames = frames.filter((frame) => frame.children === undefined);
  const assignLegacyParent = (
    key: string,
    point: { x: number; y: number },
    childFrame?: Extract<CanvasShape, { kind: "Frame" }>,
  ) => {
    if (parentByKey.has(key)) return;
    const parent = legacyFrames
      .filter((frame) =>
        childFrame
          ? isCanvasFrameInsideFrame(childFrame, frame)
          : isCanvasPointInsideFrame(point, frame),
      )
      .sort(
        (left, right) =>
          left.width * left.height - right.width * right.height,
      )[0];
    if (parent) parentByKey.set(key, `shape:${parent.id}`);
  };
  for (const shape of shapes) {
    if (shape.kind === "Frame") {
      assignLegacyParent(`shape:${shape.id}`, shape, shape);
    } else {
      assignLegacyParent(`shape:${shape.id}`, shape);
    }
  }
  for (const image of images) {
    assignLegacyParent(`image:${image.id}`, image);
  }

  return shapes.map((shape) => {
    if (shape.kind !== "Frame") return shape;
    const parentKey = `shape:${shape.id}`;
    const children = [
      ...new Set([
        ...(shape.children ?? []).filter(
          (childKey) =>
            validKeys.has(childKey) &&
            parentByKey.get(childKey) === parentKey,
        ),
        ...[...parentByKey]
          .filter(([, childParentKey]) => childParentKey === parentKey)
          .map(([childKey]) => childKey),
      ]),
    ];
    return shape.children?.length === children.length &&
      shape.children.every((childKey, index) => childKey === children[index])
      ? shape
      : { ...shape, children };
  });
}

export function getCanvasFrameParentMap(shapes: CanvasShape[]) {
  const parents = new Map<string, string>();
  for (const shape of shapes) {
    if (shape.kind !== "Frame") continue;
    for (const childKey of shape.children ?? []) {
      if (!parents.has(childKey)) {
        parents.set(childKey, `shape:${shape.id}`);
      }
    }
  }
  return parents;
}

// Locked layers and everything inside a locked frame.
export function getLockedCanvasItemKeys(shapes: CanvasShape[], images: CanvasImage[]) {
  const locked = new Set<string>();
  for (const shape of shapes) {
    if (!shape.locked) continue;
    const key = `shape:${shape.id}`;
    locked.add(key);
    if (shape.kind === "Frame") {
      for (const child of getCanvasDescendantItemKeys(shapes, key)) locked.add(child);
    }
  }
  for (const image of images) {
    if (image.locked) locked.add(`image:${image.id}`);
  }
  return locked;
}

// Hidden layers and everything inside a hidden frame.
export function getHiddenCanvasItemKeys(shapes: CanvasShape[], images: CanvasImage[]) {
  const hidden = new Set<string>();
  for (const shape of shapes) {
    if (!shape.hidden) continue;
    const key = `shape:${shape.id}`;
    hidden.add(key);
    if (shape.kind === "Frame") {
      for (const child of getCanvasDescendantItemKeys(shapes, key)) hidden.add(child);
    }
  }
  for (const image of images) {
    if (image.hidden) hidden.add(`image:${image.id}`);
  }
  return hidden;
}

export function getCanvasDescendantItemKeys(
  shapes: CanvasShape[],
  frameKey: string,
) {
  const childrenByParent = new Map<string, string[]>();
  for (const shape of shapes) {
    if (shape.kind !== "Frame") continue;
    childrenByParent.set(`shape:${shape.id}`, shape.children ?? []);
  }

  const descendants = new Set<string>();
  const visit = (parentKey: string) => {
    for (const childKey of childrenByParent.get(parentKey) ?? []) {
      if (descendants.has(childKey)) continue;
      descendants.add(childKey);
      if (childKey.startsWith("shape:")) visit(childKey);
    }
  };
  visit(frameKey);
  return descendants;
}

export function reparentCanvasItems(
  shapes: CanvasShape[],
  parentFrameId: number | null,
  childKeys: string[],
) {
  const childKeySet = new Set(childKeys);
  return shapes.map((shape) => {
    if (shape.kind !== "Frame") return shape;
    const children = (shape.children ?? []).filter(
      (childKey) => !childKeySet.has(childKey),
    );
    if (shape.id === parentFrameId) {
      children.push(...childKeys);
    }
    return children.length === (shape.children ?? []).length &&
      children.every((childKey, index) => childKey === shape.children?.[index])
      ? shape
      : { ...shape, children };
  });
}

