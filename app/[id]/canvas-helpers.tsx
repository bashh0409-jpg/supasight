"use client";


import { Command } from "lucide-react";
import Link from "next/link";



import { SiArtstation, SiAwwwards, SiBehance, SiFigma, SiInstagram, SiPinterest, SiVimeo, SiYoutube } from "react-icons/si";
import { AiFillDribbbleCircle } from "react-icons/ai";






import { isDirectMediaUrl } from "../../lib/media/platforms";
import { CANVAS_IMAGE_EXTENSIONS, CANVAS_IMAGE_MAX_SIZE, CANVAS_VIDEO_MAX_SIZE, isCanvasMediaMimeType } from "../../lib/canvas-media";


import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import { getSupabaseConfig } from "../../lib/supabase/config";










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

export type CanvasShape =
  | {
      id: number;
      kind: CanvasShapeKind;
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
    };

export type CanvasImage = {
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
  itemId: string;
  itemType: "image" | "shape";
  category: "Image" | "Video" | "Link" | "Shape" | "Frame";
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
  const deltaX = (clientX - drag.startX) / drag.startZoom;
  const deltaY = (clientY - drag.startY) / drag.startZoom;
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

  return {
    x:
      drag.itemX +
      (horizontalDirection * (width - drag.width)) / 2,
    y:
      drag.itemY +
      (verticalDirection * (height - drag.height)) / 2,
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
  "id, storage_path, storage_provider, source_url, file_name, mime_type, file_size, x, y, width, height, aspect_locked, created_at";

export function toCanvasImage(row: CanvasImageRow, signedUrl: string): CanvasImage {
  return {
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

export type CanvasDrag = {
  pointerId: number;
  startX: number;
  startY: number;
} & (
  | { kind: "pan"; panX: number; panY: number }
  | {
      kind: "shape";
      shapeId: number;
      shapeX: number;
      shapeY: number;
      nestedShapePositions: { id: number; x: number; y: number }[];
      nestedImagePositions: { id: string; x: number; y: number }[];
    }
  | {
      kind: "image";
      imageId: string;
      imageX: number;
      imageY: number;
      imageBounds: CanvasAlignmentBounds;
      alignmentTargets: CanvasAlignmentBounds[];
    }
  | {
      kind: "resize";
      itemType: "frame" | "image";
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
    }
  | { kind: "frame"; startPosition: { x: number; y: number } }
);

type CanvasResizeHandle =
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
  return (
    point.x >= frame.x - frame.width / 2 &&
    point.x <= frame.x + frame.width / 2 &&
    point.y >= frame.y - frame.height / 2 &&
    point.y <= frame.y + frame.height / 2
  );
}

export function isCanvasFrameInsideFrame(
  child: Extract<CanvasShape, { kind: "Frame" }>,
  parent: Extract<CanvasShape, { kind: "Frame" }>,
) {
  return (
    parent.id !== child.id &&
    parent.width * parent.height > child.width * child.height &&
    child.x - child.width / 2 >= parent.x - parent.width / 2 &&
    child.x + child.width / 2 <= parent.x + parent.width / 2 &&
    child.y - child.height / 2 >= parent.y - parent.height / 2 &&
    child.y + child.height / 2 <= parent.y + parent.height / 2
  );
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

export type CanvasImportJobInput =
  | {
      kind: "files";
      label: string;
      files: File[];
      position: { x: number; y: number };
    }
  | {
      kind: "url";
      label: string;
      url: string;
      position: { x: number; y: number };
    };

export type CanvasImportJob = CanvasImportJobInput & {
  id: number;
  status: "queued" | "failed";
  error?: string;
};

export type CanvasContextMenu = {
  left: number;
  top: number;
  position: { x: number; y: number };
};

export function isProjectId(value: string | null): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );
}

export function isSupportedCanvasImageType(
  value: string,
): value is keyof typeof CANVAS_IMAGE_EXTENSIONS {
  return isCanvasMediaMimeType(value);
}

export function isCanvasImageUrl(url: URL) {
  if (isDirectMediaUrl(url)) return true;
  const fileName = url.pathname.split("/").filter(Boolean).pop();
  const extension = fileName?.split(".").pop()?.toLowerCase();
  return (
    extension === "jpeg" ||
    Object.values(CANVAS_IMAGE_EXTENSIONS).some(
      (supportedExtension) => supportedExtension === extension,
    )
  );
}

export function isCanvasVideoType(mimeType: string) {
  return mimeType.startsWith("video/");
}

export function getCanvasVideoDimensions(
  file: File,
): Promise<{ width: number; height: number } | null> {
  if (!isCanvasVideoType(file.type)) return Promise.resolve(null);

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    video.onloadedmetadata = () => {
      const { videoWidth: width, videoHeight: height } = video;
      cleanup();
      if (width <= 0 || height <= 0) {
        reject(new Error("Could not read the video's original dimensions."));
        return;
      }
      resolve({ width, height });
    };
    video.onerror = () => {
      cleanup();
      reject(new Error("Could not read the video's original dimensions."));
    };
    video.src = objectUrl;
  });
}

