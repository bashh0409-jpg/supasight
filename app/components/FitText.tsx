"use client";

import { useEffect, useRef, useState } from "react";

interface FitTextProps {
  children: string;
  className?: string;
  fontClassName?: string;
  minFontSize?: number;
  maxFontSize?: number;
}

export default function FitText({
  children,
  className = "",
  fontClassName = "font-animo",
  minFontSize = 8,
  maxFontSize = 1800,
}: FitTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState(100);

  useEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;

    if (!container || !measure) return;

    const calculate = () => {
      const availableWidth = container.clientWidth;

      if (!availableWidth) return;

      const measuredWidth = measure.getBoundingClientRect().width;

      if (!measuredWidth) return;

      const nextSize = (availableWidth / measuredWidth) * 100;

      setFontSize(Math.min(maxFontSize, Math.max(minFontSize, nextSize)));
    };

    const observer = new ResizeObserver(calculate);
    observer.observe(container);

    document.fonts.ready.then(calculate);
    calculate();

    return () => observer.disconnect();
  }, [children, fontClassName, minFontSize, maxFontSize]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-screen overflow-hidden ${className}`}
    >
      <span
        ref={measureRef}
        aria-hidden="true"
        className={`${fontClassName} invisible absolute left-0 top-0 block w-max whitespace-nowrap leading-none`}
        style={{ fontSize: "100px" }}
      >
        {children}
      </span>

      <span
        className={`${fontClassName} block tracking-tighte  mx-auto mix-blend-difference text-white w-max whitespace-nowrap`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {children} 
      </span>
    </div>
  );
}
