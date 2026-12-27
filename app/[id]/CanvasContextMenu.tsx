"use client";

import type { RefObject } from "react";
import { Command } from "lucide-react";

import type { CanvasContextMenu as CanvasContextMenuState } from "./canvas-media";

type CanvasContextMenuProps = {
  menu: CanvasContextMenuState;
  menuRef: RefObject<HTMLDivElement | null>;
  onPaste: () => void;
};

export default function CanvasContextMenu({
  menu,
  menuRef,
  onPaste,
}: CanvasContextMenuProps) {
  return (
    <div
      ref={menuRef}
      data-canvas-context-menu
      role="menu"
      aria-label="Canvas context menu"
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
      className="absolute z-50 w-36 rounded-lg border border-black/10 bg-white p-1 text-black shadow-xl"
      style={{
        left: menu.left,
        top: menu.top,
      }}
    >
      <button
        type="button"
        role="menuitem"
        onClick={onPaste}
        autoFocus
        className="flex h-7 w-full items-center justify-between rounded-md px-2 text-left text-xs font-semibold transition-colors hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
      >
        <span>Paste</span>
        <span className="text-xs flex gap-1 items-center font-semibold mute">
          <Command size={12} className="stroke-[3px]" /> V
        </span>
      </button>
    </div>
  );
}
