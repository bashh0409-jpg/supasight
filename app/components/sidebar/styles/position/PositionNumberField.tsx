"use client";

import { useRef, useState, type ReactNode } from "react";

function format(value: number) {
  return String(Math.round(value * 100) / 100);
}

export default function PositionNumberField({
  label,
  indicator,
  suffix,
  value,
  disabled = false,
  readOnly = false,
  onCommit,
}: {
  readOnly?: boolean;
  label: string;
  indicator: ReactNode;
  suffix?: string;
  value: number | null;
  disabled?: boolean;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraftState] = useState<string | null>(null);
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const mixed = !disabled && value === null;

  const parse = (text: string) => {
    const cleaned = text.replace(",", ".").replace("°", "").trim();
    const next = Number(cleaned);
    return cleaned && Number.isFinite(next) ? next : null;
  };

  const commit = () => {
    if (draftRef.current === null) return;
    const next = parse(draftRef.current);
    setDraft(null);
    if (next !== null && next !== value) onCommit(next);
  };

  return (
    <div
      className={`relative flex h-6 w-full min-w-0 items-center rounded bg-white/10 transition-colors duration-200 ${
        disabled || readOnly ? "opacity-50" : "hover:bg-white/20 focus-within:bg-white/20"
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1.5 text-[9px] font-semibold uppercase text-white/50"
      >
        {indicator}
      </span>
      <input
        type="text"
        aria-label={label}
        disabled={disabled || readOnly}
        value={disabled ? "Auto" : (draft ?? (value === null ? "" : format(value)))}
        placeholder={mixed ? "Mixed" : undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setDraft(null);
            event.currentTarget.blur();
          } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            const base = (draft !== null ? parse(draft) : null) ?? value ?? 0;
            const step = (event.shiftKey ? 10 : 1) * (event.key === "ArrowUp" ? 1 : -1);
            setDraft(null);
            onCommit(base + step);
          }
        }}
        className={`h-full w-full min-w-0 bg-transparent pl-5 font-semibold text-white outline-none placeholder:text-white/60 ${
          suffix ? "pr-4" : "pr-1.5"
        }`}
      />
      {suffix && !mixed && !disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-1.5 text-white/50"
        >
          {suffix}
        </span>
      )}
    </div>
  );
}