export function waitForVisibleCanvasMedia(
  canvasWorld: HTMLDivElement | null,
  canvasViewport: HTMLDivElement | null,
  onMediaError: () => void,
  onMediaProgress: (completed: number, total: number) => void,
): Promise<void> {
  if (!canvasWorld || !canvasViewport) {
    onMediaProgress(0, 0);
    return Promise.resolve();
  }

  const viewportBounds = canvasViewport.getBoundingClientRect();
  const visibleMedia = Array.from(
    canvasWorld.querySelectorAll<HTMLImageElement | HTMLVideoElement>(
      "img, video",
    ),
  ).filter((media) => {
    const bounds = media.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) {
      return (
        bounds.left >= viewportBounds.left &&
        bounds.left <= viewportBounds.right &&
        bounds.top >= viewportBounds.top &&
        bounds.top <= viewportBounds.bottom
      );
    }

    return (
      bounds.right > viewportBounds.left &&
      bounds.left < viewportBounds.right &&
      bounds.bottom > viewportBounds.top &&
      bounds.top < viewportBounds.bottom
    );
  });

  const mediaReadyPromises = visibleMedia.map((media) => {
    if (media instanceof HTMLImageElement) {
      return new Promise<void>((resolve) => {
        if (media.complete) {
          if (media.naturalWidth === 0) onMediaError();
          resolve();
          return;
        }

        const cleanup = () => {
          media.removeEventListener("load", handleLoad);
          media.removeEventListener("error", handleError);
        };
        const handleLoad = () => {
          cleanup();
          resolve();
        };
        const handleError = () => {
          cleanup();
          onMediaError();
          resolve();
        };
        media.addEventListener("load", handleLoad);
        media.addEventListener("error", handleError);
        media.loading = "eager";
        if (media.complete) {
          cleanup();
          if (media.naturalWidth === 0) onMediaError();
          resolve();
        }
      }).then(async () => {
        if (media.naturalWidth > 0) {
          await media.decode().catch(() => onMediaError());
        }
      });
    }

    return new Promise<void>((resolve) => {
      if (media.error) {
        onMediaError();
        resolve();
        return;
      }

      if (media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        resolve();
        return;
      }

      const cleanup = () => {
        media.removeEventListener("loadeddata", handleReady);
        media.removeEventListener("error", handleError);
        media.removeEventListener("abort", handleAbort);
      };
      const handleReady = () => {
        cleanup();
        resolve();
      };
      const handleError = () => {
        cleanup();
        onMediaError();
        resolve();
      };
      const handleAbort = () => {
        cleanup();
        onMediaError();
        resolve();
      };
      media.addEventListener("loadeddata", handleReady);
      media.addEventListener("error", handleError);
      media.addEventListener("abort", handleAbort);
      media.preload = "auto";
      if (media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) handleReady();
    });
  });

  if (visibleMedia.length === 0) onMediaProgress(0, 0);

  let completedMedia = 0;
  return Promise.all(
    mediaReadyPromises.map((promise) =>
      promise.then(() => {
        completedMedia += 1;
        onMediaProgress(completedMedia, visibleMedia.length);
      }),
    ),
  ).then(() => undefined);
}

export function getCanvasClipboardUrl(clipboardData: DataTransfer) {
  return getCanvasClipboardUrlFromContent(
    clipboardData.getData("text/plain"),
    clipboardData.getData("text/html"),
  );
}

function getCanvasClipboardUrlFromContent(plainText: string, html = "") {
  const plainUrl = getCanvasClipboardUrlFromText(plainText);
  if (plainUrl) return plainUrl;

  if (!html) return null;

  const href = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("a[href]")
    ?.getAttribute("href");
  return href && /^https?:\/\//i.test(href) ? href : null;
}

