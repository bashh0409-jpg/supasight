"use client";

import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

import type { CanvasContextMenu as CanvasContextMenuState } from "./canvas-media";
import { flyoutMenuItemClass } from "./canvas-ui";

export type CanvasContextMenuItem = {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  divider?: boolean;
  onSelect: () => void;
};

type CanvasContextMenuProps = {
  menu: CanvasContextMenuState;
  menuRef: RefObject<HTMLDivElement | null>;
  getItems: (menu: CanvasContextMenuState) => CanvasContextMenuItem[];
  onClose: () => void;
};

export default function CanvasContextMenu({ menu, menuRef, getItems, onClose }: CanvasContextMenuProps) {
  const items = getItems(menu);
  const [position, setPosition] = useState({ left: menu.left, top: menu.top });

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    const gutter = 8;
    setPosition({
      left: Math.max(gutter, Math.min(menu.left, window.innerWidth - element.offsetWidth - gutter)),
      top: Math.max(gutter, Math.min(menu.top, window.innerHeight - element.offsetHeight - gutter)),
    });
  }, [menu, menuRef]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", closeOnEscape, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("keydown", closeOnEscape, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      data-canvas-context-menu
      role="menu"
      aria-label={menu.layerKey ? "Layer context menu" : "Canvas context menu"}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-[80] flex min-w-44 flex-col gap-0.5 rounded-xl bg-[#333] p-1 text-white shadow-2xl"
      style={position}
    >
      {items.map((item) => (
        <div key={item.label} role="none" className="contents">
          {item.divider && <span role="separator" className="mx-1 my-0.5 h-px bg-white/10" />}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
            className={`${flyoutMenuItemClass} justify-between text-left outline-none focus-visible:bg-white/10`}
          >
            <span>{item.label}</span>
            {item.shortcut && <span className="ml-4 text-white/50">{item.shortcut}</span>}
          </button>
        </div>
      ))}
    </div>
  );
}
