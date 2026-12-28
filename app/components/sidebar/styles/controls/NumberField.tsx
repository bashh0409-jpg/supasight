"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

export default function NumberField({
  label,
  indicator,
  value,
  presets,
  onChange,
  onCommit,
  min,
  disabled = false,
  mixed = false,
}: {
  label: string;
  indicator?: string;
  value: number;
  presets: number[];
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  min?: number;
  disabled?: boolean;
  mixed?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div
      className={`relative flex h-6 w-full min-w-0 items-center rounded bg-white/10 transition-colors duration-200 ${
        disabled ? "opacity-50" : "hover:bg-white/20 focus-within:bg-white/20"
      }`}
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 text-[9px] font-semibold uppercase text-white/50"
        >
          {indicator}
        </span>
      )}
      <input
        type="text"
        inputMode={min === undefined ? "text" : "decimal"}
        aria-label={label}
        disabled={disabled}
        value={disabled ? "Auto" : (draft ?? (mixed ? "" : value))}
        placeholder={mixed ? "Mixed" : undefined}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);

          const next = Number(text.replace(",", "."));
          if (!text.trim() || !Number.isFinite(next)) return;
          if (min !== undefined && next < min) return;
          onChange(next);
        }}
        onBlur={() => {
          if (draft !== null) {
            const next = Number(draft.replace(",", "."));
            if (
              draft.trim() &&
              Number.isFinite(next) &&
              (min === undefined || next >= min)
            ) {
              onCommit?.(next);
            }
          }
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={`h-full w-full min-w-0 bg-transparent pr-5 font-semibold text-white outline-none placeholder:text-white/60 ${
          indicator ? "pl-5" : "pl-2"
        }`}
      />
      <ChevronDown
        size={12}
        aria-hidden="true"
        className="pointer-events-none absolute right-1 text-white"
      />
      <select
        aria-label={`${label} presets`}
        value=""
        disabled={disabled}
        onChange={(event) => {
          const next = Number(event.target.value);
          setDraft(null);
          onChange(next);
          onCommit?.(next);
        }}
        className="absolute right-0 h-full w-5 cursor-pointer appearance-none opacity-0 outline-none disabled:cursor-default"
      >
        <option value="" disabled hidden />
        {presets.map((preset) => (
          <option key={preset} value={preset} className="bg-[#333]">
            {preset}
          </option>
        ))}
      </select>
    </div>
  );
}
