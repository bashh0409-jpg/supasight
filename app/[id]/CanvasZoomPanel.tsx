"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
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
import { buttonControls } from "./canvas-ui";

type CanvasZoomPanelProps = {
  zoomPanelRef: RefObject<HTMLDivElement | null>;
  canvasRulersVisible: boolean;
  zoomMenuOpen: boolean;
  zoomCollapsedSize: { width: number; height: number } | null;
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
  zoomCollapsedSize,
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
  return (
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
          onClick={onZoomOut}
        >
          <ZoomOut size={20} className={iconClass} />
        </button>

        <button
          type="button"
          aria-label="Zoom options"
          aria-haspopup="menu"
          aria-expanded={zoomMenuOpen}
          className="min-w-10 cursor-pointer rounded-lg p-1 text-xs font-bold uppercase hover:bg-white/10"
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
            disabled={!hasCanvasItems}
            className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => {
              onCenterCanvas();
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
              onCenterOrigin();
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
              onZoomToHundred();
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
            disabled={!hasCanvasItems}
            className="flex u items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold font-mono tracking-tighter capitalize hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => {
              onZoomToFit();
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
  );
}
