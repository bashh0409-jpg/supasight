"use client";

import { useState, type ReactNode } from "react";

export default function SpacingField({
  label,
  indicator,
  value,
  onChange,
}: {
  label: string;
  indicator: ReactNode;
  value: number | null;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div
      title={label}
      className="relative flex h-6 w-full min-w-0 items-center rounded bg-white/10 transition-colors duration-200 hover:bg-white/20 focus-within:bg-white/20"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1.5 text-[9px] font-semibold uppercase text-white/50"
      >
        {indicator}
      </span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        value={draft ?? (value === null ? "" : String(value))}
        placeholder={value === null ? "Mixed" : undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(",", ".");
          if (text.includes("-")) return;
          setDraft(text);
          const next = Number(text);
          if (text.trim() && Number.isFinite(next) && next >= 0) onChange(next);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "Escape") {
            event.currentTarget.blur();
          } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            const step = (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
            setDraft(null);
            onChange(Math.max(0, (value ?? 0) + step));
          }
        }}
        className="h-full w-full min-w-0 bg-transparent pl-5 pr-1.5 font-semibold text-white outline-none placeholder:text-white/60"
      />
    </div>
  );
}
