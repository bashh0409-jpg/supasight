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
  type ChangeEvent as ReactChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Crosshair,
  LocateFixed,
  RotateCcw,
  RotateCcwSquare,
  RotateCwSquare,
  Scan,
  ZoomIn,
  ZoomOut,
  Globe,
  Pause,
  Play,
  X,
  Command,
} from "lucide-react";
import Link from "next/link";
import NextImage from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { IoMenuOutline } from "react-icons/io5";
import {
  SiArtstation,
  SiAwwwards,
  SiBehance,
  SiFigma,
  SiInstagram,
  SiPinterest,
  SiVimeo,
  SiYoutube,
} from "react-icons/si";
import { AiFillDribbbleCircle } from "react-icons/ai";
import { createPortal } from "react-dom";

import { layoutCanvasItemsMasonry } from "../canvas/masonry";
import {
  CanvasRulers,
  updateCanvasRulerTransform,
} from "../canvas/rulers";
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
  CANVAS_IMAGE_EXTENSIONS,
  CANVAS_IMAGE_MAX_SIZE,
  CANVAS_VIDEO_MAX_SIZE,
  isCanvasMediaMimeType,
} from "../../lib/canvas-media";
import AnimatedModal from "../components/AnimatedModal";
import LogoGradient from "../components/LogoGradient";
import { createClient as createBrowserSupabaseClient } from "../../lib/supabase/client";
import { getSupabaseConfig } from "../../lib/supabase/config";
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
import type {
  LayoutSettings,
  LayoutSettingsUpdate,
} from "../components/sidebar/types";

const iconClass = "stroke-[1.5]  text-white";