export async function readCanvasClipboardUrl() {
  const clipboard = navigator.clipboard;
  if (!clipboard) throw new Error("Clipboard access is unavailable.");

  if (typeof clipboard.read === "function") {
    const items = await clipboard.read();
    for (const item of items) {
      const plainText = item.types.includes("text/plain")
        ? await (await item.getType("text/plain")).text()
        : "";
      const html = item.types.includes("text/html")
        ? await (await item.getType("text/html")).text()
        : "";
      const url = getCanvasClipboardUrlFromContent(plainText, html);
      if (url) return url;
    }
    return null;
  }

  return getCanvasClipboardUrlFromText(await clipboard.readText());
}

function getCanvasClipboardUrlFromText(value: string) {
  return value
    .match(/https?:\/\/[^\s"'<>]+/i)?.[0]
    ?.replace(/[),.;!?]+$/, "");
}

export function parseCanvasHttpsUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("Enter a valid HTTPS URL.");
  }

  if (
    url.protocol !== "https:" ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.port ||
    url.href.length > 2048
  ) {
    throw new Error("Enter a valid HTTPS URL.");
  }

  return url;
}

export function getSafeCanvasLinkUrl(value: string) {
  try {
    return parseCanvasHttpsUrl(value).href;
  } catch {
    return null;
  }
}

export function getCanvasSiteBrandIcon(hostname: string) {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  const iconClassName = "h-[18px] w-[18px] text-black";

  if (host === "behance.net" || host.endsWith(".behance.net")) {
    return <SiBehance aria-hidden="true" className={iconClassName} />;
  }
  if (
    host === "pin.it" ||
    /(^|\.)pinterest\.(?:com|[a-z]{2}|(?:co|com|net|org)\.[a-z]{2})$/.test(host)
  ) {
    return <SiPinterest aria-hidden="true" className={iconClassName} />;
  }
  if (host === "dribbble.com" || host.endsWith(".dribbble.com")) {
    return (
      <AiFillDribbbleCircle aria-hidden="true" className={iconClassName} />
    );
  }
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    return <SiInstagram aria-hidden="true" className={iconClassName} />;
  }
  if (host === "figma.com" || host.endsWith(".figma.com")) {
    return <SiFigma aria-hidden="true" className={iconClassName} />;
  }
  if (host === "artstation.com" || host.endsWith(".artstation.com")) {
    return <SiArtstation aria-hidden="true" className={iconClassName} />;
  }
  if (host === "awwwards.com" || host.endsWith(".awwwards.com")) {
    return <SiAwwwards aria-hidden="true" className={iconClassName} />;
  }
  if (host === "vimeo.com" || host.endsWith(".vimeo.com")) {
    return <SiVimeo aria-hidden="true" className={iconClassName} />;
  }
  if (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtu.be"
  ) {
    return <SiYoutube aria-hidden="true" className={iconClassName} />;
  }

  return null;
}

function getCanvasImageFileName(url: URL) {
  const lastSegment = url.pathname.split("/").filter(Boolean).pop();
  if (!lastSegment) return "Imported image";

  let fileName = lastSegment;
  try {
    fileName = decodeURIComponent(lastSegment);
  } catch {
    fileName = lastSegment;
  }

  fileName = fileName.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return fileName ? fileName.slice(0, 255) : "Imported image";
}

export function getCanvasDuplicateWarning(
  duplicateCount: number,
  incompleteCheckCount: number,
) {
  const warnings: string[] = [];
  if (duplicateCount > 0) {
    warnings.push(
      `Found ${duplicateCount} possible duplicate ${
        duplicateCount === 1 ? "item" : "items"
      }; they were imported anyway.`,
    );
  }
  if (incompleteCheckCount > 0) {
    warnings.push(
      `Could not check ${incompleteCheckCount} ${
        incompleteCheckCount === 1 ? "item" : "items"
      } for duplicates.`,
    );
  }
  return warnings.length > 0 ? warnings.join(" ") : null;
}

