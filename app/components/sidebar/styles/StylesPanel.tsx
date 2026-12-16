"use client";

import { useState } from "react";
import TypographySection from "./typography/TypographySection";

export default function StylesPanel() {
  const [isScrolled, setIsScrolled] = useState(false);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-[10px] font-semibold"
        onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
      >
        <TypographySection />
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
