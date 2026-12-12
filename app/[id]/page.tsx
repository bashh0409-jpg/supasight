"use client";

import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Delete,
  Home,
  RotateCcwSquare,
  RotateCwSquare,
  Search,
  ZoomIn,
  ZoomOut,
  Cone,
  Redo2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IoMenuOutline } from "react-icons/io5";
import { signOut } from "../auth/actions";
import LogoGradient from "../components/LogoGradient";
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
];

const panelClass =
  "absolute bottom-6 flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white";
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

export default function Page() {
  const router = useRouter();
  const { showProjectTransition } = useProjectTransition();
  const { sidebarOpen, setSidebarOpen } = useSidebarPreference();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [shapePickerOpen, setShapePickerOpen] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [selectedShape, setSelectedShape] = useState("Square");
  const commandRows = Math.ceil(commands.length / 4);
  const menuRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const zoomPanelRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasWorldRef = useRef<HTMLDivElement>(null);
  const canvasPanRef = useRef({ x: 0, y: 0 });
  const canvasDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [canvasGridVisible, setCanvasGridVisible] = useState(true);
  const [canvasGridOpacity, setCanvasGridOpacity] = useState(50);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [hasCanvasContent, setHasCanvasContent] = useState(false);
  const [zoomCollapsedSize, setZoomCollapsedSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  function setCanvasPan(x: number, y: number) {
    canvasPanRef.current = { x, y };
    if (canvasWorldRef.current) {
      canvasWorldRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
    if (canvasRef.current) {
      canvasRef.current.style.backgroundPosition = `${x}px ${y}px`;
    }
  }

  function handleCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    canvasDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: canvasPanRef.current.x,
      panY: canvasPanRef.current.y,
    };
    setIsPanning(true);
  }

  function handleCanvasPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = canvasDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setCanvasPan(
      drag.panX + event.clientX - drag.startX,
      drag.panY + event.clientY - drag.startY,
    );
  }

  function finishCanvasPan(event: ReactPointerEvent<HTMLDivElement>) {
    if (canvasDragRef.current?.pointerId !== event.pointerId) return;

    canvasDragRef.current = null;
    setIsPanning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleCanvasKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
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

    styles.forEach((style) => {
      style.overflow = "hidden";
      style.height = "100dvh";
    });
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      styles.forEach((style, index) => {
        style.overflow = previous[index].overflow;
        style.height = previous[index].height;
      });
    };
  }, []);

  useLayoutEffect(() => {
    const panel = zoomPanelRef.current;
    if (panel) {
      setZoomCollapsedSize({
        width: panel.offsetWidth,
        height: panel.offsetHeight,
      });
    }
  }, []);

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
        aria-label="Pannable canvas background. Drag to move, or use arrow keys."
        tabIndex={0}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={finishCanvasPan}
        onPointerCancel={finishCanvasPan}
        onLostPointerCapture={() => {
          canvasDragRef.current = null;
          setIsPanning(false);
        }}
        onKeyDown={handleCanvasKeyDown}
        className={`absolute inset-0 z-0 touch-none select-none overflow-hidden outline-none ${
          isPanning ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={{
          backgroundImage: canvasGridVisible
            ? `radial-gradient(circle, rgba(127, 127, 127, ${canvasGridOpacity / 100}) 1px, transparent 1px)`
            : "none",
          backgroundPosition: "0px 0px",
          backgroundSize: "24px 24px",
        }}
      >
        <div
          ref={canvasWorldRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform"
        />
      </div>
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
              size={0.08}
              variant="glass"
            />
          </div>
        </div>
      )}
      <div
        ref={menuRef}
        id="bottom-left-menu"
        className={`absolute bottom-6 left-6 flex origin-bottom-left transform-gpu rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[width,height,transform] duration-300 ease-out ${
          searchOpen
            ? "h-[70dvh] w-68 scale-100 items-start justify-start"
            : menuOpen
              ? "h-68 w-68 scale-100 items-start justify-start"
              : "h-10 w-19 scale-95 items-center justify-center"
        }`}
      >
        {menuOpen && (
          <div className="flex h-full w-full flex-col gap-2 p-2">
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
                <p className="my-2 text-xs font-semibold leading-tight text-white/70">
                  Canvas Settings
                </p>

                <div className="flex min-h-10 flex-col gap-1 rounded-xl bg-white/10 p-2">
                  <button
                    type="button"
                    aria-pressed={canvasGridVisible}
                    onClick={() =>
                      setCanvasGridVisible((visible) => !visible)
                    }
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
                        onClick={() => setCanvasGridOpacity(opacity)}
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
              </div>
              <button
                type="button"
                aria-pressed={snapToGrid}
                onClick={() => setSnapToGrid((enabled) => !enabled)}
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
        <div className="flex items-center justify-center gap-1">
          {tools.map(({ label, icon }) =>
            label === "Shape" ? (
              <button
                key={label}
                aria-label="Shape"
                aria-haspopup="menu"
                aria-expanded={shapePickerOpen}
                className={`${buttonClass} ${shapePickerOpen ? "bg-white/20" : ""}`}
                onClick={() => {
                  setShapePickerOpen((open) => !open);
                  setCommandMenuOpen(false);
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
                className={`${buttonClass} ${label === "Select" ? "bg-white/20" : ""}`}
                onClick={() => {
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
                    className="flex flex-col font-semibold capitalize items-center justify-center gap-0 whitespace-nowrap rounded-lg px-1 py-1 text-[11px] leading-4 hover:bg-white/10"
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
        className="absolute bottom-6 right-6 flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[width,height] duration-300"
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
          <button aria-label="Zoom in" className={buttonControls}>
            <ZoomIn size={20} className={iconClass} />
          </button>
          <button
            type="button"
            aria-label="Zoom options"
            aria-haspopup="menu"
            aria-expanded={zoomMenuOpen}
            className="cursor-pointer rounded-lg p-1 text-xs font-bold uppercase hover:bg-white/10"
            onClick={() => setZoomMenuOpen((open) => !open)}
          >
            100
          </button>
          <button aria-label="Zoom out" className={buttonControls}>
            <ZoomOut size={20} className={iconClass} />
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
              onClick={() => setZoomMenuOpen(false)}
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

      <div className="absolute left-6 top-2 z-20 flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white">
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
              stroke-linecap="round"
              stroke-linejoin="round"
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
          className="flex h-8 w-8 font-sans font-semibold mute cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-white p-0 transition hover:bg-white/80"
        >
          <UserAvatar className="text-xs uppercase text-black/60" />
        </button>
      </div>
      <div
        className="absolute right-6 top-2 flex items-center gap-1 rounded-xl bg-[#333] p-1 text-white"
      >
        <button aria-label="Zoom in" className={buttonControls}>
          <RotateCcwSquare size={18} className={iconClass} />
        </button>
        <button aria-label="Zoom in" className={buttonControls}>
          <RotateCwSquare size={18} className={iconClass} />
        </button>
      </div>
      <Suspense fallback={null}>
        <ProjectLastViewed />
        <OpenedProject />
      </Suspense>
    </main>
  );
}
