"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type AnimatedModalProps = {
  children: (requestClose: () => void, isClosing: boolean) => ReactNode;
  closeDisabled?: boolean;
  onClose: () => void;
};

export default function AnimatedModal({
  children,
  closeDisabled = false,
  onClose,
}: AnimatedModalProps) {
  const [isClosing, setIsClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (!closeDisabled) setIsClosing(true);
  }, [closeDisabled]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [requestClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      data-state={isClosing ? "closing" : "open"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && isClosing) onClose();
      }}
      className={`modal-backdrop fixed inset-0 z-[1000] flex items-center justify-center bg-black/10 p-4 backdrop-blur-sm ${
        isClosing ? "modal-backdrop-exit pointer-events-none" : "modal-backdrop-enter"
      }`}
    >
      {children(requestClose, isClosing)}
    </div>,
    document.body,
  );
}
