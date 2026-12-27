"use client";

import type { RefObject } from "react";
import { IoMenuOutline } from "react-icons/io5";

import { iconClass } from "./canvas-model";
import { buttonControls } from "./canvas-ui";

type CanvasSettingsSidebarProps = {
  menuRef: RefObject<HTMLDivElement | null>;
  menuOpen: boolean;
  canvasRulersVisible: boolean;
  canvasGridVisible: boolean;
  canvasGridOpacity: number;
  snapToGrid: boolean;
  canvasRulerLabelsVisible: boolean;
  canvasVideoAutoplay: boolean;
  onToggleMenu: () => void;
  onToggleGridVisible: () => void;
  onGridOpacityChange: (opacity: number) => void;
  onToggleSnapToGrid: () => void;
  onToggleRulersVisible: () => void;
  onToggleRulerLabelsVisible: () => void;
  onToggleVideoAutoplay: () => void;
};

export default function CanvasSettingsSidebar({
  menuRef,
  menuOpen,
  canvasRulersVisible,
  canvasGridVisible,
  canvasGridOpacity,
  snapToGrid,
  canvasRulerLabelsVisible,
  canvasVideoAutoplay,
  onToggleMenu,
  onToggleGridVisible,
  onGridOpacityChange,
  onToggleSnapToGrid,
  onToggleRulersVisible,
  onToggleRulerLabelsVisible,
  onToggleVideoAutoplay,
}: CanvasSettingsSidebarProps) {
  return (
    <>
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
          onClick={onToggleMenu}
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
                    onClick={onToggleGridVisible}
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
                        onClick={() => onGridOpacityChange(opacity)}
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
                    onClick={onToggleSnapToGrid}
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
                    onClick={onToggleRulersVisible}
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
                    onClick={onToggleRulerLabelsVisible}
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
                    onClick={onToggleVideoAutoplay}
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
    </>
  );
}
