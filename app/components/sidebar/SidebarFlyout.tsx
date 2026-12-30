"use client";

import { createPortal } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

type FlyoutPosition = {
  left: number;
  top?: number;
  width: number;
  height: number;
};

type SidebarFlyoutProps = {
  anchorRef: RefObject<HTMLElement | null>;
  ariaLabel: string;
  children: ReactNode;
  id: string;
  isOpen: boolean;
  maxHeight?: number;
  onClose: () => void;
  width?: number;
  placement?: "side" | "side-end" | "above";
};

export default function SidebarFlyout({
  anchorRef,
  ariaLabel,
  children,
  id,
  isOpen,
  maxHeight = 480,
  onClose,
  width: requestedWidth = 276,
  placement = "side",
}: SidebarFlyoutProps) {
  const [position, setPosition] = useState<FlyoutPosition | null>(null);
  const flyoutRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const sidebarRight =
        anchor.closest("#canvas-sidebar")?.getBoundingClientRect().right ??
        anchor.getBoundingClientRect().right;
      const margin = 8;
      const width = Math.min(requestedWidth, window.innerWidth - margin * 2);
      const height = Math.min(maxHeight, window.innerHeight - margin * 2);
      if (placement === "above") {
        const bounds = anchor.getBoundingClientRect();
        const anchorTop = anchor.closest("[data-flyout-anchor]")?.getBoundingClientRect().top ?? bounds.top;
        const fitted = Math.min(height, Math.max(160, anchorTop - margin * 2));
        setPosition({
          left: Math.max(margin, Math.min(bounds.left + bounds.width / 2 - width / 2, window.innerWidth - width - margin)),
          top: Math.max(margin, anchorTop - fitted - margin),
          width,
          height: fitted,
        });
        return;
      }
      const left = Math.max(
        margin,
        Math.min(sidebarRight + margin, window.innerWidth - width - margin),
      );

      const top =
        placement === "side-end"
          ? Math.max(margin, anchor.getBoundingClientRect().bottom - height)
          : undefined;

      setPosition({ left, top, width, height });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [anchorRef, isOpen, maxHeight, placement, requestedWidth]);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (
        anchorRef.current?.contains(event.target) ||
        flyoutRef.current?.contains(event.target)
      ) {
        return;
      }

      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };

    window.addEventListener("pointerdown", closeOnOutsidePointer, true);
    window.addEventListener("keydown", closeOnEscape, true);

    return () => {
      window.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [anchorRef, isOpen, onClose]);

  if (!isOpen || !position || typeof document === "undefined") return null;

  return createPortal(
    <section
      ref={flyoutRef}
      id={id}
      data-sidebar-flyout
      role="dialog"
      aria-label={ariaLabel}
      className={`fixed ${position.top === undefined ? "top-1/2 -translate-y-1/2" : ""} z-[70] flex flex-col overflow-hidden rounded-xl bg-[#333] p-2 text-left text-white shadow-2xl`}
      style={{
        top: position.top,
        left: position.left,
        width: position.width,
        height: position.height,
      }}
    >
      {children}
    </section>,
    document.body,
  );
}