export async function downloadCanvasImage(
  url: URL,
  projectId: string,
  preferredName?: string,
) {
  let response: Response;
  try {
    response = await fetch("/api/canvas-image-download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, url: url.href }),
    });
  } catch {
    throw new Error("Could not contact the image download service.");
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Could not download that image (HTTP ${response.status}).`;
    throw new Error(message);
  }

  const mimeType = response.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (!mimeType || !isSupportedCanvasImageType(mimeType)) {
    throw new Error("The download service returned unsupported media.");
  }

  const blob = await response.blob();
  const maxSize = isCanvasVideoType(mimeType)
    ? CANVAS_VIDEO_MAX_SIZE
    : CANVAS_IMAGE_MAX_SIZE;
  if (blob.size === 0 || blob.size > maxSize) {
    throw new Error(
      isCanvasVideoType(mimeType)
        ? "Videos must be between 1 byte and 50 MB."
        : "Images must be between 1 byte and 10 MB.",
    );
  }

  const previewUrl = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      if (isCanvasVideoType(mimeType)) {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.onloadedmetadata = () => resolve();
        video.onerror = () =>
          reject(new Error("That URL did not return a valid video."));
        video.src = previewUrl;
        return;
      }
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("That URL did not return a valid image."));
      image.src = previewUrl;
    });
  } finally {
    URL.revokeObjectURL(previewUrl);
  }

  const fileName = preferredName?.trim() || getCanvasImageFileName(url);
  return new File([blob], fileName.slice(0, 255), { type: mimeType });
}

type ResolvedCanvasMediaItem = {
  url: string;
  kind: "image" | "video" | "gif";
  fileName?: string;
};

export async function resolveCanvasMedia(url: string, projectId: string) {
  let response: Response;
  try {
    response = await fetch("/api/media-resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, url }),
    });
  } catch {
    throw new Error("Could not contact the media resolver.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `Could not resolve that URL (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("items" in body) ||
    !Array.isArray(body.items)
  ) {
    throw new Error("The media resolver returned an invalid response.");
  }

  const items = body.items.filter((item): item is ResolvedCanvasMediaItem => {
    if (typeof item !== "object" || item === null) return false;
    const record = item as Record<string, unknown>;
    return (
      typeof record.url === "string" &&
      (record.kind === "image" ||
        record.kind === "video" ||
        record.kind === "gif")
    );
  });

  if (items.length === 0) {
    throw new Error("No downloadable media found at that URL.");
  }

  return items;
}

type CanvasMediaApiResponse = Record<string, unknown>;

export type CanvasMediaUpload = {
  storagePath: string;
  uploadUrl: string;
  signedUrl: string;
};

const CANVAS_MEDIA_READ_BATCH_SIZE = 100;
const CANVAS_MEDIA_UPLOAD_BATCH_SIZE = 50;
const CANVAS_MEDIA_DELETE_BATCH_SIZE = 100;
export const CANVAS_MEDIA_PARALLEL_TRANSFERS = 3;
export const DEFAULT_CANVAS_FOLDER_NAME = "Desktop";
export const CANVAS_LAYER_NAME_MAX_LENGTH = 80;

export function normalizeCanvasFolderName(value: unknown) {
  if (typeof value !== "string") return DEFAULT_CANVAS_FOLDER_NAME;
  return (
    value.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH) ||
    DEFAULT_CANVAS_FOLDER_NAME
  );
}

