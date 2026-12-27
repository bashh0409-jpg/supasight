"use client";

import type { ReactNode, Ref } from "react";

export default function ActionFlyout({
  flyoutRef,
  ariaLabel,
  placement,
  maxHeight,
  children,
}: {
  flyoutRef: Ref<HTMLDivElement>;
  ariaLabel: string;
  placement: "above" | "below";
  maxHeight: number | null;
  children: ReactNode;
}) {
  return (
    <div
      ref={flyoutRef}
      role="menu"
      aria-label={ariaLabel}
      style={
        maxHeight === null ? undefined : { maxHeight: `${maxHeight}px` }
      }
      className={`absolute right-0 z-10 flex w-36 flex-col gap-1 overflow-y-auto overscroll-contain rounded-lg border border-black/10 bg-white p-1 text-xs font-medium text-black shadow-lg ${
        placement === "above" ? "bottom-full mb-1" : "top-full mt-1"
      }`}
    >
      {children}
    </div>
  );
}