const tools = [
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
    label: "Link",
    icon: (
      <svg
        width="90%"
        height="90%"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M7 17L17 7M17 7H7M17 7V17"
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

const shapes = [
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

type CanvasShapeKind = (typeof shapes)[number]["label"];

type CanvasShape =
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

type CanvasImage = {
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

type CanvasSearchResult = {
  key: string;
  parentKey?: string;
  itemId: string;
  itemType: "image" | "shape";
  category: "Image" | "Video" | "Link" | "Shape" | "Frame";
  title: string;
  detail: string;
  searchableText: string;
};

type CanvasSnapshot = {
  shapes: CanvasShape[];
  images: CanvasImage[];
  itemOrder: string[];
};

type CanvasHistoryEntry = {
  before: CanvasSnapshot;
  after: CanvasSnapshot;
};

type CanvasImageRow = {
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

type CanvasState = {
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

type CanvasStateRow = {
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

function getCanvasItemKeys(
  shapes: CanvasShape[],
  images: CanvasImage[],
): string[] {
  return [
    ...shapes.map((shape) => `shape:${shape.id}`),
    ...images.map((image) => `image:${image.id}`),
  ];
}

function getCanvasFrameBounds(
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

function getCanvasResizeBounds(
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

function normalizeCanvasItemOrder(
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

const CANVAS_IMAGE_COLUMNS =
  "id, storage_path, storage_provider, source_url, file_name, mime_type, file_size, x, y, width, height, aspect_locked, created_at";

function toCanvasImage(row: CanvasImageRow, signedUrl: string): CanvasImage {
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

function toCanvasImageRow(image: CanvasImage) {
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

function getCanvasImageLastModified(createdAt: string) {
  const timestamp = Date.parse(createdAt);
  return Number.isFinite(timestamp) ? timestamp : Date.now();
}

function normalizeCanvasSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

type CanvasDrag = {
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

type CanvasAlignmentBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

type CanvasGapMeasurement = {
  direction: "horizontal" | "vertical";
  start: number;
  end: number;
  coordinate: number;
  distance: number;
  isEqual: boolean;
};

type CanvasAlignmentGuides = {
  vertical: number | null;
  horizontal: number | null;
  gaps: CanvasGapMeasurement[];
};

type CanvasFrameBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function isCanvasPointInsideFrame(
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

function isCanvasFrameInsideFrame(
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

function initializeCanvasFrameChildren(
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

function getCanvasFrameParentMap(shapes: CanvasShape[]) {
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

function getCanvasDescendantItemKeys(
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

function reparentCanvasItems(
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

type CanvasImportJobInput =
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

type CanvasImportJob = CanvasImportJobInput & {
  id: number;
  status: "queued" | "failed";
  error?: string;
};

type CanvasContextMenu = {
  left: number;
  top: number;
  position: { x: number; y: number };
};

function isProjectId(value: string | null): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    ),
  );
}

function isSupportedCanvasImageType(
  value: string,
): value is keyof typeof CANVAS_IMAGE_EXTENSIONS {
  return isCanvasMediaMimeType(value);
}

function isCanvasImageUrl(url: URL) {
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

function isCanvasVideoType(mimeType: string) {
  return mimeType.startsWith("video/");
}

function waitForVisibleCanvasMedia(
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

function getCanvasClipboardUrl(clipboardData: DataTransfer) {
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

async function readCanvasClipboardUrl() {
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

function parseCanvasHttpsUrl(value: string) {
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

function getSafeCanvasLinkUrl(value: string) {
  try {
    return parseCanvasHttpsUrl(value).href;
  } catch {
    return null;
  }
}

function getCanvasSiteBrandIcon(hostname: string) {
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

function getCanvasDuplicateWarning(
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

async function downloadCanvasImage(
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

async function resolveCanvasMedia(url: string, projectId: string) {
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

type CanvasMediaUpload = {
  storagePath: string;
  uploadUrl: string;
  signedUrl: string;
};

const CANVAS_MEDIA_READ_BATCH_SIZE = 100;
const CANVAS_MEDIA_UPLOAD_BATCH_SIZE = 50;
const CANVAS_MEDIA_DELETE_BATCH_SIZE = 100;
const CANVAS_MEDIA_PARALLEL_TRANSFERS = 3;
const DEFAULT_CANVAS_FOLDER_NAME = "Desktop";
const CANVAS_LAYER_NAME_MAX_LENGTH = 80;

function normalizeCanvasFolderName(value: unknown) {
  if (typeof value !== "string") return DEFAULT_CANVAS_FOLDER_NAME;
  return (
    value.trim().slice(0, CANVAS_LAYER_NAME_MAX_LENGTH) ||
    DEFAULT_CANVAS_FOLDER_NAME
  );
}

function normalizeCanvasItemNames(value: unknown): Record<string, string> {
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

function isRecord(value: unknown): value is Record<string, unknown> {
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
async function getCanvasMediaUploads(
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
async function settleWithConcurrency<T, R>(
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

async function uploadCanvasMediaToR2(file: File, uploadUrl: string) {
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

async function getCanvasMediaReadUrls(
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

async function downloadCanvasMediaFromR2(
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

type StoredCanvasMedia = {
  storagePath: string;
  storageProvider: "supabase" | "r2";
};

// Deletes stored files with at most one request per storage provider.
async function removeCanvasMediaObjects(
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

const CANVAS_STATE_CONFLICT_CODE = "PT409";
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
async function sendCanvasStateSave(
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
function sweepOrphanedCanvasMedia(projectId: string) {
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

function getCanvasErrorDetails(error: unknown) {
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

function getMissingCanvasImageColumns(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);
  if (!["42703", "PGRST204"].includes(code)) return [];
  const lowerMessage = message.toLowerCase();
  return ["source_url", "width", "height", "aspect_locked"].filter((column) =>
    lowerMessage.includes(column),
  );
}

function getCanvasImageErrorMessage(error: unknown) {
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

function formatCanvasImageDate(date: string) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? "Unknown"
    : parsedDate.toLocaleString();
}

function getCanvasStateErrorMessage(error: unknown) {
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

const panelClass =
  "absolute flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white";
const CANVAS_RESIZE_HANDLES: {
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
const CANVAS_GRID_SIZE = 24;
const CANVAS_ALIGNMENT_THRESHOLD = 6;
const MIN_CANVAS_ZOOM = 0.01;
const MAX_CANVAS_ZOOM = 2;
const CANVAS_ZOOM_STEP = 0.1;
const MAX_CANVAS_HISTORY = 10;
const CANVAS_IMAGE_BUCKET = "project-inspiration";
const CANVAS_IMAGE_URL_TTL = 60 * 60 * 24;
const CANVAS_IMAGE_SOURCES_MIGRATION =
  "supabase/migrations/20261213125000_canvas_image_sources.sql";
const CANVAS_IMAGE_DOWNLOAD_MIGRATION =
  "supabase/migrations/20261213133400_canvas_image_downloads.sql";
const CANVAS_IMAGE_MIGRATION =
  "supabase/migrations/20261213100000_project_inspiration_images.sql";
const CANVAS_IMAGE_DETAILS_MIGRATION =
  "supabase/migrations/20261213114000_canvas_image_details.sql";
const CANVAS_IMAGE_LAYOUT_MIGRATION =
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

function getCanvasVideoAutoplaySnapshot() {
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

function subscribeToCanvasVideoAutoplay(listener: () => void) {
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

function saveCanvasVideoAutoplayPreference(value: boolean) {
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

function getCanvasRulersVisibleSnapshot(projectId: string | null) {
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

function subscribeToCanvasRulersVisible(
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

function saveCanvasRulersVisiblePreference(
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

function getCanvasRulerLabelsVisibleSnapshot(projectId: string | null) {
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

function subscribeToCanvasRulerLabelsVisible(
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

function saveCanvasRulerLabelsVisiblePreference(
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

const buttonClass =
  "flex items-center  cursor-pointer rounded-lg hover:bg-[#555] p-1 w-8 h-8 justify-center hover:bg-";
const buttonClass2 =
  "flex items-center  cursor-pointer text-xs   pr-2 font-semibold gap-1 rounded-lg hover:bg-[#555] p-1 w-fit h-8 justify-center hover:bg-white/20";
const buttonControls =
  "flex items-center  cursor-pointer rounded-lg bg-[#555] p-1 w-8 h-8 justify-center hover:bg-white/30";
const commands = [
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
  const [isImportingLink, setIsImportingLink] = useState(false);
  const [canvasImportJobs, setCanvasImportJobs] = useState<CanvasImportJob[]>(
    [],
  );
  const [activeCanvasImport, setActiveCanvasImport] =
    useState<CanvasImportJob | null>(null);
  const [isImportQueueOpen, setIsImportQueueOpen] = useState(false);
  const canvasImportQueueRef = useRef<CanvasImportJob[]>([]);
  const canvasImportWorkerRef = useRef(false);
  const canvasImportJobIdRef = useRef(0);
  const canvasImportUnmountedRef = useRef(false);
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
  const importQueueCount =
    canvasImportJobs.filter((job) => job.status === "queued").length +
    Number(Boolean(activeCanvasImport));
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
  const [isUploadingImages, setIsUploadingImages] = useState(false);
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
  const canRenameCanvasItems =
    isProjectId(projectId) &&
    canvasEditableProjectId === projectId &&
    !isUploadingImages &&
    !isImportingLink;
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
  const canvasTransformTransitionTimeoutRef = useRef<number | null>(null);
  const canvasPanRef = useRef({ x: 0, y: 0 });
  const canvasZoomRef = useRef(1);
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
  const [canvasZoom, setCanvasZoom] = useState(1);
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

  function getCanvasSnapshot(): CanvasSnapshot {
    return {
      shapes: canvasStateRef.current.shapes.map((shape) => ({ ...shape })),
      images: canvasImagesRef.current.map((image) => ({ ...image })),
      itemOrder: [...canvasItemOrderRef.current],
    };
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

  // Saves pending canvas changes now. keepalive lets the request finish after
  // the tab closes. Failed saves retry with backoff; a save from a stale tab
  // reloads the latest canvas instead of overwriting it.
  const flushCanvasStateSave = useCallback(
    (keepalive = false) => {
      const canvasProjectId = projectId;

      function flush(useKeepalive: boolean) {
        if (canvasStateSaveTimerRef.current) {
          clearTimeout(canvasStateSaveTimerRef.current);
          canvasStateSaveTimerRef.current = null;
        }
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
    [projectId],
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
  }, [projectId, flushCanvasStateSave]);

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

  useEffect(() => {
    const { data } = createBrowserSupabaseClient().auth.onAuthStateChange(
      (_event, session) => {
        canvasAccessTokenRef.current = session?.access_token ?? null;
      },
    );
    return () => data.subscription.unsubscribe();
  }, []);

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
  }, [flushCanvasStateSave]);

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
  }, [canvasImages, selectedCanvasItem, setCanvasImages]);

  function updateCanvasShapes(
    update: (shapes: CanvasShape[]) => CanvasShape[],
  ) {
    const shapes = update(canvasStateRef.current.shapes);
    canvasStateRef.current = { ...canvasStateRef.current, shapes };
    setCanvasShapes(shapes);
    syncCanvasItemOrder(shapes, canvasImagesRef.current);
    scheduleCanvasStateSave();
  }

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
  }, []);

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
    [scheduleCanvasStateSave, setCanvasTransformAnimation],
  );

  const updateCanvasZoom = useCallback(
    (nextZoom: number, animate = false) => {
      setCanvasTransformAnimation(animate);
      const zoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(MIN_CANVAS_ZOOM, nextZoom),
      );
      canvasZoomRef.current = zoom;
      updateCanvasRulerTransform(
        canvasPanRef.current.x,
        canvasPanRef.current.y,
        zoom,
        animate,
      );
      canvasStateRef.current = { ...canvasStateRef.current, zoom };
      setCanvasZoom(zoom);
      scheduleCanvasStateSave();
    },
    [scheduleCanvasStateSave, setCanvasTransformAnimation],
  );

  const setCanvasView = useCallback(
    (panX: number, panY: number, nextZoom: number, animate = false) => {
      setCanvasTransformAnimation(animate);
      const zoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(MIN_CANVAS_ZOOM, nextZoom),
      );
      canvasPanRef.current = { x: panX, y: panY };
      canvasZoomRef.current = zoom;
      updateCanvasRulerTransform(panX, panY, zoom, animate);
      canvasStateRef.current = {
        ...canvasStateRef.current,
        panX,
        panY,
        zoom,
      };
      setCanvasZoom(zoom);
      if (canvasWorldRef.current) {
        canvasWorldRef.current.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoom})`;
      }
      if (canvasRef.current) {
        canvasRef.current.style.backgroundPosition = `${panX}px ${panY}px`;
      }
      scheduleCanvasStateSave();
    },
    [scheduleCanvasStateSave, setCanvasTransformAnimation],
  );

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
    [canvasLayerItems, setCanvasPan],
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
  }, []);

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
  }, [getCanvasContentBounds, setCanvasPan]);

  const fitCanvasContent = useCallback(() => {
    const canvas = canvasRef.current;
    const bounds = getCanvasContentBounds();
    if (!canvas || !bounds || bounds.width <= 0 || bounds.height <= 0) return;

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
  }, [getCanvasContentBounds, setCanvasView]);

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

  function snapCanvasPosition(x: number, y: number) {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!snapToGrid || !bounds) return { x, y };

    const gridOffsetX = bounds.width / (2 * canvasZoom);
    const gridOffsetY = bounds.height / (2 * canvasZoom);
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
        canvasZoom,
      (clientY - bounds.top - bounds.height / 2 - canvasPanRef.current.y) /
        canvasZoom,
    );
  }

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

  function getCanvasCenterPosition() {
    if (!canvasRef.current) return null;

    return snapCanvasPosition(
      -canvasPanRef.current.x / canvasZoomRef.current,
      -canvasPanRef.current.y / canvasZoomRef.current,
    );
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
    if (!event.isPrimary || event.button !== 0) return;

    const eventTarget = event.target instanceof Element ? event.target : null;
    if (eventTarget?.closest("[data-canvas-context-menu]")) return;
    setCanvasContextMenu(null);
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

  async function restoreCanvasSnapshot(snapshot: CanvasSnapshot) {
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
          target.aspectLocked !== image.aspectLocked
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
          target.aspectLocked !== current.aspectLocked)
      );
    });
    const removedImages = currentImages.filter(
      (image) => !targetIds.has(image.id),
    );
    const signedUrls = new Map<string, string>();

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
            delete_image_ids: removedImages.map((image) => image.id),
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
    const margin = 32 / zoom;
    const availableWidth = frameToArrange
      ? Math.max(1, frameToArrange.width - 48)
      : (bounds.width - 64) / zoom;
    const placements = layoutCanvasItemsMasonry(layoutItems, {
      centerX: frameToArrange?.x ?? viewportCenterX,
      topY: frameToArrange
        ? frameToArrange.y - frameToArrange.height / 2 + 24
        : viewportCenterY - bounds.height / (2 * zoom) + margin,
      availableWidth,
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
        let imageData: Blob;
        if (image.storageProvider === "r2") {
          imageData = await downloadCanvasMediaFromR2(
            projectId,
            image.storagePath,
          );
        } else {
          const { data, error: downloadError } = await client.storage
            .from(CANVAS_IMAGE_BUCKET)
            .download(image.storagePath);
          if (downloadError) throw downloadError;
          if (!data) throw new Error("Could not keep a copy for undo.");
          imageData = data;
        }

        sourceFile = new File([imageData], image.fileName, {
          type: image.mimeType ?? "",
          lastModified: getCanvasImageLastModified(image.createdAt),
        });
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

          let imageData: Blob;
          if (image.storageProvider === "r2") {
            imageData = await downloadCanvasMediaFromR2(
              projectId!,
              image.storagePath,
            );
          } else {
            if (!client) throw new Error("The project client is unavailable.");
            const { data, error } = await client.storage
              .from(CANVAS_IMAGE_BUCKET)
              .download(image.storagePath);
            if (error) throw error;
            if (!data) throw new Error("Could not keep a copy for undo.");
            imageData = data;
          }

          return {
            ...image,
            sourceFile: new File([imageData], image.fileName, {
              type: image.mimeType ?? "",
              lastModified: getCanvasImageLastModified(image.createdAt),
            }),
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
    const failures: string[] = [];
    const failAll = (items: typeof entries, error: unknown) => {
      const message = getCanvasImageErrorMessage(error);
      failures.push(...items.map(({ file }) => `${file.name}: ${message}`));
    };

    const valid = entries.filter(({ file }) => {
      const problem = getCanvasUploadProblem(file);
      if (problem) failures.push(`${file.name}: ${problem}`);
      return !problem;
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
      entry: (typeof entries)[number];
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

  function updateCanvasImportJobs(
    update: (jobs: CanvasImportJob[]) => CanvasImportJob[],
  ) {
    setCanvasImportJobs(update);
  }

  async function processCanvasImportQueue() {
    if (canvasImportWorkerRef.current) return;
    canvasImportWorkerRef.current = true;

    try {
      while (
        !canvasImportUnmountedRef.current &&
        canvasImportQueueRef.current.length > 0
      ) {
        const [job, ...remaining] = canvasImportQueueRef.current;
        canvasImportQueueRef.current = remaining;
        updateCanvasImportJobs((current) =>
          current.filter((queuedJob) => queuedJob.id !== job.id),
        );
        setActiveCanvasImport(job);
        setCanvasError(null);
        setCanvasDuplicateWarning(null);
        if (job.kind === "files") {
          setIsUploadingImages(true);
        } else {
          setIsImportingLink(true);
        }

        try {
          if (job.kind === "files") {
            await processCanvasFileUpload(job.files, job.position);
          } else {
            await processCanvasImageFromUrl(job.url, job.position);
          }
        } catch (error) {
          const message = getCanvasImageErrorMessage(error);
          console.error(`Could not process canvas import "${job.label}":`, error);
          setCanvasError(message);
          updateCanvasImportJobs((current) => [
            ...current,
            { ...job, status: "failed", error: message },
          ]);
        } finally {
          setIsUploadingImages(false);
          setIsImportingLink(false);
          setActiveCanvasImport(null);
        }
      }
    } finally {
      canvasImportWorkerRef.current = false;
    }
  }

  function enqueueCanvasImport(
    job: CanvasImportJobInput,
  ) {
    const queuedJob: CanvasImportJob = {
      ...job,
      id: ++canvasImportJobIdRef.current,
      status: "queued",
    };
    canvasImportQueueRef.current = [
      ...canvasImportQueueRef.current,
      queuedJob,
    ];
    updateCanvasImportJobs((current) => [...current, queuedJob]);
    void processCanvasImportQueue();
  }

  function enqueueCanvasFiles(
    files: File[],
    dropPosition?: { x: number; y: number },
  ) {
    if (files.length === 0) return;
    if (!isProjectId(projectId)) {
      setCanvasError("Open a saved project before uploading images.");
      return;
    }
    if (!canvasImagesLoadedRef.current) {
      setCanvasError("Wait for the canvas media to finish loading.");
      return;
    }
    if (
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      applyingCanvasHistoryRef.current
    ) {
      setCanvasError("Wait for the current canvas change to finish.");
      return;
    }

    const position = dropPosition ??
      getCanvasCenterPosition() ?? { x: 0, y: 0 };
    const label =
      files.length === 1 ? files[0].name : `${files.length} files`;
    enqueueCanvasImport({
      kind: "files",
      label,
      files,
      position,
    });
  }

  function enqueueCanvasUrlImport(
    value: string,
    dropPosition?: { x: number; y: number },
  ) {
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before importing image links.");
    }
    if (!canvasImagesLoadedRef.current) {
      throw new Error("Wait for the canvas media to finish loading.");
    }
    if (
      isSavingCanvasImagePosition ||
      isSavingImageName ||
      applyingCanvasHistoryRef.current
    ) {
      throw new Error("Wait for the current canvas change to finish.");
    }

    const url = parseCanvasHttpsUrl(value);
    const platform = detectMediaPlatform(url);
    if (platform.refusesApps) {
      throw new Error(refuseAppsMessage(platform));
    }

    const position = dropPosition ??
      getCanvasCenterPosition() ?? { x: 0, y: 0 };
    enqueueCanvasImport({
      kind: "url",
      label: new URL(url.href).hostname,
      url: url.href,
      position,
    });
  }

  function removeCanvasImport(jobId: number) {
    canvasImportQueueRef.current = canvasImportQueueRef.current.filter(
      (job) => job.id !== jobId,
    );
    updateCanvasImportJobs((current) =>
      current.filter((job) => job.id !== jobId),
    );
  }

  function retryCanvasImport(jobId: number) {
    const failedJob = canvasImportJobs.find(
      (job) => job.id === jobId && job.status === "failed",
    );
    if (!failedJob) return;

    const queuedJob: CanvasImportJob = {
      ...failedJob,
      status: "queued",
      error: undefined,
    };
    canvasImportQueueRef.current = [
      ...canvasImportQueueRef.current,
      queuedJob,
    ];
    updateCanvasImportJobs((current) =>
      current.map((job) => (job.id === jobId ? queuedJob : job)),
    );
    void processCanvasImportQueue();
  }

  useEffect(() => {
    canvasImportUnmountedRef.current = false;
    return () => {
      canvasImportUnmountedRef.current = true;
      canvasImportQueueRef.current = [];
    };
  }, []);

  function handleImageInputChange(event: ReactChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    enqueueCanvasFiles(files);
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
  }, [setCanvasPan, showCanvasTabWarning, updateCanvasZoom]);

  useLayoutEffect(() => {
    const panel = zoomPanelRef.current;
    if (panel) {
      setZoomCollapsedSize({
        width: panel.offsetWidth,
        height: panel.offsetHeight,
      });
    }
  }, []);

  useLayoutEffect(() => {
    const canvasWorld = canvasWorldRef.current;
    canvasZoomRef.current = canvasZoom;
    updateCanvasRulerTransform(
      canvasPanRef.current.x,
      canvasPanRef.current.y,
      canvasZoom,
    );
    if (!canvasWorld) return;

    canvasWorld.style.transform = `translate3d(${canvasPanRef.current.x}px, ${canvasPanRef.current.y}px, 0) scale(${canvasZoom})`;
  }, [canvasZoom]);

  useEffect(() => {
    updateCanvasRulerTransform(
      canvasPanRef.current.x,
      canvasPanRef.current.y,
      canvasZoomRef.current,
    );
  }, [projectId]);

  useEffect(() => {
    if (!isProjectId(projectId)) {
      canvasStateLoadedRef.current = true;
      return;
    }

    const canvasProjectId = projectId;
    let active = true;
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

        const state: CanvasState = {
          shapes: savedState.shapes,
          itemOrder: normalizeCanvasItemOrder(
            Array.isArray(savedState.item_order)
              ? savedState.item_order.filter(
                  (key): key is string => typeof key === "string",
                )
              : [],
            savedState.shapes,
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
    initializeLoadedFrameMembership,
    projectId,
    canvasReloadKey,
    setCanvasPan,
    updateCanvasZoom,
  ]);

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
          {canvasShapes.map((shape) => {
            const { id, x, y } = shape;
            const shapeClasses = `pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
              activeTool === "Frame"
                ? "cursor-crosshair"
                : activeTool === "Erase"
                  ? "cursor-pointer hover:ring-2 hover:ring-rose-500"
                  : movingCanvasItem === `shape:${id}`
                    ? "cursor-grabbing"
                    : selectedCanvasItem === `shape:${id}`
                      ? "cursor-move ring-2 ring-sky-500"
                      : "cursor-move"
            }`;
            const positionStyle = {
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              zIndex: canvasItemZIndex.get(`shape:${id}`) ?? 0,
              clipPath: canvasItemClipPaths.get(`shape:${id}`),
            };

            if (shape.kind === "Link") {
              const safeUrl = getSafeCanvasLinkUrl(shape.url);
              const hostname = safeUrl
                ? new URL(safeUrl).hostname
                : "Invalid saved link";
              const siteIcon = safeUrl
                ? (getCanvasSiteBrandIcon(hostname) ?? (
                    <Globe
                      aria-hidden="true"
                      className="h-[15px] w-[15px] text-black"
                    />
                  ))
                : null;

              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-link-card
                  role="group"
                  aria-label={`Link card: ${hostname}`}
                  className={`${shapeClasses} w-64 rounded-xl border-2 border-black/10 bg-white p-2 text-black shadow-lg backdrop-blur dark:border-white/10 dark:bg-zinc-900/95 dark:text-white`}
                  style={positionStyle}
                >
                  {safeUrl ? (
                    <p className="inline-flex rounded text-black hover:opacity-75">
                      <span className="relative flex h-5 w-5 items-center justify-center overflow-hidden">
                        {siteIcon}
                        <span className="sr-only">{hostname}</span>
                      </span>
                    </p>
                  ) : (
                    <span className="block font-semibold text-red-600">
                      Invalid saved link
                    </span>
                  )}

                  <a
                    data-canvas-link-anchor
                    href={safeUrl ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${hostname} in a new tab`}
                    title={hostname}
                    onClick={(event) => event.stopPropagation()}
                    className="text-xs overflow-hidden line-clamp-1 break-words font-semibold leading-tight text-black/50"
                  >
                    {shape.url}
                  </a>
                </div>
              );
            }

            if (shape.kind === "Frame") {
              return (
                <div
                  key={id}
                  data-canvas-shape-id={id}
                  data-canvas-frame
                  role="group"
                  aria-label={`${shape.name} frame, ${shape.width} by ${shape.height}`}
                  className={`${shapeClasses} box-border bg-white text-zinc-500`}
                  style={{
                    ...positionStyle,
                    width: shape.width,
                    height: shape.height,
                    backgroundColor: shape.fill ?? "#ffffff",
                  }}
                >
                  <div className="pointer-events-none absolute left-0 top-0 -translate-y-full pb-1 text-[10px] font-medium text-zinc-400">
                    {shape.name} · {shape.width} × {shape.height}
                  </div>
                  {activeTool === "Select" &&
                    selectedCanvasItem === `shape:${id}` &&
                    CANVAS_RESIZE_HANDLES.map((handle) => (
                      <button
                        key={handle.id}
                        type="button"
                        aria-label={`Resize frame from ${handle.id}`}
                        data-canvas-resize-handle={handle.id}
                        className={`pointer-events-auto absolute z-10 h-2.5 w-2.5 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                        style={{
                          cursor: handle.cursor,
                          width: 8 / canvasZoom,
                          height: 8 / canvasZoom,
                          borderWidth: 1 / canvasZoom,
                        }}
                      />
                    ))}
                </div>
              );
            }

            return (
              <div
                key={id}
                data-canvas-shape-id={id}
                role="img"
                aria-label={`${shape.kind} shape`}
                className={`${shapeClasses} h-[120px] w-[120px] text-zinc-400 dark:text-zinc-500`}
                style={positionStyle}
              >
                <svg
                  viewBox="0 0 120 120"
                  fill="none"
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  {shape.kind === "Triangle" ? (
                    <polygon points="60,4 116,112 4,112" fill="currentColor" />
                  ) : shape.kind === "Square" ? (
                    <rect
                      x="4"
                      y="4"
                      width="112"
                      height="112"
                      fill="currentColor"
                    />
                  ) : shape.kind === "Circle" ? (
                    <circle cx="60" cy="60" r="56" fill="currentColor" />
                  ) : (
                    <rect
                      x="4"
                      y="56"
                      width="112"
                      height="8"
                      fill="currentColor"
                    />
                  )}
                </svg>
              </div>
            );
          })}
          {canvasImages.map((image) => {
            const hasCustomSize =
              image.width !== null && image.height !== null;
            const mediaSizeStyle = hasCustomSize
              ? {
                  width: "100%",
                  height: "100%",
                  maxWidth: "none",
                  maxHeight: "none",
                  objectFit: "fill" as const,
                }
              : { maxHeight: "32rem", maxWidth: "min(80vw, 32rem)" };

            return (
              <div
                key={image.id}
                data-canvas-image-id={image.id}
                role="group"
                aria-label={`Image ${image.fileName}`}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 ${
                  hasCustomSize ? "" : "w-fit"
                } ${
                  activeTool === "Frame"
                    ? "cursor-crosshair"
                    : activeTool === "Erase"
                      ? "cursor-pointer hover:ring-2 hover:ring-rose-500"
                      : movingCanvasItem === `image:${image.id}`
                        ? "cursor-grabbing"
                        : selectedCanvasItem === `image:${image.id}`
                          ? "cursor-move ring-2 ring-sky-500"
                          : "cursor-move"
                }`}
                style={{
                  left: `calc(50% + ${image.x}px)`,
                  top: `calc(50% + ${image.y}px)`,
                  width: image.width ?? undefined,
                  height: image.height ?? undefined,
                  zIndex: canvasItemZIndex.get(`image:${image.id}`) ?? 0,
                  clipPath: canvasItemClipPaths.get(`image:${image.id}`),
                }}
                title="Right-click to view image details"
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setImageDetails(image);
                }}
              >
              {!image.signedUrl ? (
                <div
                  className="flex items-center justify-center bg-zinc-200/80 px-3 text-center text-xs font-semibold text-black/50 dark:bg-zinc-800/80 dark:text-white/50"
                  style={
                    hasCustomSize
                      ? { width: "100%", height: "100%" }
                      : { width: 192, height: 128 }
                  }
                >
                  Preview unavailable
                </div>
              ) : image.mimeType && isCanvasVideoType(image.mimeType) ? (
                <div
                  className="relative h-fit w-fit"
                  style={
                    hasCustomSize
                      ? { width: "100%", height: "100%" }
                      : undefined
                  }
                >
                  <video
                    src={image.signedUrl}
                    aria-label={image.fileName}
                    draggable={false}
                    controls={false}
                    playsInline
                    loop
                    muted
                    autoPlay={canvasVideoAutoplay}
                    preload="metadata"
                    onMouseEnter={handleCanvasVideoMouseEnter}
                    onMouseLeave={handleCanvasVideoMouseLeave}
                    onPlay={() => updateCanvasVideoPlayingState(image.id, true)}
                    onPause={() =>
                      updateCanvasVideoPlayingState(image.id, false)
                    }
                    className="pointer-events-auto block h-auto w-auto bg-zinc-200/80 object-contain dark:bg-zinc-800/80"
                    style={mediaSizeStyle}
                  />
                  <button
                    type="button"
                    aria-label={
                      playingCanvasVideoIds.has(image.id)
                        ? `Pause ${image.fileName}`
                        : `Play ${image.fileName}`
                    }
                    title={
                      playingCanvasVideoIds.has(image.id) ? "Pause" : "Play"
                    }
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={toggleCanvasVideoPlayback}
                    className="absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white shadow-lg transition hover:bg-black/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {playingCanvasVideoIds.has(image.id) ? (
                      <Pause size={12} fill="currentColor" />
                    ) : (
                      <Play size={12} fill="currentColor" />
                    )}
                  </button>
                </div>
              ) : (
                <NextImage
                  src={image.signedUrl}
                  alt={image.fileName}
                  width={1}
                  height={1}
                  unoptimized
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none block h-auto w-auto bg-zinc-200/80 object-contain dark:bg-zinc-800/80"
                  style={mediaSizeStyle}
                />
              )}
              {activeTool === "Select" &&
                selectedCanvasItem === `image:${image.id}` &&
                CANVAS_RESIZE_HANDLES.map((handle) => (
                  <button
                    key={handle.id}
                    type="button"
                    aria-label={`Resize image from ${handle.id}`}
                    data-canvas-resize-handle={handle.id}
                    className={`pointer-events-auto absolute z-10 h-2.5 w-2.5 rounded-[1px] border border-white bg-sky-500 p-0 shadow-sm ${handle.position}`}
                    style={{
                      cursor: handle.cursor,
                      width: 8 / canvasZoom,
                      height: 8 / canvasZoom,
                      borderWidth: 1 / canvasZoom,
                    }}
                  />
                ))}
              <span
                className="pointer-events-none absolute hidden left-0 top-full mt-1 block truncate text-[11px] mute font-semibold dark:text-zinc-300"
                style={{
                  maxWidth: image.width ?? "min(80vw, 32rem)",
                }}
              >
                {image.fileName}
              </span>
              </div>
            );
          })}
          {frameDrawPreview && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 border-2 border-dashed border-sky-500 bg-sky-500/5"
              style={{
                left: `calc(50% + ${frameDrawPreview.x}px)`,
                top: `calc(50% + ${frameDrawPreview.y}px)`,
                width: frameDrawPreview.width,
                height: frameDrawPreview.height,
              }}
            />
          )}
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
          <div
            ref={canvasContextMenuRef}
            data-canvas-context-menu
            role="menu"
            aria-label="Canvas context menu"
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
            className="absolute z-50 w-36 rounded-lg border border-black/10 bg-white p-1 text-black shadow-xl"
            style={{
              left: canvasContextMenu.left,
              top: canvasContextMenu.top,
            }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCanvasContextPaste()}
              autoFocus
              className="flex h-7 w-full items-center justify-between rounded-md px-2 text-left text-xs font-semibold transition-colors hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
            >
              <span>Paste</span>
              <span className="text-xs flex gap-1 items-center font-semibold mute"> 
                <Command size={12} className="stroke-[3px]" /> V
              </span>
            </button>
          </div>
        )}
      </div>

      {(canvasError ||
        isUploadingImages ||
        isImportingLink ||
        isCheckingCanvasDuplicates ||
        canvasDuplicateWarning ||
        showCanvasTabWarning) &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={`absolute left-1/2 top-14 z-40 flex max-w-[30vw] -translate-x-1/2 items-center gap-2 rounded-xl border px-2 py-2 text-xs font-semibold shadow-lg ${
              showCanvasTabWarning || canvasDuplicateWarning
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-black/10 bg-white text-black"
            }`}
          >
            {canvasError ? (
              <p role="alert" className="break-words">
                {canvasError}
              </p>
            ) : isUploadingImages ||
              isImportingLink ||
              isCheckingCanvasDuplicates ? (
              <div role="status" className="flex items-center gap-1">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  height="16px"
                  width="16px"
                  fill="#999"
                  className="animate-spin"
                >
                  <path d="M8.13,21.21Q6.3,20.43 4.94,19.06Q3.58,17.7 2.79,15.88T2,11.99T2.79,8.11T4.94,4.94T8.13,2.79T12,2q0.43,0 0.71,0.29T13,3q0,0.42-0.29,0.71T12,4Q8.68,4 6.34,6.34T4,12t2.34,5.66T12,20t5.66-2.34T20,12q0-0.43 0.29-0.71T21,11q0.43 0 0.71,0.29T22,12q0,2.05-0.79,3.88t-2.15,3.19t-3.17,2.15T12.01,22T8.13,21.21Z" />
                </svg>
                <span>
                  {isCheckingCanvasDuplicates
                    ? "Checking for duplicates..."
                    : isImportingLink
                    ? "Importing media..."
                    : "Uploading images..."}
                </span>
              </div>
            ) : null}
            {showCanvasTabWarning && (
              <p role="status" className="break-words">
                Open elsewhere. Edits may conflict.
              </p>
            )}
            {canvasDuplicateWarning && (
              <p role="status" className="break-words">
                {canvasDuplicateWarning}
              </p>
            )}
            {(canvasError || showCanvasTabWarning || canvasDuplicateWarning) && (
              <button
                ref={canvasMessageDismissRef}
                type="button"
                aria-label="Dismiss canvas message"
                className="w-4 bg-[#D9D9D9] h-4 flex items-center justify-center rounded-sm mute"
                onClick={() => {
                  if (canvasError) {
                    setCanvasError(null);
                  }
                  if (canvasDuplicateWarning) setCanvasDuplicateWarning(null);
                  if (showCanvasTabWarning) {
                    setIsCanvasTabWarningDismissed(true);
                  }
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>,
          document.body,
        )}
      {(activeCanvasImport || canvasImportJobs.length > 0) && (
        <section
          aria-label="Canvas import queue"
          className="absolute right-2 top-14 opacity-0 z-40 w-fit rounded-xl border border-black/10 bg-white text-xs text-black shadow-xl"
        >
          <button
            type="button"
            aria-expanded={isImportQueueOpen}
            onClick={() => setIsImportQueueOpen((open) => !open)}
            className="flex h-9 w-full items-center justify-between gap-2 rounded-xl px-3 text-left font-semibold hover:bg-black/5"
          >
            <span className="rounded-full bg-black/10 px-2 py-0.5">
              {importQueueCount}
              {canvasImportJobs.some((job) => job.status === "failed") &&
                ` · ${canvasImportJobs.filter((job) => job.status === "failed").length} failed`}
            </span>
          </button>
          {isImportQueueOpen && (
            <ul
              id="canvas-import-queue-list"
              className="max-h-64 space-y-1 hidden overflow-y-auto border-t border-black/10 p-2"
            >
              {activeCanvasImport && (
                <li
                  role="status"
                  className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2 py-2"
                >
                  <span className="min-w-0 truncate">
                    Importing {activeCanvasImport.label}
                  </span>
                  <span className="shrink-0 text-black/50">Active</span>
                </li>
              )}
              {canvasImportJobs.map((job) => (
                <li
                  key={job.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2 py-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate">{job.label}</span>
                    <span
                      className={
                        job.status === "failed"
                          ? "text-red-600"
                          : "text-black/50"
                      }
                    >
                      {job.status === "failed" ? job.error : "Queued"}
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {job.status === "failed" && (
                      <button
                        type="button"
                        aria-label={`Retry ${job.label}`}
                        onClick={() => retryCanvasImport(job.id)}
                        className="rounded px-1.5 py-1 font-semibold hover:bg-black/10"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${job.label} from import queue`}
                      onClick={() => removeCanvasImport(job.id)}
                      className="rounded px-1.5 py-1 font-semibold hover:bg-black/10"
                    >
                      Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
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
      <div
        ref={menuRef}
        className={`absolute ${
          canvasRulersVisible ? "right-4 top-3.5" : "right-2 top-2"
        } z-20 h-10 w-fit flex gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white`}
      >
        <button
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="canvas-settings-sidebar"
          className={`${buttonControls}  z-10`}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <IoMenuOutline size={20} className={iconClass} />
        </button>
        
        <button
          type="button"
          aria-label="Reserved button"
          title="Coming soon"
          disabled
          className={`${buttonControls} absolute hidden right-[2.4rem] top-0.5 z-10`}
        />
      </div>
      <aside
        id="canvas-settings-sidebar"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
        className={`pointer-events-none absolute bottom-15 right-0 top-15 z-[1] flex w-80 ${
          canvasRulersVisible ? "pr-4" : "pr-2"
        } text-white transition-[translate,padding] duration-300 ease-out ${
          menuOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="pointer-events-auto flex h-fit w-full flex-col overflow-y-auto rounded-xl bg-[#333333] p-1">
          <div className="flex h-full w-full flex-col gap-2 p-1">
            <div className="flex w-full flex-col gap-1 text-sm font-medium">
              <div>
                <p className="mb-2 px-2 text-xs font-semibold leading-tight text-white/70">
                  Canvas Settings
                </p>

                <div className="flex min-h-10 flex-col gap-1 rounded-xl bg-white/5 p-2">
                  <button
                    type="button"
                    aria-pressed={canvasGridVisible}
                    onClick={() => updateCanvasGridVisible(!canvasGridVisible)}
                    className={`w-full rounded-md capitalize px-2 py-2 text-left text-xs font-semibold transition ${
                      canvasGridVisible
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    {canvasGridVisible ? "Hide grid" : "Show grid"}
                  </button>
                  <div
                    role="group"
                    aria-label="Grid opacity"
                    className="flex gap-1"
                  >
                    {[25, 50, 75, 100].map((opacity) => (
                      <button
                        key={opacity}
                        type="button"
                        aria-pressed={canvasGridOpacity === opacity}
                        onClick={() => updateCanvasGridOpacity(opacity)}
                        className={`w-full rounded-sm px-2 py-1  text-xs font-semibold transition ${
                          canvasGridOpacity === opacity
                            ? "bg-white text-[#333]"
                            : "bg-white/10 text-white/70 hover:text-white"
                        }`}
                      >
                        {opacity}%
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-pressed={snapToGrid}
                    onClick={() => updateSnapToGrid(!snapToGrid)}
                    className={`w-full rounded-md px-2 py-2 text-left text-xs font-semibold transition ${
                      snapToGrid
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span>Snap to grid</span>
                      <span>{snapToGrid ? "On" : "Off"}</span>
                    </span>
                  </button>
                </div>
                <p className="mt-2 px-2 text-xs font-semibold leading-tight text-white/70">
                  Ruler
                </p>
                <div className="flex mt-2 min-h-10 flex-col gap-1 rounded-xl bg-white/5 p-2">
                  <button
                    type="button"
                    aria-pressed={canvasRulersVisible}
                    onClick={() =>
                      updateCanvasRulersVisible(!canvasRulersVisible)
                    }
                    className={`w-full rounded-md px-2 py-2 text-left text-xs font-semibold transition ${
                      canvasRulersVisible
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span>Canvas rulers</span>
                      <span>{canvasRulersVisible ? "On" : "Off"}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={canvasRulerLabelsVisible}
                    onClick={() =>
                      updateCanvasRulerLabelsVisible(!canvasRulerLabelsVisible)
                    }
                    className={`w-full rounded-md px-2 py-2 text-left text-xs font-semibold transition ${
                      canvasRulerLabelsVisible
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span>Ruler labels</span>
                      <span>{canvasRulerLabelsVisible ? "On" : "Off"}</span>
                    </span>
                  </button>
                </div>
                <p className="mt-2 px-2 text-xs font-semibold leading-tight text-white/70">
                  Videos
                </p>
                <div className="flex mt-2 min-h-10 flex-col gap-1 rounded-xl bg-white/5 p-2">
                  <button
                    type="button"
                    aria-pressed={canvasVideoAutoplay}
                    onClick={toggleCanvasVideoAutoplay}
                    className={`w-full rounded-md px-2 py-2 text-left text-xs font-semibold transition ${
                      canvasVideoAutoplay
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/70 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span>Video autoplay</span>
                      <span>{canvasVideoAutoplay ? "On" : "Off"}</span>
                    </span>
                  </button>
                </div>
              </div>
            </div>{" "}
          </div>
        </div>
      </aside>

      <div
        ref={toolbarRef}
        className={`${panelClass} ${
          canvasRulersVisible ? "bottom-4" : "bottom-2"
        } left-1/2 -translate-x-1/2 flex-col-reverse justify-start transition-[height,bottom] duration-300 ease-out ${
          shapePickerOpen ? "h-20" : commandMenuOpen ? "" : "h-10"
        }`}
        style={
          commandMenuOpen
            ? { height: `min(${commands.length * 40 + 40}px, 35dvh)` }
            : undefined
        }
      >
        <input
          ref={imageInputRef}
          type="file"
          accept={Object.keys(CANVAS_IMAGE_EXTENSIONS).join(",")}
          multiple
          aria-label="Choose image files"
          className="hidden"
          onChange={handleImageInputChange}
        />
        <div className="flex items-center justify-center gap-1">
          {tools.map(({ label, icon }) =>
            label === "Shape" ? (
              <button
                key={label}
                aria-label="Shape"
                aria-haspopup="menu"
                aria-expanded={shapePickerOpen}
                className={`${buttonClass} ${activeTool === "Shape" ? "bg-white/20" : ""}`}
                onClick={() => {
                  setActiveTool("Shape");
                  setShapePickerOpen((open) => !open);
                  setCommandMenuOpen(false);
                }}
              >
                {icon}
              </button>
            ) : label === "Link" ? (
              <button
                key={label}
                type="button"
                aria-label="Add a link card or image"
                title={
                  !isProjectId(projectId)
                    ? "Open a project to add links or images"
                    : "Add a link card or import an image"
                }
                disabled={!isProjectId(projectId)}
                className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`}
                onClick={() => {
                  setActiveTool("Select");
                  setShapePickerOpen(false);
                  setCommandMenuOpen(false);
                  setLinkImportUrl("");
                  setLinkImportError(null);
                  setIsLinkImportOpen(true);
                }}
              >
                {icon}
              </button>
            ) : label === "Image" ? (
              <button
                key={label}
                type="button"
                aria-label="Add images"
                title={
                  !isProjectId(projectId)
                    ? "Open a project to upload images"
                    : "Add images to the import queue"
                }
                disabled={!isProjectId(projectId)}
                className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40`}
                onClick={() => {
                  setActiveTool("Select");
                  setShapePickerOpen(false);
                  setCommandMenuOpen(false);
                  imageInputRef.current?.click();
                }}
              >
                {icon}
              </button>
            ) : label === "Command" ? (
              <button
                key={label}
                aria-label="Command"
                aria-haspopup="menu"
                aria-expanded={commandMenuOpen}
                className={`${buttonClass} ${commandMenuOpen ? "bg-white/20" : ""}`}
                onClick={() => {
                  setCommandMenuOpen((open) => !open);
                  setShapePickerOpen(false);
                }}
              >
                {icon}
              </button>
            ) : (
              <button
                key={label}
                aria-label={label}
                className={`${buttonClass} ${activeTool === label ? "bg-white/20" : ""}`}
                onClick={() => {
                  setActiveTool(label);
                  setShapePickerOpen(false);
                  setCommandMenuOpen(false);
                }}
              >
                {icon}
              </button>
            ),
          )}
        </div>
        {(shapePickerOpen || commandMenuOpen) && (
          <div
            role="menu"
            aria-label={shapePickerOpen ? "Choose a shape" : "Commands"}
            className={
              commandMenuOpen
                ? "grid w-full min-h-0 max-h-[calc(30dvh)] grid-cols-1 gap-1 overflow-y-auto overscroll-contain touch-pan-y"
                : "flex items-center justify-center gap-1"
            }
          >
            {shapePickerOpen
              ? shapes.map((shape) => (
                  <button
                    key={shape.label}
                    role="menuitemradio"
                    aria-label={shape.label}
                    aria-checked={selectedShape === shape.label}
                    className={`${buttonClass2} ${
                      selectedShape === shape.label ? "bg-white/20" : ""
                    }`}
                    onClick={() => {
                      setSelectedShape(shape.label);
                      setActiveTool("Shape");
                      setShapePickerOpen(false);
                    }}
                  >
                    {shape.icon}{" "}
                    {shape.shortcut && (
                      <span className="text-white/50 w-5 uppercase">
                        {" "}
                        {shape.shortcut}
                      </span>
                    )}
                  </button>
                ))
              : commands.map(({ label, shortcut }) => {
                  const disabled =
                    (label === "Delete" && !selectedCanvasItem) ||
                    (label === "Auto arrange" &&
                      (canvasShapes.length + canvasImages.length < 2 ||
                        isApplyingCanvasHistory ||
                        isUploadingImages ||
                        isImportingLink ||
                        isSavingImageName ||
                        isSavingCanvasImagePosition ||
                        pendingCanvasImageDeletes > 0)) ||
                    (label === "Bring forward" &&
                      (selectedCanvasItemOrderIndex < 0 ||
                        selectedCanvasItemOrderIndex >=
                          canvasItemOrder.length - 1)) ||
                    (label === "Send backward" &&
                      selectedCanvasItemOrderIndex <= 0);

                  return (
                    <button
                      key={label}
                      type="button"
                      role="menuitem"
                      disabled={disabled}
                      className="flex h-8 w-full items-center justify-between gap-3 whitespace-nowrap rounded-lg px-3 text-[11px] font-semibold capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                      onClick={() => {
                        if (label === "Delete") {
                          setCommandMenuOpen(false);
                          deleteSelectedCanvasItem();
                          return;
                        }
                        if (label === "Auto arrange") {
                          runAutoArrangeCommand();
                          return;
                        }
                        if (
                          label === "Bring forward" ||
                          label === "Send backward"
                        ) {
                          setCommandMenuOpen(false);
                          canvasRef.current?.focus({ preventScroll: true });
                          moveSelectedCanvasItem(
                            label === "Bring forward" ? 1 : -1,
                          );
                        }
                      }}
                    >
                      <span className="font-mono uppercase">{label}</span>
                      {shortcut && (
                        <span className="text-white/50 ">{shortcut}</span>
                      )}
                    </button>
                  );
                })}
          </div>
        )}
      </div>

      <div
        ref={zoomPanelRef}
        className={`absolute ${
          canvasRulersVisible ? "bottom-4 right-4" : "bottom-2 right-2"
        } flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[width,height,bottom,right] duration-300 ease-out`}
        style={
          zoomCollapsedSize
            ? {
                width: zoomMenuOpen ? 192 : zoomCollapsedSize.width,
                height: zoomMenuOpen ? 192 : zoomCollapsedSize.height,
              }
            : undefined
        }
      >
        <div
          className={`flex items-center gap-1 ${
            zoomCollapsedSize ? "absolute bottom-0.5 right-0.5" : ""
          }`}
        >
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out (⌘ -)"
            disabled={canvasZoom <= MIN_CANVAS_ZOOM}
            className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
            onClick={() => changeCanvasZoom(-1)}
          >
            <ZoomOut size={20} className={iconClass} />
          </button>

          <button
            type="button"
            aria-label="Zoom options"
            aria-haspopup="menu"
            aria-expanded={zoomMenuOpen}
            className="min-w-10 cursor-pointer rounded-lg p-1 text-xs font-bold uppercase hover:bg-white/10"
            onClick={() => setZoomMenuOpen((open) => !open)}
          >
            {Math.round(canvasZoom * 100)}
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in (⌘ +)"
            disabled={canvasZoom >= MAX_CANVAS_ZOOM}
            className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
            onClick={() => changeCanvasZoom(1)}
          >
            <ZoomIn size={20} className={iconClass} />
          </button>
        </div>
        {zoomMenuOpen && (
          <div
            role="menu"
            aria-label="Zoom options"
            className="absolute inset-x-1 top-1 flex flex-col "
          >
            <button
              type="button"
              role="menuitem"
              disabled={canvasShapes.length === 0 && canvasImages.length === 0}
              className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => {
                centerCanvasContent();
                setZoomMenuOpen(false);
              }}
            >
              <LocateFixed size={14} aria-hidden="true" />
              <span>Center canvas</span>
              <kbd className="ml-auto uppercase text-[10px] flex items-center font-sans flex gap-2 text-white/50">
                Shift + C
              </kbd>
            </button>
            <button
              type="button"
              role="menuitem"
              className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10"
              onClick={() => {
                setCanvasPan(0, 0, true);
                setZoomMenuOpen(false);
              }}
            >
              <Crosshair size={14} aria-hidden="true" />
              <span>Center on origin</span>
              <kbd className="ml-auto text-[10px] font-sans text-white/50">
                (0, 0)
              </kbd>
            </button>
            <button
              type="button"
              role="menuitem"
              className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10"
              onClick={() => {
                updateCanvasZoom(1, true);
                setZoomMenuOpen(false);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Zoom to 100%</span>
              <kbd className="ml-auto uppercase text-[10px] flex items-center font-sans flex  text-white/50">
                <Command size={10} />+ 0
              </kbd>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={canvasShapes.length === 0 && canvasImages.length === 0}
              className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => {
                fitCanvasContent();
                setZoomMenuOpen(false);
              }}
            >
              <Scan size={14} aria-hidden="true" />
              <span>Zoom to fit</span>
              <kbd className="ml-auto uppercase text-[10px] flex items-center font-sans flex gap-2 text-white/50">
                Shift + 1
              </kbd>
            </button>
          </div>
        )}
      </div>

      <Sidebar
        isOpen={sidebarOpen}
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
      {isLinkImportOpen && (
        <AnimatedModal
          onClose={() => {
            setIsLinkImportOpen(false);
            setLinkImportError(null);
          }}
        >
          {(requestClose, isClosing) => (
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="canvas-link-import-title"
              className="modal-dialog w-full max-w-80 rounded-2xl border border-black/10 bg-white p-3 text-xs font-medium text-black shadow-xl"
            >
              <form onSubmit={handleCanvasLinkSubmit}>
                <h2
                  id="canvas-link-import-title"
                  className="mb-2 px-2 text-xs font-semibold leading-tight"
                >
                  Add a link card or media
                </h2>

                <input
                  autoFocus
                  id="canvas-link-import-url"
                  type="url"
                  inputMode="url"
                  placeholder="https://www.behance.net/gallery/..."
                  value={linkImportUrl}
                  required
                  disabled={isClosing}
                  onChange={(event) => {
                    setLinkImportUrl(event.target.value);
                    setLinkImportError(null);
                  }}
                  className="mt-1 h-8 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                />
                <p className=" pt-2 font-semibold text-[10px]  text-black/50">
                  Paste Pinterest, Instagram, Behance, X, and other supported
                  pages to import the largest media. For Dribbble, Unsplash,
                  ArtStation, and Are.na, drag the picture itself onto the
                  canvas.
                </p>
                {linkImportError && (
                  <p
                    role="alert"
                    className="px-2 pt-2 text-[10px] text-red-600"
                  >
                    {linkImportError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={
                    isClosing || !linkImportUrl.trim()
                  }
                  onClick={() => void handleLinkImageImport()}
                  className="mt-3 h-8 w-full rounded border border-black/10 bg-white px-2 text-xs font-semibold text-black hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add to import queue
                </button>
                <div className="mt-2 flex w-full justify-between gap-1 pt-1">
                  <button
                    type="button"
                    disabled={isClosing}
                    onClick={requestClose}
                    className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isUploadingImages ||
                      isImportingLink ||
                      isClosing ||
                      !linkImportUrl.trim()
                    }
                    className="h-7 w-full rounded bg-black px-2 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Add link card
                  </button>
                </div>
              </form>
            </section>
          )}
        </AnimatedModal>
      )}
      {imageDetails && (
        <AnimatedModal
          closeDisabled={isSavingImageName}
          onClose={() => {
            setImageDetails(null);
            setIsEditingImageName(false);
            setImageNameError(null);
          }}
        >
          {(requestClose, isClosing) => (
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby={
                isEditingImageName
                  ? `canvas-image-rename-title-${imageDetails.id}`
                  : `canvas-image-details-title-${imageDetails.id}`
              }
              className="modal-dialog max-h-[85vh] w-full max-w-72 overflow-y-auto rounded-2xl border border-black/10 bg-white p-2 text-xs font-medium text-black shadow-xl"
            >
              {isEditingImageName ? (
                <form
                  onSubmit={(event) =>
                    void updateCanvasImageName(event, imageDetails)
                  }
                >
                  <h2
                    id={`canvas-image-rename-title-${imageDetails.id}`}
                    className="my-2 px-2 text-xs font-semibold leading-tight"
                  >
                    Update image name
                  </h2>
                  <label
                    htmlFor={`canvas-image-name-input-${imageDetails.id}`}
                    className="px-2 text-xs font-semibold"
                  >
                    Image name
                  </label>
                  <input
                    autoFocus
                    id={`canvas-image-name-input-${imageDetails.id}`}
                    type="text"
                    value={imageNameDraft}
                    maxLength={255}
                    required
                    disabled={isSavingImageName || isClosing}
                    onChange={(event) => {
                      setImageNameDraft(event.target.value);
                      setImageNameError(null);
                    }}
                    className="mt-1 h-8 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                  />
                  {imageNameError && (
                    <p
                      role="alert"
                      className="px-2 pt-2 text-[10px] text-red-600"
                    >
                      {imageNameError}
                    </p>
                  )}
                  <div className="mt-2 flex w-full justify-between gap-1 pt-2">
                    <button
                      type="button"
                      disabled={isSavingImageName || isClosing}
                      onClick={() => {
                        setIsEditingImageName(false);
                        setImageNameError(null);
                      }}
                      className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isSavingImageName ||
                        isClosing ||
                        !imageNameDraft.trim() ||
                        imageNameDraft.trim() === imageDetails.fileName
                      }
                      className="h-7 w-full rounded bg-black px-2 text-xs font-semibold text-white hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSavingImageName ? "Saving..." : "Save"}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h2
                    id={`canvas-image-details-title-${imageDetails.id}`}
                    className="my-2 px-2 text-xs font-semibold leading-tight"
                  >
                    Image details
                  </h2>
                  <dl className="grid gap-1 px-2 py-1 font-semibold">
                    <div className="flex flex-col items-start gap-">
                      <dt className="shrink-0 text-black">File name</dt>
                      <dd className="break-all">
                        <button
                          type="button"
                          onClick={() => {
                            setImageNameDraft(imageDetails.fileName);
                            setImageNameError(null);
                            setIsEditingImageName(true);
                          }}
                          className="cursor-pointer text-left mute font-semibold underline decoration-dotted underline-offset-2 hover:text-black/60"
                        >
                          {imageDetails.fileName}
                        </button>
                      </dd>
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <dt className="shrink-0 text-black">Source</dt>
                      <dd className="break-all font-semibold">
                        {imageDetails.sourceUrl ? (
                          <a
                            href={imageDetails.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-dotted underline-offset-2 hover:text-black/60"
                          >
                            {imageDetails.sourceUrl}
                          </a>
                        ) : (
                          <span className="mute">Local upload</span>
                        )}
                      </dd>
                    </div>
                    {[
                      [
                        "Date created",
                        formatCanvasImageDate(imageDetails.createdAt),
                      ],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex flex-col items-start gap-1"
                      >
                        <dt className="shrink-0 text-black">{label}</dt>
                        <dd className="break-all mute font-semibold">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-2 flex w-full justify-end pt-2">
                    <button
                      type="button"
                      onClick={requestClose}
                      disabled={isClosing}
                      className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                    >
                      Close
                    </button>
                  </div>
                </>
              )}
            </section>
          )}
        </AnimatedModal>
      )}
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