export function normalizeCanvasItemNames(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};

  const entries: [string, string][] = [];
  for (const [key, rawName] of Object.entries(value)) {
    if (!/^(image|shape):.+$/.test(key) || typeof rawName !== "string") {
      continue;
    }

    const name = rawName.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH);
    if (name) entries.push([key, name]);
  }
  return Object.fromEntries(entries);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function requestCanvasMediaApi(
  body: Record<string, unknown>,
): Promise<CanvasMediaApiResponse> {
  const response = await fetch("/api/canvas-media", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const responseBody: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      isRecord(responseBody) && typeof responseBody.error === "string"
        ? responseBody.error
        : `Cloudflare media request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (!isRecord(responseBody)) {
    throw new Error("Cloudflare returned an invalid media response.");
  }

  return responseBody;
}

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let offset = 0; offset < items.length; offset += size) {
    chunks.push(items.slice(offset, offset + size));
  }
  return chunks;
}

// Signs upload URLs for up to 50 files per request, in the order given.
export async function getCanvasMediaUploads(
  projectId: string,
  files: { file: File; storagePath?: string }[],
): Promise<CanvasMediaUpload[]> {
  const uploads: unknown[] = [];
  for (const batch of chunk(files, CANVAS_MEDIA_UPLOAD_BATCH_SIZE)) {
    const result = await requestCanvasMediaApi({
      action: "upload",
      projectId,
      files: batch.map(({ file, storagePath }) => ({
        mimeType: file.type,
        fileSize: file.size,
        storagePath,
      })),
    });
    if (Array.isArray(result.uploads)) uploads.push(...result.uploads);
  }
  if (
    uploads.length !== files.length ||
    !uploads.every(
      (upload) =>
        isRecord(upload) &&
        typeof upload.storagePath === "string" &&
        typeof upload.uploadUrl === "string" &&
        typeof upload.signedUrl === "string",
    )
  ) {
    throw new Error("Cloudflare returned an incomplete upload response.");
  }

  return uploads as CanvasMediaUpload[];
}

// Runs task over items with at most `limit` running at once, keeping order.
export async function settleWithConcurrency<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: "fulfilled", value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

export async function uploadCanvasMediaToR2(file: File, uploadUrl: string) {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) {
    throw new Error(
      `Could not upload the file to Cloudflare R2 (HTTP ${response.status}).`,
    );
  }
}

export async function getCanvasMediaReadUrls(
  projectId: string,
  storagePaths: string[],
) {
  const urls = new Map<string, string>();
  for (
    let offset = 0;
    offset < storagePaths.length;
    offset += CANVAS_MEDIA_READ_BATCH_SIZE
  ) {
    const batch = storagePaths.slice(
      offset,
      offset + CANVAS_MEDIA_READ_BATCH_SIZE,
    );
    const result = await requestCanvasMediaApi({
      action: "read",
      projectId,
      storagePaths: batch,
    });
    if (!Array.isArray(result.signedUrls)) {
      throw new Error("Cloudflare returned invalid image URLs.");
    }

    for (const entry of result.signedUrls) {
      if (
        isRecord(entry) &&
        typeof entry.storagePath === "string" &&
        typeof entry.url === "string"
      ) {
        urls.set(entry.storagePath, entry.url);
      }
    }
  }
  if (storagePaths.some((storagePath) => !urls.has(storagePath))) {
    throw new Error("Cloudflare did not return every image URL.");
  }

  return urls;
}

export async function downloadCanvasMediaFromR2(
  projectId: string,
  storagePath: string,
) {
  const urls = await getCanvasMediaReadUrls(projectId, [storagePath]);
  const url = urls.get(storagePath);
  if (!url) throw new Error("Could not prepare the image download.");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not download the file from Cloudflare R2 (HTTP ${response.status}).`,
    );
  }
  return response.blob();
}

export type StoredCanvasMedia = {
  storagePath: string;
  storageProvider: "supabase" | "r2";
};

// Deletes stored files with at most one request per storage provider.
export async function removeCanvasMediaObjects(
  projectId: string,
  objects: StoredCanvasMedia[],
) {
  const pathsFor = (provider: StoredCanvasMedia["storageProvider"]) =>
    objects
      .filter((object) => object.storageProvider === provider)
      .map((object) => object.storagePath);
  const r2Paths = pathsFor("r2");
  const supabasePaths = pathsFor("supabase");

  await Promise.all([
    ...chunk(r2Paths, CANVAS_MEDIA_DELETE_BATCH_SIZE).map((storagePaths) =>
      requestCanvasMediaApi({ action: "delete", projectId, storagePaths }),
    ),
    supabasePaths.length > 0 &&
      createBrowserSupabaseClient()
        .storage.from(CANVAS_IMAGE_BUCKET)
        .remove(supabasePaths)
        .then(({ error }) => {
          if (error) throw error;
        }),
  ]);
}

export const CANVAS_STATE_CONFLICT_CODE = "PT409";
// Browsers cap the bodies of keepalive requests that are still in flight at 64 KB.
const CANVAS_STATE_KEEPALIVE_MAX_BYTES = 60_000;

type CanvasStateSaveParams = {
  target_project_id: string;
  expected_revision: number;
  next_shapes: CanvasShape[];
  next_item_order: string[];
  next_folder_name: string;
  next_item_names: Record<string, string>;
  next_pan_x: number;
  next_pan_y: number;
  next_zoom: number;
  next_grid_visible: boolean;
  next_grid_opacity: number;
  next_snap_to_grid: boolean;
};

