"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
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
  Delete,
  RotateCcwSquare,
  RotateCwSquare,
  Search,
  ZoomIn,
  ZoomOut,
  Globe,
  Pause,
  Play,
  X,
} from "lucide-react";
import Link from "next/link";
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
import { signOut } from "../auth/actions";
import AnimatedModal from "../components/AnimatedModal";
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
  signedUrl: string;
  sourceFile?: File;
};

type CanvasSnapshot = {
  shapes: CanvasShape[];
  images: CanvasImage[];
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
  created_at: string;
};

type CanvasState = {
  shapes: CanvasShape[];
  panX: number;
  panY: number;
  zoom: number;
  gridVisible: boolean;
  gridOpacity: number;
  snapToGrid: boolean;
};

type CanvasStateRow = {
  shapes: CanvasShape[];
  pan_x: number;
  pan_y: number;
  zoom: number;
  grid_visible: boolean;
  grid_opacity: number;
  snap_to_grid: boolean;
};

type CanvasDrag = {
  pointerId: number;
  startX: number;
  startY: number;
} & (
  | { kind: "pan"; panX: number; panY: number }
  | { kind: "shape"; shapeId: number; shapeX: number; shapeY: number }
  | { kind: "image"; imageId: string; imageX: number; imageY: number }
);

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

