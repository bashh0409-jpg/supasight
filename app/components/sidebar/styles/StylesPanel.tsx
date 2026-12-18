"use client";

import { useState } from "react";
import TypographySection from "./typography/TypographySection";
import LayoutPanel from "../LayoutPanel";
import type { LayoutSettings, LayoutSettingsUpdate } from "../types";

export default function StylesPanel({
  selectedLayout,
  canvasColors,
  onUpdateLayout,
  onCommitLayout,
}: {
  selectedLayout: LayoutSettings | null;
  canvasColors: string[];
  onUpdateLayout: (update: LayoutSettingsUpdate) => void;
  onCommitLayout: () => void;
}) {
  const [isScrolled, setIsScrolled] = useState(false);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-[10px] font-semibold"
        onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
      >
        <div className="flex flex-col gap-4">
          <TypographySection canvasColors={canvasColors} />
          <LayoutPanel
            selectedLayout={selectedLayout}
            canvasColors={canvasColors}
            onUpdateLayout={onUpdateLayout}
            onCommitLayout={onCommitLayout}
          />
        </div>
      </div>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-[#333] via-[#333]/60 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_40%,transparent)] [-webkit-mask-image:linear-gradient(to_bottom,black_40%,transparent)] transition-opacity duration-200 ${
          isScrolled ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