// Saves the canvas state and returns its new revision. With an access token,
// sends a keepalive request directly so the save survives the tab closing.
export async function sendCanvasStateSave(
  params: CanvasStateSaveParams,
  keepaliveAccessToken: string | null,
): Promise<number> {
  const body = JSON.stringify(params);
  if (
    !keepaliveAccessToken ||
    new Blob([body]).size > CANVAS_STATE_KEEPALIVE_MAX_BYTES
  ) {
    const { data, error } = await createBrowserSupabaseClient().rpc(
      "save_project_canvas_state",
      params,
    );
    if (error) throw error;
    if (typeof data !== "number") {
      throw new Error("Supabase returned an invalid canvas revision.");
    }
    return data;
  }

  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1/rpc/save_project_canvas_state`, {
    method: "POST",
    keepalive: true,
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${keepaliveAccessToken}`,
      "Content-Type": "application/json",
    },
    body,
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw isRecord(result)
      ? result
      : new Error(`Could not save this canvas (HTTP ${response.status}).`);
  }
  if (typeof result !== "number") {
    throw new Error("Supabase returned an invalid canvas revision.");
  }
  return result;
}

const CANVAS_MEDIA_SWEEP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CANVAS_MEDIA_SWEEP_STORAGE_KEY = "supasight-canvas-media-sweep";

// Asks the media route to delete this project's orphaned files at most once a
// day per browser. Failures only mean the sweep runs again later.
export function sweepOrphanedCanvasMedia(projectId: string) {
  const storageKey = `${CANVAS_MEDIA_SWEEP_STORAGE_KEY}:${projectId}`;
  try {
    const lastSweep = Number(window.localStorage.getItem(storageKey));
    if (Date.now() - lastSweep < CANVAS_MEDIA_SWEEP_INTERVAL_MS) return;
    window.localStorage.setItem(storageKey, String(Date.now()));
  } catch {
    return;
  }

  void requestCanvasMediaApi({ action: "sweep", projectId }).catch((error) => {
    console.error("Could not clean up orphaned canvas media:", error);
  });
}

export function getCanvasErrorDetails(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return {
      code: "",
      message: error instanceof Error ? error.message : "",
    };
  }

  return {
    code: "code" in error && typeof error.code === "string" ? error.code : "",
    message:
      "message" in error && typeof error.message === "string"
        ? error.message
        : error instanceof Error
          ? error.message
          : "",
  };
}

export function getMissingCanvasImageColumns(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);
  if (!["42703", "PGRST204"].includes(code)) return [];
  const lowerMessage = message.toLowerCase();
  return ["source_url", "width", "height", "aspect_locked"].filter((column) =>
    lowerMessage.includes(column),
  );
}