function getCanvasClipboardUrl(clipboardData: DataTransfer) {
  const plainText = clipboardData.getData("text/plain").trim();
  const plainUrl = plainText
    .match(/https?:\/\/[^\s"'<>]+/i)?.[0]
    ?.replace(/[),.;!?]+$/, "");
  if (plainUrl) return plainUrl;

  const html = clipboardData.getData("text/html");
  if (!html) return null;

  const href = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("a[href]")
    ?.getAttribute("href");
  return href && /^https?:\/\//i.test(href) ? href : null;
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

async function getCanvasMediaUpload(
  projectId: string,
  file: File,
  storagePath?: string,
): Promise<CanvasMediaUpload> {
  const result = await requestCanvasMediaApi({
    action: "upload",
    projectId,
    mimeType: file.type,
    fileSize: file.size,
    storagePath,
  });
  if (
    typeof result.storagePath !== "string" ||
    typeof result.uploadUrl !== "string" ||
    typeof result.signedUrl !== "string"
  ) {
    throw new Error("Cloudflare returned an incomplete upload response.");
  }

  return {
    storagePath: result.storagePath,
    uploadUrl: result.uploadUrl,
    signedUrl: result.signedUrl,
  };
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

async function removeCanvasMediaObject(
  projectId: string,
  storagePath: string,
  storageProvider: "supabase" | "r2",
) {
  if (storageProvider === "r2") {
    await requestCanvasMediaApi({
      action: "delete",
      projectId,
      storagePath,
    });
    return;
  }

  const { error } = await createBrowserSupabaseClient()
    .storage.from(CANVAS_IMAGE_BUCKET)
    .remove([storagePath]);
  if (error) throw error;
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

function isMissingCanvasImageSourceColumn(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);
  return (
    ["42703", "PGRST204"].includes(code) &&
    message.toLowerCase().includes("source_url")
  );
}

function getCanvasImageErrorMessage(error: unknown) {
  const { code, message } = getCanvasErrorDetails(error);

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
    code === "42501" ||
    message.toLowerCase().includes("row-level security")
  ) {
    return "You do not have permission to change this project's canvas.";
  }

  return message || "Could not save this canvas. Please try again.";
}

const panelClass =
  "absolute bottom-2 flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white";
const CANVAS_GRID_SIZE = 24;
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
const CANVAS_VIDEO_MIGRATION =
  "supabase/migrations/20261213160000_canvas_video_media.sql";
const CANVAS_MEDIA_R2_MIGRATION =
  "supabase/migrations/20261214014500_canvas_media_r2.sql";
const CANVAS_STATE_MIGRATION =
  "supabase/migrations/20261213112500_project_canvas_state.sql";
const CANVAS_VIDEO_AUTOPLAY_STORAGE_KEY = "supasight-canvas-video-autoplay";
const canvasVideoAutoplaySubscribers = new Set<() => void>();
let canvasVideoAutoplayFallback = true;
let canvasVideoAutoplayStorageErrorReported = false;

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

const buttonClass =
  "flex items-center  cursor-pointer rounded-lg hover:bg-[#555] p-1 w-8 h-8 justify-center hover:bg-";
const buttonClass2 =
  "flex items-center  cursor-pointer text-xs   pr-2 font-semibold gap-1 rounded-lg hover:bg-[#555] p-1 w-fit h-8 justify-center hover:bg-white/20";
const buttonControls =
  "flex items-center  cursor-pointer rounded-lg bg-[#555] p-1 w-8 h-8 justify-center hover:bg-white/30";
const commands = [
  { label: "Copy", shortcut: "⌘ C" },
  { label: "Delete", shortcut: "⌫" },
  { label: "Paste", shortcut: "⌘ V" },
  { label: "Select all", shortcut: "⌘ A" },
  { label: "Undo", shortcut: "⌘ Z" },
  { label: "Square", shortcut: "s" },
  { label: "circle", shortcut: "o" },
  { label: "line", shortcut: "l" },
];

function CanvasPage({ projectId }: { projectId: string | null }) {
  const router = useRouter();
  const { showProjectTransition } = useProjectTransition();
  const { sidebarOpen, setSidebarOpen } = useSidebarPreference();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [shapePickerOpen, setShapePickerOpen] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [activeTool, setActiveTool] = useState("Select");
  const [selectedShape, setSelectedShape] = useState<CanvasShapeKind>("Square");
  const [canvasShapes, setCanvasShapes] = useState<CanvasShape[]>([]);
  const [canvasImages, setCanvasImagesState] = useState<CanvasImage[]>([]);
  const canvasImagesRef = useRef<CanvasImage[]>([]);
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
  const importingLinkRef = useRef(false);
  const [isEditingImageName, setIsEditingImageName] = useState(false);
  const [imageNameDraft, setImageNameDraft] = useState("");
  const [isSavingImageName, setIsSavingImageName] = useState(false);
  const [imageNameError, setImageNameError] = useState<string | null>(null);
  const [selectedCanvasItem, setSelectedCanvasItem] = useState<string | null>(
    null,
  );
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [canvasError, setCanvasError] = useState<string | null>(null);
  const canvasVideoAutoplay = useSyncExternalStore(
    subscribeToCanvasVideoAutoplay,
    getCanvasVideoAutoplaySnapshot,
    () => true,
  );
  const [playingCanvasVideoIds, setPlayingCanvasVideoIds] = useState(
    () => new Set<string>(),
  );
  const commandRows = Math.ceil(commands.length / 4);
  const menuRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const zoomPanelRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasWorldRef = useRef<HTMLDivElement>(null);
  const canvasPanRef = useRef({ x: 0, y: 0 });
  const canvasZoomRef = useRef(1);
  const canvasShapeIdRef = useRef(0);
  const canvasStateRef = useRef<CanvasState>({
    shapes: [],
    panX: 0,
    panY: 0,
    zoom: 1,
    gridVisible: false,
    gridOpacity: 50,
    snapToGrid: false,
  });
  const canvasStateLoadedRef = useRef(!isProjectId(projectId));
  const canvasStateSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const canvasStateSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const canvasDragRef = useRef<CanvasDrag | null>(null);
  const deletingCanvasImageIdsRef = useRef(new Set<string>());
  const [isPanning, setIsPanning] = useState(false);
  const [movingCanvasItem, setMovingCanvasItem] = useState<string | null>(null);
  const [canvasGridVisible, setCanvasGridVisible] = useState(false);
  const [canvasGridOpacity, setCanvasGridOpacity] = useState(50);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [hasCanvasContent, setHasCanvasContent] = useState(false);
  const [zoomCollapsedSize, setZoomCollapsedSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  function setCanvasImages(
    update: CanvasImage[] | ((images: CanvasImage[]) => CanvasImage[]),
  ) {
    const images =
      typeof update === "function" ? update(canvasImagesRef.current) : update;
    canvasImagesRef.current = images;
    setCanvasImagesState(images);
  }

  function getCanvasSnapshot(): CanvasSnapshot {
    return {
      shapes: canvasStateRef.current.shapes.map((shape) => ({ ...shape })),
      images: canvasImagesRef.current.map((image) => ({ ...image })),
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

  const scheduleCanvasStateSave = useCallback(() => {
    const canvasProjectId = projectId;
    if (!isProjectId(canvasProjectId) || !canvasStateLoadedRef.current) return;
    if (canvasStateSaveTimerRef.current) {
      clearTimeout(canvasStateSaveTimerRef.current);
    }

    canvasStateSaveTimerRef.current = setTimeout(() => {
      canvasStateSaveTimerRef.current = null;
      const state = {
        ...canvasStateRef.current,
        shapes: [...canvasStateRef.current.shapes],
      };
      canvasStateSaveQueueRef.current = canvasStateSaveQueueRef.current.then(
        async () => {
          try {
            const { error } = await createBrowserSupabaseClient()
              .from("project_canvas_states")
              .upsert(
                {
                  project_id: canvasProjectId,
                  shapes: state.shapes,
                  pan_x: state.panX,
                  pan_y: state.panY,
                  zoom: state.zoom,
                  grid_visible: state.gridVisible,
                  grid_opacity: state.gridOpacity,
                  snap_to_grid: state.snapToGrid,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: "project_id" },
              );
            if (error) throw error;
          } catch (error) {
            console.error("Could not save project canvas state:", error);
            setCanvasError(getCanvasStateErrorMessage(error));
          }
        },
      );
    }, 400);
  }, [projectId]);

  function updateCanvasShapes(
    update: (shapes: CanvasShape[]) => CanvasShape[],
  ) {
    const shapes = update(canvasStateRef.current.shapes);
    canvasStateRef.current = { ...canvasStateRef.current, shapes };
    setCanvasShapes(shapes);
    scheduleCanvasStateSave();
  }

  const setCanvasPan = useCallback(
    (x: number, y: number) => {
      canvasPanRef.current = { x, y };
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
    [scheduleCanvasStateSave],
  );

  const updateCanvasZoom = useCallback(
    (nextZoom: number) => {
      const zoom = Math.min(
        MAX_CANVAS_ZOOM,
        Math.max(MIN_CANVAS_ZOOM, nextZoom),
      );
      canvasZoomRef.current = zoom;
      canvasStateRef.current = { ...canvasStateRef.current, zoom };
      setCanvasZoom(zoom);
      scheduleCanvasStateSave();
    },
    [scheduleCanvasStateSave],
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

  function changeCanvasZoom(direction: -1 | 1) {
    updateCanvasZoom(
      Math.round((canvasZoomRef.current + direction * CANVAS_ZOOM_STEP) * 100) /
        100,
    );
  }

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

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (applyingCanvasHistoryRef.current || isImportingLink) return;
    if (activeTool === "Shape") return;
    if (!event.isPrimary || event.button !== 0) return;

    const eventTarget = event.target instanceof Element ? event.target : null;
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

    if (activeTool === "Erase") {
      const shapeElement = eventTarget?.closest<HTMLElement>(
        "[data-canvas-shape-id]",
      );
      const shapeId = Number(shapeElement?.dataset.canvasShapeId);
      const shape = canvasShapes.find(
        (canvasShape) => canvasShape.id === shapeId,
      );
      if (shape) {
        const before = getCanvasSnapshot();
        updateCanvasShapes((shapesOnCanvas) =>
          shapesOnCanvas.filter((canvasShape) => canvasShape.id !== shape.id),
        );
        recordCanvasHistory(before, getCanvasSnapshot());
        setSelectedCanvasItem((selected) =>
          selected === `shape:${shape.id}` ? null : selected,
        );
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
      setSelectedCanvasItem(`shape:${shape.id}`);
      canvasDragRef.current = {
        kind: "shape",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        shapeId: shape.id,
        shapeX: shape.x,
        shapeY: shape.y,
      };
      setMovingCanvasItem(`shape:${shape.id}`);
      return;
    }

    const imageElement = target?.closest<HTMLElement>("[data-canvas-image-id]");
    const imageId = imageElement?.dataset.canvasImageId;
    const image = canvasImages.find(
      (canvasImage) => canvasImage.id === imageId,
    );
    if (image) {
      setSelectedCanvasItem(`image:${image.id}`);
      canvasDragRef.current = {
        kind: "image",
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        imageId: image.id,
        imageX: image.x,
        imageY: image.y,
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

  function handleCanvasClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (applyingCanvasHistoryRef.current || isImportingLink) return;
    if (activeTool !== "Shape") return;
    if (
      event.target instanceof Element &&
      event.target.closest("[data-canvas-image-id]")
    ) {
      return;
    }
    const position = getCanvasPosition(event.clientX, event.clientY);
    if (!position) return;

    canvasRef.current?.focus({ preventScroll: true });
    const id = canvasShapeIdRef.current++;
    const before = getCanvasSnapshot();
    updateCanvasShapes((shapesOnCanvas) => [
      ...shapesOnCanvas,
      {
        id,
        kind: selectedShape,
        x: position.x,
        y: position.y,
      },
    ]);
    recordCanvasHistory(before, getCanvasSnapshot());
    setSelectedCanvasItem(`shape:${id}`);
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = canvasDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    if (drag.kind === "pan") {
      setCanvasPan(
        drag.panX + event.clientX - drag.startX,
        drag.panY + event.clientY - drag.startY,
      );
      return;
    }

    const position = getDraggedPosition(drag, event.clientX, event.clientY);
    if (drag.kind === "shape") {
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.map((canvasShape) =>
          canvasShape.id === drag.shapeId
            ? { ...canvasShape, ...position }
            : canvasShape,
        ),
      );
    } else {
      setCanvasImages((images) =>
        images.map((image) =>
          image.id === drag.imageId ? { ...image, ...position } : image,
        ),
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

    if (canvasElement.hasPointerCapture(pointerId)) {
      canvasElement.releasePointerCapture(pointerId);
    }

    if (drag.kind === "shape") {
      const position = getDraggedPosition(drag, event.clientX, event.clientY);
      if (position.x !== drag.shapeX || position.y !== drag.shapeY) {
        const after = getCanvasSnapshot();
        after.shapes = after.shapes.map((shape) =>
          shape.id === drag.shapeId ? { ...shape, ...position } : shape,
        );
        const before = {
          ...after,
          shapes: after.shapes.map((shape) =>
            shape.id === drag.shapeId
              ? { ...shape, x: drag.shapeX, y: drag.shapeY }
              : shape,
          ),
        };
        updateCanvasShapes(() => after.shapes);
        recordCanvasHistory(before, after);
      }
    } else if (drag.kind === "image" && isProjectId(projectId)) {
      const position = getDraggedPosition(drag, event.clientX, event.clientY);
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
        setCanvasImages((images) =>
          images.map((image) =>
            image.id === drag.imageId ? { ...image, ...position } : image,
          ),
        );
        if (await saveCanvasImagePosition(drag, position)) {
          recordCanvasHistory(before, after);
        }
      }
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
          target.y !== image.y
        );
      });

    if (imagesChanged && !isProjectId(projectId)) {
      throw new Error("Open a saved project before changing image history.");
    }

    const client = imagesChanged ? createBrowserSupabaseClient() : null;
    const bucket = client?.storage.from(CANVAS_IMAGE_BUCKET);
    const restoredImages: CanvasImage[] = [];

    for (const target of targetImages) {
      const current = currentImages.find((image) => image.id === target.id);
      if (!current) {
        if (!client || !isProjectId(projectId)) {
          throw new Error(
            "Open a saved project before changing image history.",
          );
        }

        if (!target.storagePath && target.sourceUrl) {
          const { error } = await client.from("project_canvas_images").upsert(
            {
              id: target.id,
              project_id: projectId,
              storage_path: null,
              storage_provider: target.storageProvider,
              source_url: target.sourceUrl,
              file_name: target.fileName,
              mime_type: null,
              file_size: null,
              x: target.x,
              y: target.y,
              created_at: target.createdAt,
            },
            { onConflict: "id" },
          );
          if (error) throw error;
          restoredImages.push({
            ...target,
            signedUrl: target.sourceUrl,
            sourceFile: undefined,
          });
          continue;
        }

        if (
          !target.storagePath ||
          !target.sourceFile ||
          !target.mimeType ||
          !bucket
        ) {
          throw new Error(
            "The image file is unavailable for restoring this change.",
          );
        }

        const storagePath = target.storagePath;
        let signedUrl: string;
        if (target.storageProvider === "r2") {
          const upload = await getCanvasMediaUpload(
            projectId,
            target.sourceFile,
            storagePath,
          );
          try {
            await uploadCanvasMediaToR2(target.sourceFile, upload.uploadUrl);
          } catch (error) {
            await removeIncompleteCanvasImage(
              projectId,
              storagePath,
              target.storageProvider,
            );
            throw error;
          }
          signedUrl = upload.signedUrl;
        } else {
          try {
            const { error: uploadError } = await bucket.upload(
              storagePath,
              target.sourceFile,
              { contentType: target.mimeType, upsert: true },
            );
            if (uploadError) throw uploadError;

            const { data: signed, error: signedUrlError } =
              await bucket.createSignedUrl(
                storagePath,
                CANVAS_IMAGE_URL_TTL,
              );
            if (signedUrlError || !signed) {
              throw (
                signedUrlError ??
                new Error("Could not prepare the image preview.")
              );
            }
            signedUrl = signed.signedUrl;
          } catch (error) {
            await removeIncompleteCanvasImage(
              projectId,
              storagePath,
              target.storageProvider,
            );
            throw error;
          }
        }

        try {
          const { error: restoreError } = await client
            .from("project_canvas_images")
            .upsert(
              {
                id: target.id,
                project_id: projectId,
                storage_path: storagePath,
                storage_provider: target.storageProvider,
                source_url: target.sourceUrl,
                file_name: target.fileName,
                mime_type: target.mimeType,
                file_size: target.fileSize,
                x: target.x,
                y: target.y,
                created_at: target.createdAt,
              },
              { onConflict: "id" },
            );
          if (restoreError) throw restoreError;

          restoredImages.push({
            ...target,
              signedUrl,
            sourceFile: undefined,
          });
        } catch (error) {
          const { error: rowCleanupError } = await client
            .from("project_canvas_images")
            .delete()
            .eq("id", target.id)
            .eq("project_id", projectId);
          try {
            await removeCanvasMediaObject(
              projectId,
              storagePath,
              target.storageProvider,
            );
          } catch (fileCleanupError) {
            console.error(
              "Could not clean up an incomplete canvas history restore:",
              {
                rowCleanupError,
                fileCleanupError,
              },
            );
          }
          if (rowCleanupError) {
            console.error(
              "Could not remove incomplete canvas history metadata:",
              rowCleanupError,
            );
          }
          throw error;
        }
        continue;
      }

      const restoredImage = {
        ...target,
        signedUrl: current.signedUrl,
        sourceFile: undefined,
      };
      if (
        target.fileName !== current.fileName ||
        target.x !== current.x ||
        target.y !== current.y
      ) {
        if (!client || !isProjectId(projectId)) {
          throw new Error(
            "Open a saved project before changing image history.",
          );
        }
        const { data, error } = await client
          .from("project_canvas_images")
          .update({
            file_name: target.fileName,
            x: target.x,
            y: target.y,
          })
          .eq("id", target.id)
          .eq("project_id", projectId)
          .select("id")
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          throw new Error(
            "You do not have permission to change image history.",
          );
        }
      }
      restoredImages.push(restoredImage);
    }

    const removedImages = currentImages.filter(
      (image) => !targetImages.some((target) => target.id === image.id),
    );
    for (const image of removedImages) {
      if (!client || !isProjectId(projectId)) {
        throw new Error("Open a saved project before changing image history.");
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
        throw new Error("You do not have permission to change image history.");

      if (image.storagePath) {
        try {
          await removeCanvasMediaObject(
            projectId,
            image.storagePath,
            image.storageProvider,
          );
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

    updateCanvasShapes(() => snapshot.shapes);
    setCanvasImages(restoredImages);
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

  async function deleteCanvasImage(image: CanvasImage) {
    if (
      applyingCanvasHistoryRef.current ||
      isImportingLink ||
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

        const lastModified = Date.parse(image.createdAt);
        sourceFile = new File([imageData], image.fileName, {
          type: image.mimeType ?? "",
          lastModified: Number.isFinite(lastModified)
            ? lastModified
            : Date.now(),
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

      try {
        if (image.storagePath) {
          await removeCanvasMediaObject(
            projectId,
            image.storagePath,
            image.storageProvider,
          );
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
      if (deleteHistoryIndex >= 0) {
        undoHistoryRef.current.splice(deleteHistoryIndex, 1);
      }
      const historyEntriesToRestore =
        deleteHistoryIndex >= 0
          ? undoHistoryRef.current.slice(deleteHistoryIndex)
          : undoHistoryRef.current;
      for (const entry of historyEntriesToRestore) {
        entry.before = restoreImageInCanvasSnapshot(
          entry.before,
          imageForRollback,
          imageIndex,
        );
        entry.after = restoreImageInCanvasSnapshot(
          entry.after,
          imageForRollback,
          imageIndex,
        );
      }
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

  async function deleteCanvasItem(itemKey: string | null) {
    if (!itemKey || applyingCanvasHistoryRef.current || isImportingLink) {
      return;
    }

    if (itemKey.startsWith("shape:")) {
      const shapeId = Number(itemKey.slice("shape:".length));
      if (!Number.isInteger(shapeId)) return;

      const before = getCanvasSnapshot();
      updateCanvasShapes((shapesOnCanvas) =>
        shapesOnCanvas.filter((shape) => shape.id !== shapeId),
      );
      recordCanvasHistory(before, getCanvasSnapshot());
      setSelectedCanvasItem((selected) =>
        selected === itemKey ? null : selected,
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

  async function removeIncompleteCanvasImage(
    projectId: string,
    storagePath: string,
    storageProvider: "supabase" | "r2",
  ) {
    try {
      await removeCanvasMediaObject(projectId, storagePath, storageProvider);
    } catch (error) {
      console.error("Could not remove an incomplete image upload:", error);
    }
  }

  async function uploadCanvasImage(
    file: File,
    projectId: string,
    position: { x: number; y: number },
    sourceUrl: string | null = null,
  ): Promise<CanvasImage> {
    if (!isSupportedCanvasImageType(file.type)) {
      throw new Error(
        "Choose a PNG, JPEG, WebP, GIF, AVIF image, or an MP4/WebM video.",
      );
    }
    const maxSize = isCanvasVideoType(file.type)
      ? CANVAS_VIDEO_MAX_SIZE
      : CANVAS_IMAGE_MAX_SIZE;
    if (file.size === 0 || file.size > maxSize) {
      throw new Error(
        isCanvasVideoType(file.type)
          ? "Videos must be 50 MB or smaller."
          : "Images must be 10 MB or smaller.",
      );
    }
    if (!file.name.trim() || file.name.length > 255) {
      throw new Error("Image file names must be between 1 and 255 characters.");
    }

    const upload = await getCanvasMediaUpload(projectId, file);
    try {
      await uploadCanvasMediaToR2(file, upload.uploadUrl);
    } catch (error) {
      await removeIncompleteCanvasImage(
        projectId,
        upload.storagePath,
        "r2",
      );
      throw error;
    }

    const client = createBrowserSupabaseClient();
    const { data: image, error: insertError } = await client
      .from("project_canvas_images")
      .insert({
        project_id: projectId,
        storage_path: upload.storagePath,
        storage_provider: "r2",
        source_url: sourceUrl,
        file_name: file.name,
        mime_type: file.type,
        file_size: file.size,
        x: position.x,
        y: position.y,
      })
      .select(
        "id, storage_path, storage_provider, source_url, file_name, mime_type, file_size, x, y, created_at",
      )
      .single();

    if (insertError || !image) {
      await removeIncompleteCanvasImage(
        projectId,
        upload.storagePath,
        "r2",
      );
      throw (
        insertError ?? new Error("Could not save the image to this project.")
      );
    }

    return {
      id: image.id,
      storageProvider: image.storage_provider,
      storagePath: image.storage_path,
      sourceUrl: image.source_url,
      fileName: image.file_name,
      fileSize: image.file_size,
      mimeType: image.mime_type,
      createdAt: image.created_at,
      x: image.x,
      y: image.y,
      signedUrl: upload.signedUrl,
    };
  }

  async function importCanvasImageFromUrl(
    value: string,
    dropPosition?: { x: number; y: number },
  ) {
    if (importingLinkRef.current) return;
    if (!isProjectId(projectId)) {
      throw new Error("Open a saved project before importing image links.");
    }
    if (
      isUploadingImages ||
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

    importingLinkRef.current = true;
    setIsImportingLink(true);
    setCanvasError(null);
    try {
      const shouldResolve =
        isSupportedImportPlatform(platform) && !isDirectMediaUrl(url);
      const mediaItems = shouldResolve
        ? await resolveCanvasMedia(url.href, projectId)
        : [{ url: url.href, kind: "image" as const }];

      const before = getCanvasSnapshot();
      const failures: string[] = [];
      let lastImportedId: string | null = null;
      let importedCount = 0;
      const basePosition = dropPosition ??
        getCanvasCenterPosition() ?? { x: 0, y: 0 };

      for (const [index, item] of mediaItems.entries()) {
        try {
          const mediaUrl = parseCanvasHttpsUrl(item.url);
          const file = await downloadCanvasImage(
            mediaUrl,
            projectId,
            item.fileName,
          );
          const position = snapCanvasPosition(
            basePosition.x + index * 32,
            basePosition.y + index * 32,
          );
          const importedImage = await uploadCanvasImage(
            file,
            projectId,
            position,
            url.href,
          );
          setCanvasImages((images) => [
            ...images,
            { ...importedImage, sourceFile: file },
          ]);
          lastImportedId = importedImage.id;
          importedCount += 1;
        } catch (error) {
          console.error("Could not import resolved media item:", error);
          failures.push(getCanvasImageErrorMessage(error));
        }
      }

      if (lastImportedId) {
        recordCanvasHistory(before, getCanvasSnapshot());
        setSelectedCanvasItem(`image:${lastImportedId}`);
      }

      if (failures.length > 0 && importedCount === 0) {
        throw new Error(failures[0]);
      }
      if (failures.length > 0) {
        setCanvasError(
          `Imported ${importedCount} of ${mediaItems.length}. ${failures[0]}`,
        );
      }
    } finally {
      importingLinkRef.current = false;
      setIsImportingLink(false);
    }
  }

  async function uploadCanvasImages(
    files: File[],
    dropPosition?: { x: number; y: number },
  ) {
    if (files.length === 0) return;
    if (applyingCanvasHistoryRef.current || isImportingLink) return;
    if (!isProjectId(projectId)) {
      setCanvasError("Open a saved project before uploading images.");
      return;
    }
    if (isUploadingImages) return;

    setIsUploadingImages(true);
    setCanvasError(null);
    const failures: string[] = [];
    const basePosition = dropPosition ??
      getCanvasCenterPosition() ?? { x: 0, y: 0 };

    try {
      for (const [index, file] of files.entries()) {
        const offset = index * 32;
        const position = snapCanvasPosition(
          basePosition.x + offset,
          basePosition.y + offset,
        );

        try {
          const before = getCanvasSnapshot();
          const uploadedImage = await uploadCanvasImage(
            file,
            projectId,
            position,
          );
          setCanvasImages((images) => [...images, uploadedImage]);
          const after = getCanvasSnapshot();
          after.images = after.images.map((image) =>
            image.id === uploadedImage.id
              ? { ...image, sourceFile: file }
              : image,
          );
          recordCanvasHistory(before, after);
        } catch (error) {
          console.error(`Could not upload image "${file.name}":`, error);
          failures.push(`${file.name}: ${getCanvasImageErrorMessage(error)}`);
        }
      }
    } finally {
      setIsUploadingImages(false);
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
  }

  function handleImageInputChange(event: ReactChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    void uploadCanvasImages(files);
  }

  function addCanvasLinkCard(
    value: string,
    position?: { x: number; y: number },
  ) {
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

  async function handleLinkImageImport() {
    setLinkImportError(null);
    try {
      await importCanvasImageFromUrl(linkImportUrl);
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
      void uploadCanvasImages(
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
      void importCanvasImageFromUrl(url.href, position).catch(
        (error: unknown) => {
          console.error(
            "Could not import pasted inspiration media URL:",
            error,
          );
          setCanvasError(getCanvasImageErrorMessage(error));
        },
      );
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
    if (applyingCanvasHistoryRef.current) return;
    const key = event.key.toLowerCase();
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

      if (!menuRef.current?.contains(event.target)) {
        setMenuOpen(false);
        setSearchOpen(false);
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
      previousGestureScale = 1;
    };
    const handleGestureChange = (event: Event) => {
      event.preventDefault();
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
  }, [setCanvasPan, updateCanvasZoom]);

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
    if (!canvasWorld) return;

    canvasWorld.style.transform = `translate3d(${canvasPanRef.current.x}px, ${canvasPanRef.current.y}px, 0) scale(${canvasZoom})`;
  }, [canvasZoom]);

  useEffect(() => {
    if (!isProjectId(projectId)) {
      canvasStateLoadedRef.current = true;
      return;
    }

    let active = true;
    async function loadCanvasState() {
      try {
        const { data: savedState, error } = await createBrowserSupabaseClient()
          .from("project_canvas_states")
          .select(
            "shapes, pan_x, pan_y, zoom, grid_visible, grid_opacity, snap_to_grid",
          )
          .eq("project_id", projectId)
          .maybeSingle()
          .returns<CanvasStateRow>();

        if (error) throw error;
        if (!active || !savedState) return;

        const state: CanvasState = {
          shapes: savedState.shapes,
          panX: savedState.pan_x,
          panY: savedState.pan_y,
          zoom: savedState.zoom,
          gridVisible: savedState.grid_visible,
          gridOpacity: savedState.grid_opacity,
          snapToGrid: savedState.snap_to_grid,
        };
        canvasStateRef.current = state;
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
        if (active) canvasStateLoadedRef.current = true;
      }
    }

    void loadCanvasState();
    return () => {
      active = false;
    };
  }, [projectId, setCanvasPan, updateCanvasZoom]);

  useEffect(() => {
    if (!isProjectId(projectId)) return;
    const canvasProjectId = projectId;

    let active = true;
    async function loadCanvasImages() {
      try {
        const client = createBrowserSupabaseClient();
        const { data: images, error } = await client
          .from("project_canvas_images")
          .select(
            "id, storage_path, storage_provider, source_url, file_name, mime_type, file_size, x, y, created_at",
          )
          .eq("project_id", projectId)
          .order("created_at", { ascending: true })
          .returns<CanvasImageRow[]>();

        let canvasImages = images;
        if (isMissingCanvasImageSourceColumn(error)) {
          const { data: legacyImages, error: legacyError } = await client
            .from("project_canvas_images")
            .select(
              "id, storage_path, storage_provider, file_name, mime_type, file_size, x, y, created_at",
            )
            .eq("project_id", projectId)
            .order("created_at", { ascending: true })
            .returns<CanvasImageRow[]>();
          if (legacyError) throw legacyError;
          if (!legacyImages) {
            throw new Error("Could not retrieve project inspiration images.");
          }
          canvasImages = legacyImages;
          if (active) {
            setCanvasError(
              `Existing uploads are shown, but link imports require running ${CANVAS_IMAGE_SOURCES_MIGRATION} in Supabase.`,
            );
          }
        } else if (error) {
          throw error;
        }
        if (!canvasImages) {
          throw new Error("Could not retrieve project inspiration images.");
        }

        const r2StoragePaths: string[] = [];
        for (const image of canvasImages) {
          if (image.storage_provider === "r2" && image.storage_path) {
            r2StoragePaths.push(image.storage_path);
          }
        }
        const r2SignedUrls =
          r2StoragePaths.length > 0
            ? await getCanvasMediaReadUrls(canvasProjectId, r2StoragePaths)
            : new Map<string, string>();
        const bucket = client.storage.from(CANVAS_IMAGE_BUCKET);
        const hydratedImages = await Promise.all(
          canvasImages.map(async (image) => {
            let signedUrl = image.source_url ?? null;
            if (image.storage_path) {
              if (image.storage_provider === "r2") {
                signedUrl = r2SignedUrls.get(image.storage_path) ?? null;
                if (!signedUrl) {
                  throw new Error("Could not prepare the image preview.");
                }
              } else {
                const { data, error: signedUrlError } =
                  await bucket.createSignedUrl(
                    image.storage_path,
                    CANVAS_IMAGE_URL_TTL,
                  );
                if (signedUrlError) throw signedUrlError;
                if (!data)
                  throw new Error("Could not prepare the image preview.");
                signedUrl = data.signedUrl;
              }
            }
            if (!signedUrl) {
              throw new Error(
                "An inspiration image has no source or stored file.",
              );
            }

            return {
              id: image.id,
              storageProvider: image.storage_provider,
              storagePath: image.storage_path,
              sourceUrl: image.source_url,
              fileName: image.file_name,
              fileSize: image.file_size,
              mimeType: image.mime_type,
              createdAt: image.created_at,
              x: image.x,
              y: image.y,
              signedUrl,
            };
          }),
        );

        if (active) setCanvasImages(hydratedImages);
      } catch (error) {
        const { code, message } = getCanvasErrorDetails(error);
        console.error("Could not load inspiration images:", { code, message });
        if (active) {
          setCanvasError(getCanvasImageErrorMessage(error));
        }
      }
    }

    void loadCanvasImages();
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    const canvasWorld = canvasWorldRef.current;
    if (!canvasWorld) return;

    const observer = new MutationObserver(() => {
      setHasCanvasContent(canvasWorld.childElementCount > 0);
    });
    observer.observe(canvasWorld, { childList: true });

    return () => observer.disconnect();
  }, []);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden overscroll-none bg-zinc-50 font-sans dark:bg-black">
      <div
        ref={canvasRef}
        role="application"
        aria-label={
          activeTool === "Shape"
            ? `Canvas. Click to place a ${selectedShape.toLowerCase()}.`
            : "Canvas. Drop image files or drag pictures from Dribbble, Unsplash, ArtStation, and Are.na. Paste supported page URLs to import media. Drag empty space to pan."
        }
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishCanvasPan}
        onClick={handleCanvasClick}
        onDragOver={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
        onPaste={handleCanvasPaste}
        onPointerCancel={finishCanvasPan}
        onLostPointerCapture={() => {
          canvasDragRef.current = null;
          setIsPanning(false);
          setMovingCanvasItem(null);
        }}
        onKeyDown={handleCanvasKeyDown}
        className={`absolute inset-0 z-0 touch-none select-none overflow-hidden outline-none ${
          activeTool === "Shape"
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
              activeTool === "Erase"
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
                    className=" text-xs overflow-hidden line-clamp-1 break-words font-semibold leading-tight text-black/50"
                  >
                    {shape.url}
                  </a>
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
          {canvasImages.map((image) => (
            <div
              key={image.id}
              data-canvas-image-id={image.id}
              role="group"
              aria-label={`Image ${image.fileName}`}
              className={`pointer-events-auto absolute w-fit -translate-x-1/2 -translate-y-1/2 ${
                activeTool === "Erase"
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
              }}
              title="Right-click to view image details"
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setImageDetails(image);
              }}
            >
              {image.mimeType && isCanvasVideoType(image.mimeType) ? (
                <div className="relative h-fit w-fit">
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
                    onPlay={() => updateCanvasVideoPlayingState(image.id, true)}
                    onPause={() =>
                      updateCanvasVideoPlayingState(image.id, false)
                    }
                    className="pointer-events-auto block h-auto w-auto bg-zinc-200/80 object-contain dark:bg-zinc-800/80"
                    style={{
                      maxHeight: "32rem",
                      maxWidth: "min(80vw, 32rem)",
                    }}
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
                <img
                  src={image.signedUrl}
                  alt={image.fileName}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none block h-auto w-auto bg-zinc-200/80 object-contain dark:bg-zinc-800/80"
                  style={{ maxHeight: "32rem", maxWidth: "min(80vw, 32rem)" }}
                />
              )}
              <span
                className="pointer-events-none absolute hidden left-0 top-full mt-1 block truncate text-[11px] mute font-semibold dark:text-zinc-300"
                style={{ maxWidth: "min(80vw, 32rem)" }}
              >
                {image.fileName}
              </span>
            </div>
          ))}
        </div>
        {isDraggingFiles && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 z-30 rounded-2xl border-2 border-dashed border-sky-500 bg-sky-500/5"
          />
        )}
      </div>

      {(canvasError || isUploadingImages || isImportingLink) && (
        <div className="absolute left-1/2 font-semibold top-14 z-40 flex max-w-[30vw] -translate-x-1/2 items-center gap-2 rounded-xl border  border-black/10  bg-white  px-2 py-2 text-xs text-black shadow-lg">
          {canvasError ? (
            <p role="alert" className="break-words">
              {canvasError}
            </p>
          ) : (
            <div role="status" className="flex items-center gap-2">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                className="shrink-0 animate-spin"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 2V6M12 18V22M6 12H2M22 12H18M19.0784 19.0784L16.25 16.25M19.0784 4.99994L16.25 7.82837M4.92157 19.0784L7.75 16.25M4.92157 4.99994L7.75 7.82837"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinecap="round"
                />
              </svg>
              <span>
                {isImportingLink ? "Importing media..." : "Uploading images..."}
              </span>
            </div>
          )}
          {canvasError && (
            <button
              type="button"
              aria-label="Dismiss canvas message"
              className="w-4 bg-[#D9D9D9] h-4 flex items-center justify-center rounded-sm mute"
              onClick={() => setCanvasError(null)}
            >
              <X size={14} />
            </button>
          )}
        </div>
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
        id="bottom-left-menu"
        className={`absolute bottom-2 left-2 flex origin-bottom-left transform-gpu rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[width,height,transform] duration-300 ease-out ${
          searchOpen
            ? "h-[70dvh] w-68 scale-100 items-start justify-start"
            : menuOpen
              ? "h-70 w-68 scale-100 items-start justify-start"
              : "h-10 w-19 scale-95 items-center justify-center"
        }`}
      >
        {menuOpen && (
          <div className="flex h-full w-full flex-col gap-2 p-1">
            <div className=" flex-col gap-1   w-full flex justify-end text-sm font-medium">
              <form action={signOut} className="hidden">
                <button
                  type="submit"
                  className="rounded-md px-2 py-2 text-xs text-left font-semiboldtext-white/70 transition bg-white/10 w-full hover:text-white"
                >
                  Sign out
                </button>
              </form>
              <div>
                <p className="mb-2 px-2 text-xs font-semibold leading-tight text-white/70">
                  Canvas Settings
                </p>

                <div className="flex min-h-10 flex-col gap-1 rounded-xl bg-white/10 p-2">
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
                </div>
                <div className="flex mt-2 min-h-10 flex-col gap-1 rounded-xl bg-white/10 p-2">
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
                <div className="flex mt-2 min-h-10 flex-col gap-1 rounded-xl bg-white/10 p-2">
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
        )}
        {searchOpen && (
          <div className="absolute inset-x-3 bottom-12 top-3 flex flex-col gap-2">
            <div className="flex w-full items-center gap-2 rounded-md bg-white/10 px-2 focus-within:border-white/30">
              <Search size={18} className="shrink-0 text-white/60" />
              <input
                type="text"
                aria-label="Search"
                placeholder="Search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="h-8 min-w-0 flex-1 bg-transparent text-sm font-medium text-white outline-none placeholder:text-white/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  className="shrink-0 cursor-pointe text-white/60 hover:text-white"
                  onClick={() => setSearchQuery("")}
                >
                  <Delete size={16} />
                </button>
              )}
            </div>
            <p className="flex flex-1 capitalize  items-center justify-center text-xs font-semibold">
              No results found
            </p>
          </div>
        )}
        <button
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="bottom-left-menu"
          className={`${buttonControls} absolute bottom-0.5 left-0.5 z-10`}
          onClick={() => {
            setSidebarOpen(false);
            setMenuOpen((open) => !open);
            setSearchOpen(false);
          }}
        >
          <IoMenuOutline size={20} className={iconClass} />
        </button>
        <button
          aria-label="Search"
          title="Search"
          aria-expanded={searchOpen}
          className={`${buttonControls} absolute bottom-0.5 left-[2.4rem] z-10`}
          onClick={() => {
            setSidebarOpen(false);
            setSearchOpen((open) => !open);
            setMenuOpen(false);
          }}
        >
          <Search size={20} className={iconClass} />
        </button>
      </div>

      <div
        ref={toolbarRef}
        className={`${panelClass} left-1/2 -translate-x-1/2 flex-col-reverse justify-start transition-[height] duration-300 ${
          shapePickerOpen ? "h-20" : commandMenuOpen ? "" : "h-10"
        }`}
        style={
          commandMenuOpen
            ? { height: `min(${commandRows * 44 + 40}px, 50dvh)` }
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
                    : isImportingLink || isUploadingImages
                      ? "Wait for the current image operation to finish"
                      : "Add a link card or import an image"
                }
                disabled={
                  !isProjectId(projectId) ||
                  isImportingLink ||
                  isUploadingImages
                }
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
                    : isUploadingImages
                      ? "Uploading images..."
                      : isImportingLink
                        ? "Wait for the current image operation to finish"
                        : "Add images"
                }
                disabled={
                  !isProjectId(projectId) ||
                  isUploadingImages ||
                  isImportingLink
                }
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
                ? "grid w-80 min-h-0 max-h-[calc(50dvh-2.75rem)] grid-cols-4 gap-1 overflow-y-auto overscroll-contain touch-pan-y"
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
              : commands.map(({ label, shortcut }) => (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    disabled={label === "Delete" && !selectedCanvasItem}
                    className="flex flex-col font-semibold capitalize items-center justify-center gap-0 whitespace-nowrap rounded-lg px-1 py-1 text-[11px] leading-4 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={() => {
                      if (label !== "Delete") return;
                      setCommandMenuOpen(false);
                      deleteSelectedCanvasItem();
                    }}
                  >
                    <span>{label}</span>
                    <span className="text-white/50">{shortcut}</span>
                  </button>
                ))}
          </div>
        )}
      </div>

      <div
        ref={zoomPanelRef}
        className="absolute bottom-2 right-2 flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[width,height] duration-300"
        style={
          zoomCollapsedSize
            ? {
                width: zoomMenuOpen ? 192 : zoomCollapsedSize.width,
                height: zoomMenuOpen ? 112 : zoomCollapsedSize.height,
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
              className="rounded-lg px-2 font-semibold capitalize py-2 text-left text-xs hover:bg-white/10"
              onClick={() => {
                updateCanvasZoom(1);
                setZoomMenuOpen(false);
              }}
            >
              Zoom to 100%
            </button>
            <button
              type="button"
              role="menuitem"
              className="rounded-lg px-2 font-semibold capitalize py-2 text-left text-xs hover:bg-white/10"
              onClick={() => setZoomMenuOpen(false)}
            >
              Zoom to fit
            </button>
          </div>
        )}
      </div>

      <Sidebar isOpen={sidebarOpen} />

      <div className="absolute left-2 top-2 z-20 flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white">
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
      <div className="absolute right-2 top-2 flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white">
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
        <OpenedProject projectId={projectId} />
      </Suspense>
      {isLinkImportOpen && (
        <AnimatedModal
          closeDisabled={isImportingLink}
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
                  className="my-2 px-2 text-xs font-semibold leading-tight"
                >
                  Add a link card or media
                </h2>
                <label
                  htmlFor="canvas-link-import-url"
                  className="px-2 text-xs font-semibold"
                >
                  Page or media URL
                </label>
                <input
                  autoFocus
                  id="canvas-link-import-url"
                  type="url"
                  inputMode="url"
                  placeholder="https://www.behance.net/gallery/..."
                  value={linkImportUrl}
                  required
                  disabled={isImportingLink || isClosing}
                  onChange={(event) => {
                    setLinkImportUrl(event.target.value);
                    setLinkImportError(null);
                  }}
                  className="mt-1 h-8 w-full rounded-md bg-black/10 px-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-black/15 disabled:opacity-50"
                />
                <p className="px-2 pt-2 text-[10px] text-black/50">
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
                    isImportingLink || isClosing || !linkImportUrl.trim()
                  }
                  onClick={() => void handleLinkImageImport()}
                  className="mt-3 h-8 w-full rounded border border-black/10 bg-white px-2 text-xs font-semibold text-black hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isImportingLink
                    ? "Importing media..."
                    : "Import media instead"}
                </button>
                <div className="mt-2 flex w-full justify-between gap-1 pt-1">
                  <button
                    type="button"
                    disabled={isImportingLink || isClosing}
                    onClick={requestClose}
                    className="h-7 w-full rounded bg-black/10 px-2 text-xs font-semibold text-black/60 hover:bg-black/20 hover:text-black disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isImportingLink || isClosing || !linkImportUrl.trim()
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
