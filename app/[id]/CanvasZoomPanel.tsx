"use client";

import { useEffect, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import {
  Command,
  Crosshair,
  LocateFixed,
  RotateCcw,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { iconClass } from "./canvas-model";
import { MAX_CANVAS_ZOOM, MIN_CANVAS_ZOOM } from "./canvas-media";
import { buttonControls, flyoutMenuClass, flyoutMenuItemClass } from "./canvas-ui";

type CanvasZoomPanelProps = {
  zoomPanelRef: RefObject<HTMLDivElement | null>;
  canvasRulersVisible: boolean;
  zoomMenuOpen: boolean;
  canvasZoom: number;
  hasCanvasItems: boolean;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onToggleZoomMenu: () => void;
  onCenterCanvas: () => void;
  onCenterOrigin: () => void;
  onZoomToHundred: () => void;
  onZoomToFit: () => void;
  setZoomMenuOpen: Dispatch<SetStateAction<boolean>>;
};

export default function CanvasZoomPanel({
  zoomPanelRef,
  canvasRulersVisible,
  zoomMenuOpen,
  canvasZoom,
  hasCanvasItems,
  onZoomOut,
  onZoomIn,
  onToggleZoomMenu,
  onCenterCanvas,
  onCenterOrigin,
  onZoomToHundred,
  onZoomToFit,
  setZoomMenuOpen,
}: CanvasZoomPanelProps) {
  useEffect(() => {
    if (!zoomMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setZoomMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [setZoomMenuOpen, zoomMenuOpen]);

  const options: {
    label: string;
    Icon: typeof Scan;
    shortcut: ReactNode;
    disabled?: boolean;
    run: () => void;
  }[] = [
    { label: "Center canvas", Icon: LocateFixed, shortcut: "⇧C", disabled: !hasCanvasItems, run: onCenterCanvas },
    { label: "Center on origin", Icon: Crosshair, shortcut: "(0, 0)", run: onCenterOrigin },
    {
      label: "Zoom to 100%",
      Icon: RotateCcw,
      shortcut: (
        <>
          <Command size={10} aria-hidden="true" />0
        </>
      ),
      run: onZoomToHundred,
    },
    { label: "Zoom to fit", Icon: Scan, shortcut: "⇧1", disabled: !hasCanvasItems, run: onZoomToFit },
  ];

  return (
    <div
      ref={zoomPanelRef}
      className={`absolute ${
        canvasRulersVisible ? "bottom-4 right-4" : "bottom-2 right-2"
      } flex items-center gap-1 rounded-xl border-2 border-black/5 bg-[#333333] p-0.5 text-white transition-[bottom,right] duration-300 ease-out`}
    >
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out (⌘ -)"
        disabled={canvasZoom <= MIN_CANVAS_ZOOM}
        className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
        onClick={onZoomOut}
      >
        <ZoomOut size={20} className={iconClass} />
      </button>

      <button
        type="button"
        aria-label="Zoom options"
        aria-haspopup="menu"
        aria-expanded={zoomMenuOpen}
        className={`min-w-10 cursor-pointer rounded-lg p-1 text-xs font-bold uppercase hover:bg-white/10 ${
          zoomMenuOpen ? "bg-white/20" : ""
        }`}
        onClick={onToggleZoomMenu}
      >
        {Math.round(canvasZoom * 100)}
      </button>
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in (⌘ +)"
        disabled={canvasZoom >= MAX_CANVAS_ZOOM}
        className={`${buttonControls} disabled:cursor-not-allowed disabled:opacity-40`}
        onClick={onZoomIn}
      >
        <ZoomIn size={20} className={iconClass} />
      </button>

      {zoomMenuOpen && (
        <div role="menu" aria-label="Zoom options" className={`${flyoutMenuClass} -right-0.5`}>
          {options.map(({ label, Icon, shortcut, disabled, run }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              disabled={disabled}
              className={flyoutMenuItemClass}
              onClick={() => {
                run();
                setZoomMenuOpen(false);
              }}
            >
              <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center">
                <Icon size={14} />
              </span>
              <span className="flex-1 text-left">{label}</span>
              <kbd className="ml-3 flex items-center gap-0.5 font-sans text-white/50">{shortcut}</kbd>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