export function getCanvasImageErrorMessage(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);

  if (code === "PGRST202") {
    return `Reliable undo is not set up. Run ${CANVAS_SAVE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("storage_provider")
  ) {
    return `Cloudflare media storage is not set up. Run ${CANVAS_MEDIA_R2_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("source_url")
  ) {
    return `Link imports are not set up. Run ${CANVAS_IMAGE_SOURCES_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    ["width", "height", "aspect_locked"].some((column) =>
      message.toLowerCase().includes(column),
    )
  ) {
    return `Image resizing is not set up. Run ${CANVAS_IMAGE_LAYOUT_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "23514" &&
    message.includes("project_canvas_images_source_location_check")
  ) {
    return `Image downloads are not set up. Run ${CANVAS_IMAGE_DOWNLOAD_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("file_size")
  ) {
    return `Image details are not set up. Run ${CANVAS_IMAGE_DETAILS_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "23514" &&
    (message.includes("mime_type") || message.toLowerCase().includes("video/"))
  ) {
    return `Video imports are not set up. Run ${CANVAS_VIDEO_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    ["42P01", "PGRST205"].includes(code) ||
    message.toLowerCase().includes("bucket not found")
  ) {
    return `Image uploads are not set up. Run ${CANVAS_IMAGE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "42501" ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "You do not have permission to change images in this project.";
  }

  return message || "Could not process this image. Please try again.";
}

export function formatCanvasImageDate(date: string) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "Unknown"
    : parsedDate.toLocaleString();
}

export function getCanvasStateErrorMessage(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);

  if (["42P01", "PGRST205"].includes(code)) {
    return `Canvas saving is not set up. Run ${CANVAS_STATE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "PGRST202" ||
    (["42703", "PGRST204", "PGRST200"].includes(code) &&
      /revision|project_canvas_states/i.test(message))
  ) {
    return `Reliable canvas saving is not set up. Run ${CANVAS_SAVE_MIGRATION} in your Supabase SQL Editor.`;
  }
  if (
    code === "42501" ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "You do not have permission to change this project's canvas.";
  }

  return message || "Could not save this canvas. Please try again.";
}

export const panelClass =
  "absolute flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white";
export const CANVAS_RESIZE_HANDLES: {
  id: CanvasResizeHandle;
  cursor: string;
  position: string;
}[] = [
  {
    id: "nw",
    cursor: "nwse-resize",
    position: "left-0 top-0 -translate-x-1/2 -translate-y-1/2",
  },
  {
    id: "ne",
    cursor: "nesw-resize",
    position: "right-0 top-0 translate-x-1/2 -translate-y-1/2",
  },
  {
    id: "se",
    cursor: "nwse-resize",
    position: "bottom-0 right-0 translate-x-1/2 translate-y-1/2",
  },
  {
    id: "sw",
    cursor: "nesw-resize",
    position: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2",
  },
];
export const CANVAS_GRID_SIZE = 24;
export const CANVAS_ALIGNMENT_THRESHOLD = 6;
export const MIN_CANVAS_ZOOM = 0.01;
export const MAX_CANVAS_ZOOM = 2;
export const CANVAS_ZOOM_STEP = 0.1;
export const MAX_CANVAS_HISTORY = 10;
export const CANVAS_IMAGE_BUCKET = "project-inspiration";
export const CANVAS_IMAGE_URL_TTL = 60 * 60 * 24;
export const CANVAS_IMAGE_SOURCES_MIGRATION =
  "supabase/migrations/20261213125000_canvas_image_sources.sql";
const CANVAS_IMAGE_DOWNLOAD_MIGRATION =
  "supabase/migrations/20261213133400_canvas_image_downloads.sql";
const CANVAS_IMAGE_MIGRATION =
  "supabase/migrations/20261213100000_project_inspiration_images.sql";
const CANVAS_IMAGE_DETAILS_MIGRATION =
  "supabase/migrations/20261213114000_canvas_image_details.sql";
export const CANVAS_IMAGE_LAYOUT_MIGRATION =
  "supabase/migrations/20261217183000_canvas_image_layout.sql";
const CANVAS_VIDEO_MIGRATION =
  "supabase/migrations/20261213160000_canvas_video_media.sql";
const CANVAS_MEDIA_R2_MIGRATION =
  "supabase/migrations/20261214014500_canvas_media_r2.sql";
const CANVAS_STATE_MIGRATION =
  "supabase/migrations/20261213112500_project_canvas_state.sql";
const CANVAS_SAVE_MIGRATION =
  "supabase/migrations/20261214073000_canvas_save_reliability.sql";
const CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY = "supasight-canvas-video-autoplay";
const CANVAS_RULERS_STORAGE_KEY = "supasight-canvas-rulers-visible";
const CANVAS_RULER_LABELS_STORAGE_KEY = "supasight-canvas-ruler-labels-visible";
const canvasVideoAutoplaySubscribers = new Set<() => void>();
const canvasRulersVisibleSubscribers = new Set<() => void>();
const canvasRulerLabelsVisibleSubscribers = new Set<() => void>();
let canvasVideoAutoplayFallback = true;
let canvasVideoAutoplayStorageErrorReported = false;
let canvasRulersStorageErrorReported = false;
let canvasRulerLabelsStorageErrorReported = false;

function getCanvasRulersStorageKey(projectId: string | null) {
  return `${CANVAS_RULERS_STORAGE_KEY}:${projectId ?? "local"}`;
}

function getCanvasRulerLabelsStorageKey(projectId: string | null) {
  return `${CANVAS_RULER_LABELS_STORAGE_KEY}:${projectId ?? "local"}`;
}

export function getCanvasVideoAutoplaySnapshot() {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY,
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasVideoAutoplayStorageErrorReported) {
      console.error("Could not read the video autoplay preference:", error);
      canvasVideoAutoplayStorageErrorReported = true;
    }
    return canvasVideoAutoplayFallback;
  }
}

export function subscribeToCanvasVideoAutoplay(listener: () => void) {
  canvasVideoAutoplaySubscribers.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasVideoAutoplaySubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasVideoAutoplayPreference(value: boolean) {
  canvasVideoAutoplayFallback = value;
  try {
    window.localStorage.setItem(
      CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY,
      String(value),
    );
    canvasVideoAutoplayStorageErrorReported = false;
  } catch (error) {
    if (!canvasVideoAutoplayStorageErrorReported) {
      console.error("Could not save the video autoplay preference:", error);
      canvasVideoAutoplayStorageErrorReported = true;
    }
  }

  canvasVideoAutoplaySubscribers.forEach((listener) => listener());
}

export function getCanvasRulersVisibleSnapshot(projectId: string | null) {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      getCanvasRulersStorageKey(projectId),
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasRulersStorageErrorReported) {
      console.error("Could not read the canvas ruler preference:", error);
      canvasRulersStorageErrorReported = true;
    }
    return true;
  }
}

export function subscribeToCanvasRulersVisible(
  projectId: string | null,
  listener: () => void,
) {
  canvasRulersVisibleSubscribers.add(listener);
  const storageKey = getCanvasRulersStorageKey(projectId);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasRulersVisibleSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasRulersVisiblePreference(
  projectId: string | null,
  visible: boolean,
) {
  try {
    window.localStorage.setItem(
      getCanvasRulersStorageKey(projectId),
      String(visible),
    );
    canvasRulersStorageErrorReported = false;
  } catch (error) {
    if (!canvasRulersStorageErrorReported) {
      console.error("Could not save the canvas ruler preference:", error);
      canvasRulersStorageErrorReported = true;
    }
  }

  canvasRulersVisibleSubscribers.forEach((listener) => listener());
}

export function getCanvasRulerLabelsVisibleSnapshot(projectId: string | null) {
  if (typeof window === "undefined") return true;

  try {
    const savedPreference = window.localStorage.getItem(
      getCanvasRulerLabelsStorageKey(projectId),
    );
    return savedPreference === null ? true : savedPreference === "true";
  } catch (error) {
    if (!canvasRulerLabelsStorageErrorReported) {
      console.error("Could not read the canvas ruler labels preference:", error);
      canvasRulerLabelsStorageErrorReported = true;
    }
    return true;
  }
}

export function subscribeToCanvasRulerLabelsVisible(
  projectId: string | null,
  listener: () => void,
) {
  canvasRulerLabelsVisibleSubscribers.add(listener);
  const storageKey = getCanvasRulerLabelsStorageKey(projectId);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    canvasRulerLabelsVisibleSubscribers.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveCanvasRulerLabelsVisiblePreference(
  projectId: string | null,
  visible: boolean,
) {
  try {
    window.localStorage.setItem(
      getCanvasRulerLabelsStorageKey(projectId),
      String(visible),
    );
    canvasRulerLabelsStorageErrorReported = false;
  } catch (error) {
    if (!canvasRulerLabelsStorageErrorReported) {
      console.error("Could not save the canvas ruler labels preference:", error);
      canvasRulerLabelsStorageErrorReported = true;
    }
  }

  canvasRulerLabelsVisibleSubscribers.forEach((listener) => listener());
}

export const buttonClass =
  "flex items-center  cursor-pointer rounded-lg hover:bg-[#555] p-1 w-8 h-8 justify-center hover:bg-";
export const buttonClass2 =
  "flex items-center  cursor-pointer text-xs   pr-2 font-semibold gap-1 rounded-lg hover:bg-[#555] p-1 w-fit h-8 justify-center hover:bg-white/20";
export const buttonControls =
  "flex items-center  cursor-pointer rounded-lg bg-[#555] p-1 w-8 h-8 justify-center hover:bg-white/30";
export const commands = [
  { label: "Auto arrange", shortcut: "⌘ - Shift - K" },
  { label: "forward", shortcut: "Shift + F" },
  { label: "backward", shortcut: "Shift + B" },
  { label: "Copy", shortcut: "⌘  C" },
  { label: "Paste", shortcut: "⌘  V" },
  { label: "Delete", shortcut: "⌫" },
  { label: "Undo", shortcut: "⌘  Z" },
  { label: "Redo", shortcut: "⌘  Y" },
  { label: "Square", shortcut: "s" },
  { label: "circle", shortcut: "o" },
  { label: "line", shortcut: "l" },
];

