"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type UseFlyoutMenuOptions = {
  open: boolean;
  onClose: () => void;
  dismissWhen?: boolean;
  remeasure?: unknown;
};

export function useFlyoutMenu({
  open,
  onClose,
  dismissWhen = open,
  remeasure,
}: UseFlyoutMenuOptions) {
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [placement, setPlacement] = useState<"above" | "below">("below");
  const [maxHeight, setMaxHeight] = useState<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!dismissWhen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!menuRef.current?.contains(event.target)) onCloseRef.current();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [dismissWhen]);

  useLayoutEffect(() => {
    if (!open) return;

    const updatePlacement = () => {
      const button = menuButtonRef.current;
      const flyout = flyoutRef.current;
      if (!button || !flyout) return;

      const buttonRect = button.getBoundingClientRect();
      const spaceAbove = Math.max(0, buttonRect.top - 8);
      const spaceBelow = Math.max(0, window.innerHeight - buttonRect.bottom - 8);
      const openAbove =
        spaceBelow < flyout.scrollHeight && spaceAbove > spaceBelow;

      setPlacement(openAbove ? "above" : "below");
      setMaxHeight(openAbove ? spaceAbove : spaceBelow);
    };

    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);

    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [open, remeasure]);

  return {
    menuRef,
    menuButtonRef,
    flyoutRef,
    placement,
    maxHeight,
  };
}
